import { describe, expect, it } from 'vitest';
import type { Capture } from '@multioutils/shared';
import { filterRecordings, mergeEntries } from './gallery-entries';

const shot = (id: string, at: string, size: number, filename = id): Capture =>
  ({ id, filename, createdAt: at, sizeBytes: size }) as Capture;
const rec = (name: string, at: string, size: number) => ({ name, gif: name.endsWith('.gif'), sizeBytes: size, at: Date.parse(at) });

describe('galerie : captures et enregistrements mêlés', () => {
  const shots = [shot('c', '2026-12-26T10:00:00Z', 300), shot('a', '2026-12-24T10:00:00Z', 100)];
  const recs = [rec('b.gif', '2026-12-25T10:00:00Z', 200), rec('d.mp4', '2026-12-27T10:00:00Z', 50)];

  it('par date, du plus récent au plus ancien', () => {
    expect(mergeEntries(shots, recs, 'date').map((e) => e.key)).toEqual(['rec:d.mp4', 'c', 'rec:b.gif', 'a']);
  });

  it('par nom, puis par taille', () => {
    expect(mergeEntries([...shots].reverse(), recs, 'name').map((e) => e.key)).toEqual(['a', 'rec:b.gif', 'c', 'rec:d.mp4']);
    expect(mergeEntries(shots, recs, 'size').map((e) => e.key)).toEqual(['c', 'rec:b.gif', 'a', 'rec:d.mp4']);
  });

  it('sans enregistrement, les captures restent telles quelles', () => {
    expect(mergeEntries(shots, [], 'date').map((e) => e.key)).toEqual(['c', 'a']);
  });

  it('la recherche et la période filtrent les enregistrements', () => {
    expect(filterRecordings(recs, 'B.G', undefined).map((r) => r.name)).toEqual(['b.gif']);
    expect(filterRecordings(recs, '', '2026-12-26T00:00:00Z').map((r) => r.name)).toEqual(['d.mp4']);
  });
});
