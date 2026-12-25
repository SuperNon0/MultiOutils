import { useEffect, type ReactNode } from 'react';
import { applyPalette, GIFEncoder, quantize } from 'gifenc';
import type { RecordConfig, RecordMissing } from '../../../common/types';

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
        const missing: RecordMissing[] = [];
        stopFn = await start(config, missing);
        window.api.record.started(missing);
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

/** L'image de l'écran, avec le son du PC s'il est demandé et possible. */
async function screenStream(config: RecordConfig, missing: RecordMissing[]): Promise<MediaStream> {
  const video = {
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
  } as unknown as MediaTrackConstraints;
  if (config.format === 'video' && config.options.system) {
    try {
      const audio = { mandatory: { chromeMediaSource: 'desktop' } } as unknown as MediaTrackConstraints;
      return await navigator.mediaDevices.getUserMedia({ audio, video });
    } catch {
      missing.push('system'); // pas de sortie son, ou système trop ancien
    }
  }
  return navigator.mediaDevices.getUserMedia({ audio: false, video });
}

/** Son du PC et micro mélangés en une seule piste (null : vidéo muette). */
async function soundTrack(
  config: RecordConfig,
  screen: MediaStream,
  missing: RecordMissing[]
): Promise<{ track: MediaStreamTrack; stop(): void } | null> {
  if (config.format !== 'video') return null;
  const parts: MediaStream[] = [];
  let mic: MediaStream | null = null;
  if (screen.getAudioTracks().length > 0) parts.push(new MediaStream(screen.getAudioTracks()));
  if (config.options.mic) {
    try {
      mic = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true }
      });
      parts.push(mic);
    } catch {
      missing.push('mic');
    }
  }
  if (parts.length === 0) return null;
  const mixer = new AudioContext();
  await mixer.resume();
  const out = mixer.createMediaStreamDestination();
  for (const part of parts) mixer.createMediaStreamSource(part).connect(out);
  return {
    track: out.stream.getAudioTracks()[0],
    stop: () => {
      for (const track of mic?.getTracks() ?? []) track.stop();
      void mixer.close();
    }
  };
}

/** Durée d'un cercle de clic. */
const CLICK_MS = 500;
const CLICK_COLORS = { left: '#ffb13b', right: '#a78bfa', middle: '#ff7a59' };

/** Les cercles des clics récents, dessinés par-dessus l'image. */
class ClickRings {
  private rings: Array<{ x: number; y: number; at: number; color: string }> = [];
  private off: (() => void) | null = null;

  constructor(private config: RecordConfig) {}

  /** `onClick` : un clic vient d'arriver, il faut redessiner. */
  listen(onClick: () => void): void {
    if (!this.config.options.clicks) return;
    this.off = window.api.record.onClick((click) => {
      this.rings.push({ x: click.x, y: click.y, at: performance.now(), color: CLICK_COLORS[click.button] });
      onClick();
    });
  }

  get active(): boolean {
    const now = performance.now();
    this.rings = this.rings.filter((r) => now - r.at < CLICK_MS);
    return this.rings.length > 0;
  }

  draw(g: CanvasRenderingContext2D, width: number, height: number): void {
    if (!this.active) return;
    const kx = width / this.config.rect.width;
    const ky = height / this.config.rect.height;
    const now = performance.now();
    for (const ring of this.rings) {
      const p = (now - ring.at) / CLICK_MS;
      g.save();
      g.beginPath();
      g.arc(ring.x * kx, ring.y * ky, (10 + 18 * (1 - (1 - p) ** 3)) * kx, 0, Math.PI * 2);
      g.globalAlpha = 0.35 * (1 - p);
      g.fillStyle = ring.color;
      g.fill();
      g.globalAlpha = 1 - p;
      g.lineWidth = 3 * kx;
      g.strokeStyle = ring.color;
      g.stroke();
      g.restore();
    }
  }

  stop(): void {
    this.off?.();
  }
}

async function start(config: RecordConfig, missing: RecordMissing[]): Promise<() => void> {
  const stream = await screenStream(config, missing);
  const sound = await soundTrack(config, stream, missing);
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
    sound?.stop();
  };
  return config.format === 'gif'
    ? recordGif(config, video, { sx, sy, sw, sh }, stopTracks)
    : recordVideo(config, video, { sx, sy, sw, sh }, stopTracks, sound?.track ?? null);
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
function recordVideo(
  config: RecordConfig,
  video: HTMLVideoElement,
  c: Crop,
  stopTracks: () => void,
  sound: MediaStreamTrack | null
): () => void {
  const canvas = document.createElement('canvas');
  // tailles paires : exigées par l'encodeur H.264
  canvas.width = c.sw - (c.sw % 2);
  canvas.height = c.sh - (c.sh % 2);
  const g = canvas.getContext('2d', { alpha: false });
  if (!g) throw new Error('canvas');

  // Niveau H.264 selon la taille : au-delà de 1920 × 1080 environ, le 4.0 ne suffit
  // plus et l'encodeur refuserait de démarrer (écrans 1440p et 4K).
  const blocks = Math.ceil(canvas.width / 16) * Math.ceil(canvas.height / 16);
  const avc = blocks <= 8192 ? 'avc1.640028' : blocks <= 36_864 ? 'avc1.640033' : 'avc1.64003c';
  // Avec du son : AAC dans le MP4 (lu partout), sinon Opus dans le WebM.
  const types = sound
    ? [
        { mime: `video/mp4;codecs=${avc},mp4a.40.2`, ext: 'mp4' },
        { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
        { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
        { mime: 'video/webm', ext: 'webm' }
      ]
    : [
        { mime: `video/mp4;codecs=${avc}`, ext: 'mp4' },
        { mime: 'video/mp4', ext: 'mp4' },
        { mime: 'video/webm;codecs=vp9', ext: 'webm' },
        { mime: 'video/webm', ext: 'webm' }
      ];
  const type = types.find((t) => MediaRecorder.isTypeSupported(t.mime)) ?? types[3];
  const output = canvas.captureStream(config.fps);
  if (sound) output.addTrack(sound);
  const recorder = new MediaRecorder(output, {
    mimeType: type.mime,
    audioBitsPerSecond: 160_000,
    videoBitsPerSecond: Math.min(12_000_000, Math.max(2_000_000, canvas.width * canvas.height * 4))
  });

  const rings = new ClickRings(config);
  let running = true;
  let drawnAt = 0;
  const paint = (): void => {
    drawnAt = performance.now();
    g.drawImage(video, c.sx, c.sy, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
    rings.draw(g, canvas.width, canvas.height);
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
  // Un cercle de clic s'anime même si l'écran, lui, ne bouge pas.
  let anim: number | null = null;
  rings.listen(() => {
    anim ??= window.setInterval(() => {
      const last = !rings.active;
      paint();
      if (last && anim !== null) {
        window.clearInterval(anim);
        anim = null;
      }
    }, 1000 / config.fps);
  });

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
    if (anim !== null) window.clearInterval(anim);
    rings.stop();
    // Le fichier est refermé avant de couper le son et l'image.
    if (recorder.state !== 'inactive') recorder.stop();
    stopTracks();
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
  const rings = new ClickRings(config);
  rings.listen(() => undefined); // une image arrive à chaque pas : rien à relancer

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
    rings.draw(g, width, height);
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
    rings.stop();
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
