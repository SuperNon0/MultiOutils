import { describe, expect, it } from 'vitest';
import { SERIES_MAX, SERIES_RAINBOW, buildSeries, defaultDesign, sanitizeDesign, seriesName, styleLook, type SymbolRef } from './icons';

const look = styleLook(defaultDesign({ fg: '#ffffff', bg: '#007aff', shape: 'rounded', shadow: 'soft', scale: 0.6 }));
const ph = (name: string, weight = 'regular'): SymbolRef => ({ lib: 'phosphor', name, weight });

describe('série d’icônes assorties', () => {
  it('donne la même apparence à chaque icône, un symbole chacune', () => {
    const l = buildSeries({ look, items: [{ symbol: ph('play'), name: '' }, { symbol: ph('pause'), name: 'Pause musique' }], folder: 'f1', now: 1000 });
    expect(l).toHaveLength(2);
    expect(l.map((d) => d.symbol?.name)).toEqual(['play', 'pause']);
    expect(l.map((d) => d.name)).toEqual(['Lecture', 'Pause musique']);
    for (const d of l) {
      expect(d).toMatchObject({ fg: '#ffffff', bg: '#007aff', shape: 'rounded', shadow: 'soft', scale: 0.6, folder: 'f1' });
      expect(sanitizeDesign(d)).not.toBeNull();
    }
    expect(l[0].id).not.toBe(l[1].id);
    // l'ordre de la grille (createdAt) suit l'ordre choisi
    expect(l[1].createdAt).toBeGreaterThan(l[0].createdAt);
  });

  it('met la même graisse à tous les symboles Phosphor', () => {
    const l = buildSeries({ look, items: [{ symbol: ph('play', 'fill'), name: '' }, { symbol: { lib: 'mdi', name: 'mdi:lamp' }, name: '' }], folder: null, weight: 'light' });
    expect(l[0].symbol?.weight).toBe('light');
    expect(l[1].symbol).toEqual({ lib: 'mdi', name: 'mdi:lamp' });
  });

  it('laisse de côté les doublons et ce qui dépasse la limite', () => {
    const items = Array.from({ length: SERIES_MAX + 5 }, (_, i) => ({ symbol: ph(`s${i}`), name: '' }));
    expect(buildSeries({ look, items: [...items.slice(0, 2), items[0]], folder: null })).toHaveLength(2);
    expect(buildSeries({ look, items, folder: null })).toHaveLength(SERIES_MAX);
  });

  it('applique un thème ou une couleur par icône', () => {
    const th = buildSeries({ look, items: [{ symbol: ph('play'), name: '' }], folder: null, colors: { fg: '#111111', bg: '#eeeeee', bg2: '#dddddd' } });
    expect(th[0]).toMatchObject({ fg: '#111111', bg: '#eeeeee', bg2: '#dddddd' });
    const items = [ph('a'), ph('b')].map((symbol) => ({ symbol, name: '' }));
    const clair = buildSeries({ look, items, folder: null, colors: 'rainbow' });
    expect(clair.map((d) => d.bg)).toEqual(SERIES_RAINBOW.slice(0, 2));
    expect(clair[0].fg).toBe('#ffffff');
    // fond sombre : c'est le symbole qui change de couleur
    const sombre = buildSeries({ look: { ...look, bg: '#1c1c1e', fg: '#ffd60a' }, items, folder: null, colors: 'rainbow' });
    expect(sombre.map((d) => d.bg)).toEqual(['#1c1c1e', '#1c1c1e']);
    expect(sombre.map((d) => d.fg)).toEqual(SERIES_RAINBOW.slice(0, 2));
  });

  it('remplace le texte du style par le nom de chaque icône', () => {
    const withText = { ...look, text: { value: 'Salon', size: 22, position: 'bottom' as const, weight: 600 } };
    const l = buildSeries({ look: withText, items: [{ symbol: ph('play'), name: '' }, { symbol: ph('pause'), name: '' }], folder: null });
    expect(l.map((d) => d.text?.value)).toEqual(['Lecture', 'Pause']);
  });

  it('propose un nom lisible', () => {
    expect(seriesName(ph('speaker-x'))).toBe('Muet');
    expect(seriesName(ph('air-traffic-control'))).toBe('Air traffic control');
    expect(seriesName({ lib: 'mdi', name: 'mdi:ceiling-light' })).toBe('Ceiling light');
    expect(seriesName({ lib: 'pack', pack: 'p', name: 'icons/Living Room.png' })).toBe('Living Room');
    expect(seriesName({ lib: 'emoji', name: '1f600' }, 'visage souriant')).toBe('visage souriant');
  });
});
