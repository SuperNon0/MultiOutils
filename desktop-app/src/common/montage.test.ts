import { describe, expect, it } from 'vitest';
import { locate, movePiece, removePiece, safePieces, splitAt, startOf, totalLength, trimPiece, wholePiece, type MontageSource } from './montage';

const source: MontageSource = { id: 'a', name: 'a.mp4', duration: 10, width: 100, height: 50, sound: true };

describe('montage', () => {
  it('coupe, enlève un milieu et retrouve les bons instants', () => {
    let pieces = splitAt([wholePiece(source)], 3)!;
    pieces = splitAt(pieces, 6)!;
    expect(pieces.map((p) => [p.start, p.end])).toEqual([[0, 3], [3, 6], [6, 10]]);
    pieces = removePiece(pieces, pieces[1].id);
    expect(totalLength(pieces)).toBe(7);
    expect(locate(pieces, 3.5)).toEqual({ index: 1, at: 6.5 });
    expect(locate(pieces, 99)).toEqual({ index: 1, at: 10 });
    expect(startOf(pieces, 1)).toBe(3);
    pieces = movePiece(pieces, pieces[1].id, -1);
    expect(locate(pieces, 0)).toEqual({ index: 0, at: 6 });
    expect(movePiece(pieces, pieces[0].id, -1)).toBe(pieces);
  });

  it('refuse une coupe au bord et garde toujours un morceau', () => {
    const pieces = [wholePiece(source)];
    expect(splitAt(pieces, 0.05)).toBeNull();
    expect(splitAt(pieces, 9.95)).toBeNull();
    expect(removePiece(pieces, pieces[0].id)).toBe(pieces);
  });

  it('raccourcit sans sortir de l’enregistrement', () => {
    const [piece] = [wholePiece(source)];
    expect(trimPiece([piece], piece.id, 'end', 42, 10)[0].end).toBe(10);
    expect(trimPiece([piece], piece.id, 'start', -4, 10)[0].start).toBe(0);
    expect(trimPiece([piece], piece.id, 'start', 12, 10)[0].start).toBe(9.9);
  });

  it('nettoie ce qui vient de la fenêtre', () => {
    const sources = new Map([[source.id, source]]);
    expect(safePieces([{ id: 'x', source: 'a', start: -3, end: 99 }, { id: 'y', source: 'b', start: 0, end: 1 }, { id: 'z', source: 'a', start: 'x', end: 2 }, null], sources))
      .toEqual([{ id: 'x', source: 'a', start: 0, end: 10 }]);
    expect(safePieces('rien', sources)).toEqual([]);
  });
});
