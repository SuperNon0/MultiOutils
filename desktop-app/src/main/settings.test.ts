import { describe, expect, it } from 'vitest';
import { DEFAULT_APPEARANCE } from '../common/types';
import { normalizeAppearance } from './settings';

describe('normalizeAppearance', () => {
  it("garde l'accent, le thème et le confort choisis", () => {
    expect(
      normalizeAppearance({ accent: 'rose', theme: 'sombre', taille: 'grande', contraste: 'renforce', t: 12 })
    ).toEqual({ ...DEFAULT_APPEARANCE, accent: 'rose', theme: 'sombre', taille: 'grande', contraste: 'renforce', t: 12 });
  });

  it('une ancienne « menthe » devient le rose (Encre 1.4)', () => {
    expect(normalizeAppearance({ accent: 'menthe', theme: 'clair' }).accent).toBe('rose');
  });

  it("oublie l'ancien style « Verre » de l'appli (il ne reste que dans le lanceur)", () => {
    expect(normalizeAppearance({ accent: 'or', theme: 'clair', style: 'verre' })).toEqual({
      ...DEFAULT_APPEARANCE,
      accent: 'or',
      theme: 'clair'
    });
  });

  it('remet les valeurs par défaut quand elles manquent ou sont inconnues', () => {
    expect(normalizeAppearance({ accent: 'vert', theme: 'gris', taille: 'enorme' })).toEqual(DEFAULT_APPEARANCE);
    expect(normalizeAppearance(null)).toEqual(DEFAULT_APPEARANCE);
  });
});
