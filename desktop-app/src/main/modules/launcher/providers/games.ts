/**
 * Plugin « Jeux » : jeux installés avec Steam, Epic Games et Battle.net,
 * lancés par leur propre logiciel.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { LauncherAction, LauncherOutcome } from '../../../../common/launcher';
import type { Provider, ProviderItem, ProviderQuery } from '../core/engine';
import { parseBattleNetDb, parseEpicItem, type Game, type GameStore } from '../core/games';
import { bestMatch } from '../core/matcher';
import { steamRunUrl } from '../core/steam';
import { spawnDetached, type LauncherEnv } from './env';
import { SteamLibrary } from './steam';

const programData = (): string => process.env.ProgramData || 'C:\\ProgramData';

/** Fichiers `.item` d'Epic : un par jeu installé. */
async function epicGames(): Promise<Game[]> {
  const dir = path.join(programData(), 'Epic', 'EpicGamesLauncher', 'Data', 'Manifests');
  const names = await fs.promises.readdir(dir).catch(() => [] as string[]);
  const found = new Map<string, Game>();
  for (const n of names.filter((x) => /\.item$/i.test(x))) {
    const game = parseEpicItem(await fs.promises.readFile(path.join(dir, n), 'utf8').catch(() => ''));
    // un fichier peut rester après une désinstallation : le dossier fait foi
    if (game && (!game.dir || fs.existsSync(game.dir))) found.set(game.key, game);
  }
  return [...found.values()];
}

async function battleNetGames(): Promise<{ games: Game[]; client: string | null }> {
  const file = path.join(programData(), 'Battle.net', 'Agent', 'product.db');
  const buf = await fs.promises.readFile(file).catch(() => null);
  if (!buf) return { games: [], client: null };
  const { games, clientDir } = parseBattleNetDb(buf);
  const client = [clientDir, path.join(process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)', 'Battle.net')]
    .filter((d): d is string => !!d)
    .map((d) => path.join(d, 'Battle.net.exe'))
    .find((f) => fs.existsSync(f));
  return { games: games.filter((g) => !g.dir || fs.existsSync(g.dir)), client: client ?? null };
}

export class GameLibrary {
  games: Game[] = [];
  battleNetExe: string | null = null;
  private steam: SteamLibrary;
  private loading: Promise<void> | null = null;
  private loaded = false;

  constructor(private isWin: boolean) {
    this.steam = new SteamLibrary(isWin);
  }

  refresh(): Promise<void> {
    if (!this.isWin) return Promise.resolve();
    // Une seule lecture à la fois : les demandes suivantes attendent la même.
    this.loading ??= (async () => {
      const [, epic, blizzard] = await Promise.all([this.steam.refresh().catch(() => undefined), epicGames(), battleNetGames()]);
      this.battleNetExe = blizzard.client;
      const steam = this.steam.games.map(
        (g): Game => ({ store: 'steam', key: g.appId, name: g.name, dir: g.dir, url: steamRunUrl(g.appId) })
      );
      this.games = [...steam, ...epic, ...blizzard.games].sort((a, b) => a.name.localeCompare(b.name));
      this.loaded = true;
    })().finally(() => (this.loading = null));
    return this.loading;
  }

  /** Attend la première lecture seulement : ensuite, la liste connue répond tout de suite. */
  ensure(): Promise<void> {
    return this.loaded ? Promise.resolve() : this.refresh();
  }

  count(store: GameStore): number {
    return this.games.filter((g) => g.store === store).length;
  }
}

export function createGamesProvider(env: LauncherEnv, library: GameLibrary): Provider {
  const play = (g: Game): LauncherOutcome => {
    if (g.url) void env.openExternal(g.url);
    else if (library.battleNetExe) {
      // Battle.net lit lui-même --exec="launch <code>" ; sans code connu, il s'ouvre simplement
      spawnDetached(library.battleNetExe, g.launchCode ? [`--exec="launch ${g.launchCode}"`] : [], { windowsVerbatimArguments: true });
    } else return { kind: 'error', message: env.t('launcher.games.noBattleNet') };
    return { kind: 'hide' };
  };
  const item = (g: Game, score: number): ProviderItem => ({
    title: g.name,
    subtitle: env.t(g.store === 'battlenet' && !g.launchCode ? 'launcher.games.openBattleNet' : `launcher.games.${g.store}`),
    icon: { kind: 'sprite', name: 'play' },
    score,
    recordKey: g.key,
    secondary: g.dir ? env.t('launcher.action.openFolder') : undefined,
    data: g
  });
  const openDir = (g: Game): LauncherOutcome => {
    void env.openPath(g.dir as string);
    return { kind: 'hide' };
  };
  return {
    id: 'steam',
    global: true,
    async query({ parsed, byKeyword }: ProviderQuery): Promise<ProviderItem[]> {
      await library.ensure();
      const search = parsed.search;
      // mot-clé tapé seul : tous les jeux
      if (!search) return byKeyword ? library.games.map((g) => item(g, 100)) : [];
      const out: ProviderItem[] = [];
      for (const g of library.games) {
        const m = bestMatch(search, [{ text: g.name, weight: 1 }]);
        if (m) out.push({ ...item(g, m.score), titleHl: m.indices, priority: 8 });
      }
      return out;
    },
    execute(it, mode): LauncherOutcome {
      const g = it.data as Game;
      return mode === 'secondary' && g.dir ? openDir(g) : play(g);
    },
    actions(it): LauncherAction[] {
      const g = it.data as Game;
      const list: LauncherAction[] = [{ id: 'play', title: env.t('launcher.steam.play'), icon: 'play', hint: 'Entrée' }];
      if (g.dir) list.push({ id: 'folder', title: env.t('launcher.action.openFolder'), icon: 'folderopen', hint: 'Ctrl Entrée' });
      if (g.store === 'steam') list.push({ id: 'store', title: env.t('launcher.steam.store'), icon: 'external' });
      return list;
    },
    runAction(it, actionId): LauncherOutcome {
      const g = it.data as Game;
      if (actionId === 'folder' && g.dir) return openDir(g);
      if (actionId === 'store' && g.store === 'steam') {
        void env.openExternal(`steam://store/${g.key}`);
        return { kind: 'hide' };
      }
      return play(g);
    }
  };
}
