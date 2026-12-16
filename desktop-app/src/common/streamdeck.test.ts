import { DEFAULT_APPEARANCE } from './types';
import { describe, expect, it } from 'vitest';
import { streamDeckTheme } from './streamdeck';

describe('streamDeckTheme', () => {
  it("suit l'accent et le thème de l'app", () => {
    expect(streamDeckTheme({ ...DEFAULT_APPEARANCE, accent: 'or', theme: 'sombre' }, false)).toMatchObject({ theme: 'dark', accent: '#e8c547' });
    expect(streamDeckTheme({ ...DEFAULT_APPEARANCE, accent: 'rose', theme: 'auto' }, false)).toMatchObject({ theme: 'light', accent: '#b8326e' });
    expect(streamDeckTheme({ ...DEFAULT_APPEARANCE, accent: 'corail', theme: 'auto' }, true).palette).toHaveLength(5);
  });
});
