/**
 * Collage d'une page qui défile (capture « page qui défile ») : chaque nouvelle
 * image de la zone est comparée à la précédente pour savoir de combien la page
 * a bougé, et seules les lignes nouvelles sont ajoutées en bas.
 *
 * Les images sont des bitmaps 4 octets par point (l'ordre des couleurs importe
 * peu : on ne fait que comparer). Rien ici ne dépend d'Electron : testé seul.
 *
 * Robustesse :
 * - la barre de défilement (à droite) bouge à chaque pas : les colonnes des
 *   bords ne comptent pas dans la comparaison ;
 * - un en-tête ou un pied de page collé (qui ne bouge pas) est repéré au
 *   premier pas, gardé une seule fois en haut et en bas ;
 * - les lignes unies (fond blanc…) se ressemblent toutes : seules les lignes
 *   « parlantes » (uniques dans l'image) servent à trouver le décalage.
 */

export interface Frame {
  data: Uint8Array;
  width: number;
  height: number;
}

export type AddResult =
  /** Lignes nouvelles ajoutées ; `moved` = nombre de lignes. */
  | { kind: 'added'; moved: number }
  /** Rien n'a bougé : bas de la page atteint. */
  | { kind: 'same' }
  /** Impossible de raccorder l'image à la précédente. */
  | { kind: 'lost' };

/** Empreinte de chaque ligne, sans les colonnes des bords. */
export function rowHashes(frame: Frame): Uint32Array {
  const { data, width, height } = frame;
  const left = Math.floor(width * 0.03);
  const right = width - Math.max(Math.floor(width * 0.05), Math.min(28, Math.floor(width * 0.2)));
  const from = Math.min(left, Math.max(0, right - 1));
  const to = Math.max(from + 1, right);
  const out = new Uint32Array(height);
  for (let y = 0; y < height; y++) {
    let h = 0x811c9dc5;
    const row = y * width * 4;
    for (let x = from; x < to; x++) {
      const i = row + x * 4;
      // FNV-1a sur les trois couleurs (l'alpha ne change jamais)
      h = Math.imul(h ^ data[i], 0x01000193);
      h = Math.imul(h ^ data[i + 1], 0x01000193);
      h = Math.imul(h ^ data[i + 2], 0x01000193);
    }
    out[y] = h >>> 0;
  }
  return out;
}

/** Nombre de lignes identiques au même endroit, depuis le haut puis le bas. */
export function staticEdges(a: Uint32Array, b: Uint32Array): { top: number; bottom: number } {
  const n = Math.min(a.length, b.length);
  const limit = Math.floor(n * 0.4);
  let top = 0;
  while (top < limit && a[top] === b[top]) top++;
  let bottom = 0;
  while (bottom < limit && a[n - 1 - bottom] === b[n - 1 - bottom]) bottom++;
  return { top, bottom };
}

/**
 * Décalage (en lignes) entre deux images de la même zone, la page étant
 * descendue : la ligne `i` de `cur` correspond à la ligne `i + d` de `prev`.
 * On ne regarde que la bande [top, n - bottom). Renvoie 0 si rien n'a bougé,
 * null si aucun raccord fiable n'est trouvé.
 */
export function findOffset(
  prev: Uint32Array,
  cur: Uint32Array,
  top = 0,
  bottom = 0
): number | null {
  const n = Math.min(prev.length, cur.length);
  const start = top;
  const end = n - bottom;
  const band = end - start;
  if (band < 8) return null;

  // Lignes parlantes : empreinte unique dans l'image précédente.
  const count = new Map<number, number>();
  for (let i = start; i < end; i++) count.set(prev[i], (count.get(prev[i]) ?? 0) + 1);
  // Listées une fois pour toutes : la recherche ci-dessous parcourt ces lignes
  // pour chaque décalage possible.
  const unique: number[] = [];
  for (let i = start; i < end; i++) if (count.get(prev[i]) === 1) unique.push(i);

  // Rien n'a bougé ?
  let same = 0;
  for (let i = start; i < end; i++) if (prev[i] === cur[i]) same++;
  if (same >= band * 0.98) return 0;

  const minOverlap = Math.max(6, Math.floor(band * 0.08));
  let best: { d: number; score: number; rows: number } | null = null;
  for (let d = 1; d <= band - minOverlap; d++) {
    let rows = 0;
    let hits = 0;
    for (let k = unique.length - 1; k >= 0 && unique[k] >= start + d; k--) {
      rows++;
      if (cur[unique[k] - d] === prev[unique[k]]) hits++;
    }
    if (rows < 4) continue;
    const score = hits / rows;
    if (!best || score > best.score + 1e-9) best = { d, score, rows };
  }
  if (!best || best.score < 0.6) return null;
  return best.d;
}

/** Assemble les images au fur et à mesure (sans les garder toutes en mémoire). */
export class Stitcher {
  readonly width: number;
  readonly height: number;
  private chunks: Uint8Array[] = [];
  private rows = 0;
  private prev: Frame;
  private prevHashes: Uint32Array;
  private top = -1;
  private bottom = 0;
  /** Image la plus récente : son pied de page ferme le résultat. */
  private last: Frame;

  constructor(first: Frame) {
    this.width = first.width;
    this.height = first.height;
    this.prev = first;
    this.last = first;
    this.prevHashes = rowHashes(first);
  }

  /** Hauteur actuelle du résultat (en lignes). */
  get totalHeight(): number {
    return this.rows + (this.top < 0 ? this.height : this.bottom);
  }

  add(frame: Frame): AddResult {
    if (frame.width !== this.width || frame.height !== this.height) return { kind: 'lost' };
    const hashes = rowHashes(frame);
    let top = this.top;
    let bottom = this.bottom;
    if (top < 0) {
      ({ top, bottom } = staticEdges(this.prevHashes, hashes));
    }
    const d = findOffset(this.prevHashes, hashes, top, bottom);
    if (d === null) return { kind: 'lost' };
    if (d === 0) return { kind: 'same' };

    if (this.top < 0) {
      // Premier pas : en-tête et pied fixés pour la suite ; la première image
      // entre sans son pied de page.
      this.top = top;
      this.bottom = bottom;
      this.push(this.prev, 0, this.height - bottom);
    }
    const end = this.height - this.bottom;
    this.push(frame, end - d, end);
    this.prev = frame;
    this.last = frame;
    this.prevHashes = hashes;
    return { kind: 'added', moved: d };
  }

  /** Image finale : tout ce qui a été raccordé, puis le pied de page. */
  result(): Frame {
    const parts = [...this.chunks];
    let rows = this.rows;
    if (this.top < 0) {
      // Rien n'a bougé : la première image seule.
      parts.push(this.prev.data.subarray(0, this.width * this.height * 4));
      rows = this.height;
    } else if (this.bottom > 0) {
      const stride = this.width * 4;
      parts.push(this.last.data.subarray((this.height - this.bottom) * stride, this.height * stride));
      rows += this.bottom;
    }
    const out = new Uint8Array(rows * this.width * 4);
    let offset = 0;
    for (const part of parts) {
      out.set(part, offset);
      offset += part.length;
    }
    return { data: out, width: this.width, height: rows };
  }

  private push(frame: Frame, from: number, to: number): void {
    if (to <= from) return;
    const stride = this.width * 4;
    // copie : le bitmap source peut être réutilisé par l'appelant
    this.chunks.push(frame.data.slice(from * stride, to * stride));
    this.rows += to - from;
  }
}
