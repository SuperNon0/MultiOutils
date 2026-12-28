/**
 * Mes données (module commun de la Passerelle) : export et import au format
 * `multioutils-export/1`.
 *
 * L'export garde les dossiers, les étiquettes, et la liste des captures et des
 * clips avec leurs textes et leurs réglages (nom, dossier, étiquettes…). Les
 * FICHIERS (images, pièces jointes) n'y sont pas : ils sont dans les
 * sauvegardes de l'agent (data/). Les jetons d'API n'y vont jamais.
 *
 * L'import ne supprime rien : il remet le dossier, les étiquettes (et le texte
 * des clips texte) des éléments déjà là, et rajoute ceux qui manquent si leur
 * fichier est encore dans data/uploads/ (ou si c'est un clip texte). Il montre
 * d'abord ce qu'il va changer ; la base est sauvegardée juste avant.
 */
import fs from 'node:fs';
import path from 'node:path';
import { getDb, parseTags, type ServerCapture, type ServerClip } from './db.ts';
import { uploadsDir } from './env.ts';
import { sauvegarderBase } from './migrations.ts';
import { ErreurOutil } from './passerelle-kit/passerelle-kit.ts';
import { MAX_CLIP_TEXT } from './routes/api.ts';

const RE_CAPTURE = /^srv_[0-9a-f]{12}$/;
const RE_CLIP = /^clip_[0-9a-f]{12}$/;
const GENRES = ['text', 'image', 'file'];

export interface CaptureExport {
  id: string;
  filename: string;
  created_at: string;
  width: number | null;
  height: number | null;
  size_bytes: number | null;
  folder: string | null;
  tags: string[];
  fichier: string;
}

export interface ClipExport {
  id: string;
  kind: 'text' | 'image' | 'file';
  content: string | null;
  filename: string | null;
  size_bytes: number | null;
  source: string | null;
  folder: string | null;
  tags: string[];
  mime: string | null;
  created_at: string;
  fichier: string | null;
}

export interface DonneesExport {
  dossiers: { captures: string[]; clips: string[] };
  etiquettes: { captures: string[]; clips: string[] };
  captures: CaptureExport[];
  clips: ClipExport[];
}

const trier = (s: Set<string>): string[] => [...s].sort((a, b) => a.localeCompare(b));

export function exporterDonnees(): DonneesExport {
  const db = getDb();
  const captures = (db.prepare('SELECT * FROM captures ORDER BY created_at').all() as ServerCapture[]).map((c) => ({
    id: c.id,
    filename: c.filename,
    created_at: c.created_at,
    width: c.width,
    height: c.height,
    size_bytes: c.size_bytes,
    folder: c.folder,
    tags: parseTags(c.tags),
    fichier: path.basename(c.path ?? '')
  }));
  const clips = (db.prepare('SELECT * FROM clips ORDER BY created_at').all() as ServerClip[]).map((c) => ({
    id: c.id,
    kind: c.kind,
    content: c.kind === 'text' ? c.content : null,
    filename: c.filename,
    size_bytes: c.size_bytes,
    source: c.source,
    folder: c.folder,
    tags: parseTags(c.tags),
    mime: c.mime,
    created_at: c.created_at,
    fichier: c.path ? path.basename(c.path) : null
  }));
  const dossiers = { captures: new Set<string>(), clips: new Set<string>() };
  const etiquettes = { captures: new Set<string>(), clips: new Set<string>() };
  for (const c of captures) {
    if (c.folder) dossiers.captures.add(c.folder);
    c.tags.forEach((t) => etiquettes.captures.add(t));
  }
  for (const c of clips) {
    if (c.folder) dossiers.clips.add(c.folder);
    c.tags.forEach((t) => etiquettes.clips.add(t));
  }
  return {
    dossiers: { captures: trier(dossiers.captures), clips: trier(dossiers.clips) },
    etiquettes: { captures: trier(etiquettes.captures), clips: trier(etiquettes.clips) },
    captures,
    clips
  };
}

// ── Import ─────────────────────────────────────────────────────────────────

const texte = (v: unknown, max = 2000): string | null =>
  v === null || v === undefined || v === '' ? null : String(v).slice(0, max);
const nombre = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const etiquettesDe = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((t): t is string => typeof t === 'string' && t.trim() !== '').map((t) => t.trim()) : [];

/** Le fichier d'un élément, seulement s'il est bien dans data/uploads/ et qu'il existe. */
function fichierPresent(nom: unknown): string | null {
  if (typeof nom !== 'string' || !/^[A-Za-z0-9_.-]{1,200}$/.test(nom) || nom.startsWith('.')) return null;
  const chemin = path.join(uploadsDir, nom);
  return path.dirname(chemin) === uploadsDir && fs.existsSync(chemin) ? chemin : null;
}

function lireListe(d: Record<string, unknown>, cle: 'captures' | 'clips', re: RegExp): Record<string, unknown>[] {
  const l = d[cle] ?? [];
  if (!Array.isArray(l)) throw new ErreurOutil(`Le fichier ne contient pas de liste « ${cle} » lisible.`);
  for (const x of l) {
    if (!x || typeof x !== 'object' || typeof (x as Record<string, unknown>).id !== 'string' || !re.test((x as Record<string, string>).id)) {
      throw new ErreurOutil(`Le fichier contient un élément de « ${cle} » illisible.`);
    }
  }
  return l as Record<string, unknown>[];
}

interface Plan {
  capturesMaj: Record<string, unknown>[];
  capturesAjout: Array<{ x: Record<string, unknown>; chemin: string }>;
  clipsMaj: Record<string, unknown>[];
  clipsAjout: Array<{ x: Record<string, unknown>; chemin: string | null }>;
  ignores: number;
}

function preparer(brut: unknown): Plan {
  if (!brut || typeof brut !== 'object' || Array.isArray(brut)) {
    throw new ErreurOutil('Le fichier ne contient pas de données MultiOutils lisibles.');
  }
  const d = brut as Record<string, unknown>;
  const captures = lireListe(d, 'captures', RE_CAPTURE);
  const clips = lireListe(d, 'clips', RE_CLIP);
  const db = getDb();
  const capExiste = db.prepare('SELECT 1 FROM captures WHERE id = ?');
  const clipExiste = db.prepare('SELECT 1 FROM clips WHERE id = ?');
  const plan: Plan = { capturesMaj: [], capturesAjout: [], clipsMaj: [], clipsAjout: [], ignores: 0 };
  for (const x of captures) {
    if (capExiste.get(x.id)) plan.capturesMaj.push(x);
    else {
      const chemin = fichierPresent(x.fichier);
      if (chemin) plan.capturesAjout.push({ x, chemin });
      else plan.ignores += 1;
    }
  }
  for (const x of clips) {
    if (!GENRES.includes(String(x.kind))) throw new ErreurOutil('Le fichier contient un clip de genre inconnu.');
    if (clipExiste.get(x.id)) plan.clipsMaj.push(x);
    else if (x.kind === 'text') plan.clipsAjout.push({ x, chemin: null });
    else {
      const chemin = fichierPresent(x.fichier);
      if (chemin) plan.clipsAjout.push({ x, chemin });
      else plan.ignores += 1;
    }
  }
  return plan;
}

const pluriel = (n: number, un: string, plusieurs: string): string => `${n} ${n > 1 ? plusieurs : un}`;

export async function importerDonnees(brut: unknown, confirmer: boolean): Promise<string> {
  const plan = preparer(brut);
  const maj = plan.capturesMaj.length + plan.clipsMaj.length;
  const ajout = plan.capturesAjout.length + plan.clipsAjout.length;
  if (!confirmer) {
    const morceaux: string[] = [];
    if (maj) {
      morceaux.push(
        `remplacer le dossier et les étiquettes de ${pluriel(plan.capturesMaj.length, 'capture', 'captures')} et ${pluriel(plan.clipsMaj.length, 'clip', 'clips')} (et le texte des clips texte)`
      );
    }
    if (ajout) {
      morceaux.push(`rajouter ${pluriel(plan.capturesAjout.length, 'capture', 'captures')} et ${pluriel(plan.clipsAjout.length, 'clip', 'clips')}`);
    }
    if (!morceaux.length) return "Ce fichier ne change rien : aucun élément à remplacer ni à rajouter.";
    return `Importer va ${morceaux.join(', puis ')}.${plan.ignores ? ` ${pluriel(plan.ignores, 'élément est ignoré', 'éléments sont ignorés')} : son fichier n'est plus sur le serveur.` : ''} Rien n'est supprimé, et la base est sauvegardée avant.`;
  }

  await sauvegarderBase('avant-import');
  const db = getDb();
  const majCapture = db.prepare('UPDATE captures SET filename = COALESCE(?, filename), folder = ?, tags = ? WHERE id = ?');
  const ajoutCapture = db.prepare(
    'INSERT INTO captures (id, filename, path, created_at, width, height, size_bytes, folder, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  const majClip = db.prepare(
    "UPDATE clips SET folder = ?, tags = ?, content = CASE WHEN kind = 'text' AND ? IS NOT NULL THEN ? ELSE content END WHERE id = ?"
  );
  const ajoutClip = db.prepare(
    'INSERT INTO clips (id, kind, content, path, filename, size_bytes, source, folder, tags, mime, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  const maintenant = new Date().toISOString();
  db.transaction(() => {
    for (const x of plan.capturesMaj) {
      majCapture.run(texte(x.filename, 500), texte(x.folder), JSON.stringify(etiquettesDe(x.tags)), x.id);
    }
    for (const { x, chemin } of plan.capturesAjout) {
      ajoutCapture.run(
        x.id,
        texte(x.filename, 500) ?? path.basename(chemin),
        chemin,
        texte(x.created_at, 40) ?? maintenant,
        nombre(x.width),
        nombre(x.height),
        nombre(x.size_bytes) ?? fs.statSync(chemin).size,
        texte(x.folder),
        JSON.stringify(etiquettesDe(x.tags))
      );
    }
    for (const x of plan.clipsMaj) {
      const contenu = x.kind === 'text' ? texte(x.content, MAX_CLIP_TEXT) : null;
      majClip.run(texte(x.folder), JSON.stringify(etiquettesDe(x.tags)), contenu, contenu, x.id);
    }
    for (const { x, chemin } of plan.clipsAjout) {
      const contenu = x.kind === 'text' ? (texte(x.content, MAX_CLIP_TEXT) ?? '') : null;
      ajoutClip.run(
        x.id,
        x.kind,
        contenu,
        chemin,
        texte(x.filename, 500),
        nombre(x.size_bytes) ?? (contenu !== null ? contenu.length : chemin ? fs.statSync(chemin).size : null),
        texte(x.source, 40),
        texte(x.folder),
        JSON.stringify(etiquettesDe(x.tags)),
        texte(x.mime, 200),
        texte(x.created_at, 40) ?? maintenant
      );
    }
  })();
  return `Import fait : ${pluriel(maj, 'élément remis', 'éléments remis')} à jour, ${pluriel(ajout, 'élément rajouté', 'éléments rajoutés')}.`;
}
