/**
 * Jeux Steam installés, dans toutes les bibliothèques. Le plugin « Jeux » du
 * lanceur (games.ts) les réunit avec ceux d'Epic et de Battle.net.
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { parseAppManifest, parseLibraryFolders, type SteamGame } from '../core/steam';

/** Dossier d'installation de Steam (registre, sinon emplacements habituels). */
function steamRoot(): Promise<string | null> {
  const candidates = [
    process.env['ProgramFiles(x86)'] && path.join(process.env['ProgramFiles(x86)'], 'Steam'),
    process.env.ProgramFiles && path.join(process.env.ProgramFiles, 'Steam'),
    'C:\\Program Files (x86)\\Steam'
  ].filter((p): p is string => !!p);
  return new Promise((resolve) => {
    execFile('reg', ['query', 'HKCU\\Software\\Valve\\Steam', '/v', 'SteamPath'], { windowsHide: true }, (err, out) => {
      const m = !err && /SteamPath\s+REG_SZ\s+(.+)/i.exec(String(out));
      const fromReg = m ? path.normalize(m[1].trim()) : null;
      resolve([fromReg, ...candidates].find((p) => !!p && fs.existsSync(p)) ?? null);
    });
  });
}

export class SteamLibrary {
  games: SteamGame[] = [];
  private loading: Promise<void> | null = null;

  constructor(private isWin: boolean) {}

  refresh(): Promise<void> {
    if (!this.isWin) return Promise.resolve();
    this.loading = (async () => {
      const root = await steamRoot();
      if (!root) {
        this.games = [];
        return;
      }
      const libs = new Set([root]);
      try {
        const vdf = await fs.promises.readFile(path.join(root, 'steamapps', 'libraryfolders.vdf'), 'utf8');
        for (const p of parseLibraryFolders(vdf)) libs.add(path.normalize(p));
      } catch {
        // pas de fichier : seule la bibliothèque principale
      }
      const found = new Map<string, SteamGame>();
      for (const lib of libs) {
        const dir = path.join(lib, 'steamapps');
        let names: string[] = [];
        try {
          names = await fs.promises.readdir(dir);
        } catch {
          continue;
        }
        for (const n of names.filter((x) => /^appmanifest_\d+\.acf$/i.test(x))) {
          try {
            const g = parseAppManifest(await fs.promises.readFile(path.join(dir, n), 'utf8'));
            if (g) found.set(g.appId, { ...g, dir: g.dir ? path.join(dir, 'common', g.dir) : undefined });
          } catch {
            // manifeste illisible : ignoré
          }
        }
      }
      this.games = [...found.values()].sort((a, b) => a.name.localeCompare(b.name));
    })();
    return this.loading;
  }

  /** Charge une première fois à la demande. */
  ensure(): Promise<void> {
    return this.loading ?? this.refresh();
  }
}
