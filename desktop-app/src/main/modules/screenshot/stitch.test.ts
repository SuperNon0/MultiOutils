import { describe, expect, it } from 'vitest';
import { findOffset, rowHashes, Stitcher, type Frame } from './stitch';

const W = 120;

/** Une « page » haute : chaque ligne a un motif propre (texte simulé), avec des
 *  lignes blanches entre les paragraphes. */
function page(height: number): Uint8Array {
  const data = new Uint8Array(W * height * 4).fill(255);
  for (let y = 0; y < height; y++) {
    if (y % 9 === 0) continue; // ligne blanche
    for (let x = 10; x < 90; x++) {
      if ((x * 7 + y * 13) % 11 < 4 || (x + y) % 17 === 0) {
        const i = (y * W + x) * 4;
        data[i] = (y * 31) & 255;
        data[i + 1] = (x * 3 + y) & 255;
        data[i + 2] = 40;
      }
    }
  }
  return data;
}

/** Vue de la zone : `h` lignes de la page à partir de `scroll`, avec un
 *  en-tête et un pied fixes, et une barre de défilement à droite. */
function view(src: Uint8Array, scroll: number, h: number, header = 0, footer = 0): Frame {
  const data = new Uint8Array(W * h * 4);
  for (let y = 0; y < h; y++) {
    const row = data.subarray(y * W * 4, (y + 1) * W * 4);
    if (y < header || y >= h - footer) {
      row.fill(y < header ? 90 : 60);
    } else {
      row.set(src.subarray((scroll + y) * W * 4, (scroll + y + 1) * W * 4));
    }
    // barre de défilement : change selon la position
    for (let x = W - 8; x < W; x++) row[x * 4] = (scroll * 5 + y) & 255;
  }
  return { data, width: W, height: h };
}

describe('collage d’une page qui défile', () => {
  it('trouve le décalage entre deux vues', () => {
    const src = page(400);
    const a = rowHashes(view(src, 0, 100));
    const b = rowHashes(view(src, 37, 100));
    expect(findOffset(a, b)).toBe(37);
    expect(findOffset(a, a)).toBe(0);
  });

  it('recolle la page entière, sans la barre de défilement', () => {
    const src = page(300);
    const st = new Stitcher(view(src, 0, 100));
    for (const s of [40, 85, 140, 200]) expect(st.add(view(src, s, 100))).toEqual({ kind: 'added', moved: expect.any(Number) });
    expect(st.add(view(src, 200, 100))).toEqual({ kind: 'same' });
    const out = st.result();
    expect(out.height).toBe(300);
    // Le contenu (hors barre) est celui de la page
    for (const y of [0, 77, 150, 299]) {
      expect(out.data[(y * W + 50) * 4]).toBe(src[(y * W + 50) * 4]);
    }
  });

  it('garde un en-tête et un pied fixes une seule fois', () => {
    const src = page(260);
    const st = new Stitcher(view(src, 0, 100, 12, 10));
    st.add(view(src, 30, 100, 12, 10));
    st.add(view(src, 70, 100, 12, 10));
    const out = st.result();
    // en-tête 12 + contenu de 0 à 70+78 + pied 10
    expect(out.height).toBe(12 + 70 + 78 + 10);
    expect(out.data[(0 * W + 50) * 4]).toBe(90);
    expect(out.data[((out.height - 1) * W + 50) * 4]).toBe(60);
    const y = 12 + 100; // ligne 100 de la page
    expect(out.data[(y * W + 50) * 4]).toBe(src[((100 + 12) * W + 50) * 4]);
  });

  it('s’arrête si l’image ne se raccorde plus', () => {
    const st = new Stitcher(view(page(300), 0, 100));
    const other = view(page(300).map((v) => 255 - v), 0, 100);
    expect(st.add(other)).toEqual({ kind: 'lost' });
  });
});
