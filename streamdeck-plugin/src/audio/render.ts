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

export function renderAudioSlot(slot: Slot, look: AudioLook, custom?: string): string {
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
    if (validImage(icon)) content += '<image x="46" y="16" width="52" height="52" href="' + icon + '"/>';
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
