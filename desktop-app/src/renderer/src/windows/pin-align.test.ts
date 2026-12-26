import { describe, expect, it } from 'vitest';
import type { PinLive } from '../../../common/types';
import { bestOffset, guessFor, type Gray } from './pin-align';

/** Image de bruit reproductible. */
function noise(width: number, height: number, seed = 7): Gray {
  const data = new Uint8Array(width * height);
  let s = seed;
  for (let i = 0; i < data.length; i++) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    data[i] = s & 0xff;
  }
  return { width, height, data };
}

function crop(img: Gray, x: number, y: number, width: number, height: number): Gray {
  const data = new Uint8Array(width * height);
  for (let row = 0; row < height; row++) {
    data.set(img.data.subarray((y + row) * img.width + x, (y + row) * img.width + x + width), row * width);
  }
  return { width, height, data };
}

describe('épingle en direct : placement de la zone', () => {
  it('retrouve la zone décalée de quelques pixels (bords invisibles de Windows)', () => {
    const frame = noise(400, 300);
    const still = crop(frame, 107, 52, 120, 80);
    // position attendue fausse de 7 pixels à gauche et en haut
    expect(bestOffset(still, frame, [{ x: 100, y: 45 }])).toEqual({ x: 107, y: 52 });
  });

  it('garde la meilleure des deux positions attendues', () => {
    const frame = noise(400, 300, 3);
    const still = crop(frame, 200, 150, 90, 60);
    expect(bestOffset(still, frame, [{ x: 50, y: 50 }, { x: 196, y: 146 }])).toEqual({ x: 200, y: 150 });
  });

  it('calcule la position attendue depuis le coin de la fenêtre', () => {
    const live: PinLive = {
      sourceId: 'window:1:0',
      mode: 'window',
      region: { x: 500, y: 300, width: 200, height: 100 },
      origins: [{ x: 400, y: 250, width: 800, height: 600 }]
    };
    expect(guessFor(live, live.origins[0], 800)).toEqual({ x: 100, y: 50, scale: 1 });
    expect(guessFor(live, live.origins[0], 400)).toEqual({ x: 50, y: 25, scale: 0.5 });
  });
});
