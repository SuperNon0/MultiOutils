import { describe, expect, it } from 'vitest';
import { bindZonesToDisplays, matchDisplay, newZone, normalizeZone, type DisplayLike } from './desktop';

const main: DisplayLike = { id: '111', bounds: { x: 0, y: 0, width: 1920, height: 1080 } };
const right: DisplayLike = { id: '222', bounds: { x: 1920, y: 0, width: 2560, height: 1440 } };

describe('écran des zones après un redémarrage', () => {
  it("retrouve l'écran quand son identifiant a changé", () => {
    const z = newZone('a', 'shortcuts', 'A', { displayId: '999', x: 40, y: 60, width: 300, height: 200, screen: { ...right.bounds } });
    const renamed = { ...right, id: '333' };
    expect(matchDisplay(z.bounds, [main, renamed])?.id).toBe('333');
    const [bound] = bindZonesToDisplays([z], [main, renamed]);
    expect(bound.bounds).toMatchObject({ displayId: '333', x: 40, y: 60 });
  });

  it("garde la zone telle quelle tant que son écran n'est pas branché", () => {
    const z = newZone('a', 'shortcuts', 'A', { displayId: '222', x: 40, y: 60, width: 300, height: 200, screen: { ...right.bounds } });
    const list = [z];
    expect(bindZonesToDisplays(list, [main])).toBe(list);
    // l'écran revient (avec un nouvel identifiant) : la zone y retourne
    expect(bindZonesToDisplays(list, [main, { ...right, id: '444' }])[0].bounds.displayId).toBe('444');
  });

  it("note la place de l'écran et la garde à la relecture", () => {
    const z = newZone('a', 'shortcuts', 'A', { displayId: '222', x: 0, y: 0, width: 300, height: 200 });
    const [bound] = bindZonesToDisplays([z], [main, right]);
    expect(bound.bounds.screen).toEqual(right.bounds);
    const reread = normalizeZone(JSON.parse(JSON.stringify(bound)));
    expect(reread.bounds.screen).toEqual(right.bounds);
  });

  it("prend l'écran qui contient l'ancien quand sa taille a changé", () => {
    const z = newZone('a', 'shortcuts', 'A', { displayId: 'x', x: 0, y: 0, width: 300, height: 200, screen: { ...right.bounds } });
    const resized = { id: '555', bounds: { x: 1920, y: 0, width: 3840, height: 2160 } };
    expect(matchDisplay(z.bounds, [main, resized])?.id).toBe('555');
  });

  it('ne change rien si tout correspond déjà', () => {
    const z = newZone('a', 'shortcuts', 'A', { displayId: '111', x: 0, y: 0, width: 300, height: 200, screen: { ...main.bounds } });
    const list = [z];
    expect(bindZonesToDisplays(list, [main, right])).toBe(list);
  });
});
