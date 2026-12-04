import type { Slot } from './layout';

export interface AudioLook {
  theme: 'light' | 'dark';
  accent: string;
  background: string;
  live: string;
}

export const AUDIO_DARK: AudioLook = { theme: 'dark', accent: '#a99bff', background: '#141b28', live: '#4fc0ad' };

function escape(value: string): string {
  return value.replace(/[<>&"'\u0000-\u001f]/g, (char) =>
    ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[char] ?? ' '));
}

export function validImage(value: unknown): value is string {
  return typeof value === 'string' && value.length < 140000 && /^data:image\/png;base64,[a-zA-Z0-9+/=]+$/.test(value);
}

function compact(value: string): string[] {
  const chars = Array.from(value);
  if (chars.length <= 14) return [value];
  const index = chars.slice(0, 15).lastIndexOf(' ');
  const split = index > 2 ? index : 14;
  return [
    chars.slice(0, split).join(''),
    chars.slice(split).join('').trim().length <= 14
      ? chars.slice(split).join('').trim() : chars.slice(split, split + 13).join('').trim() + '…'
  ];
}

/**
 * Contenu d'une icône de l'atelier (SVG 144×144 dessiné par MultiOutils),
 * sans la balise <svg> pour l'inclure dans la touche. null si invalide.
 */
export function designMarkup(dataUrl: unknown): string | null {
  if (typeof dataUrl !== 'string' || dataUrl.length > 400000) return null;
  const match = /^data:image\/svg\+xml;charset=utf-8,(.*)$/s.exec(dataUrl);
  if (!match) return null;
  let svg: string;
  try { svg = decodeURIComponent(match[1]); } catch { return null; }
  const open = /^<svg\b[^>]*viewBox="0 0 (\d+) \1"[^>]*>/.exec(svg);
  if (!open || !svg.endsWith('</svg>')) return null;
  const body = svg.slice(open[0].length, -'</svg>'.length);
  if (/<script|<foreignObject|\son[a-z]+\s*=/i.test(body)) return null;
  const scale = 144 / Number(open[1]);
  return scale === 1 ? body : '<g transform="scale(' + scale + ')">' + body + '</g>';
}

export function renderAudioSlot(slot: Slot, look: AudioLook, custom?: string, design?: string | null): string {
  if (slot.nav && design) {
    // icône de navigation choisie dans l'atelier : elle occupe toute la touche
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">' + design + '</svg>';
    return 'data:image/svg+xml;charset=utf8,' + encodeURIComponent(svg);
  }
  if (slot.nav && validImage(custom)) return custom;
  const foreground = look.theme === 'dark' ? '#f0ede6' : '#1b1d22';
  const accent = slot.muted ? (look.theme === 'dark' ? '#ff9882' : '#bf3f2c') : look.accent;
  const text = (x: number, y: number, size: number, value: string, fill = foreground): string =>
    '<text x="' + x + '" y="' + y + '" font-size="' + size + '" fill="' + fill + '">' + escape(value) + '</text>';
  let content = '';
  if (slot.gauge) {
    const volume = slot.volume ?? 0;
    const upper = slot.gauge === 'upper';
    const height = Math.round(volume * 2.4);
    const rail = upper ? 24 : -12;
    const top = (upper ? 264 : 120) - height;
    content = '<rect x="90" y="' + rail + '" width="18" height="132" rx="9" fill="' + foreground + '" opacity=".25"/>'
      + '<rect x="90" y="' + top + '" width="18" height="' + height + '" rx="8" fill="' + accent + '"/>'
      + text(48, 67, 40, upper ? '+' : '−', accent)
      + (upper ? text(48, 107, 20, volume + ' %') : '');
  } else if (slot.title) {
    const { nav, icon } = slot;
    // icône de l'atelier : 64 px en haut de la touche (contenu 144 réduit)
    if (design) content += '<g transform="translate(40 10) scale(' + (64 / 144).toFixed(4) + ')">' + design + '</g>';
    else if (validImage(icon)) content += '<image x="46" y="16" width="52" height="52" href="' + icon + '"/>';
    else content += text(72, 65, 40, nav === 'back' ? '↩' : nav === 'previous' ? '‹' : nav === 'next' ? '›' : icon || '♪', accent);
    if (slot.locked) content += text(122, 28, 14, '🔒');
    if (slot.muted) content += text(72, 84, 16, 'Muet', accent);
    if (slot.active) content += '<circle cx="125" cy="20" r="6" fill="' + look.live + '"/>';
    compact(slot.title).forEach((line, index) => { content += text(72, 107 + index * 21, 17, line); });
  }
  const background = slot.title || slot.gauge ? look.background : '#080a0d';
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 144" width="144" height="144">'
    + '<rect width="144" height="144" fill="' + background + '"/>'
    + '<g font-family="system-ui,Segoe UI,sans-serif" font-weight="600" text-anchor="middle"'
    + (slot.disabled ? ' opacity=".4"' : '') + '>'
    + content + '</g></svg>';
  return 'data:image/svg+xml;charset=utf8,' + encodeURIComponent(svg);
}
