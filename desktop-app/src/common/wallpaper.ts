/**
 * Fonds d'écran animés : modèles, valeurs par défaut et calculs sans Electron
 * (testés par vitest). Le dessin vit dans le renderer
 * (modules/wallpaper/engine.ts), la pose derrière les icônes dans le main
 * (modules/wallpaper/win32.ts).
 */

/** Dessins proposés, tous faits de couleurs qui bougent lentement. */
export const FOND_STYLES = ['flou', 'vagues', 'aurore', 'halos'] as const;
export type FondStyle = (typeof FOND_STYLES)[number];

/** Images par seconde proposées. 24 suffit pour un mouvement lent. */
export const FOND_FLUIDITES = [15, 24, 30] as const;
export type FondFluidite = (typeof FOND_FLUIDITES)[number];

export const FOND_COULEURS_MIN = 2;
export const FOND_COULEURS_MAX = 5;

export interface Fond {
  id: string;
  nom: string;
  style: FondStyle;
  /** 2 à 5 couleurs #RRGGBB, de la plus sombre à la plus claire de préférence. */
  couleurs: string[];
  /** 0,25 (très lent) à 2 (vif). */
  vitesse: number;
  /** 40 à 100 % : plus bas, le fond est plus sombre et les icônes plus lisibles. */
  luminosite: number;
  /** Fin grain par-dessus : cache les marches entre deux couleurs proches (éteint par défaut : un calque de plus à afficher). */
  grain: boolean;
}

export interface FondsReglages {
  /** Fond animé allumé. */
  actif: boolean;
  fonds: Fond[];
  /** Fond posé sur tous les écrans. */
  parDefaut: string;
  /** Écran (identifiant Electron) → fond choisi pour lui, ou AUCUN. */
  ecrans: Record<string, string>;
  fluidite: FondFluidite;
  /** Arrête l'animation d'un écran recouvert par une fenêtre agrandie ou un jeu. */
  pauseFenetre: boolean;
  /** Arrête l'animation quand le PC portable passe sur batterie. */
  pauseBatterie: boolean;
}

/** Valeur de `ecrans[…]` : cet écran garde le fond de Windows. */
export const AUCUN = 'aucun';

/** Pourquoi l'animation d'un écran est arrêtée. */
export type FondPause = 'fenetre' | 'batterie' | 'verrou' | null;

export interface FondsEtat {
  /** Peut-on poser un fond derrière les icônes ? (Windows seulement) */
  possible: boolean;
  /** Message d'erreur de la dernière pose ratée. */
  erreur: string | null;
  ecrans: Array<{
    id: string;
    nom: string;
    largeur: number;
    hauteur: number;
    principal: boolean;
    /** Fond réellement affiché (null : fond de Windows). */
    fond: string | null;
    pause: FondPause;
  }>;
}

/** Ce que la fenêtre d'un écran doit dessiner. */
export interface FondRendu {
  fond: Fond | null;
  fps: FondFluidite;
  pause: boolean;
  /** Décalage pour que deux écrans ne montrent pas exactement le même dessin. */
  graine: number;
}

/** Fonds livrés avec le logiciel (sans vert, sobres). */
export const FONDS_DE_BASE: Fond[] = [
  {
    id: 'f_nuit',
    nom: 'Nuit lavande',
    style: 'flou',
    couleurs: ['#120F24', '#2A2152', '#5B4BA8', '#A99BFF'],
    vitesse: 1,
    luminosite: 80,
    grain: false
  },
  {
    id: 'f_braise',
    nom: 'Braise',
    style: 'vagues',
    couleurs: ['#1A0E14', '#4A1D2C', '#9E3B45', '#F08A6C'],
    vitesse: 1,
    luminosite: 80,
    grain: false
  },
  {
    id: 'f_ocean',
    nom: 'Océan',
    style: 'aurore',
    couleurs: ['#07111F', '#0F2A4A', '#1F5F99', '#6FB3F2'],
    vitesse: 1,
    luminosite: 80,
    grain: false
  },
  {
    id: 'f_ardoise',
    nom: 'Ardoise',
    style: 'halos',
    couleurs: ['#101217', '#1F242E', '#3A4252', '#8A93A6'],
    vitesse: 1,
    luminosite: 85,
    grain: false
  },
  {
    id: 'f_aube',
    nom: 'Aube',
    style: 'flou',
    couleurs: ['#1E1430', '#6B2F5E', '#C0566B', '#F2A65A'],
    vitesse: 1,
    luminosite: 75,
    grain: false
  }
];

export function defaultFondsReglages(): FondsReglages {
  return {
    actif: false,
    fonds: FONDS_DE_BASE.map((f) => ({ ...f, couleurs: [...f.couleurs] })),
    parDefaut: FONDS_DE_BASE[0].id,
    ecrans: {},
    fluidite: 24,
    pauseFenetre: true,
    pauseBatterie: true
  };
}

const HEX = /^#[0-9a-f]{6}$/i;
const clamp = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n));
const num = (v: unknown, def: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : def);

export function normalizeFond(value: unknown, fallbackId = 'f_1'): Fond | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  const couleurs = Array.isArray(v.couleurs)
    ? v.couleurs.filter((c): c is string => typeof c === 'string' && HEX.test(c)).map((c) => c.toUpperCase())
    : [];
  if (couleurs.length < FOND_COULEURS_MIN) return null;
  const id = typeof v.id === 'string' && /^[\w-]{1,40}$/.test(v.id) ? v.id : fallbackId;
  const nom = typeof v.nom === 'string' && v.nom.trim() ? v.nom.trim().slice(0, 40) : 'Fond';
  return {
    id,
    nom,
    style: FOND_STYLES.includes(v.style as FondStyle) ? (v.style as FondStyle) : 'flou',
    couleurs: couleurs.slice(0, FOND_COULEURS_MAX),
    vitesse: Math.round(clamp(num(v.vitesse, 1), 0.25, 2) * 100) / 100,
    luminosite: Math.round(clamp(num(v.luminosite, 80), 40, 100)),
    grain: v.grain === true
  };
}

/** Valide des réglages lus en base : rien d'inconnu ne passe, au moins un fond. */
export function normalizeFondsReglages(value: unknown): FondsReglages {
  const def = defaultFondsReglages();
  if (!value || typeof value !== 'object') return def;
  const v = value as Record<string, unknown>;
  const vus = new Set<string>();
  const fonds: Fond[] = [];
  if (Array.isArray(v.fonds)) {
    for (const [i, raw] of v.fonds.entries()) {
      const f = normalizeFond(raw, `f_${i + 1}`);
      if (!f || vus.has(f.id)) continue;
      vus.add(f.id);
      fonds.push(f);
      if (fonds.length >= 60) break;
    }
  }
  const liste = fonds.length ? fonds : def.fonds;
  const ids = new Set(liste.map((f) => f.id));
  const parDefaut = typeof v.parDefaut === 'string' && ids.has(v.parDefaut) ? v.parDefaut : liste[0].id;
  const ecrans: Record<string, string> = {};
  if (v.ecrans && typeof v.ecrans === 'object') {
    for (const [k, val] of Object.entries(v.ecrans as Record<string, unknown>)) {
      if (typeof val === 'string' && (val === AUCUN || ids.has(val)) && /^[\w-]{1,40}$/.test(k)) ecrans[k] = val;
    }
  }
  return {
    actif: v.actif === true,
    fonds: liste,
    parDefaut,
    ecrans,
    fluidite: FOND_FLUIDITES.includes(v.fluidite as FondFluidite) ? (v.fluidite as FondFluidite) : def.fluidite,
    pauseFenetre: v.pauseFenetre !== false,
    pauseBatterie: v.pauseBatterie !== false
  };
}

/** Fond d'un écran : le sien, sinon celui de tous les écrans ; null = aucun. */
export function fondPourEcran(r: FondsReglages, ecranId: string): Fond | null {
  const choix = r.ecrans[ecranId] ?? r.parDefaut;
  if (choix === AUCUN) return null;
  return r.fonds.find((f) => f.id === choix) ?? r.fonds.find((f) => f.id === r.parDefaut) ?? r.fonds[0] ?? null;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Écrans recouverts : un écran est caché quand une seule fenêtre en couvre au
 * moins `seuil` (une fenêtre agrandie ou un jeu en plein écran). Les fenêtres
 * côte à côte ne comptent pas : le fond reste visible entre elles.
 */
export function ecransRecouverts(ecrans: Rect[], fenetres: Rect[], seuil = 0.9): boolean[] {
  return ecrans.map((e) => {
    const aire = e.width * e.height;
    if (aire <= 0) return false;
    return fenetres.some((f) => {
      const w = Math.min(e.x + e.width, f.x + f.width) - Math.max(e.x, f.x);
      const h = Math.min(e.y + e.height, f.y + f.height) - Math.max(e.y, f.y);
      return w > 0 && h > 0 && (w * h) / aire >= seuil;
    });
  });
}

/**
 * Taille de dessin d'un écran : le dessin est fait en petit puis agrandi par
 * la carte graphique (les dégradés n'ont pas de détail fin, rien ne se voit).
 * `cote` = longueur du plus grand côté dessiné, quelle que soit la résolution.
 */
export function tailleDeDessin(largeur: number, hauteur: number, cote = 640): { w: number; h: number } {
  const grand = Math.max(1, largeur, hauteur);
  const k = Math.min(1, cote / grand);
  return { w: Math.max(1, Math.round(largeur * k)), h: Math.max(1, Math.round(hauteur * k)) };
}

const hex2 = (n: number): string => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, '0');
export const rgbHex = (r: number, g: number, b: number): string => `#${hex2(r)}${hex2(g)}${hex2(b)}`.toUpperCase();

/** Clarté perçue (0 à 1) d'une couleur #RRGGBB. */
export function clarte(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
}

/**
 * Couleurs principales d'une image (pixels RGBA ou BGRA) : k-moyennes simples,
 * départ déterministe. Rendues de la plus sombre à la plus claire.
 */
export function couleursPrincipales(
  pixels: Uint8Array | Uint8ClampedArray,
  k = 4,
  ordre: 'rgba' | 'bgra' = 'rgba'
): string[] {
  const n = Math.floor(pixels.length / 4);
  if (n === 0) return [];
  const r0 = ordre === 'rgba' ? 0 : 2;
  const b0 = ordre === 'rgba' ? 2 : 0;
  const pts: Array<[number, number, number]> = [];
  for (let i = 0; i < n; i++) {
    const a = pixels[i * 4 + 3];
    if (a < 128) continue;
    pts.push([pixels[i * 4 + r0], pixels[i * 4 + 1], pixels[i * 4 + b0]]);
  }
  if (!pts.length) return [];
  // Départ : points répartis selon la clarté (même image → mêmes couleurs).
  const tri = [...pts].sort((a, b) => a[0] * 0.3 + a[1] * 0.59 + a[2] * 0.11 - (b[0] * 0.3 + b[1] * 0.59 + b[2] * 0.11));
  const kk = Math.max(1, Math.min(k, pts.length));
  let centres = Array.from({ length: kk }, (_, i) => [...tri[Math.floor(((i + 0.5) / kk) * tri.length)]] as [number, number, number]);
  const tailles = new Array<number>(kk).fill(0);
  for (let iter = 0; iter < 12; iter++) {
    const somme = centres.map(() => [0, 0, 0]);
    tailles.fill(0);
    for (const p of pts) {
      let best = 0;
      let bd = Infinity;
      for (let c = 0; c < kk; c++) {
        const d = (p[0] - centres[c][0]) ** 2 + (p[1] - centres[c][1]) ** 2 + (p[2] - centres[c][2]) ** 2;
        if (d < bd) {
          bd = d;
          best = c;
        }
      }
      somme[best][0] += p[0];
      somme[best][1] += p[1];
      somme[best][2] += p[2];
      tailles[best]++;
    }
    centres = centres.map((c, i) => (tailles[i] ? [somme[i][0] / tailles[i], somme[i][1] / tailles[i], somme[i][2] / tailles[i]] : c));
  }
  const vus = new Set<string>();
  return centres
    .filter((_, i) => tailles[i] > 0)
    .map((c) => rgbHex(c[0], c[1], c[2]))
    .filter((h) => (vus.has(h) ? false : (vus.add(h), true)))
    .sort((a, b) => clarte(a) - clarte(b));
}

/** Couleur #RRGGBB → composantes linéaires (0 à 1), pour mélanger sans gris sale. */
export function lineaire(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number): number => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return [f((n >> 16) & 255), f((n >> 8) & 255), f(n & 255)];
}
