/**
 * Préparation d'une image avant la lecture du texte (Tesseract).
 *
 * Le texte d'écran est petit, lissé (ClearType) et souvent clair sur fond foncé :
 * Tesseract, fait pour des pages scannées, s'y trompe. On lui donne donc une image
 * en gris, agrandie, avec un texte foncé sur fond clair. Aucun module externe :
 * l'image sort au format PGM, que Tesseract lit directement.
 */

export interface GrayImage {
  width: number;
  height: number;
  /** Un octet par point, 0 = noir. */
  data: Uint8Array;
}

/** Le texte d'écran est lu au mieux vers trois fois sa taille à 100 %. */
const TARGET_ZOOM = 3;
/** Au-delà, la lecture devient lente sans être meilleure (capture plein écran). */
const MAX_PIXELS = 8_000_000;

/** Ordre des couleurs dans les octets : `toBitmap()` d'Electron donne BGRA. */
export type PixelOrder = 'bgra' | 'rgba';

/** Gris (luminance) d'une image en 4 octets par point. */
export function toGray(pixels: Uint8Array, width: number, height: number, order: PixelOrder = 'bgra'): GrayImage {
  const n = width * height;
  const data = new Uint8Array(n);
  const [r, b] = order === 'bgra' ? [2, 0] : [0, 2];
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    data[i] = (pixels[o + r] * 77 + pixels[o + 1] * 150 + pixels[o + b] * 29) >> 8;
  }
  return { width, height, data };
}

/** Fond foncé (mode sombre, terminal) : on retourne l'image, Tesseract lit mieux le noir sur blanc. */
export function darkToLight(img: GrayImage): GrayImage {
  let sum = 0;
  for (let i = 0; i < img.data.length; i++) sum += img.data[i];
  if (sum / Math.max(1, img.data.length) >= 128) return img;
  const data = new Uint8Array(img.data.length);
  for (let i = 0; i < data.length; i++) data[i] = 255 - img.data[i];
  return { ...img, data };
}

/**
 * Agrandissement voulu. `scale` = points de l'image par point d'écran (1 à 100 %,
 * 1,5 à 150 %…) : un écran déjà agrandi par Windows demande moins de zoom.
 */
export function zoomFor(width: number, height: number, scale = 1): number {
  let zoom = Math.min(TARGET_ZOOM, Math.max(1, Math.round(TARGET_ZOOM / Math.max(scale, 0.5))));
  while (zoom > 1 && width * height * zoom * zoom > MAX_PIXELS) zoom--;
  return zoom;
}

/** Agrandissement bicubique (Catmull-Rom), net sur les lettres. */
export function enlarge(img: GrayImage, zoom: number): GrayImage {
  if (zoom <= 1) return img;
  const { width: w, height: h, data: src } = img;
  const W = Math.round(w * zoom);
  const H = Math.round(h * zoom);
  const weights = (t: number): [number, number, number, number] => {
    const t2 = t * t;
    const t3 = t2 * t;
    return [
      (-t3 + 2 * t2 - t) / 2,
      (3 * t3 - 5 * t2 + 2) / 2,
      (-3 * t3 + 4 * t2 + t) / 2,
      (t3 - t2) / 2
    ];
  };
  // passe horizontale puis verticale
  const mid = new Float32Array(W * h);
  for (let X = 0; X < W; X++) {
    const fx = (X + 0.5) / zoom - 0.5;
    const x0 = Math.floor(fx);
    const k = weights(fx - x0);
    const xs = [x0 - 1, x0, x0 + 1, x0 + 2].map((x) => Math.min(w - 1, Math.max(0, x)));
    for (let y = 0; y < h; y++) {
      const row = y * w;
      mid[y * W + X] = k[0] * src[row + xs[0]] + k[1] * src[row + xs[1]] + k[2] * src[row + xs[2]] + k[3] * src[row + xs[3]];
    }
  }
  const data = new Uint8Array(W * H);
  for (let Y = 0; Y < H; Y++) {
    const fy = (Y + 0.5) / zoom - 0.5;
    const y0 = Math.floor(fy);
    const k = weights(fy - y0);
    const ys = [y0 - 1, y0, y0 + 1, y0 + 2].map((y) => Math.min(h - 1, Math.max(0, y)) * W);
    for (let X = 0; X < W; X++) {
      const v = k[0] * mid[ys[0] + X] + k[1] * mid[ys[1] + X] + k[2] * mid[ys[2] + X] + k[3] * mid[ys[3] + X];
      data[Y * W + X] = v <= 0 ? 0 : v >= 255 ? 255 : Math.round(v);
    }
  }
  return { width: W, height: H, data };
}

/** Image en PGM (gris brut avec un petit en-tête), lu tel quel par Tesseract. */
export function toPgm(img: GrayImage): Buffer {
  const head = Buffer.from(`P5\n${img.width} ${img.height}\n255\n`, 'ascii');
  return Buffer.concat([head, Buffer.from(img.data.buffer, img.data.byteOffset, img.data.byteLength)]);
}

/** Toute la préparation : gris, fond clair, agrandie, prête pour Tesseract. */
export function prepareForOcr(
  pixels: Uint8Array,
  width: number,
  height: number,
  options: { scale?: number; order?: PixelOrder } = {}
): { image: GrayImage; zoom: number } {
  const zoom = zoomFor(width, height, options.scale);
  return { image: enlarge(darkToLight(toGray(pixels, width, height, options.order)), zoom), zoom };
}

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Point « encré » : nettement plus foncé que le fond clair (texte, bouton coloré). */
const INK = 160;

/**
 * Morceaux de l'image où il y a de l'encre mais où Tesseract n'a rien lu :
 * souvent un bouton coloré (texte blanc sur bleu) ou une ligne encadrée, que
 * l'analyse de la page écarte comme une image. Chaque morceau est relu à part.
 */
export function missedParts(img: GrayImage, read: Box[], zoom: number): Box[] {
  const { width: w, height: h, data } = img;
  const minText = 7 * zoom; // plus bas qu'une lettre : une bordure, pas du texte
  const covered = new Uint8Array(w * h);
  const pad = 2 * zoom;
  for (const b of read) {
    for (let y = Math.max(0, b.y0 - pad); y < Math.min(h, b.y1 + pad); y++) {
      covered.fill(1, y * w + Math.max(0, b.x0 - pad), y * w + Math.min(w, b.x1 + pad));
    }
  }
  const ink = (x: number, y: number): boolean => data[y * w + x] < INK && !covered[y * w + x];
  // bandes horizontales avec de l'encre non lue
  const rows: boolean[] = [];
  for (let y = 0; y < h; y++) {
    let n = 0;
    for (let x = 0; x < w && n < zoom; x++) if (ink(x, y)) n++;
    rows.push(n >= zoom);
  }
  const bands: [number, number][] = [];
  for (let y = 0; y < h; ) {
    if (!rows[y]) { y++; continue; }
    let end = y;
    while (end < h && (rows[end] || rows.slice(end, end + zoom * 2).some(Boolean))) end++;
    if (end - y >= minText) bands.push([y, end]);
    y = end;
  }
  // dans chaque bande, les morceaux séparés par un vide assez large
  const parts: Box[] = [];
  const gap = 12 * zoom;
  for (const [y0, y1] of bands) {
    let start = -1;
    let last = -gap - 1;
    const flush = (): void => {
      // assez large pour un mot : une icône carrée seule n'est pas relue
      if (start >= 0 && last + 1 - start >= Math.max(minText, 1.5 * (y1 - y0))) parts.push({ x0: start, y0, x1: last + 1, y1 });
      start = -1;
    };
    for (let x = 0; x < w; x++) {
      let has = false;
      for (let y = y0; y < y1 && !has; y++) has = ink(x, y);
      if (!has) continue;
      if (start >= 0 && x - last > gap) flush();
      if (start < 0) start = x;
      last = x;
    }
    flush();
  }
  return parts.slice(0, 12);
}

/** Copie d'un morceau, avec une marge, et fond clair s'il était foncé (bouton coloré). */
export function cropPart(img: GrayImage, box: Box, zoom: number): { image: GrayImage; x: number; y: number } {
  const m = 4 * zoom;
  const x0 = Math.max(0, box.x0 - m);
  const y0 = Math.max(0, box.y0 - m);
  const x1 = Math.min(img.width, box.x1 + m);
  const y1 = Math.min(img.height, box.y1 + m);
  const width = x1 - x0;
  const height = y1 - y0;
  const data = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) data.set(img.data.subarray((y0 + y) * img.width + x0, (y0 + y) * img.width + x1), y * width);
  return { image: darkToLight({ width, height, data }), x: x0, y: y0 };
}

// ---------------------------------------------------------------------------
// Remise en forme du texte lu

export interface OcrWord {
  text: string;
  confidence: number;
  bbox: Box;
}
export interface OcrLine {
  words: OcrWord[];
}
export interface OcrParagraph {
  lines: OcrLine[];
}

/** Ce que Tesseract lit dans une icône ou un interrupteur, en début ou fin de ligne. */
const ICON = /^[@©®°•●○◦■□▪¤¢§¶™]{1,2}$/u;

/**
 * Écarte les « mots » qui n'en sont pas : un ou deux signes lus avec peu de
 * confiance, ou un signe d'icône posé seul au bord d'une ligne.
 */
export function keepWord(word: OcrWord, index: number, line: OcrWord[]): boolean {
  const text = word.text.trim();
  if (!text) return false;
  if ([...text].length <= 2 && word.confidence < 30) return false;
  const edge = index === 0 || index === line.length - 1;
  return !(edge && ICON.test(text) && word.confidence < 97);
}

/** Mots gardés d'une ligne, et le cadre qui les entoure. */
function lineOf(words: OcrWord[], minConfidence = 0): { words: OcrWord[]; box: Box } | null {
  const kept = words.filter((w, i, all) => keepWord(w, i, all) && w.confidence >= minConfidence);
  if (!kept.length) return null;
  return {
    words: kept,
    box: {
      x0: Math.min(...kept.map((w) => w.bbox.x0)),
      y0: Math.min(...kept.map((w) => w.bbox.y0)),
      x1: Math.max(...kept.map((w) => w.bbox.x1)),
      y1: Math.max(...kept.map((w) => w.bbox.y1))
    }
  };
}

const sameRow = (a: Box, b: Box): boolean =>
  Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.5 * Math.min(a.y1 - a.y0, b.y1 - b.y0);

/** Un mot relu à part n'est gardé que s'il est lu avec assurance. */
const EXTRA_CONFIDENCE = 60;

/**
 * Texte final : une ligne par ligne lue, une ligne vide entre les paragraphes.
 * `extra` : lignes relues à part (boutons…), remises à leur place, de haut en bas.
 */
export function textFromParagraphs(paragraphs: OcrParagraph[], extra: OcrLine[] = []): string {
  type Row = { para: number; parts: { words: OcrWord[]; box: Box }[]; box: Box };
  const rows: Row[] = [];
  paragraphs.forEach((p, para) => {
    for (const l of p.lines) {
      const line = lineOf(l.words);
      if (line) rows.push({ para, parts: [line], box: line.box });
    }
  });
  const overlaps = (a: Box, b: Box): boolean => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
  const seen = rows.flatMap((r) => r.parts[0].words.map((w) => w.bbox));
  for (const l of extra) {
    // un morceau relu peut contenir des mots déjà lus : on ne les répète pas
    const line = lineOf(l.words.filter((w) => !seen.some((b) => overlaps(b, w.bbox))), EXTRA_CONFIDENCE);
    if (!line) continue;
    const row = rows.find((r) => sameRow(r.box, line.box));
    if (row) {
      row.parts.push(line);
      continue;
    }
    const at = rows.findIndex((r) => r.box.y0 > line.box.y0);
    const index = at < 0 ? rows.length : at;
    const para = rows[index - 1]?.para ?? rows[index]?.para ?? 0;
    rows.splice(index, 0, { para, parts: [line], box: line.box });
  }
  let text = '';
  rows.forEach((r, i) => {
    if (i > 0) text += r.para === rows[i - 1].para ? '\n' : '\n\n';
    text += r.parts
      .sort((a, b) => a.box.x0 - b.box.x0)
      .map((p) => p.words.map((w) => w.text.trim()).join(' '))
      .join(' ');
  });
  return text;
}
