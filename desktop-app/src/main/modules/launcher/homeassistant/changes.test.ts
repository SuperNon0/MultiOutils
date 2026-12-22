import { describe, expect, it } from 'vitest';
import { EntityChanges } from './changes';

describe('changements par entité', () => {
  it('ne signale que les entités demandées, après le repère', () => {
    const c = new EntityChanges();
    c.note(['light.a', 'sensor.b'], 1);
    c.note(['sensor.b'], 5);
    expect(c.changedSince(['light.a'], 1)).toBe(false);
    expect(c.changedSince(['light.a'], 0)).toBe(true);
    expect(c.changedSince(['light.a', 'sensor.b'], 4)).toBe(true);
    expect(c.changedSince(['sensor.b'], 5)).toBe(false);
    expect(c.changedSince(['light.inconnue'], 0)).toBe(false);
  });
});
