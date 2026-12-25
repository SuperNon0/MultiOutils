import { describe, expect, it } from 'vitest';
import { cleanReminders, countdown, durationText, readReminder } from './reminders';

// vendredi 25 décembre 2026, 16 h
const now = new Date(2026, 11, 25, 16, 0, 0).getTime();
const at = (d: number, h: number, m = 0): number => new Date(2026, 11, d, h, m, 0).getTime();
const first = (q: string): [number, string] | null => {
  const r = readReminder(q, now)[0];
  return r ? [r.at, r.label] : null;
};
const MIN = 60_000;

describe('minuteurs et rappels', () => {
  it.each<[string, number, string]>([
    ['10 min pâtes', now + 10 * MIN, 'pâtes'],
    ['10min', now + 10 * MIN, ''],
    ['45 s œufs', now + 45_000, 'œufs'],
    ['1 h 30 min pain', now + 90 * MIN, 'pain'],
    ['2 heures lessive', now + 120 * MIN, 'lessive'],
    ['1h30 gâteau', now + 90 * MIN, 'gâteau'],
    ['dans 20 minutes sortir le chien', now + 20 * MIN, 'sortir le chien'],
    ['minuteur 5 min thé', now + 5 * MIN, 'thé'],
    ['pâtes 10 min', now + 10 * MIN, 'pâtes'],
    ['0,5 h sieste', now + 30 * MIN, 'sieste'],
    ['18h appeler Paul', at(25, 18), 'appeler Paul'],
    ['18h30 appeler Paul', at(25, 18, 30), 'appeler Paul'],
    ['18:05 train', at(25, 18, 5), 'train'],
    ['à 9h dentiste', at(26, 9), 'dentiste'],
    ['appeler Paul à 18h', at(25, 18), 'appeler Paul'],
    ['rappelle-moi à 18h d’appeler Paul', at(25, 18), 'appeler Paul'],
    ['demain 9h dentiste', at(26, 9), 'dentiste'],
    ['dentiste demain 9h', at(26, 9), 'dentiste'],
    ['lundi 8h poubelles', at(28, 8), 'poubelles'],
    ['vendredi 9h marché', new Date(2027, 0, 1, 9).getTime(), 'marché'],
    ['6pm call Paul', at(25, 18), 'call Paul'],
    ['in 15 minutes call Paul', now + 15 * MIN, 'call Paul']
  ])('%s', (q, when, label) => expect(first(q)).toEqual([when, label]));

  it('propose les deux lectures quand c’est ambigu, la plus probable d’abord', () => {
    const court = readReminder('2h pain', now);
    expect(court.map((r) => r.at)).toEqual([now + 120 * MIN, at(26, 2)]);
    const soir = readReminder('18h Paul', now);
    expect(soir[0].at).toBe(at(25, 18));
    expect(readReminder('à 2h pain', now)).toHaveLength(1);
  });

  it('laisse tranquilles les recherches ordinaires', () => {
    for (const q of ['7 zip', 'chrome', '12', '10 minutos', '3 hommes', '10 cm en m', '24', 'aujourd’hui 9h réunion', 'windows 11', '2026-12-25', '1:99'])
      expect(readReminder(q, now), q).toEqual([]);
  });

  it('nettoie la liste gardée et la trie', () => {
    expect(
      cleanReminders([{ id: 'b', at: 20, label: 'B' }, { id: 'a', at: 10, label: 5, durationMs: 3 }, { id: 'a', at: 11 }, { at: 3 }, null, { id: 'c', at: 'x' }])
    ).toEqual([
      { id: 'a', at: 10, label: '', createdAt: 10, durationMs: 3 },
      { id: 'b', at: 20, label: 'B', createdAt: 20 }
    ]);
    expect(cleanReminders('x')).toEqual([]);
  });

  it('écrit les temps', () => {
    expect(countdown(545_000)).toBe('9:05');
    expect(countdown(3_723_000)).toBe('1:02:03');
    expect(countdown(-5)).toBe('0:00');
    expect([600_000, 5_400_000, 45_000, 7_200_000, 90_000].map(durationText)).toEqual(['10 min', '1 h 30', '45 s', '2 h', '1 min 30 s']);
  });
});
