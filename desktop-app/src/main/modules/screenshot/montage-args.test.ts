import { describe, expect, it } from 'vitest';
import { montageArgs, readSize } from './montage-args';

const src = (id: string, width: number, height: number, sound: boolean) =>
  [id, { id, name: `${id}.mp4`, duration: 10, width, height, sound, file: `/tmp/${id}.mp4` }] as const;
const sources = new Map([src('a', 641, 361, true), src('b', 300, 200, false)]);
const pieces = [
  { id: '1', source: 'a', start: 0, end: 2 },
  { id: '2', source: 'b', start: 1, end: 1.5 },
  { id: '3', source: 'a', start: 5, end: 6 }
];

describe('montage : arguments de FFmpeg', () => {
  it('assemble à la taille paire du premier morceau, silence pour un morceau muet', () => {
    const args = montageArgs(pieces, sources, { format: 'video', sound: true }, '/tmp/x');
    // « a » est lu une seconde fois après « b » : une entrée par passage
    expect(args.filter((a) => a === '-i')).toHaveLength(3);
    const graph = args[args.indexOf('-filter_complex') + 1];
    expect(graph).toContain('scale=642:362');
    expect(graph).toContain('anullsrc=r=48000:cl=stereo,atrim=0:0.500[a1]');
    expect(graph).toContain('[v0][a0][v1][a1][v2][a2]concat=n=3:v=1:a=1[v][a]');
    expect(args).toContain('aac');
  });

  it('un enregistrement coupé dans l’ordre n’est lu qu’une fois, un morceau remonté est relu', () => {
    const p = (id: string, start: number, end: number) => ({ id, source: 'a', start, end });
    const inputs = (list: ReturnType<typeof p>[]): number =>
      montageArgs(list, sources, { format: 'video', sound: true }, '/tmp/x').filter((a) => a === '-i').length;
    expect(inputs([p('1', 0, 2), p('2', 2, 4), p('3', 6, 8)])).toBe(1);
    expect(inputs([p('2', 5, 8), p('1', 0, 5)])).toBe(2);
  });

  it('un GIF ou « sans le son » ne porte aucune piste son', () => {
    for (const o of [{ format: 'gif', sound: true }, { format: 'video', sound: false }] as const) {
      const args = montageArgs(pieces, sources, o, '/tmp/x');
      expect(args.join(' ')).not.toMatch(/atrim|aac|\[a\]/);
    }
  });

  it('lit la taille sans se tromper de nombre', () => {
    expect(readSize('Stream #0:0: Video: h264 (High) (avc1 / 0x31637661), yuv420p, 1280x720 [SAR 1:1]')).toEqual({ width: 1280, height: 720 });
    expect(readSize('Audio: aac')).toBeNull();
  });
});
