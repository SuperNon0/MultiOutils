import type { WebSound } from '../../../common/audio';

/**
 * Recherche de sons sur Myinstants (pas d'API officielle : on lit les pages
 * publiques comme un navigateur). La recherche du site ne tolère ni fautes ni
 * accents : on l'interroge avec quelques variantes de la demande, on fusionne
 * et on trie nous-mêmes par pertinence. Peu de requêtes (variantes limitées,
 * cache), uniquement quand on lance une recherche.
 */

export const MYINSTANTS = 'https://www.myinstants.com';
const HOSTS = new Set(['www.myinstants.com', 'myinstants.com']);
/** Nombre maximal de pages demandées pour une recherche. */
export const MAX_QUERIES = 6;

/** Adresse Myinstants sûre (https, bon domaine) ou null. */
export function siteUrl(raw: string, base = MYINSTANTS): URL | null {
  try {
    const url = new URL(raw.trim(), base);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (!HOSTS.has(url.hostname.toLowerCase())) return null;
    url.protocol = 'https:';
    url.hostname = 'www.myinstants.com';
    return url;
  } catch {
    return null;
  }
}

/** Lien direct vers un fichier son du site (/media/sounds/…). */
export function soundFileUrl(raw: string): string | null {
  const url = siteUrl(raw);
  return url && /^\/media\/sounds\/[^/?#]+\.(mp3|ogg|wav|m4a)$/i.test(url.pathname) ? url.href : null;
}

/** Page d'un son (/fr/instant/slug/ ou /instant/slug/). */
export function instantPageUrl(raw: string): string | null {
  const url = siteUrl(raw);
  return url && /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?instant\/[^/]+\/?$/i.test(url.pathname) ? url.origin + url.pathname : null;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
export function decodeHtml(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_m, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_m, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&([a-z]+);/gi, (match, name: string) => ENTITIES[name.toLowerCase()] ?? match)
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Résultats d'une page de recherche ou de liste. Chaque bouton du site porte
 * `onclick="play('/media/sounds/x.mp3', …)"`, suivi du lien vers la page du son.
 * Si la mise en page change et qu'on ne trouve plus les `play(`, on garde au
 * moins les liens des pages (le fichier sera lu sur la page au moment voulu).
 */
export function parseSearchPage(html: string): WebSound[] {
  const found: WebSound[] = [];
  const seen = new Set<string>();
  const link = /<a\b[^>]*href="((?:\/[a-z]{2}(?:-[a-z]{2})?)?\/instant\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  const plays = [...html.matchAll(/play\(\s*'([^']+?\.(?:mp3|ogg|wav|m4a))'/gi)];
  if (plays.length) {
    for (let index = 0; index < plays.length; index++) {
      const start = plays[index].index ?? 0;
      const end = plays[index + 1]?.index ?? Math.min(html.length, start + 4000);
      const before = html.slice(Math.max(0, start - 600), start);
      const block = html.slice(start, end);
      const file = soundFileUrl(decodeHtml(plays[index][1]));
      link.lastIndex = 0;
      const anchor = link.exec(block);
      const page = anchor ? instantPageUrl(decodeHtml(anchor[1])) : null;
      const title = anchor ? decodeHtml(anchor[2].replace(/<[^>]+>/g, ' ')) : '';
      const color = [...before.matchAll(/background-color:\s*(#[0-9a-f]{3,8})/gi)].pop()?.[1] ?? null;
      const key = file ?? page;
      if (!key || seen.has(key)) continue;
      seen.add(key);
      found.push({ title: title || nameFromFile(file ?? page ?? ''), file, page, color });
    }
    return found;
  }
  for (const anchor of html.matchAll(link)) {
    const page = instantPageUrl(decodeHtml(anchor[1]));
    const title = decodeHtml(anchor[2].replace(/<[^>]+>/g, ' '));
    if (!page || !title || seen.has(page)) continue;
    seen.add(page);
    found.push({ title, file: null, page, color: null });
  }
  return found;
}

function meta(html: string, property: string): string | null {
  for (const tag of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attrs = tag[0];
    const name = /(?:property|name)="([^"]+)"/i.exec(attrs)?.[1];
    if (name?.toLowerCase() === property) return decodeHtml(/content="([^"]*)"/i.exec(attrs)?.[1] ?? '') || null;
  }
  return null;
}

/** Page d'un son : son fichier (og:audio, bouton Télécharger ou play) et son titre. */
export function parseInstantPage(html: string, page: string): WebSound | null {
  const candidates = [
    meta(html, 'og:audio'), meta(html, 'og:audio:url'),
    /href="([^"]*\/media\/sounds\/[^"]+)"/i.exec(html)?.[1],
    /play\(\s*'([^']+?\.(?:mp3|ogg|wav|m4a))'/i.exec(html)?.[1]
  ];
  const file = candidates.map((item) => item ? soundFileUrl(decodeHtml(item)) : null).find(Boolean) ?? null;
  if (!file) return null;
  const raw = meta(html, 'og:title') ?? /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html)?.[1] ?? '';
  const title = decodeHtml(raw.replace(/<[^>]+>/g, ' ')).replace(/\s*[-–|]\s*myinstants.*$/i, '').trim();
  return { title: title || nameFromFile(file), file, page, color: null };
}

export function nameFromFile(file: string): string {
  const base = decodeURIComponent(file.split('/').filter(Boolean).pop() ?? '').replace(/\.[a-z0-9]+$/i, '');
  return base.replace(/[_-]+/g, ' ').replace(/\s+\d+$/, '').trim() || 'Son';
}

/* ---------- Pertinence ---------- */

/** Minuscules, sans accents ni ponctuation. */
export function normalize(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/['’`]/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
}

const STOP = new Set(['le', 'la', 'les', 'un', 'une', 'des', 'de', 'du', 'et', 'a', 'au', 'en', 'the', 'of', 'son', 'sound', 'bruit']);

function words(text: string): string[] {
  return normalize(text).split(' ').filter((word) => word && !STOP.has(word));
}

/** Distance d'édition bornée (au-delà de `max`, renvoie max + 1). */
export function distance(a: string, b: string, max = 2): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let previous = Array.from({ length: b.length + 1 }, (_v, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, row[j]);
    }
    if (best > max) return max + 1;
    previous = row;
  }
  return previous[b.length];
}

/** Proximité d'un titre avec la demande (0 = rien en commun). */
export function relevance(title: string, query: string): number {
  const wanted = words(query);
  const have = words(title);
  if (!wanted.length || !have.length) return 0;
  let total = 0;
  for (const word of wanted) {
    let best = 0;
    for (const other of have) {
      if (other === word) best = Math.max(best, 3);
      else if (other.startsWith(word) || (word.length >= 4 && word.startsWith(other) && other.length >= 3)) best = Math.max(best, 2);
      else if (word.length >= 4 && distance(word, other, word.length >= 7 ? 2 : 1) <= (word.length >= 7 ? 2 : 1)) best = Math.max(best, 1.5);
      else if (word.length >= 3 && other.includes(word)) best = Math.max(best, 1);
    }
    total += best;
  }
  let score = total / wanted.length;
  const phrase = normalize(query);
  const name = normalize(title);
  if (phrase && name.includes(phrase)) score += 2;
  if (name === phrase) score += 1;
  return score;
}

/**
 * Recherches à envoyer au site : la demande telle quelle, sans accents, puis
 * les mots les plus parlants seuls (le site cherche la suite exacte de lettres).
 * Les propositions de l'IA passent en premier après la demande.
 */
export function queryVariants(query: string, extra: string[] = []): string[] {
  const clean = query.replace(/\s+/g, ' ').trim();
  const list: string[] = [];
  const push = (value: string): void => {
    const text = value.replace(/\s+/g, ' ').trim().slice(0, 80);
    if (text.length >= 2 && !list.some((item) => item.toLowerCase() === text.toLowerCase())) list.push(text);
  };
  push(clean);
  const plain = clean.normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (plain !== clean) push(plain);
  for (const item of extra) push(item);
  const parts = words(clean).filter((word) => word.length >= 4).sort((a, b) => b.length - a.length);
  if (parts.length >= 2) for (const word of parts.slice(0, 2)) push(word);
  return list.slice(0, MAX_QUERIES);
}

/** Lit la réponse de l'IA : un tableau JSON de courtes recherches. */
export function readAiQueries(text: string): string[] {
  const match = /\[[\s\S]*\]/.exec(text);
  if (!match) return [];
  try {
    const value = JSON.parse(match[0]) as unknown;
    return Array.isArray(value)
      ? value.filter((item): item is string => typeof item === 'string').map((item) => item.trim()).filter((item) => item.length >= 2 && item.length <= 60).slice(0, 4)
      : [];
  } catch {
    return [];
  }
}

/**
 * Fusionne les résultats des variantes et les trie : pertinence du titre
 * d'abord, puis place dans les résultats du site (ordre de popularité) et
 * nombre de variantes qui ont trouvé le même son.
 */
export function rankResults(query: string, lists: WebSound[][], extra: string[] = []): WebSound[] {
  const merged = new Map<string, { sound: WebSound; score: number }>();
  lists.forEach((list, listIndex) => {
    list.forEach((sound, position) => {
      const key = sound.file ?? sound.page ?? sound.title;
      const best = Math.max(relevance(sound.title, query), ...extra.map((item) => relevance(sound.title, item) * 0.9));
      const bonus = 1 / (1 + position / 4) * (listIndex === 0 ? 1 : 0.6);
      const found = merged.get(key);
      if (found) found.score += 0.4;
      else merged.set(key, { sound, score: best * 2 + bonus });
    });
  });
  return [...merged.values()].sort((a, b) => b.score - a.score).map((item) => item.sound);
}

/* ---------- Accès au site ---------- */

type Fetcher = (url: string, init?: { signal?: AbortSignal }) => Promise<Response>;

interface Cached { at: number; value: WebSound[] }

export class MyInstants {
  private readonly cache = new Map<string, Cached>();

  constructor(private readonly fetcher: Fetcher, private readonly ttl = 15 * 60_000) {}

  /** Une page de résultats du site (en cache 15 min). */
  async searchPage(query: string, page = 1): Promise<WebSound[]> {
    const url = new URL('/fr/search/', MYINSTANTS);
    url.searchParams.set('name', query);
    if (page > 1) url.searchParams.set('page', String(page));
    const key = url.href;
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < this.ttl) return hit.value;
    const response = await this.fetcher(key, { signal: AbortSignal.timeout(10_000) });
    if (response.status === 404) return this.remember(key, []);
    if (!response.ok) throw new Error('sound-web');
    return this.remember(key, parseSearchPage(await response.text()));
  }

  private remember(key: string, value: WebSound[]): WebSound[] {
    if (this.cache.size > 200) this.cache.delete(this.cache.keys().next().value as string);
    this.cache.set(key, { at: Date.now(), value });
    return value;
  }

  /** Recherche complète : variantes en parallèle (3 à la fois), fusion, tri. */
  async search(query: string, extra: string[] = [], page = 1): Promise<WebSound[]> {
    const variants = queryVariants(query, extra);
    const lists: WebSound[][] = new Array(variants.length).fill([]);
    let failures = 0;
    for (let index = 0; index < variants.length; index += 3) {
      await Promise.all(variants.slice(index, index + 3).map(async (variant, offset) => {
        try {
          lists[index + offset] = await this.searchPage(variant, page);
        } catch {
          failures++;
        }
      }));
    }
    if (failures === variants.length) throw new Error('sound-web');
    return rankResults(query, lists, extra).slice(0, 60);
  }

  /** Son d'une page Myinstants (lien collé, ou résultat sans fichier). */
  async resolve(raw: string): Promise<WebSound> {
    const file = soundFileUrl(raw);
    if (file) return { title: nameFromFile(file), file, page: null, color: null };
    const page = instantPageUrl(raw);
    if (!page) throw new Error('sound-link');
    const response = await this.fetcher(page, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) throw new Error('sound-link');
    const sound = parseInstantPage(await response.text(), page);
    if (!sound) throw new Error('sound-link');
    return sound;
  }

  /** Télécharge le fichier (50 Mo au plus). */
  async download(file: string): Promise<Buffer> {
    const url = soundFileUrl(file);
    if (!url) throw new Error('sound-link');
    const response = await this.fetcher(url, { signal: AbortSignal.timeout(30_000) });
    if (!response.ok) throw new Error('sound-web');
    const size = Number(response.headers.get('content-length') ?? 0);
    if (size > 50 * 1024 * 1024) throw new Error('audio-size');
    const data = Buffer.from(await response.arrayBuffer());
    if (data.length > 50 * 1024 * 1024) throw new Error('audio-size');
    if (data.length < 200) throw new Error('sound-web');
    return data;
  }
}

export const AI_SYSTEM = [
  'Tu aides à trouver des sons sur Myinstants, un site de boutons sons (mèmes, répliques de films et de séries, youtubeurs, jeux), avec beaucoup de sons français.',
  'La recherche du site ne trouve que les titres qui contiennent exactement les lettres tapées, sans tolérer les fautes.',
  'À partir de la demande, propose jusqu\'à 4 recherches très courtes (1 à 3 mots) qui ont le plus de chances de figurer dans le titre du son :',
  'orthographe corrigée, nom exact de la réplique ou du mème, mot-clé principal, variante anglaise si le mème est connu sous ce nom.',
  'Réponds uniquement par un tableau JSON de chaînes, sans autre texte.'
].join(' ');
