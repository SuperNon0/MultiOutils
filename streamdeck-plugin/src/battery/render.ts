/**
 * Dessin de la touche « Batterie » (casque, souris Logitech) : une batterie
 * qui se remplit du rouge au vert selon le niveau, un éclair quand elle
 * charge (la jauge monte alors en boucle), le pourcentage, le nom, et le
 * fond de la couleur choisie. Fonctions pures (testées) : elles rendent une
 * image data:image/svg+xml.
 */
import { esc, fit } from '../extras/render';

const FONT = 'Segoe UI, Arial, sans-serif';
export const BATTERY_BG = '#16181c';
/** Étapes de l'animation de charge (la jauge monte jusqu'à plein, puis repart). */
export const CHARGE_FRAMES = 5;

/** Couleurs choisies : écriture et contour (absentes = selon le fond). */
interface Colors {
  background: string;
  ink?: string;
  outline?: string;
}

export type BatteryView =
  | ({ kind: 'none' } & Colors)
  | ({ kind: 'app' } & Colors)
  | ({ kind: 'off'; name: string } & Colors)
  | ({
      kind: 'level';
      name: string;
      level: number;
      charging: boolean;
      showPercent: boolean;
      /** Étape de l'animation de charge (0 = niveau réel). */
      frame: number;
    } & Colors);

/** « #abc » ou « #aabbcc » → « #aabbcc », sinon la couleur par défaut. */
export function cleanHex(v: unknown, d = BATTERY_BG): string {
  if (typeof v !== 'string') return d;
  const s = v.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(s)) return s;
  if (/^#[0-9a-f]{3}$/.test(s)) return '#' + [...s.slice(1)].map((c) => c + c).join('');
  return d;
}

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Texte sombre sur un fond clair, clair sur un fond sombre. */
export function inkFor(background: string): string {
  const [r, g, b] = rgb(cleanHex(background)).map((c) => {
    const x = c / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.35 ? '#16181c' : '#f4f1ea';
}

/** 0 % rouge → 50 % orange-jaune → 100 % vert (en hexadécimal, lu partout). */
export function levelColor(level: number): string {
  const h = (Math.min(100, Math.max(0, level)) * 1.2) / 360;
  const s = 0.78;
  const l = 0.5;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = (t: number): number => {
    let x = t;
    if (x < 0) x += 1;
    if (x > 1) x -= 1;
    if (x < 1 / 6) return p + (q - p) * 6 * x;
    if (x < 1 / 2) return q;
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
    return p;
  };
  return '#' + [f(h + 1 / 3), f(h), f(h - 1 / 3)].map((c) => Math.round(c * 255).toString(16).padStart(2, '0')).join('');
}

/** Niveau affiché par la jauge : le vrai, ou une étape de la montée en charge. */
export function shownLevel(level: number, charging: boolean, frame: number): number {
  if (!charging || frame <= 0) return level;
  const step = Math.min(CHARGE_FRAMES - 1, frame);
  return Math.round(level + ((100 - level) * step) / (CHARGE_FRAMES - 1));
}

function text(x: number, y: number, size: number, value: string, fill: string, weight = 600, opacity = 1): string {
  return `<text x="${x}" y="${y}" text-anchor="middle" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${fill}"${opacity < 1 ? ` opacity="${opacity}"` : ''}>${esc(value)}</text>`;
}

function svg(inner: string, background: string): string {
  const s =
    '<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144">' +
    `<rect width="144" height="144" rx="20" fill="${cleanHex(background)}"/>` +
    inner +
    '</svg>';
  return `data:image/svg+xml;charset=utf8,${encodeURIComponent(s)}`;
}

/** Corps de la batterie (contour + borne), centré, décalé si le nom est absent. */
function body(outline: string, y: number): string {
  return (
    `<rect x="24" y="${y}" width="88" height="48" rx="11" fill="none" stroke="${outline}" stroke-width="5"/>` +
    `<rect x="115" y="${y + 15}" width="8" height="18" rx="3" fill="${outline}"/>`
  );
}

const BOLT = 'M76 -22 L58 3 L70 3 L65 24 L85 -5 L73 -5 L79 -22 Z';

export function batteryImage(v: BatteryView): string {
  const ink = v.ink ?? inkFor(v.background);
  const line = v.outline ?? ink;
  if (v.kind === 'none') {
    return svg(body(line, 38) + text(72, 116, 17, 'Choisir', ink, 600) + text(72, 134, 13, 'un appareil', ink, 500, 0.75), v.background);
  }
  if (v.kind === 'app') {
    return svg(body(line, 38) + text(72, 70, 26, '?', ink, 700, 0.8) + text(72, 116, 15, 'G HUB', ink, 700) + text(72, 134, 12, 'ne répond pas', ink, 500, 0.75), v.background);
  }
  const hasName = v.name.length > 0;
  const percentShown = v.kind === 'level' ? v.showPercent : true;
  const top = hasName ? (percentShown ? 36 : 56) : percentShown ? 28 : 48;
  const name = hasName ? text(72, percentShown ? 24 : 40, 17, fit(v.name, 12), ink, 600, 0.95) : '';
  if (v.kind === 'off') {
    return svg(name + body(line, top) + text(72, top + 33, 24, '—', ink, 700, 0.55) + text(72, top + 80, 16, 'Éteint', ink, 600, 0.8), v.background);
  }
  const shown = shownLevel(v.level, v.charging, v.frame);
  const color = levelColor(shown);
  const w = Math.max(shown > 0 ? 6 : 0, Math.round((74 * shown) / 100));
  const low = !v.charging && v.level <= 10;
  const outline = low ? levelColor(0) : line;
  const fill = w > 0 ? `<rect x="31" y="${top + 7}" width="${w}" height="34" rx="6" fill="${color}"/>` : '';
  const bolt = v.charging
    ? `<path d="${BOLT}" transform="translate(-4 ${top + 24})" fill="#ffffff" stroke="#16181c" stroke-width="3" stroke-linejoin="round"/>`
    : '';
  const percent = v.showPercent ? text(72, top + 86, 30, `${v.level} %`, ink, 700) : '';
  return svg(name + body(outline, top) + fill + bolt + percent, v.background);
}
