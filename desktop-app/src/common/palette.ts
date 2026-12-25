/**
 * Palette d'une image : les couleurs qui la résument, de la plus présente à la
 * moins présente. Coupe médiane, puis les couleurs trop proches sont réunies.
 */
export const PALETTE_MIN = 5;
export const PALETTE_MAX = 8;
/** Plus grand côté de l'image réduite sur laquelle la palette est calculée. */
export const PALETTE_SIDE = 160;

type Point = { r: number; g: number; b: number; n: number };

/** Écart perçu entre deux couleurs (0 = identiques, environ 765 = noir et blanc). */
function distance(a: Point, b: Point): number {
  const mean = (a.r + b.r) / 2;
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt((2 + mean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - mean) / 256) * db * db);
}

const average = (points: Point[]): Point => {
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;
  for (const p of points) {
    r += p.r * p.n;
    g += p.g * p.n;
    b += p.b * p.n;
    n += p.n;
  }
  return n ? { r: r / n, g: g / n, b: b / n, n } : { r: 0, g: 0, b: 0, n: 0 };
};

/** Boîte à couper : la plus étendue, en tenant compte du nombre de points. */
function widest(box: Point[]): { axis: 'r' | 'g' | 'b'; score: number } {
  let axis: 'r' | 'g' | 'b' = 'r';
  let range = 0;
  let count = 0;
  for (const p of box) count += p.n;
  for (const k of ['r', 'g', 'b'] as const) {
    let min = 255;
    let max = 0;
    for (const p of box) {
      if (p[k] < min) min = p[k];
      if (p[k] > max) max = p[k];
    }
    if (max - min > range) {
      range = max - min;
      axis = k;
    }
  }
  // racine : une petite tache vive compte encore face à un grand fond
  return { axis, score: range * Math.sqrt(Math.sqrt(count)) };
}

const hex = (p: Point): string =>
  '#' + [p.r, p.g, p.b].map((v) => Math.min(255, Math.max(0, Math.round(v))).toString(16).padStart(2, '0')).join('');

/** `rgba` : points d'une image (4 octets chacun). Les points transparents sont ignorés. */
export function extractPalette(rgba: ArrayLike<number>, max = PALETTE_MAX, min = PALETTE_MIN): string[] {
  // couleurs regroupées (5 bits par composante), avec leur vraie moyenne
  const bins = new Map<number, Point>();
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    if (rgba[i + 3] < 128) continue;
    const key = ((rgba[i] >> 3) << 10) | ((rgba[i + 1] >> 3) << 5) | (rgba[i + 2] >> 3);
    const bin = bins.get(key);
    if (bin) {
      bin.r += rgba[i];
      bin.g += rgba[i + 1];
      bin.b += rgba[i + 2];
      bin.n += 1;
    } else bins.set(key, { r: rgba[i], g: rgba[i + 1], b: rgba[i + 2], n: 1 });
  }
  const points = [...bins.values()].map((p) => ({ r: p.r / p.n, g: p.g / p.n, b: p.b / p.n, n: p.n }));
  if (!points.length) return [];

  const boxes: Point[][] = [points];
  while (boxes.length < max * 2) {
    let best = -1;
    let score = 0;
    let axis: 'r' | 'g' | 'b' = 'r';
    boxes.forEach((box, i) => {
      if (box.length < 2) return;
      const w = widest(box);
      if (w.score > score) {
        score = w.score;
        axis = w.axis;
        best = i;
      }
    });
    if (best < 0) break;
    // coupe au plus grand saut autour de la moyenne : sépare mieux qu'au milieu des points
    const box = boxes[best];
    const middle = average(box)[axis];
    const low = box.filter((p) => p[axis] <= middle);
    const high = box.filter((p) => p[axis] > middle);
    if (!low.length || !high.length) break;
    boxes.splice(best, 1, low, high);
  }

  const colors = boxes.map(average);
  // réunit les deux plus proches tant qu'il y en a trop, ou qu'elles se confondent
  for (;;) {
    let a = 0;
    let b = 0;
    let near = Infinity;
    for (let i = 0; i < colors.length; i++) {
      for (let j = i + 1; j < colors.length; j++) {
        const d = distance(colors[i], colors[j]);
        if (d < near) {
          near = d;
          a = i;
          b = j;
        }
      }
    }
    const tooMany = colors.length > max;
    const alike = near < 12 || (near < 60 && colors.length > min);
    if (colors.length < 2 || (!tooMany && !alike)) break;
    const kept = colors[a].n >= colors[b].n ? colors[a] : colors[b];
    colors[a] = near < 30 ? average([colors[a], colors[b]]) : { ...kept, n: colors[a].n + colors[b].n };
    colors.splice(b, 1);
  }
  return colors.sort((x, y) => y.n - x.n).map(hex);
}
