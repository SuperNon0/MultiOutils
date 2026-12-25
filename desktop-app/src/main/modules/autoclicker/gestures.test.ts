import { describe, expect, it } from 'vitest';
import type { AutoclickButton, AutoclickPoint } from '../../../common/types';
import { cleanGestures, GesturePlayer, GestureRecorder } from './gestures';
import { isExtended, keyChord, nativeKey, WATCHED_KEYS } from '../../../common/autoclick-keys';

const held = (keys: number[] = [], buttons: AutoclickButton[] = []): { keys: number[]; buttons: AutoclickButton[] } => ({ keys, buttons });
const A = 0x41;
const CTRL = 0xa2;
const F6 = 0x75;
const at: AutoclickPoint = { x: 100, y: 50 };

describe('enregistrer des gestes', () => {
  it('retient clics et touches, à partir du premier geste', () => {
    const r = new GestureRecorder(held());
    r.sample(0, held(), at);
    r.sample(5000, held([], ['left']), at);
    r.sample(5080, held(), { x: 140, y: 50 });
    r.sample(6000, held([A, CTRL]), at);
    r.sample(6050, held(), at);
    expect(r.count).toBe(3);
    expect(r.finish()).toEqual([
      { at: 0, down: true, button: 'left', x: 100, y: 50 },
      { at: 80, down: false, button: 'left', x: 140, y: 50 },
      { at: 1000, down: true, key: CTRL },
      { at: 1000, down: true, key: A },
      { at: 1050, down: false, key: A },
      { at: 1050, down: false, key: CTRL }
    ]);
  });

  it('oublie ce qui était enfoncé au départ, le raccourci d’arrêt et les clics sur MultiOutils', () => {
    const r = new GestureRecorder(held([], ['left']));
    r.sample(10, held(), at); // relâche le clic de départ
    r.sample(20, held([A]), at);
    r.sample(60, held(), at);
    r.sample(80, held([], ['left']), null); // sur MultiOutils
    r.sample(90, held(), null);
    r.sample(100, held([F6]), at); // raccourci d'arrêt, encore enfoncé
    expect(r.finish()).toEqual([
      { at: 0, down: true, key: A },
      { at: 40, down: false, key: A }
    ]);
  });

  it('retire le clic sur « Terminer »', () => {
    const r = new GestureRecorder(held());
    r.sample(0, held([], ['left']), at);
    r.sample(50, held(), at);
    r.sample(900, held([], ['left']), { x: 5, y: 5 });
    r.sample(950, held(), { x: 5, y: 5 });
    r.dropLastClick((p) => p.x > 50);
    expect(r.count).toBe(2);
    r.dropLastClick((p) => p.x < 50);
    expect(r.finish()).toHaveLength(2);
  });
});

describe('rejouer des gestes', () => {
  it('écarte ce qui est abîmé', () => {
    expect(cleanGestures('x')).toEqual([]);
    expect(
      cleanGestures([
        { at: 0, down: true, key: A },
        { at: 'x', down: true, key: A },
        { at: 5, down: true, button: 'left' },
        { at: 3, down: true, key: 999 },
        { at: 10, down: false, key: A },
        { at: 20, down: true, key: CTRL }
      ])
    ).toEqual([
      { at: 0, down: true, key: A },
      { at: 10, down: false, key: A }
    ]);
  });

  it('joue dans l’ordre, et relâche tout si on l’arrête au milieu', () => {
    const log: string[] = [];
    const p = new GesturePlayer(
      [
        { at: 0, down: true, key: CTRL },
        { at: 10, down: true, button: 'left', x: 1, y: 2 },
        { at: 20, down: false, button: 'left', x: 3, y: 4 },
        { at: 30, down: false, key: CTRL }
      ],
      {
        key: (vk, down) => log.push(`${down ? '+' : '-'}${vk}`),
        button: (b, down) => log.push(`${down ? '+' : '-'}${b}`),
        move: (pt) => log.push(`${pt.x},${pt.y}`)
      }
    );
    expect(p.nextAt).toBe(0);
    expect(p.step()).toBeNull();
    expect(p.step()).toEqual({ x: 1, y: 2 });
    p.release();
    p.release();
    expect(log).toEqual(['+162', '1,2', '+left', '-left', '-162']);
    p.rewind();
    log.length = 0;
    while (p.nextAt !== null) p.step();
    expect(log).toEqual(['+162', '1,2', '+left', '3,4', '-left', '-162']);
  });
});

describe('touches', () => {
  it('connaît la place des touches', () => {
    expect(nativeKey('KeyQ')).toEqual({ scan: 0x10, vk: 0, extended: false });
    expect(nativeKey('KeyM')?.scan).toBe(0x32);
    expect(nativeKey('KeyL')?.scan).toBe(0x26);
    expect(nativeKey('Digit1')?.scan).toBe(0x02);
    expect(nativeKey('Digit0')?.scan).toBe(0x0b);
    expect(nativeKey('F1')).toEqual({ scan: 0x3b, vk: 0x70, extended: false });
    expect(nativeKey('F10')).toEqual({ scan: 0x44, vk: 0x79, extended: false });
    expect(nativeKey('F13')).toEqual({ scan: 0x64, vk: 0x7c, extended: false });
    expect(nativeKey('ArrowUp')?.extended).toBe(true);
    expect(nativeKey('constructor')).toBeNull();
  });

  it('enfonce les modificateurs avant la touche', () => {
    expect(keyChord({ code: 'KeyC', label: 'Control+C', ctrl: true })?.map((x) => x.vk || x.scan)).toEqual([0xa2, 0x2e]);
    expect(keyChord({ code: 'Inconnue', label: '?' })).toBeNull();
    expect(keyChord(null)).toBeNull();
  });

  it('surveille chaque touche une seule fois, sans les doublons Maj, Ctrl et Alt', () => {
    expect(new Set(WATCHED_KEYS).size).toBe(WATCHED_KEYS.length);
    for (const generic of [0x10, 0x11, 0x12]) expect(WATCHED_KEYS).not.toContain(generic);
    expect(isExtended(0x26)).toBe(true);
    expect(isExtended(A)).toBe(false);
  });
});
