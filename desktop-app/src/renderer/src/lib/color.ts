/** Conversions couleur pour la pipette (HEX / RGB / HSL). */

export function toHex(r: number, g: number, b: number): string {
  const h = (v: number): string => v.toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

export function toRgb(r: number, g: number, b: number): string {
  return `rgb(${r}, ${g}, ${b})`;
}

export function toHsl(r: number, g: number, b: number): string {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
    else if (max === gn) h = ((bn - rn) / d + 2) / 6;
    else h = ((rn - gn) / d + 4) / 6;
  }
  return `hsl(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;
}

export function formatColor(
  r: number,
  g: number,
  b: number,
  format: 'hex' | 'rgb' | 'hsl'
): string {
  if (format === 'rgb') return toRgb(r, g, b);
  if (format === 'hsl') return toHsl(r, g, b);
  return toHex(r, g, b);
}

/**
 * Noir ou blanc selon la meilleure lisibilité par-dessus la couleur donnée
 * (luminance perçue, Rec. 709). Sert à dessiner l'icône pipette « remplie »
 * de la dernière couleur prélevée.
 */
export function readableText(r: number, g: number, b: number): string {
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return luminance > 0.55 ? '#000000' : '#ffffff';
}

/** Points bruts d'une capture (bleu, vert, rouge, alpha) → ordre attendu par un canvas. */
export function bgraToRgba(pixels: Uint8Array): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(pixels.length);
  for (let i = 0; i < pixels.length; i += 4) {
    out[i] = pixels[i + 2];
    out[i + 1] = pixels[i + 1];
    out[i + 2] = pixels[i];
    out[i + 3] = 255;
  }
  return out;
}
