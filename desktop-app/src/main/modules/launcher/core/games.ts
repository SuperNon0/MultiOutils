/**
 * Jeux installés avec Epic Games et Battle.net : lecture de leurs fichiers.
 * Sans dépendance Electron : testé par vitest.
 */
export type GameStore = 'steam' | 'epic' | 'battlenet';

export interface Game {
  store: GameStore;
  /** Clé stable (mémoire d'usage). */
  key: string;
  name: string;
  /** Dossier du jeu. */
  dir?: string;
  /** Adresse qui lance le jeu (Steam, Epic). */
  url?: string;
  /** Battle.net : code de lancement ; null = ouvrir seulement Battle.net. */
  launchCode?: string | null;
}

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/**
 * Epic : un fichier `.item` (JSON) par produit installé, dans
 * `%ProgramData%\Epic\EpicGamesLauncher\Data\Manifests`.
 */
export function parseEpicItem(text: string): Game | null {
  let r: Record<string, unknown>;
  try {
    r = JSON.parse(text.replace(/^\uFEFF/, '')) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!r || typeof r !== 'object') return null;
  const app = str(r.AppName);
  const name = str(r.DisplayName);
  if (!app || !name || r.bIsIncompleteInstall === true) return null;
  // contenu additionnel : rattaché à un autre jeu
  const main = str(r.MainGameAppName);
  if (main && main !== app) return null;
  // moteur Unreal, extensions : pas des jeux
  const categories = Array.isArray(r.AppCategories) ? r.AppCategories.map((c) => String(c).toLowerCase()) : [];
  if (categories.length ? !categories.includes('games') : /^UE_\d/.test(app)) return null;
  const ns = str(r.CatalogNamespace);
  const item = str(r.CatalogItemId);
  const id = ns && item ? [ns, item, app].map(encodeURIComponent).join('%3A') : encodeURIComponent(app);
  return {
    store: 'epic',
    key: `epic:${app}`,
    name,
    dir: str(r.InstallLocation) || undefined,
    url: `com.epicgames.launcher://apps/${id}?action=launch&silent=true`
  };
}

/** Battle.net : identifiant de l'installation → nom du jeu et code de lancement. */
const BLIZZARD: Record<string, [string, string]> = {
  s1: ['StarCraft', 'S1'],
  s2: ['StarCraft II', 'S2'],
  wow: ['World of Warcraft', 'WoW'],
  wow_classic: ['World of Warcraft Classic', 'WoW_wow_classic'],
  prometheus: ['Overwatch 2', 'Pro'],
  w3: ['Warcraft III: Reforged', 'W3'],
  hs_beta: ['Hearthstone', 'WTCG'],
  heroes: ['Heroes of the Storm', 'Hero'],
  diablo3: ['Diablo III', 'D3'],
  fenris: ['Diablo IV', 'Fen'],
  osi: ['Diablo II: Resurrected', 'OSI'],
  viper: ['Call of Duty: Black Ops 4', 'VIPR'],
  odin: ['Call of Duty: Modern Warfare', 'ODIN'],
  lazarus: ['Call of Duty: Modern Warfare 2 Campaign Remastered', 'LAZR'],
  zeus: ['Call of Duty: Black Ops Cold War', 'ZEUS'],
  rtro: ['Blizzard Arcade Collection', 'RTRO']
};

/** Lecteur minimal de protobuf : champs (numéro → valeurs) d'un message. */
function fields(buf: Uint8Array): Map<number, Array<number | Uint8Array>> {
  const out = new Map<number, Array<number | Uint8Array>>();
  let i = 0;
  const varint = (): number => {
    let v = 0;
    let scale = 1;
    for (let k = 0; k < 10; k++) {
      if (i >= buf.length) throw new Error('fin inattendue');
      const b = buf[i++];
      v += (b & 0x7f) * scale;
      if (!(b & 0x80)) return v;
      scale *= 128;
    }
    throw new Error('entier trop long');
  };
  while (i < buf.length) {
    const tag = varint();
    const no = Math.floor(tag / 8);
    const type = tag % 8;
    let value: number | Uint8Array;
    if (type === 0) value = varint();
    else if (type === 2) {
      const len = varint();
      if (i + len > buf.length) throw new Error('longueur invalide');
      value = buf.subarray(i, i + len);
      i += len;
    } else if (type === 1 || type === 5) {
      const len = type === 1 ? 8 : 4;
      if (i + len > buf.length) throw new Error('longueur invalide');
      value = buf.subarray(i, i + len);
      i += len;
    } else throw new Error('type inconnu');
    const list = out.get(no);
    if (list) list.push(value);
    else out.set(no, [value]);
  }
  return out;
}

const bytes = (m: Map<number, Array<number | Uint8Array>> | null, no: number): Uint8Array | null => {
  const v = m?.get(no)?.[0];
  return v instanceof Uint8Array ? v : null;
};
const text = (m: Map<number, Array<number | Uint8Array>> | null, no: number): string => {
  const v = bytes(m, no);
  return v ? new TextDecoder().decode(v) : '';
};

/** Dernier dossier d'un chemin Windows (nom de secours d'un jeu inconnu). */
const folderName = (p: string): string => p.replace(/[\\/]+$/, '').split(/[\\/]/).pop() ?? '';

/**
 * `%ProgramData%\Battle.net\Agent\product.db` : produits installés, et dossier
 * du logiciel Battle.net lui-même.
 */
export function parseBattleNetDb(buf: Uint8Array): { games: Game[]; clientDir: string | null } {
  const games: Game[] = [];
  let clientDir: string | null = null;
  let installs: Array<number | Uint8Array>;
  try {
    installs = fields(buf).get(1) ?? [];
  } catch {
    return { games, clientDir };
  }
  for (const raw of installs) {
    if (!(raw instanceof Uint8Array)) continue;
    try {
      const product = fields(raw);
      const uid = text(product, 1).toLowerCase();
      const code = text(product, 2).toLowerCase();
      const settings = bytes(product, 3);
      const dir = (settings ? text(fields(settings), 1) : '').replace(/\//g, '\\');
      if (code === 'bna' || uid === 'battle.net') {
        clientDir = dir || clientDir;
        continue;
      }
      if (!uid || !dir || code === 'agent' || uid === 'agent') continue;
      const state = bytes(product, 4);
      const base = state ? bytes(fields(state), 1) : null;
      const flags = base ? fields(base) : null;
      // installé (1) ou au moins jouable (2)
      if (!flags || !(flags.get(1)?.[0] || flags.get(2)?.[0])) continue;
      const known = BLIZZARD[uid];
      const name = known?.[0] ?? folderName(dir);
      if (!name || games.some((g) => g.key === `battlenet:${uid}`)) continue;
      games.push({ store: 'battlenet', key: `battlenet:${uid}`, name, dir, launchCode: known?.[1] ?? null });
    } catch {
      // produit illisible : ignoré
    }
  }
  return { games, clientDir };
}
