/**
 * Minuteurs et rappels du lanceur : gardés en base, ils sonnent par une
 * pop-up. Un rappel dépassé pendant que MultiOutils était fermé (ou le PC en
 * veille) sonne dès que possible, avec l'heure prévue.
 */
import { powerMonitor } from 'electron';
import {
  cleanReminders,
  durationText,
  REMINDERS_MAX,
  type Reminder,
  type ReminderDraft
} from '../common/reminders';
import type { MainHostContext } from './module-registry';

const KEY = 'reminders';
/** Vérifié au moins une fois par minute : l'heure du PC peut changer, le PC dormir. */
const MAX_WAIT = 60_000;
/** Au-delà de ce retard, on précise l'heure prévue. */
const LATE = 90_000;
const SNOOZE = 5 * 60_000;

export interface Reminders {
  list(): Reminder[];
  add(draft: ReminderDraft): Reminder | null;
  remove(id: string): boolean;
  start(): void;
  stop(): void;
}

let current: Reminders | null = null;
/** Accès pour le lanceur, sans que les modules dépendent les uns des autres. */
export const reminders = (): Reminders | null => current;

export function setupReminders(ctx: MainHostContext): Reminders {
  const t = (key: string, vars?: Record<string, string | number>): string => ctx.i18n.t(key, vars);
  let timer: ReturnType<typeof setTimeout> | null = null;
  let seq = 0;
  let running = false;

  let list: Reminder[] = [];
  try {
    const row = ctx.db.prepare('SELECT value FROM settings WHERE key = ?').get(KEY) as { value: string } | undefined;
    list = cleanReminders(JSON.parse(row?.value ?? '[]'));
  } catch {
    // liste illisible : on repart de zéro
  }

  const save = (): void => {
    ctx.db
      .prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
      .run(KEY, JSON.stringify(list));
    ctx.broadcast('reminders:changed');
  };

  const when = (at: number): string =>
    new Date(at).toLocaleString(ctx.i18n.language === 'en' ? 'en-GB' : 'fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
      ...(new Date(at).toDateString() === new Date().toDateString() ? {} : { weekday: 'long', day: 'numeric', month: 'long' })
    });

  const ring = (r: Reminder, late: boolean): void => {
    const body = late
      ? t('reminders.late', { when: when(r.at) })
      : r.durationMs
        ? t('reminders.elapsed', { time: durationText(r.durationMs) })
        : t('reminders.now', { when: when(r.at) });
    ctx.notify(r.label || t('reminders.timerDone'), body, {
      kind: 'app',
      force: true,
      important: true,
      sound: true,
      duration: 0,
      icon: r.durationMs ? 'hourglass' : 'bell',
      actions: [
        { title: t('reminders.snooze'), run: () => void api.add({ label: r.label, at: Date.now() + SNOOZE, durationMs: SNOOZE }) },
        { title: t('reminders.ok'), run: () => undefined }
      ]
    });
  };

  const check = (): void => {
    if (!running) return;
    if (timer) clearTimeout(timer);
    const now = Date.now();
    const due = list.filter((r) => r.at <= now);
    if (due.length) {
      list = list.filter((r) => r.at > now);
      save();
      for (const r of due) ring(r, now - r.at > LATE);
    }
    timer = list.length ? setTimeout(check, Math.min(MAX_WAIT, Math.max(50, list[0].at - Date.now()))) : null;
  };

  const api: Reminders = {
    list: () => list,
    add(draft) {
      if (list.length >= REMINDERS_MAX) return null;
      const now = Date.now();
      const r: Reminder = { id: `r${now.toString(36)}${(++seq).toString(36)}`, createdAt: now, ...draft };
      list = cleanReminders([...list, r]);
      save();
      check();
      return r;
    },
    remove(id) {
      const next = list.filter((r) => r.id !== id);
      if (next.length === list.length) return false;
      list = next;
      save();
      check();
      return true;
    },
    start() {
      running = true;
      powerMonitor.on('resume', check);
      check();
    },
    stop() {
      running = false;
      powerMonitor.removeListener('resume', check);
      if (timer) clearTimeout(timer);
      timer = null;
    }
  };

  // Touche Stream Deck « Minuteurs et rappels » : liste, et arrêt du prochain.
  ctx.registerLocalRoute('GET', /^\/rappels$/, () => ({
    now: Date.now(),
    items: list.map(({ id, label, at, durationMs }) => ({ id, label, at, durationMs: durationMs ?? null }))
  }));
  ctx.registerLocalRoute('POST', /^\/rappels\/arreter$/, (url) => ({ ok: api.remove(url.searchParams.get('id') ?? '') }), { nativeOnly: true });

  current = api;
  return api;
}
