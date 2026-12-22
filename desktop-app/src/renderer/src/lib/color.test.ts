import { expect, it } from 'vitest';
import { bgraToRgba } from './color';

it('remet les points d’une capture dans l’ordre rouge, vert, bleu', () => {
  expect([...bgraToRgba(new Uint8Array([1, 2, 3, 0, 40, 50, 60, 255]))]).toEqual([3, 2, 1, 255, 60, 50, 40, 255]);
});
