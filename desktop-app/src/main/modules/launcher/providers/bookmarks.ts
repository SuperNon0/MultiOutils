/**
 * Favoris des navigateurs (plugin BrowserBookmark de Flow) : Chrome, Edge,
 * Brave, Vivaldi, Chromium (fichier JSON « Bookmarks » de chaque profil) et
 * Firefox (places.sqlite, lu sur une COPIE — le fichier d'origine est
 * verrouillé quand Firefox est ouvert).
 */
import Database from 'better-sqlite3';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { LauncherAction, LauncherOutcome } from '../../../../common/launcher';
import type { Provider, ProviderItem, ProviderQuery } from '../core/engine';
import { bestMatch } from '../core/matcher';
import {
  dedupeBookmarks,
  FIREFOX_BOOKMARKS_SQL,
  mapFirefoxRows,
  parseChromiumBookmarks,
  type Bookmark
} from '../core/parsers';
import type { LauncherEnv } from './env';

function chromiumRoots(): Array<{ name: string; dir: string }> {
  const local = process.env.LOCALAPPDATA;
  const home = os.homedir();
  if (process.platform === 'win32' && local) {
    return [
      { name: 'Chrome', dir: path.join(local, 'Google', 'Chrome', 'User Data') },
      { name: 'Edge', dir: path.join(local, 'Microsoft', 'Edge', 'User Data') },
      { name: 'Brave', dir: path.join(local, 'BraveSoftware', 'Brave-Browser', 'User Data') },
      { name: 'Vivaldi', dir: path.join(local, 'Vivaldi', 'User Data') },
      { name: 'Chromium', dir: path.join(local, 'Chromium', 'User Data') }
    ];
  }
  if (process.platform === 'darwin') {
    const sup = path.join(home, 'Library', 'Application Support');
    return [
      { name: 'Chrome', dir: path.join(sup, 'Google', 'Chrome') },
      { name: 'Edge', dir: path.join(sup, 'Microsoft Edge') },
      { name: 'Brave', dir: path.join(sup, 'BraveSoftware', 'Brave-Browser') }
    ];
  }
  const cfg = path.join(home, '.config');
  return [
    { name: 'Chrome', dir: path.join(cfg, 'google-chrome') },
    { name: 'Chromium', dir: path.join(cfg, 'chromium') },
    { name: 'Edge', dir: path.join(cfg, 'microsoft-edge') },
    { name: 'Brave', dir: path.join(cfg, 'BraveSoftware', 'Brave-Browser') }
  ];
}

function firefoxProfilesDir(): string {
  if (process.platform === 'win32') return path.join(process.env.APPDATA ?? '', 'Mozilla', 'Firefox', 'Profiles');
  if (process.platform === 'darwin') return path.join(os.homedir(), 'Library', 'Application Support', 'Firefox', 'Profiles');
  return path.join(os.homedir(), '.mozilla', 'firefox');
}

const listDirs = async (dir: string): Promise<string[]> => {
  const entries = await fs.promises.readdir(dir, { withFileTypes: true }).catch(() => []);
  return entries.filter((e) => e.isDirectory()).map((e) => path.join(dir, e.name));
};

/** Date et taille d'un fichier : inchangées, il n'est pas relu (null : absent). */
const stampOf = async (file: string): Promise<string | null> => {
  const s = await fs.promises.stat(file).catch(() => null);
  return s?.isFile() ? `${s.mtimeMs}:${s.size}` : null;
};

const FRESH_MS = 10 * 60_000;

export class BookmarkIndex {
  items: Bookmark[] = [];
  private loadedAt = 0;
  private job: Promise<void> | null = null;
  private files = new Map<string, { stamp: string; list: Bookmark[] }>();

  constructor(
    private tmpDir: string,
    private roots: Array<{ name: string; dir: string }> = chromiumRoots(),
    private firefoxDir: string = firefoxProfilesDir()
  ) {}

  /** Relit les favoris en arrière-plan ; la liste connue sert en attendant. */
  load(): Promise<void> {
    return (this.job ??= this.read()
      .catch(() => undefined)
      .finally(() => {
        this.loadedAt = Date.now();
        this.job = null;
      }));
  }

  /** Attend la toute première lecture, puis ne fait plus jamais attendre. */
  async ensureFresh(): Promise<void> {
    if (this.loadedAt === 0) return this.load();
    if (Date.now() - this.loadedAt > FRESH_MS) void this.load();
  }

  private async read(): Promise<void> {
    const seen = new Map<string, { stamp: string; list: Bookmark[] }>();
    const one = async (file: string, stamp: string | null, parse: () => Promise<Bookmark[]>): Promise<void> => {
      if (!stamp) return; // pas de favoris dans ce profil
      const known = this.files.get(file);
      if (known?.stamp === stamp) {
        seen.set(file, known);
        return;
      }
      try {
        seen.set(file, { stamp, list: await parse() });
      } catch {
        // fichier en cours d'écriture ou illisible : on garde ce qu'on en savait
        if (known) seen.set(file, known);
      }
    };

    for (const { name, dir } of this.roots) {
      for (const profile of await listDirs(dir)) {
        const file = path.join(profile, 'Bookmarks');
        const base = path.basename(profile);
        await one(file, await stampOf(file), async () =>
          parseChromiumBookmarks(await fs.promises.readFile(file, 'utf8'), base === 'Default' ? name : `${name} (${base})`)
        );
      }
    }
    for (const profile of await listDirs(this.firefoxDir)) {
      const places = path.join(profile, 'places.sqlite');
      const main = await stampOf(places);
      await one(places, main && `${main}|${await stampOf(`${places}-wal`)}`, () => this.firefox(places, path.basename(profile)));
    }
    this.files = seen;
    this.items = dedupeBookmarks([...seen.values()].flatMap((f) => f.list));
  }

  private async firefox(places: string, profile: string): Promise<Bookmark[]> {
    const copy = path.join(this.tmpDir, `places-${profile}.sqlite`);
    try {
      await fs.promises.mkdir(this.tmpDir, { recursive: true });
      await fs.promises.copyFile(places, copy);
      // le journal WAL contient les ajouts récents non encore fusionnés
      if (await stampOf(`${places}-wal`)) await fs.promises.copyFile(`${places}-wal`, `${copy}-wal`);
      // c'est notre copie : ouverture en écriture pour que SQLite puisse rejouer le WAL
      const db = new Database(copy, { fileMustExist: true });
      try {
        return mapFirefoxRows(db.prepare(FIREFOX_BOOKMARKS_SQL).all() as Array<{ title: string | null; url: string | null }>);
      } finally {
        db.close();
      }
    } finally {
      await Promise.all([copy, `${copy}-wal`, `${copy}-shm`].map((f) => fs.promises.rm(f, { force: true }).catch(() => undefined)));
    }
  }
}

export function createBookmarksProvider(env: LauncherEnv, index: BookmarkIndex): Provider {
  return {
    id: 'bookmarks',
    global: true,
    async query({ parsed }: ProviderQuery): Promise<ProviderItem[]> {
      const search = parsed.search;
      if (!search) return [];
      await index.ensureFresh();
      const out: ProviderItem[] = [];
      for (const b of index.items) {
        const host = b.url.replace(/^\w+:\/\/(www\.)?/, '');
        const m = bestMatch(search, [
          { text: b.title, weight: 1 },
          { text: host, weight: 0.8 }
        ]);
        if (!m) continue;
        out.push({
          title: b.title,
          subtitle: `${b.source} · ${b.url}`,
          icon: { kind: 'sprite', name: 'bookmark' },
          score: m.score,
          titleHl: m.field === 0 ? m.indices : undefined,
          recordKey: b.url,
          data: b
        });
      }
      return out;
    },
    execute(item): LauncherOutcome {
      void env.openExternal((item.data as Bookmark).url);
      return { kind: 'hide' };
    },
    actions(): LauncherAction[] {
      return [
        { id: 'open', title: env.t('launcher.action.openBrowser'), icon: 'external', hint: 'Entrée' },
        { id: 'copy', title: env.t('launcher.action.copyUrl'), icon: 'copy' }
      ];
    },
    runAction(item, actionId): LauncherOutcome {
      const b = item.data as Bookmark;
      if (actionId === 'copy') env.copyText(b.url);
      else void env.openExternal(b.url);
      return { kind: 'hide' };
    }
  };
}
