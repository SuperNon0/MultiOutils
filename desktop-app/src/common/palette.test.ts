import { describe, expect, it } from 'vitest';
import { extractPalette } from './palette';

/** Image faite de bandes unies : [couleur, nombre de points]. */
function image(bands: Array<[string, number]>, alpha = 255): Uint8ClampedArray {
  const out: number[] = [];
  for (const [hex, n] of bands) {
    const v = parseInt(hex.slice(1), 16);
    for (let i = 0; i < n; i++) out.push((v >> 16) & 255, (v >> 8) & 255, v & 255, alpha);
  }
  return new Uint8ClampedArray(out);
}

describe('palette d’une image', () => {
  it('retrouve les couleurs franches, de la plus présente à la moins présente', () => {
    const bands: Array<[string, number]> = [
      ['#101018', 900],
      ['#f4f1ea', 500],
      ['#d0402f', 200],
      ['#2f6fd0', 120],
      ['#e8b23a', 60]
    ];
    expect(extractPalette(image(bands))).toEqual(bands.map(([hex]) => hex));
  });

  it('ne dépasse jamais huit couleurs, sans doublon', () => {
    const rgba: number[] = [];
    for (let r = 0; r < 256; r += 15) for (let g = 0; g < 256; g += 15) for (let b = 0; b < 256; b += 51) rgba.push(r, g, b, 255);
    const list = extractPalette(rgba);
    expect(list.length).toBeGreaterThanOrEqual(5);
    expect(list.length).toBeLessThanOrEqual(8);
    expect(new Set(list).size).toBe(list.length);
  });

  it('une image unie donne une couleur, une image vide ou transparente aucune', () => {
    expect(extractPalette(image([['#336699', 50]]))).toEqual(['#336699']);
    expect(extractPalette(image([['#336699', 50]], 0))).toEqual([]);
    expect(extractPalette([])).toEqual([]);
  });

  it('garde un petit détail vif sur un grand fond', () => {
    const list = extractPalette(image([['#ffffff', 5000], ['#fafafa', 3000], ['#e01030', 40]]));
    expect(list).toContain('#e01030');
  });
});
