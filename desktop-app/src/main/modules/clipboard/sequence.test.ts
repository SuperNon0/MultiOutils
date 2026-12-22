import { describe, expect, it } from 'vitest';
import { ClipboardGate } from './sequence';

describe('relecture du presse-papiers', () => {
  it('ne relit pas un contenu déjà vu', () => {
    const g = new ClipboardGate();
    expect(g.shouldRead(7)).toBe(true);
    g.done(7, true);
    expect(g.shouldRead(7)).toBe(false);
    expect(g.shouldRead(8)).toBe(true);
  });

  it('réessaie un contenu illisible, puis abandonne jusqu’à la copie suivante', () => {
    const g = new ClipboardGate();
    for (let i = 0; i < 4; i++) g.done(3, false);
    expect(g.shouldRead(3)).toBe(true);
    g.done(3, false);
    expect(g.shouldRead(3)).toBe(false);
    g.done(4, false);
    expect(g.shouldRead(4)).toBe(true);
  });

  it('sans numéro (hors Windows), relit toujours', () => {
    const g = new ClipboardGate();
    g.done(null, true);
    expect(g.shouldRead(null)).toBe(true);
  });
});
