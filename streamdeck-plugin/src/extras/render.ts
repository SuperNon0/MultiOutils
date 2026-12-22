/**
 * Dessins des touches « Minuteur », « État d'un site » et « Dernière couleur ».
 * Fonctions pures (testées) : elles rendent une image data:image/svg+xml.
 */

export const LOOK = {
  background: '#16181c',
  accent: '#e8c547',
  text: '#f0ede6',
  muted: '#9aa0a6',
  live: '#4fc3a1',
  warn: '#f0a04b',
  danger: '#e85c47'
} as const;

const FONT = 'Segoe UI, Arial, sans-serif';

export function esc(value: string): string {
  return value.replace(/[<>&"'\u0000-\u001f]/g, (c) =>
    ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c] ?? ' '
  );
}

/** Coupe un texte trop long pour une touche (avec « … »). */
export function fit(value: string, max: number): string {
  const chars = Array.from(value.trim());
  return chars.length <= max ? chars.join('') : chars.slice(0, max - 1).join('').trimEnd() + '…';
}

function svg(inner: string, background: string = LOOK.background): string {
  const s =
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="144" height="144" viewBox="0 0 144 144">' +
    `<rect width="144" height="144" rx="20" fill="${background}"/>` +
    inner +
    '</svg>';
  return `data:image/svg+xml;charset=utf8,${encodeURIComponent(s)}`;
}

function text(x: number, y: number, size: number, value: string, fill: string, weight = 600, opacity = 1): string {
  return `<text x="${x}" y="${y}" text-anchor="middle" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${fill}"${opacity < 1 ? ` opacity="${opacity}"` : ''}>${esc(value)}</text>`;
}

// ── Minuteur ────────────────────────────────────────────────────────────

/** 65 s → « 1:05 », 3725 s → « 1:02:05 ». Arrondi à la seconde supérieure. */
export function clock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor(total / 60) % 60;
  const s = total % 60;
  return h
    ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${m}:${String(s).padStart(2, '0')}`;
}

export interface TimerView {
  state: 'idle' | 'running' | 'paused' | 'done';
  remainingMs: number;
  durationMs: number;
  name: string;
  /** Alternance du clignotement quand il a sonné. */
  flash: boolean;
}

export function timerImage(v: TimerView): string {
  if (v.state === 'done') {
    const bg = v.flash ? LOOK.accent : LOOK.background;
    const fg = v.flash ? '#16181c' : LOOK.accent;
    return svg(
      text(72, 70, 30, 'Fini', fg, 700) +
        text(72, 98, 14, 'Appuie : arrêter', fg, 500, 0.85) +
        (v.name ? text(72, 128, 17, fit(v.name, 13), fg, 600) : ''),
      bg
    );
  }
  // Anneau : la part qui reste.
  const r = 46;
  const c = 2 * Math.PI * r;
  const part = v.durationMs > 0 ? Math.min(1, Math.max(0, v.remainingMs / v.durationMs)) : 0;
  const color = v.state === 'running' ? LOOK.accent : v.state === 'paused' ? LOOK.muted : LOOK.accent;
  const ring =
    `<circle cx="72" cy="60" r="${r}" fill="none" stroke="#2a2d35" stroke-width="7"/>` +
    (part > 0
      ? `<circle cx="72" cy="60" r="${r}" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round" ` +
        `stroke-dasharray="${(c * part).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 72 60)"/>`
      : '');
  const label = clock(v.state === 'idle' ? v.durationMs : v.remainingMs);
  const size = label.length > 5 ? 21 : 29;
  const sub =
    v.state === 'paused' ? 'En pause' : v.state === 'idle' ? 'Prêt' : '';
  return svg(
    ring +
      text(72, 60 + size * 0.35, size, label, LOOK.text, 700) +
      (sub ? text(72, 84, 12, sub, LOOK.muted, 500) : '') +
      (v.name ? text(72, 136, 16, fit(v.name, 13), LOOK.text, 600, 0.95) : '')
  );
}

// ── État d'un site ──────────────────────────────────────────────────────

export interface SiteInfo {
  id: number;
  nom: string;
  etat: 'ok' | 'panne' | 'maintenance';
  version: string;
  nouvelleVersion: string;
  logo: string;
}

export type SiteView =
  | { kind: 'none' }
  | { kind: 'app' }
  | { kind: 'offline'; site?: SiteInfo }
  | { kind: 'login'; site?: SiteInfo }
  | { kind: 'missing' }
  | { kind: 'site'; site: SiteInfo };

/** Logo utilisable dans la touche : une image matricielle en data: seulement. */
export function rasterLogo(logo: string): string | null {
  return /^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(logo) && logo.length < 280_000 ? logo : null;
}

export function siteStatus(v: SiteView): { label: string; color: string } {
  switch (v.kind) {
    case 'site':
      return v.site.etat === 'panne'
        ? { label: 'En panne', color: LOOK.danger }
        : v.site.etat === 'maintenance'
          ? { label: 'Maintenance', color: LOOK.warn }
          : { label: 'En ligne', color: LOOK.live };
    case 'offline':
      return { label: 'Hors ligne', color: LOOK.muted };
    case 'login':
      return { label: 'À reconnecter', color: LOOK.warn };
    case 'app':
      return { label: 'Logiciel fermé', color: LOOK.muted };
    case 'missing':
      return { label: 'Site retiré', color: LOOK.muted };
    default:
      return { label: 'Choisir un site', color: LOOK.muted };
  }
}

export function hasUpdate(site: SiteInfo): boolean {
  return !!site.nouvelleVersion && site.nouvelleVersion !== site.version;
}

export function siteImage(v: SiteView): string {
  const { label, color } = siteStatus(v);
  const site = 'site' in v ? v.site : undefined;
  const name = site ? fit(site.nom, 12) : 'Site';
  const logo = site ? rasterLogo(site.logo) : null;
  const mark = logo
    ? `<image x="46" y="18" width="52" height="52" xlink:href="${logo}" href="${logo}" preserveAspectRatio="xMidYMid meet"/>`
    : `<circle cx="72" cy="44" r="26" fill="#2a2d35"/>` +
      text(72, 54, 28, Array.from(site?.nom.trim() || '?')[0].toUpperCase(), LOOK.text, 700);
  const dot = `<circle cx="112" cy="22" r="10" fill="${color}" stroke="${LOOK.background}" stroke-width="4"/>`;
  const update =
    site && hasUpdate(site)
      ? `<rect x="10" y="12" width="38" height="20" rx="10" fill="${LOOK.accent}"/>` + text(29, 27, 13, 'MAJ', '#16181c', 700)
      : '';
  return svg(
    mark + dot + update + text(72, 98, 19, name, LOOK.text, 700) + text(72, 124, 15, label, color, 600)
  );
}

// ── Dernière couleur ────────────────────────────────────────────────────

/** Texte lisible (noir ou blanc) sur une couleur #rrggbb. */
export function inkOn(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const lin = (v: number): number => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const l = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return l > 0.179 ? '#16181c' : '#ffffff';
}

export function colorImage(hex: string | null): string {
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) {
    // Pas encore de couleur : une pipette, appuyer en prend une.
    return svg(
      `<g fill="none" stroke="${LOOK.accent}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">` +
        '<path d="M84 34 l26 26"/><path d="M96 48 L54 90 l-14 4 4 -14 L86 38"/></g>' +
        `<circle cx="104" cy="40" r="13" fill="${LOOK.accent}"/>` +
        text(72, 128, 15, 'Aucune couleur', LOOK.muted, 600)
    );
  }
  const value = hex.toUpperCase();
  return svg(
    `<rect x="10" y="10" width="124" height="124" rx="16" fill="${value}"/>` +
      text(72, 82, 24, value, inkOn(hex), 700),
    LOOK.background
  );
}
