/**
 * Montage d'un enregistrement : une suite de morceaux, pris dans un ou
 * plusieurs enregistrements. Couper, enlever, déplacer ou raccourcir ne change
 * que cette liste ; les fichiers d'origine ne sont jamais touchés.
 */

/** Un enregistrement du dossier « Enregistrements ». */
export interface Recording {
  /** Nom du fichier (sans dossier). */
  name: string;
  gif: boolean;
  sizeBytes: number;
  /** Date du fichier (ms). */
  at: number;
}

/** Un enregistrement ouvert dans le montage, prêt à être lu et découpé. */
export interface MontageSource {
  id: string;
  name: string;
  duration: number;
  width: number;
  height: number;
  sound: boolean;
}

export interface Piece {
  id: string;
  source: string;
  /** Début et fin dans l'enregistrement (secondes). */
  start: number;
  end: number;
}

export interface MontageExport {
  pieces: Piece[];
  format: 'video' | 'gif';
  /** Garder le son (vidéo). */
  sound: boolean;
}

export interface MontageProgress {
  step: 'tools' | 'prepare' | 'export';
  percent: number | null;
}

/** En dessous, un morceau ne se voit pas. */
export const MIN_PIECE = 0.1;

const round = (v: number): number => Math.round(v * 1000) / 1000;
let seq = 0;
const newId = (): string => `m${Date.now().toString(36)}${(seq++).toString(36)}`;

export function wholePiece(source: MontageSource): Piece {
  return { id: newId(), source: source.id, start: 0, end: round(source.duration) };
}

export function pieceLength(piece: Piece): number {
  return piece.end - piece.start;
}

export function totalLength(pieces: Piece[]): number {
  return pieces.reduce((n, p) => n + pieceLength(p), 0);
}

/** Le morceau joué à l'instant `t` du montage, et l'endroit dans son enregistrement. */
export function locate(pieces: Piece[], t: number): { index: number; at: number } | null {
  let before = 0;
  for (const [index, piece] of pieces.entries()) {
    const length = pieceLength(piece);
    if (t < before + length || index === pieces.length - 1) {
      return { index, at: round(Math.min(piece.end, piece.start + Math.max(0, t - before))) };
    }
    before += length;
  }
  return null;
}

/** Instant du montage où commence un morceau. */
export function startOf(pieces: Piece[], index: number): number {
  return totalLength(pieces.slice(0, index));
}

/** Coupe en deux le morceau qui passe à l'instant `t` (null : trop près d'un bord). */
export function splitAt(pieces: Piece[], t: number): Piece[] | null {
  const here = locate(pieces, t);
  if (!here) return null;
  const piece = pieces[here.index];
  if (here.at - piece.start < MIN_PIECE || piece.end - here.at < MIN_PIECE) return null;
  return [
    ...pieces.slice(0, here.index),
    { ...piece, end: here.at },
    { ...piece, id: newId(), start: here.at },
    ...pieces.slice(here.index + 1)
  ];
}

/** Enlève un morceau (il en reste toujours un). */
export function removePiece(pieces: Piece[], id: string): Piece[] {
  return pieces.length > 1 ? pieces.filter((p) => p.id !== id) : pieces;
}

/** Avance ou recule un morceau d'une place. */
export function movePiece(pieces: Piece[], id: string, by: -1 | 1): Piece[] {
  const from = pieces.findIndex((p) => p.id === id);
  const to = from + by;
  if (from < 0 || to < 0 || to >= pieces.length) return pieces;
  const next = [...pieces];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

/** Déplace le début ou la fin d'un morceau, sans sortir de son enregistrement. */
export function trimPiece(pieces: Piece[], id: string, edge: 'start' | 'end', at: number, duration: number): Piece[] {
  return pieces.map((p) => {
    if (p.id !== id) return p;
    return edge === 'start'
      ? { ...p, start: round(Math.min(Math.max(0, at), p.end - MIN_PIECE)) }
      : { ...p, end: round(Math.max(Math.min(duration, at), p.start + MIN_PIECE)) };
  });
}

/** Morceaux acceptables pour FFmpeg (rien ne vient tel quel de la fenêtre). */
export function safePieces(raw: unknown, sources: Map<string, MontageSource>): Piece[] {
  if (!Array.isArray(raw)) return [];
  const pieces: Piece[] = [];
  for (const item of raw.slice(0, 500) as Array<Partial<Piece>>) {
    const source = sources.get(String(item?.source));
    const start = Number(item?.start);
    const end = Number(item?.end);
    if (!source || !Number.isFinite(start) || !Number.isFinite(end)) continue;
    const from = round(Math.max(0, Math.min(start, source.duration)));
    const to = round(Math.max(0, Math.min(end, source.duration)));
    if (to - from >= 0.02) pieces.push({ id: String(item.id), source: source.id, start: from, end: to });
  }
  return pieces;
}
