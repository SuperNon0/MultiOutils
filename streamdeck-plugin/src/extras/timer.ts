/**
 * Logique du minuteur (sans Stream Deck, testée).
 * Appui court : démarre, met en pause, reprend, ou arrête la sonnerie.
 * Appui long : remet à zéro.
 */

export interface TimerSettings {
  minutes?: number | string;
  secondes?: number | string;
  nom?: string;
  /** Prévenir aussi dans MultiOutils quand il sonne (oui par défaut). */
  prevenir?: boolean;
}

export const MAX_MS = 24 * 3600_000;
const DEFAULT_MS = 5 * 60_000;

function num(value: unknown): number {
  const n = typeof value === 'string' ? Number(value.replace(',', '.')) : typeof value === 'number' ? value : NaN;
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** Durée réglée, entre 1 s et 24 h (5 min si rien n'est réglé). */
export function durationOf(s: TimerSettings): number {
  const ms = Math.round((num(s.minutes) * 60 + num(s.secondes)) * 1000);
  if (ms <= 0) return DEFAULT_MS;
  return Math.min(MAX_MS, Math.max(1000, ms));
}

export interface TimerState {
  state: 'idle' | 'running' | 'paused' | 'done';
  durationMs: number;
  /** Fin prévue (en marche). */
  endsAt: number;
  /** Temps qui reste (en pause). */
  leftMs: number;
}

export function newTimer(durationMs: number): TimerState {
  return { state: 'idle', durationMs, endsAt: 0, leftMs: durationMs };
}

export function remaining(t: TimerState, now: number): number {
  if (t.state === 'running') return Math.max(0, t.endsAt - now);
  if (t.state === 'done') return 0;
  return t.leftMs;
}

/** Appui court. */
export function press(t: TimerState, now: number): TimerState {
  switch (t.state) {
    case 'idle':
      return { ...t, state: 'running', endsAt: now + t.durationMs };
    case 'running':
      return { ...t, state: 'paused', leftMs: Math.max(0, t.endsAt - now) };
    case 'paused':
      return { ...t, state: 'running', endsAt: now + t.leftMs };
    default:
      return newTimer(t.durationMs);
  }
}

/** Appui long. */
export function reset(t: TimerState): TimerState {
  return newTimer(t.durationMs);
}

/** Avance le temps : true si le minuteur vient de sonner. */
export function tick(t: TimerState, now: number): { timer: TimerState; rang: boolean } {
  if (t.state === 'running' && now >= t.endsAt) return { timer: { ...t, state: 'done', leftMs: 0 }, rang: true };
  return { timer: t, rang: false };
}

/** Nouvelle durée réglée : prise en compte tout de suite si le minuteur est arrêté. */
export function withDuration(t: TimerState, durationMs: number): TimerState {
  if (t.durationMs === durationMs) return t;
  return t.state === 'idle' ? newTimer(durationMs) : { ...t, durationMs };
}
