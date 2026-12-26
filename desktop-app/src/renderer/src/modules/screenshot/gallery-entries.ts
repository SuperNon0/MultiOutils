import type { Capture } from '@multioutils/shared';
import type { Recording } from '../../../../common/montage';
import type { SortKey } from '../../../../common/types';

/** Une vignette de la galerie : une capture, ou un enregistrement (GIF, vidéo). */
export type GalleryEntry<C extends Capture = Capture> =
  | { kind: 'shot'; key: string; capture: C }
  | { kind: 'rec'; key: string; recording: Recording };

export const recordingKey = (name: string): string => `rec:${name}`;

/** Les enregistrements qui passent la recherche et la période choisies. */
export function filterRecordings(recordings: Recording[], search: string, dateFrom?: string): Recording[] {
  const needle = search.trim().toLowerCase();
  const from = dateFrom ? Date.parse(dateFrom) : NaN;
  return recordings.filter(
    (r) => (!needle || r.name.toLowerCase().includes(needle)) && (Number.isNaN(from) || r.at >= from)
  );
}

/**
 * Mêle captures et enregistrements dans le même ordre que la bibliothèque :
 * date (récent d'abord), nom (A à Z) ou taille (gros d'abord). Les captures
 * arrivent déjà triées : leur ordre entre elles ne change pas.
 */
export function mergeEntries<C extends Capture>(captures: C[], recordings: Recording[], sort: SortKey): GalleryEntry<C>[] {
  const recs = [...recordings].sort((a, b) => compare(sort, recValue(a, sort), recValue(b, sort)));
  const out: GalleryEntry<C>[] = [];
  let i = 0;
  let j = 0;
  while (i < captures.length || j < recs.length) {
    const c = captures[i];
    const r = recs[j];
    // à égalité, la capture d'abord
    if (c && (!r || compare(sort, shotValue(c, sort), recValue(r, sort)) <= 0)) {
      out.push({ kind: 'shot', key: c.id, capture: c });
      i++;
    } else if (r) {
      out.push({ kind: 'rec', key: recordingKey(r.name), recording: r });
      j++;
    }
  }
  return out;
}

const shotValue = (c: Capture, sort: SortKey): number | string =>
  sort === 'name' ? c.filename : sort === 'size' ? c.sizeBytes ?? 0 : Date.parse(c.createdAt) || 0;
const recValue = (r: Recording, sort: SortKey): number | string =>
  sort === 'name' ? r.name : sort === 'size' ? r.sizeBytes : r.at;

/** Négatif : a passe avant b. */
function compare(sort: SortKey, a: number | string, b: number | string): number {
  if (sort === 'name') return String(a).localeCompare(String(b), undefined, { sensitivity: 'base', numeric: true });
  return Number(b) - Number(a);
}
