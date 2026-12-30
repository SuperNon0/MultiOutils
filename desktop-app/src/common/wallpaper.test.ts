import { describe, expect, it } from 'vitest';
import {
  AUCUN,
  FONDS_DE_BASE,
  clarte,
  couleursPrincipales,
  defaultFondsReglages,
  ecransRecouverts,
  fondPourEcran,
  normalizeFondsReglages,
  tailleDeDessin
} from './wallpaper';

describe('fonds animés : réglages', () => {
  it('donne des réglages par défaut éteints, avec les fonds de base', () => {
    const r = normalizeFondsReglages(undefined);
    expect(r.actif).toBe(false);
    expect(r.fonds.map((f) => f.id)).toEqual(FONDS_DE_BASE.map((f) => f.id));
    expect(r.fluidite).toBe(24);
    expect(r.pauseFenetre).toBe(true);
  });

  it('écarte les valeurs inconnues et borne les nombres', () => {
    const r = normalizeFondsReglages({
      actif: true,
      fluidite: 144,
      fonds: [
        { id: 'a', nom: '  Mon fond  ', style: 'inconnu', couleurs: ['#000000', 'rouge', '#ffffff'], vitesse: 9, luminosite: 2 },
        { id: 'a', nom: 'doublon', couleurs: ['#000000', '#111111'] },
        { id: 'b', couleurs: ['#000000'] }
      ],
      parDefaut: 'zzz',
      ecrans: { '123': 'a', '456': AUCUN, '789': 'disparu' }
    });
    expect(r.actif).toBe(true);
    expect(r.fluidite).toBe(24);
    expect(r.fonds).toHaveLength(1);
    expect(r.fonds[0]).toMatchObject({ nom: 'Mon fond', style: 'flou', couleurs: ['#000000', '#FFFFFF'], vitesse: 2, luminosite: 40 });
    expect(r.parDefaut).toBe('a');
    expect(r.ecrans).toEqual({ '123': 'a', '456': AUCUN });
  });

  it('choisit le fond de chaque écran', () => {
    const r = defaultFondsReglages();
    r.ecrans = { '2': AUCUN, '3': FONDS_DE_BASE[1].id };
    expect(fondPourEcran(r, '1')?.id).toBe(r.parDefaut);
    expect(fondPourEcran(r, '2')).toBeNull();
    expect(fondPourEcran(r, '3')?.id).toBe(FONDS_DE_BASE[1].id);
  });

  it("n'a pas de vert dans les fonds de base", () => {
    for (const f of FONDS_DE_BASE) {
      for (const c of f.couleurs) {
        const n = parseInt(c.slice(1), 16);
        const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
        expect(g > r + 20 && g > b + 20, `${f.nom} ${c}`).toBe(false);
      }
    }
  });
});

describe('fonds animés : écrans recouverts', () => {
  const ecrans = [
    { x: 0, y: 0, width: 1920, height: 1080 },
    { x: 1920, y: 0, width: 1920, height: 1080 },
    { x: -2560, y: -200, width: 2560, height: 1440 }
  ];

  it('voit une fenêtre agrandie (débord compris) et un jeu en plein écran', () => {
    const fenetres = [
      { x: -8, y: -8, width: 1936, height: 1048 }, // agrandie, barre des tâches visible
      { x: -2560, y: -200, width: 2560, height: 1440 } // plein écran
    ];
    expect(ecransRecouverts(ecrans, fenetres)).toEqual([true, false, true]);
  });

  it('ignore les petites fenêtres et celles posées côte à côte', () => {
    const fenetres = [
      { x: 1920, y: 0, width: 960, height: 1040 },
      { x: 2880, y: 0, width: 960, height: 1040 },
      { x: 200, y: 200, width: 800, height: 600 }
    ];
    expect(ecransRecouverts(ecrans, fenetres)).toEqual([false, false, false]);
  });
});

describe('fonds animés : calculs', () => {
  it('dessine en petit quelle que soit la résolution', () => {
    expect(tailleDeDessin(1920, 1080)).toEqual({ w: 640, h: 360 });
    expect(tailleDeDessin(3840, 2160)).toEqual({ w: 640, h: 360 });
    expect(tailleDeDessin(2560, 1080)).toEqual({ w: 640, h: 270 });
    expect(tailleDeDessin(300, 200)).toEqual({ w: 300, h: 200 });
  });

  it("trouve les couleurs principales d'une image, de la plus sombre à la plus claire", () => {
    const px: number[] = [];
    const add = (r: number, g: number, b: number, n: number): void => {
      for (let i = 0; i < n; i++) px.push(r, g, b, 255);
    };
    add(250, 120, 80, 50);
    add(10, 10, 40, 100);
    add(90, 60, 200, 60);
    add(0, 0, 0, 0);
    const c = couleursPrincipales(new Uint8Array(px), 3);
    expect(c).toEqual(['#0A0A28', '#5A3CC8', '#FA7850']);
    expect(clarte(c[0])).toBeLessThan(clarte(c[2]));
    // Même image en BGRA (nativeImage.toBitmap sous Windows).
    const bgra = new Uint8Array(px);
    for (let i = 0; i < bgra.length; i += 4) [bgra[i], bgra[i + 2]] = [bgra[i + 2], bgra[i]];
    expect(couleursPrincipales(bgra, 3, 'bgra')).toEqual(c);
  });
});
