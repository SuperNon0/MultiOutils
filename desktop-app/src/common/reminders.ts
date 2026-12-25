/**
 * Minuteurs et rappels tapés dans le lanceur (« 10 min pâtes », « 18h appeler
 * Paul »). Lecture du texte et liste gardée : logique pure, testée.
 */
export interface Reminder {
  id: string;
  /** Ce qu'il faut rappeler ('' = minuteur sans nom). */
  label: string;
  /** Moment où il sonne (ms). */
  at: number;
  createdAt: number;
  /** Minuteur : durée d'origine. Absent = rappel à une heure donnée. */
  durationMs?: number;
}

export type ReminderDraft = Pick<Reminder, 'label' | 'at' | 'durationMs'>;

export const REMINDER_LABEL_MAX = 80;
export const REMINDERS_MAX = 50;
const DAY = 86_400_000;
/** Au-delà d'un an, c'est une faute de frappe. */
const MAX_AHEAD = 366 * DAY;

const SECOND = '(?:secondes?|seconds?|secs?|s)';
const MINUTE = '(?:minutes?|mins?|mn)';
const HOUR = '(?:heures?|hours?|hrs?|h)';
const NUM = '(\\d+(?:[.,]\\d+)?)';

const WEEKDAYS: Record<string, number> = {
  dimanche: 0, lundi: 1, mardi: 2, mercredi: 3, jeudi: 4, vendredi: 5, samedi: 6,
  sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6
};
const DAYS = `(?:demain|tomorrow|aujourd'hui|today|après-demain|apres-demain|${Object.keys(WEEKDAYS).join('|')})`;

/** Mots d'introduction sans importance : « rappelle-moi de… », « minuteur… ». */
const INTRO = /^(?:rappelle[- ]?moi|rappels?|minuteurs?|minuterie|timers?|alarme|remind me|reminder|set a timer)\b[\s:,]*/i;
const LINK = /^(?:de |d'|du |pour |qu'|que |to |for |[-–:,]\s*)+/i;

const cleanLabel = (s: string): string =>
  s.trim().replace(INTRO, '').replace(LINK, '').replace(/[\s,:–-]+$/, '').replace(/\s+/g, ' ').trim().slice(0, REMINDER_LABEL_MAX);

const n = (s: string | undefined): number => (s ? Number(s.replace(',', '.')) : 0);

interface Found {
  draft: Omit<ReminderDraft, 'label'>;
  /** Longueur lue au début du texte. */
  length: number;
}

function duration(text: string, now: number): Found | null {
  const patterns: Array<[RegExp, (m: RegExpExecArray) => number]> = [
    // 1 h 30, 1h30min, 2 heures 15 minutes
    [new RegExp(`^${NUM}\\s*${HOUR}\\s*(?:et\\s*|and\\s*)?(\\d{1,2})(?:\\s*${MINUTE})?(?![\\d\\p{L}])`, 'iu'), (m) => n(m[1]) * 3600 + n(m[2]) * 60],
    [new RegExp(`^${NUM}\\s*${MINUTE}\\s*(?:et\\s*|and\\s*)?(\\d{1,2})(?:\\s*${SECOND})?(?![\\d\\p{L}])`, 'iu'), (m) => n(m[1]) * 60 + n(m[2])],
    [new RegExp(`^${NUM}\\s*${HOUR}(?![\\d\\p{L}])`, 'iu'), (m) => n(m[1]) * 3600],
    [new RegExp(`^${NUM}\\s*${MINUTE}(?![\\d\\p{L}])`, 'iu'), (m) => n(m[1]) * 60],
    [new RegExp(`^${NUM}\\s*${SECOND}(?![\\d\\p{L}])`, 'iu'), (m) => n(m[1])]
  ];
  for (const [re, seconds] of patterns) {
    const m = re.exec(text);
    if (!m) continue;
    const ms = Math.round(seconds(m) * 1000);
    if (ms < 1000 || ms > 30 * DAY) return null;
    return { draft: { at: now + ms, durationMs: ms }, length: m[0].length };
  }
  return null;
}

/** Heure du jour, avec « demain » ou un jour de la semaine devant. */
function clock(text: string, now: number): Found | null {
  const re = new RegExp(
    `^(?:(${DAYS})\\s+)?(?:(?:à|a|at|vers)\\s+)?(\\d{1,2})(?:\\s*(?:h|heures?)\\s*(\\d{2})?|:(\\d{2}))?\\s*(am|pm)?(?![\\d:\\p{L}])(?:\\s+(${DAYS})(?!\\p{L}))?`,
    'iu'
  );
  const m = re.exec(text);
  if (!m) return null;
  // un nombre seul n'est pas une heure
  if (!/h|:|am|pm/i.test(m[0].replace(new RegExp(DAYS, 'gi'), ''))) return null;
  let hour = Number(m[2]);
  const minute = Number(m[3] ?? m[4] ?? 0);
  const half = m[5]?.toLowerCase();
  if (half) {
    if (hour < 1 || hour > 12) return null;
    hour = (hour % 12) + (half === 'pm' ? 12 : 0);
  }
  if (hour > 23 || minute > 59) return null;
  const day = (m[1] ?? m[6])?.toLowerCase();
  const at = new Date(now);
  at.setHours(hour, minute, 0, 0);
  if (day === 'demain' || day === 'tomorrow') at.setDate(at.getDate() + 1);
  else if (day === 'après-demain' || day === 'apres-demain') at.setDate(at.getDate() + 2);
  else if (day && day in WEEKDAYS) {
    let ahead = (WEEKDAYS[day] - at.getDay() + 7) % 7;
    if (ahead === 0 && at.getTime() <= now) ahead = 7;
    at.setDate(at.getDate() + ahead);
  } else if (at.getTime() <= now) {
    if (day) return null; // « aujourd'hui 9h » déjà passé
    at.setDate(at.getDate() + 1);
  }
  return { draft: { at: at.getTime() }, length: m[0].length };
}

/**
 * Lit un minuteur ou un rappel ; plusieurs lectures possibles quand le texte
 * est ambigu (« 1h30 gâteau » : dans 1 h 30, ou à 1 h 30), la plus probable
 * d'abord. Liste vide = ce n'est ni l'un ni l'autre.
 */
export function readReminder(query: string, now: number): Array<ReminderDraft & { sure: boolean }> {
  let text = query.trim().replace(/[’`]/g, "'").replace(/\s+/g, ' ');
  if (text.length < 2 || text.length > 160) return [];
  const intro = INTRO.test(text);
  text = text.replace(INTRO, '');

  const read = (part: string): Found[] => {
    const inWords = /^(?:dans|in|pendant|for)\s+/i.exec(part);
    if (inWords) {
      const d = duration(part.slice(inWords[0].length), now);
      return d ? [{ ...d, length: d.length + inWords[0].length }] : [];
    }
    if (/^(?:à|a|at|vers)\s+\d/i.test(part)) {
      const c = clock(part, now);
      return c ? [c] : [];
    }
    const d = duration(part, now);
    const c = clock(part, now);
    if (d && c) {
      // « 18h » est une heure, « 2h » plutôt une durée ; « 2 heures » toujours une durée
      if (/heures?|hours?|min|mn/i.test(part.slice(0, d.length))) return [d];
      const same = c.length >= d.length;
      if (!same) return [d];
      return Number.parseInt(part, 10) >= 7 ? [c, d] : [d, c];
    }
    return d ? [d] : c ? [c] : [];
  };

  const found = read(text);
  if (found.length) {
    return found.map((f) => ({ ...f.draft, label: cleanLabel(text.slice(f.length)), sure: true })).filter((r) => r.at - now <= MAX_AHEAD);
  }
  // moment à la fin : « pâtes 10 min », « appeler Paul à 18h »
  for (const m of text.matchAll(/\s+(?=(?:dans|in|à|a|at|vers|demain|tomorrow|\d))/gi)) {
    const start = (m.index ?? 0) + m[0].length;
    const tail = text.slice(start);
    const end = read(tail).filter((f) => f.length === tail.length);
    if (end.length) {
      return end.map((f) => ({ ...f.draft, label: cleanLabel(text.slice(0, m.index)), sure: intro })).filter((r) => r.at - now <= MAX_AHEAD);
    }
  }
  return [];
}

/** Liste lue sur disque : tout ce qui est invalide est écarté. */
export function cleanReminders(raw: unknown): Reminder[] {
  if (!Array.isArray(raw)) return [];
  const out: Reminder[] = [];
  for (const v of raw) {
    const r = (v ?? {}) as Partial<Reminder>;
    if (typeof r.id !== 'string' || !r.id || typeof r.at !== 'number' || !Number.isFinite(r.at)) continue;
    if (out.some((x) => x.id === r.id)) continue;
    out.push({
      id: r.id,
      label: typeof r.label === 'string' ? r.label.slice(0, REMINDER_LABEL_MAX) : '',
      at: r.at,
      createdAt: typeof r.createdAt === 'number' ? r.createdAt : r.at,
      ...(typeof r.durationMs === 'number' && r.durationMs > 0 ? { durationMs: r.durationMs } : {})
    });
  }
  return out.sort((a, b) => a.at - b.at).slice(0, REMINDERS_MAX);
}

/** Temps restant : « 9:05 », « 1:02:03 ». */
export function countdown(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const two = (v: number): string => String(v).padStart(2, '0');
  return h ? `${h}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
}

/** Durée en mots courts : « 10 min », « 1 h 30 », « 45 s ». */
export function durationText(ms: number): string {
  const s = Math.round(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor(s / 60) % 60;
  const r = s % 60;
  if (h) return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
  if (m) return r ? `${m} min ${r} s` : `${m} min`;
  return `${r} s`;
}
