/**
 * Dates montrées dans les pages : les dates sont enregistrées en temps
 * universel, le site les montre à l'heure de Paris (celle de Noë), quel que
 * soit le fuseau du conteneur.
 */
const FUSEAU = 'Europe/Paris';

const horloge = new Intl.DateTimeFormat('en-GB', {
  timeZone: FUSEAU,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23'
});

function morceaux(t: number): Record<string, string> {
  return Object.fromEntries(horloge.formatToParts(t).map((p) => [p.type, p.value]));
}

/**
 * « 2026-11-04T10:01:…Z » → « 04/11/2026 11:01 ». Une date seule (filtre) ou
 * sans fuseau est montrée telle quelle ; un texte illisible aussi.
 */
export function dateFr(iso: string | null | undefined): string {
  const s = String(iso ?? '');
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(s);
  if (!m) return s;
  const t = m[4] && /(Z|[+-]\d{2}:?\d{2})$/i.test(s) ? Date.parse(s) : Number.NaN;
  if (Number.isNaN(t)) return `${m[3]}/${m[2]}/${m[1]}${m[4] ? ` ${m[4]}:${m[5]}` : ''}`;
  const p = morceaux(t);
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`;
}

/** Une date de filtre « AAAA-MM-JJ » qui existe, sinon undefined. */
export function jourValide(brut: unknown): string | undefined {
  if (typeof brut !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(brut)) return undefined;
  const t = Date.parse(`${brut}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().startsWith(brut) ? brut : undefined;
}

/** Minuit à Paris au début de ce jour (`plus` jours après), en temps universel. */
export function debutDuJour(jour: string, plus = 0): string {
  const vise = Date.parse(`${jour}T00:00:00Z`) + plus * 86_400_000;
  const decalage = (t: number): number => {
    const p = morceaux(t);
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - t;
  };
  const t = vise - decalage(vise);
  return new Date(vise - decalage(t)).toISOString();
}

/** Le jour de Paris, « AAAA-MM-JJ », pour les noms de fichiers. */
export function jourParis(date: Date): string {
  const p = morceaux(Number.isNaN(date.getTime()) ? Date.now() : date.getTime());
  return `${p.year}-${p.month}-${p.day}`;
}
