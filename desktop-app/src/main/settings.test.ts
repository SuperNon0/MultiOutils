import { describe, expect, it } from 'vitest';
import { normalizeAppearance } from './settings';

describe('normalizeAppearance', () => {
  it("garde l'accent et le thème choisis", () => {
    expect(normalizeAppearance({ accent: 'menthe', theme: 'sombre' })).toEqual({ accent: 'menthe', theme: 'sombre' });
  });

  it("oublie l'ancien style « Verre » de l'appli (il ne reste que dans le lanceur)", () => {
    expect(normalizeAppearance({ accent: 'or', theme: 'clair', style: 'verre' })).toEqual({ accent: 'or', theme: 'clair' });
  });

  it('remet les valeurs par défaut quand elles manquent ou sont inconnues', () => {
    expect(normalizeAppearance({ accent: 'rose', theme: 'gris' })).toEqual({ accent: 'lavande', theme: 'auto' });
    expect(normalizeAppearance(null)).toEqual({ accent: 'lavande', theme: 'auto' });
  });
});
