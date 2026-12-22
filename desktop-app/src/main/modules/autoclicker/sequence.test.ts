import { describe, expect, it } from 'vitest';
import { DEFAULT_AUTOCLICK, type AutoclickConfig } from '../../../common/types';
import { MAX_POINTS, missingPoints, movedByHand, plannedClicks, targetPoints } from './sequence';

const cfg = (patch: Partial<AutoclickConfig>): AutoclickConfig => ({ ...DEFAULT_AUTOCLICK, ...patch });

describe('autoclic : plusieurs endroits', () => {
  it('ignore les endroits en mode « là où est la souris »', () => {
    expect(targetPoints(cfg({ target: 'cursor', points: [{ x: 1, y: 2 }] }))).toEqual([]);
  });

  it('un ancien profil sans réglage clique là où est la souris', () => {
    const old = { ...DEFAULT_AUTOCLICK } as AutoclickConfig;
    delete old.target;
    delete old.points;
    expect(targetPoints(old)).toEqual([]);
    expect(missingPoints(old)).toBe(false);
  });

  it('garde les endroits valides, arrondis, dans l’ordre', () => {
    const points = targetPoints(
      cfg({
        target: 'points',
        points: [{ x: 10.4, y: 20.6 }, { x: Number.NaN, y: 3 }, null as never, { x: -5, y: 7 }]
      })
    );
    expect(points).toEqual([{ x: 10, y: 21 }, { x: -5, y: 7 }]);
  });

  it(`limite à ${MAX_POINTS} endroits`, () => {
    const many = Array.from({ length: MAX_POINTS + 5 }, (_, i) => ({ x: i, y: i }));
    expect(targetPoints(cfg({ target: 'points', points: many }))).toHaveLength(MAX_POINTS);
  });

  it('signale un profil « plusieurs endroits » sans endroit', () => {
    expect(missingPoints(cfg({ target: 'points', points: [] }))).toBe(true);
    expect(missingPoints(cfg({ target: 'points', points: [{ x: 1, y: 1 }] }))).toBe(false);
  });
});

describe('autoclic : clics prévus', () => {
  it('illimité', () => {
    expect(plannedClicks(cfg({ repeat: 'infinite' }))).toBeNull();
  });

  it('compte des clics là où est la souris', () => {
    expect(plannedClicks(cfg({ repeat: 'count', repeatCount: 7 }))).toBe(7);
  });

  it('compte des tours avec plusieurs endroits', () => {
    const points = [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }];
    expect(plannedClicks(cfg({ repeat: 'count', repeatCount: 4, target: 'points', points }))).toBe(12);
  });

  it('au moins un clic ou un tour', () => {
    expect(plannedClicks(cfg({ repeat: 'count', repeatCount: 0 }))).toBe(1);
  });
});

describe('autoclic : souris bougée à la main', () => {
  it('tolère un petit tremblement', () => {
    expect(movedByHand({ x: 100, y: 100 }, { x: 104, y: 97 })).toBe(false);
  });

  it('voit un vrai déplacement, dans un sens ou dans l’autre', () => {
    expect(movedByHand({ x: 100, y: 100 }, { x: 120, y: 100 })).toBe(true);
    expect(movedByHand({ x: 100, y: 100 }, { x: 100, y: 80 })).toBe(true);
  });
});
