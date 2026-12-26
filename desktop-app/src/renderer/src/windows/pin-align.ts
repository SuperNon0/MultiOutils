import type { PinLive, PxBox } from '../../../common/types';

/** Où est la zone dans l'image filmée : coin (pixels de la vidéo) et échelle. */
export interface LivePlace {
  x: number;
  y: number;
  /** Pixels de la vidéo pour un pixel réel de l'écran (1 en général). */
  scale: number;
}

/** Image en niveaux de gris. */
export interface Gray {
  width: number;
  height: number;
  data: Uint8Array;
}

/** Recherche autour de la position attendue, en pixels. */
const SEARCH = 12;

export function toGray(image: ImageData): Gray {
  const data = new Uint8Array(image.width * image.height);
  const src = image.data;
  for (let i = 0, j = 0; i < data.length; i++, j += 4) {
    data[i] = (src[j] * 77 + src[j + 1] * 150 + src[j + 2] * 29) >> 8;
  }
  return { width: image.width, height: image.height, data };
}

/**
 * Écart moyen entre la zone figée et l'image filmée si la zone commence en
 * (x, y) de l'image filmée. Infinity si la zone sort trop de l'image.
 */
export function difference(still: Gray, frame: Gray, x: number, y: number, step: number): number {
  let sum = 0;
  let count = 0;
  let total = 0;
  for (let sy = 0; sy < still.height; sy += step) {
    const fy = y + sy;
    for (let sx = 0; sx < still.width; sx += step) {
      total++;
      const fx = x + sx;
      if (fx < 0 || fy < 0 || fx >= frame.width || fy >= frame.height) continue;
      sum += Math.abs(still.data[sy * still.width + sx] - frame.data[fy * frame.width + fx]);
      count++;
    }
  }
  return count * 2 < total ? Infinity : sum / count;
}

/**
 * Cherche, autour de chaque position attendue, celle où l'image filmée
 * ressemble le plus à la zone figée. Rend la meilleure, ou la première
 * position attendue si rien ne ressemble.
 */
export function bestOffset(still: Gray, frame: Gray, guesses: Array<{ x: number; y: number }>): { x: number; y: number } {
  const step = Math.max(2, Math.floor(Math.min(still.width, still.height) / 40));
  let best = { x: Math.round(guesses[0]?.x ?? 0), y: Math.round(guesses[0]?.y ?? 0) };
  let bestScore = Infinity;
  for (const guess of guesses) {
    const gx = Math.round(guess.x);
    const gy = Math.round(guess.y);
    for (let dy = -SEARCH; dy <= SEARCH; dy++) {
      for (let dx = -SEARCH; dx <= SEARCH; dx++) {
        // à écart presque égal, la position la plus proche de celle attendue
        const score = difference(still, frame, gx + dx, gy + dy, step) + (Math.abs(dx) + Math.abs(dy)) * 0.001;
        if (score < bestScore) {
          bestScore = score;
          best = { x: gx + dx, y: gy + dy };
        }
      }
    }
  }
  return best;
}

/** Position attendue de la zone dans l'image filmée, pour un coin possible. */
export function guessFor(live: PinLive, origin: PxBox, frameWidth: number): LivePlace {
  const scale = origin.width > 0 ? frameWidth / origin.width : 1;
  return { x: (live.region.x - origin.x) * scale, y: (live.region.y - origin.y) * scale, scale };
}

function grayOf(source: CanvasImageSource, width: number, height: number): Gray {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  if (!g) throw new Error('no canvas');
  g.drawImage(source, 0, 0, width, height);
  return toGray(g.getImageData(0, 0, width, height));
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image'));
    img.src = src;
  });
}

/**
 * Où montrer la zone dans la vidéo. Pour une fenêtre, Windows peut compter
 * ou non ses bords invisibles : on compare la première image filmée à la zone
 * figée pour trouver le bon décalage, à quelques pixels près.
 */
export async function placeLive(video: HTMLVideoElement, live: PinLive, still: string): Promise<LivePlace> {
  const width = video.videoWidth;
  const height = video.videoHeight;
  const guesses = live.origins.map((o) => guessFor(live, o, width));
  // Seules les positions sans changement d'échelle se comparent pixel à pixel.
  const exact = guesses.filter((g) => Math.abs(g.scale - 1) < 0.03);
  if (live.mode === 'screen' || exact.length === 0 || width === 0 || height === 0) {
    // l'échelle la plus cohérente avec la hauteur de l'image filmée
    return guesses
      .map((g, i) => ({ g, err: Math.abs(height / Math.max(1, live.origins[i].height) - g.scale) }))
      .sort((a, b) => a.err - b.err)[0]?.g ?? { x: 0, y: 0, scale: 1 };
  }
  try {
    const img = await loadImage(still);
    const stillGray = grayOf(img, img.naturalWidth, img.naturalHeight);
    const frameGray = grayOf(video, width, height);
    const found = bestOffset(stillGray, frameGray, exact);
    return { x: found.x, y: found.y, scale: 1 };
  } catch {
    return { ...exact[0], scale: 1 };
  }
}
