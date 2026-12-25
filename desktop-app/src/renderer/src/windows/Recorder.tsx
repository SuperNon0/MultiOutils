import { useEffect, type ReactNode } from 'react';
import { applyPalette, GIFEncoder, quantize } from 'gifenc';
import type { RecordConfig } from '../../../common/types';

/** Largeur maximale d'un GIF : au-delà, le fichier devient très lourd. */
const GIF_MAX_WIDTH = 960;
/** Vidéo d'un écran immobile : une image au moins tous les… */
const STILL_MS = 200;

/**
 * Fenêtre cachée qui enregistre une zone (record.ts) : elle reçoit l'image de
 * l'écran, la recadre sur la zone dans un canevas, puis l'encode en vidéo
 * (MediaRecorder, MP4 si possible, sinon WebM) ou en GIF (gifenc). Le fichier
 * part par morceaux vers le process principal, qui l'écrit sur le disque.
 */
export function Recorder(): ReactNode {
  useEffect(() => {
    let disposed = false;
    let stopFn: (() => void) | null = null;
    const off = window.api.record.onStop(() => stopFn?.());

    void (async () => {
      const config = await window.api.record.config();
      if (!config || disposed) return;
      try {
        stopFn = await start(config);
        window.api.record.started();
      } catch (err) {
        window.api.record.failed(err instanceof Error ? err.message : String(err));
      }
    })();

    return () => {
      disposed = true;
      off();
    };
  }, []);
  return null;
}

async function start(config: RecordConfig): Promise<() => void> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      // Contraintes propres à Chromium pour filmer un écran choisi par l'app.
      mandatory: {
        chromeMediaSource: 'desktop',
        chromeMediaSourceId: config.sourceId,
        minWidth: config.physicalWidth,
        maxWidth: config.physicalWidth,
        minHeight: config.physicalHeight,
        maxHeight: config.physicalHeight,
        maxFrameRate: config.fps
      }
    } as unknown as MediaTrackConstraints
  });
  const video = document.createElement('video');
  video.muted = true;
  video.srcObject = stream;
  await video.play();
  await waitForSize(video);

  // Zone en pixels de la vidéo reçue.
  const kx = video.videoWidth / config.displayWidth;
  const ky = video.videoHeight / config.displayHeight;
  const sx = Math.round(config.rect.x * kx);
  const sy = Math.round(config.rect.y * ky);
  const sw = Math.max(2, Math.min(Math.round(config.rect.width * kx), video.videoWidth - sx));
  const sh = Math.max(2, Math.min(Math.round(config.rect.height * ky), video.videoHeight - sy));

  const stopTracks = (): void => {
    for (const track of stream.getTracks()) track.stop();
  };
  return config.format === 'gif'
    ? recordGif(config, video, { sx, sy, sw, sh }, stopTracks)
    : recordVideo(config, video, { sx, sy, sw, sh }, stopTracks);
}

interface Crop {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

function waitForSize(video: HTMLVideoElement): Promise<void> {
  return new Promise((resolve, reject) => {
    const t0 = performance.now();
    const check = (): void => {
      if (video.videoWidth > 0 && video.videoHeight > 0) resolve();
      else if (performance.now() - t0 > 5000) reject(new Error('no video'));
      else requestAnimationFrame(check);
    };
    check();
  });
}

/** Vidéo : MediaRecorder sur un canevas recadré. */
function recordVideo(config: RecordConfig, video: HTMLVideoElement, c: Crop, stopTracks: () => void): () => void {
  const canvas = document.createElement('canvas');
  // tailles paires : exigées par l'encodeur H.264
  canvas.width = c.sw - (c.sw % 2);
  canvas.height = c.sh - (c.sh % 2);
  const g = canvas.getContext('2d', { alpha: false });
  if (!g) throw new Error('canvas');

  const types = [
    { mime: 'video/mp4;codecs=avc1.640028', ext: 'mp4' },
    { mime: 'video/mp4', ext: 'mp4' },
    { mime: 'video/webm;codecs=vp9', ext: 'webm' },
    { mime: 'video/webm', ext: 'webm' }
  ];
  const type = types.find((t) => MediaRecorder.isTypeSupported(t.mime)) ?? types[3];
  const recorder = new MediaRecorder(canvas.captureStream(config.fps), {
    mimeType: type.mime,
    videoBitsPerSecond: Math.min(12_000_000, Math.max(2_000_000, canvas.width * canvas.height * 4))
  });

  let running = true;
  let drawnAt = 0;
  const paint = (): void => {
    drawnAt = performance.now();
    g.drawImage(video, c.sx, c.sy, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
  };
  const draw = (): void => {
    if (!running) return;
    paint();
    // requestVideoFrameCallback : une image par image reçue de l'écran
    video.requestVideoFrameCallback(draw);
  };
  draw();
  // Écran immobile : Windows n'envoie plus d'image, et la vidéo s'arrêterait à la
  // dernière reçue. On redessine la même quelques fois par seconde.
  const still = window.setInterval(() => {
    if (performance.now() - drawnAt >= STILL_MS) paint();
  }, STILL_MS);

  // Les morceaux partent l'un après l'autre (l'ordre est gardé).
  let queue = Promise.resolve();
  recorder.ondataavailable = (e) => {
    if (e.data.size === 0) return;
    const blob = e.data;
    queue = queue.then(async () => window.api.record.chunk(new Uint8Array(await blob.arrayBuffer())));
  };
  recorder.onstop = () => {
    void queue.then(() => window.api.record.done(type.ext));
  };
  recorder.onerror = () => window.api.record.failed('MediaRecorder');
  recorder.start(1000);

  return () => {
    if (!running) return;
    running = false;
    window.clearInterval(still);
    stopTracks();
    if (recorder.state !== 'inactive') recorder.stop();
  };
}

/**
 * GIF : une image toutes les 1/fps s, palette calculée pour chaque image. Une
 * image identique à la précédente n'est pas réécrite : on allonge la durée de
 * la précédente (écran immobile = fichier léger).
 */
function recordGif(config: RecordConfig, video: HTMLVideoElement, c: Crop, stopTracks: () => void): () => void {
  const scale = Math.min(1, GIF_MAX_WIDTH / c.sw);
  const width = Math.max(2, Math.round(c.sw * scale));
  const height = Math.max(2, Math.round(c.sh * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d', { willReadFrequently: true, alpha: false });
  if (!g) throw new Error('canvas');
  g.imageSmoothingQuality = 'high';

  const gif = GIFEncoder();
  const interval = 1000 / config.fps;
  const startedAt = performance.now();
  const deadline = startedAt + config.maxSeconds * 1000;
  let pending: { index: Uint8Array; palette: number[][]; at: number } | null = null;
  let previous: Uint32Array | null = null;
  let running = true;
  let timer: number | null = null;

  const flush = (until: number): void => {
    if (!pending) return;
    // délai GIF en centièmes : au moins 2 (certains lecteurs ignorent moins)
    const delay = Math.max(20, Math.round((until - pending.at) / 10) * 10);
    gif.writeFrame(pending.index, width, height, { palette: pending.palette, delay });
    pending = null;
  };

  const tick = (): void => {
    if (!running) return;
    const now = performance.now();
    g.drawImage(video, c.sx, c.sy, c.sw, c.sh, 0, 0, width, height);
    const rgba = g.getImageData(0, 0, width, height).data;
    const words = new Uint32Array(rgba.buffer.slice(0));
    if (!previous || !sameFrame(previous, words)) {
      flush(now);
      const palette = quantize(rgba, 256);
      pending = { index: applyPalette(rgba, palette), palette, at: now };
      previous = words;
    }
    if (now >= deadline) {
      finish();
      return;
    }
    const next = startedAt + Math.ceil((performance.now() - startedAt + 1) / interval) * interval;
    timer = window.setTimeout(tick, Math.max(0, next - performance.now()));
  };

  const finish = (): void => {
    if (!running) return;
    running = false;
    if (timer !== null) window.clearTimeout(timer);
    stopTracks();
    flush(performance.now());
    gif.finish();
    const bytes = gif.bytes();
    // par morceaux de 4 Mo : un seul message énorme peut faire attendre la fenêtre
    const step = 4 * 1024 * 1024;
    for (let i = 0; i < bytes.length; i += step) window.api.record.chunk(bytes.subarray(i, i + step));
    window.api.record.done('gif');
  };

  tick();
  return finish;
}

function sameFrame(a: Uint32Array, b: Uint32Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
