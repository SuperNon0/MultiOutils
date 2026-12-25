/**
 * Gestes enregistrés (clics et touches) : enregistrement et préparation de la
 * relecture. Rien de Windows ici, pour pouvoir tester.
 */
import type { AutoclickButton, AutoclickGesture, AutoclickPoint } from '../../../common/types';

export const MAX_GESTURES = 4000;
export const MAX_RECORD_MS = 10 * 60_000;

/** Ce qui est enfoncé à un instant : codes virtuels et boutons. */
export interface Held {
  keys: Iterable<number>;
  buttons: Iterable<AutoclickButton>;
}

/** Compare l'état du clavier et de la souris d'un relevé à l'autre. */
export class GestureRecorder {
  private readonly steps: AutoclickGesture[] = [];
  private keys: Set<number>;
  private buttons: Set<AutoclickButton>;
  private startedAt: number | null = null;

  /** `held` : déjà enfoncé au départ (le clic sur « Enregistrer »), ignoré. */
  constructor(held: Held) {
    this.keys = new Set(held.keys);
    this.buttons = new Set(held.buttons);
  }

  get count(): number {
    return this.steps.filter((s) => s.down).length;
  }

  get full(): boolean {
    return this.steps.length >= MAX_GESTURES;
  }

  /** `cursor` null : la souris est sur MultiOutils, ses clics ne comptent pas. */
  sample(now: number, held: Held, cursor: AutoclickPoint | null): void {
    const keys = new Set(held.keys);
    const buttons = new Set(held.buttons);
    const push = (step: Omit<AutoclickGesture, 'at'>): void => {
      if (this.full) return;
      // le premier geste donne le départ : pas d'attente vide au début
      this.startedAt ??= now;
      this.steps.push({ at: now - this.startedAt, ...step });
    };
    for (const key of this.keys) if (!keys.has(key)) push({ down: false, key });
    for (const button of this.buttons) if (!buttons.has(button) && cursor) push({ down: false, button, ...cursor });
    // modificateurs d'abord : Ctrl puis C, même relevés en même temps
    const fresh = [...keys].filter((key) => !this.keys.has(key)).sort((a, b) => Number(isModifier(b)) - Number(isModifier(a)));
    for (const key of fresh) push({ down: true, key });
    for (const button of buttons) if (!this.buttons.has(button) && cursor) push({ down: true, button, ...cursor });
    this.keys = keys;
    this.buttons = buttons;
  }

  /** Oublie le dernier clic s'il est sur MultiOutils (bouton « Terminer »), et ce qui le suit. */
  dropLastClick(onApp: (point: AutoclickPoint) => boolean): void {
    const i = this.steps.map((s) => s.down && s.button === 'left').lastIndexOf(true);
    if (i >= 0 && onApp({ x: this.steps[i].x ?? 0, y: this.steps[i].y ?? 0 })) this.steps.length = i;
  }

  finish(): AutoclickGesture[] {
    const steps = pairUp(this.steps);
    const start = steps[0]?.at ?? 0;
    return steps.map((s) => ({ ...s, at: s.at - start }));
  }
}

const isModifier = (vk: number): boolean => vk >= 0xa0 && vk <= 0xa5;

/**
 * Ne garde que les appuis relâchés, et les relâchements d'un appui connu : une
 * touche encore enfoncée à la fin est celle du raccourci d'arrêt.
 */
function pairUp(steps: AutoclickGesture[]): AutoclickGesture[] {
  const open = new Map<string, number>();
  const keep = new Set<number>();
  steps.forEach((s, i) => {
    const id = s.button ?? `k${s.key}`;
    if (s.down) open.set(id, i);
    else {
      const from = open.get(id);
      if (from === undefined) return;
      keep.add(from);
      keep.add(i);
      open.delete(id);
    }
  });
  return steps.filter((_, i) => keep.has(i));
}

const BUTTONS: AutoclickButton[] = ['left', 'right', 'middle'];

/** Gestes d'un profil, tels que gardés : tout ce qui est invalide est écarté. */
export function cleanGestures(raw: unknown): AutoclickGesture[] {
  if (!Array.isArray(raw)) return [];
  const out: AutoclickGesture[] = [];
  let last = 0;
  for (const v of raw.slice(0, MAX_GESTURES)) {
    const s = (v ?? {}) as Partial<AutoclickGesture>;
    if (typeof s.at !== 'number' || !Number.isFinite(s.at) || typeof s.down !== 'boolean') continue;
    const at = Math.min(MAX_RECORD_MS, Math.max(last, s.at));
    if (s.button && BUTTONS.includes(s.button) && Number.isFinite(s.x) && Number.isFinite(s.y)) {
      out.push({ at, down: s.down, button: s.button, x: Math.round(s.x as number), y: Math.round(s.y as number) });
    } else if (typeof s.key === 'number' && Number.isInteger(s.key) && s.key > 0 && s.key < 255) {
      out.push({ at, down: s.down, key: s.key });
    } else continue;
    last = at;
  }
  return pairUp(out);
}

/** Tout ce que la relecture demande à Windows. */
export interface GestureDriver {
  key(vk: number, down: boolean): void;
  button(button: AutoclickButton, down: boolean): void;
  move(point: AutoclickPoint): void;
}

/** Rejoue les gestes un par un, et sait relâcher ce qui est resté enfoncé. */
export class GesturePlayer {
  private index = 0;
  private readonly held = new Map<string, () => void>();

  constructor(
    private readonly steps: AutoclickGesture[],
    private readonly driver: GestureDriver
  ) {}

  /** Moment du prochain geste, depuis le début du tour ; null = tour fini. */
  get nextAt(): number | null {
    return this.steps[this.index]?.at ?? null;
  }

  /** Joue le prochain geste ; rend l'endroit où la souris a été placée. */
  step(): AutoclickPoint | null {
    const s = this.steps[this.index++];
    if (!s) return null;
    if (s.button) {
      const button = s.button;
      const point = { x: s.x ?? 0, y: s.y ?? 0 };
      this.driver.move(point);
      this.driver.button(button, s.down);
      if (s.down) this.held.set(button, () => this.driver.button(button, false));
      else this.held.delete(button);
      return point;
    }
    const key = s.key as number;
    this.driver.key(key, s.down);
    if (s.down) this.held.set(`k${key}`, () => this.driver.key(key, false));
    else this.held.delete(`k${key}`);
    return null;
  }

  /** Recommence au début, tout relâché. */
  rewind(): void {
    this.release();
    this.index = 0;
  }

  release(): void {
    for (const up of [...this.held.values()].reverse()) up();
    this.held.clear();
  }
}
