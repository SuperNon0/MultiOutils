import { Router, type Request, type Response } from 'express';
import multer from 'multer';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { requireApiToken } from '../auth.ts';
import { getDb, parseTags, type ServerCapture, type ServerClip } from '../db.ts';
import { uploadsDir } from '../env.ts';
import { rejectIfTooLarge, UPLOAD_CEILING_MB } from '../uploads.ts';
import { VERSION } from '../version.ts';

/**
 * API pour le logiciel PC et les Raccourcis iPhone (docs/04 §2).
 *
 * /api/health, /api/captures et /api/clips sont OUVERTS dans le hub de la
 * passerelle (sans connexion Authentik) et laissés passer par le kit
 * (`publics`, passerelle.ts) : ils sont joignables depuis Internet. Chaque
 * route exige donc un jeton Bearer « mo_… » valide, SAUF GET /api/health
 * (lecture seule, sans donnée). Aucune route ne lit de cookie ni de session.
 * Les autres adresses sous /api passent d'abord par la garde du kit (personne
 * vérifiée), puis par ce garde-fou : elles sont aussi sous jeton.
 */
export const apiRouter = Router();

/** Seules routes ouvertes sans jeton (méthode + chemin exacts). */
const SANS_JETON = new Set(['GET /health', 'HEAD /health']);

// GARDE-FOU : posé AVANT toutes les routes. Une nouvelle route ajoutée plus bas
// est donc sous jeton par défaut, même si on oublie requireApiToken.
apiRouter.use((req, res, next) => {
  if (SANS_JETON.has(`${req.method} ${req.path}`)) {
    next();
    return;
  }
  requireApiToken(req, res, next);
});

/** Types connus décodables en miniature côté app (nativeImage) — kind='image'. */
export const ALLOWED_MIME: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp'
};

// Multer applique un plafond FIXE généreux (sécurité mémoire/disque) ; la
// limite réelle, réglable depuis l'admin sans redémarrage, est vérifiée après
// coup par rejectIfTooLarge (docs/06 — « Taille maximale d'envoi »).
const CEILING_BYTES = UPLOAD_CEILING_MB * 1024 * 1024;

const upload = multer({
  dest: path.join(uploadsDir, '.tmp'),
  limits: { fileSize: CEILING_BYTES },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME[file.mimetype]) cb(null, true);
    else cb(new UnsupportedType());
  }
});

// Les clips acceptent N'IMPORTE QUEL type de fichier (PDF, zip, etc.) — pas
// de fileFilter ici, seule la taille est bornée.
const anyUpload = multer({
  dest: path.join(uploadsDir, '.tmp'),
  limits: { fileSize: CEILING_BYTES }
});

class UnsupportedType extends Error {}

apiRouter.get('/health', (_req, res) => {
  res.json({ status: 'ok', version: VERSION });
});

apiRouter.post('/captures', upload.single('file'), (req, res) => {
  const file = req.file;
  if (!file) {
    res.status(400).json({ error: 'fichier manquant' });
    return;
  }
  if (rejectIfTooLarge(file)) {
    res.status(413).json({ error: 'fichier trop volumineux' });
    return;
  }
  let meta: {
    filename?: string;
    createdAt?: string;
    width?: number;
    height?: number;
    folder?: string | null;
    tags?: string[];
  };
  try {
    meta = JSON.parse(String(req.body.meta ?? '{}'));
  } catch {
    fs.unlinkSync(file.path);
    res.status(400).json({ error: 'métadonnées invalides' });
    return;
  }
  if (!meta.filename) {
    fs.unlinkSync(file.path);
    res.status(400).json({ error: 'métadonnées manquantes' });
    return;
  }

  const id = `srv_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
  const ext = ALLOWED_MIME[file.mimetype] ?? '.png';
  const finalPath = path.join(uploadsDir, `${id}${ext}`);
  fs.renameSync(file.path, finalPath);

  getDb()
    .prepare(
      `INSERT INTO captures (id, filename, path, created_at, width, height, size_bytes, folder, tags)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id,
      String(meta.filename),
      finalPath,
      meta.createdAt ?? new Date().toISOString(),
      meta.width ?? null,
      meta.height ?? null,
      file.size,
      meta.folder ?? null,
      JSON.stringify(Array.isArray(meta.tags) ? meta.tags : [])
    );

  res.status(201).json({ id, url: `/captures/${id}` });
});

const PAGE_SIZE = 60;

export interface CaptureFilters {
  folder?: string;
  tag?: string;
  /** Pages du site : l'étiquette entière (« pro » ne trouve pas « projet »). */
  tagExact?: boolean;
  from?: string;
  to?: string;
  page: number;
}

/** Requête partagée entre l'API et la galerie web. */
export function queryCaptures(filters: CaptureFilters): {
  items: ServerCapture[];
  total: number;
  page: number;
  pages: number;
} {
  const where: string[] = [];
  const params: unknown[] = [];
  if (filters.folder) {
    where.push('folder = ?');
    params.push(filters.folder);
  }
  if (filters.tag) {
    if (filters.tagExact) {
      where.push('EXISTS (SELECT 1 FROM json_each(CASE WHEN json_valid(captures.tags) THEN captures.tags ELSE \'[]\' END) WHERE value = ?)');
      params.push(filters.tag);
    } else {
      where.push("tags LIKE '%' || ? || '%'");
      params.push(JSON.stringify(filters.tag).slice(1, -1));
    }
  }
  if (filters.from) {
    where.push('created_at >= ?');
    params.push(filters.from);
  }
  if (filters.to) {
    where.push('created_at <= ?');
    params.push(`${filters.to}T23:59:59.999Z`);
  }
  const clause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const total = (
    getDb().prepare(`SELECT COUNT(*) AS n FROM captures ${clause}`).get(...params) as {
      n: number;
    }
  ).n;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(1, Math.trunc(filters.page) || 1), pages);
  const items = getDb()
    .prepare(
      `SELECT * FROM captures ${clause} ORDER BY created_at DESC LIMIT ? OFFSET ?`
    )
    .all(...params, PAGE_SIZE, (page - 1) * PAGE_SIZE) as ServerCapture[];
  return { items, total, page, pages };
}

apiRouter.get('/captures', (req, res) => {
  const { items, total, page } = queryCaptures({
    folder: req.query.folder ? String(req.query.folder) : undefined,
    tag: req.query.tag ? String(req.query.tag) : undefined,
    from: req.query.from ? String(req.query.from) : undefined,
    to: req.query.to ? String(req.query.to) : undefined,
    page: Number(req.query.page ?? 1)
  });
  res.json({
    items: items.map((c) => ({
      id: c.id,
      filename: c.filename,
      createdAt: c.created_at,
      folder: c.folder,
      tags: parseTags(c.tags),
      thumbUrl: `/media/${c.id}`
    })),
    page,
    total
  });
});

// ── Clips (presse-papiers partagé, docs/00 §9.4) ─────────────────────────
// Reçoit les textes/photos partagés depuis l'iPhone (Raccourci iOS), la page
// web « Déposer » ou l'app. L'app PC les récupère via GET /clips.

const MAX_CLIP_TEXT = 256_000;

/** Organisation d'un clip : dossier lisible + noms de tags (comme les captures). */
export interface ClipMeta {
  folder?: string | null;
  tags?: string[];
}

function normalizeTags(raw: unknown): string[] {
  let list: unknown = raw;
  if (typeof raw === 'string') {
    // multipart : les tags arrivent en JSON string ; ou en « a, b, c »
    try {
      list = JSON.parse(raw);
    } catch {
      list = raw.split(',');
    }
  }
  return Array.isArray(list)
    ? list.map((t) => String(t).trim()).filter((t) => t.length > 0)
    : [];
}

/** Insère un clip texte et retourne son id. */
export function insertTextClip(text: string, source: string, meta: ClipMeta = {}): string {
  const id = `clip_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
  getDb()
    .prepare(
      `INSERT INTO clips (id, kind, content, path, filename, size_bytes, source, folder, tags, mime, created_at)
       VALUES (?, 'text', ?, NULL, NULL, ?, ?, ?, ?, NULL, ?)`
    )
    .run(
      id,
      text.slice(0, MAX_CLIP_TEXT),
      text.length,
      source,
      meta.folder ?? null,
      JSON.stringify(meta.tags ?? []),
      new Date().toISOString()
    );
  return id;
}

/** Déplace le fichier téléversé et insère un clip image ; retourne son id. */
export function insertImageClip(
  file: Express.Multer.File,
  source: string,
  meta: ClipMeta = {}
): string {
  const id = `clip_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
  const ext = ALLOWED_MIME[file.mimetype] ?? '.png';
  const finalPath = path.join(uploadsDir, `${id}${ext}`);
  fs.renameSync(file.path, finalPath);
  getDb()
    .prepare(
      `INSERT INTO clips (id, kind, content, path, filename, size_bytes, source, folder, tags, mime, created_at)
       VALUES (?, 'image', NULL, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id,
      finalPath,
      file.originalname || `${id}${ext}`,
      file.size,
      source,
      meta.folder ?? null,
      JSON.stringify(meta.tags ?? []),
      file.mimetype,
      new Date().toISOString()
    );
  return id;
}

/**
 * Déplace le fichier téléversé et insère un clip FICHIER générique (PDF,
 * zip, tout type — docs/00 §9.4) ; retourne son id. L'extension d'origine est
 * conservée (contrairement aux images, dont l'extension est normalisée).
 */
export function insertFileClip(
  file: Express.Multer.File,
  source: string,
  meta: ClipMeta = {}
): string {
  const id = `clip_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
  const ext = path.extname(file.originalname) || '';
  const finalPath = path.join(uploadsDir, `${id}${ext}`);
  fs.renameSync(file.path, finalPath);
  getDb()
    .prepare(
      `INSERT INTO clips (id, kind, content, path, filename, size_bytes, source, folder, tags, mime, created_at)
       VALUES (?, 'file', NULL, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id,
      finalPath,
      file.originalname || `${id}${ext}`,
      file.size,
      source,
      meta.folder ?? null,
      JSON.stringify(meta.tags ?? []),
      file.mimetype || 'application/octet-stream',
      new Date().toISOString()
    );
  return id;
}

/** Met à jour dossier/tags d'un clip (app + page web). */
export function organizeClip(id: string, meta: ClipMeta): boolean {
  const existing = getDb().prepare('SELECT 1 FROM clips WHERE id = ?').get(id);
  if (!existing) return false;
  if (meta.folder !== undefined) {
    getDb()
      .prepare('UPDATE clips SET folder = ? WHERE id = ?')
      .run(meta.folder && meta.folder.trim() ? meta.folder.trim() : null, id);
  }
  if (meta.tags !== undefined) {
    getDb()
      .prepare('UPDATE clips SET tags = ? WHERE id = ?')
      .run(JSON.stringify(meta.tags), id);
  }
  return true;
}

apiRouter.post('/clips', anyUpload.single('file'), (req, res) => {
  const source = String(req.body?.source ?? 'iphone');
  const meta: ClipMeta = {
    folder: req.body?.folder ? String(req.body.folder) : null,
    tags: normalizeTags(req.body?.tags)
  };
  if (req.file) {
    if (rejectIfTooLarge(req.file)) {
      res.status(413).json({ error: 'fichier trop volumineux' });
      return;
    }
    // Types connus décodables en miniature (nativeImage côté app) → 'image' ;
    // tout le reste (PDF, zip, docs…) → 'file' générique (docs/00 §9.4).
    const id = ALLOWED_MIME[req.file.mimetype]
      ? insertImageClip(req.file, source, meta)
      : insertFileClip(req.file, source, meta);
    res.status(201).json({ id });
    return;
  }
  const text = String(req.body?.text ?? '').trim();
  if (!text) {
    res.status(400).json({ error: 'texte ou fichier requis' });
    return;
  }
  res.status(201).json({ id: insertTextClip(text, source, meta) });
});

// Organisation (dossier/tags) d'un clip existant — jeton (l'app).
apiRouter.patch('/clips/:id', (req, res) => {
  const ok = organizeClip(req.params.id, {
    folder: req.body?.folder !== undefined ? (req.body.folder ? String(req.body.folder) : null) : undefined,
    tags: req.body?.tags !== undefined ? normalizeTags(req.body.tags) : undefined
  });
  if (!ok) {
    res.status(404).json({ error: 'ressource inconnue' });
    return;
  }
  res.json({ updated: true });
});

apiRouter.get('/clips', (req, res) => {
  const since = req.query.since ? String(req.query.since) : '';
  const paged = req.query.order === 'asc';
  const afterId = typeof req.query.afterId === 'string' ? req.query.afterId : null;
  const db = getDb();
  const rows = (paged
    ? db.prepare(`
        SELECT * FROM clips WHERE created_at > ? OR (created_at = ? AND id > ?)
        ORDER BY created_at ASC, id ASC LIMIT 201
      `).all(since, since, afterId)
    : db.prepare('SELECT * FROM clips WHERE created_at > ? ORDER BY created_at DESC LIMIT 200').all(since)
  ) as ServerClip[];
  res.json({
    ...(paged ? { hasMore: rows.length > 200 } : {}),
    items: rows.slice(0, 200).map((c) => ({
      id: c.id,
      kind: c.kind,
      text: c.kind === 'text' ? c.content : null,
      filename: c.filename,
      sizeBytes: c.size_bytes,
      mime: c.mime,
      createdAt: c.created_at,
      source: c.source ?? 'iphone',
      folder: c.folder,
      tags: parseTags(c.tags)
    }))
  });
});

/**
 * Une image envoyée ne change jamais (une nouvelle a un nouveau numéro) : le
 * navigateur de la personne la garde (pages du site seulement). « private » : jamais un cache partagé.
 */
export const CACHE_IMAGE = { cacheControl: false, headers: { 'Cache-Control': 'private, max-age=2592000, immutable' } };

/**
 * Contenu brut d'un clip : image, fichier (ou texte). Partagé entre
 * GET /api/clips/:id/raw (jeton, pour le logiciel PC) et GET /clips/:id/raw
 * (pages web, derrière Authentik). ?download=1 force le téléchargement avec le
 * nom d'origine (fichiers/images).
 */
export function sendClipRaw(req: Request, res: Response): void {
  const clip = getDb()
    .prepare('SELECT * FROM clips WHERE id = ?')
    .get(req.params.id) as ServerClip | undefined;
  if (!clip) {
    res.status(404).json({ error: 'ressource inconnue' });
    return;
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (clip.kind === 'text') {
    res.type('text/plain').send(clip.content ?? '');
    return;
  }
  if (!clip.path || !fs.existsSync(clip.path)) {
    res.status(404).json({ error: 'fichier absent' });
    return;
  }
  const inlineImage = clip.kind === 'image' && clip.mime && Object.hasOwn(ALLOWED_MIME, clip.mime);
  if (!inlineImage || 'download' in req.query) {
    if (!inlineImage) res.type('application/octet-stream');
    res.download(clip.path, clip.filename ?? path.basename(clip.path));
    return;
  }
  if (clip.mime) res.type(clip.mime);
  // Les réponses de l'API ne changent pas : en-têtes habituels sous /api.
  if (req.baseUrl === '/api') res.sendFile(clip.path);
  else res.sendFile(clip.path, CACHE_IMAGE);
}

// Jeton seulement (garde-fou ci-dessus) : plus de session sous /api.
apiRouter.get('/clips/:id/raw', sendClipRaw);

apiRouter.delete('/clips/:id', (req, res) => {
  const clip = getDb()
    .prepare('SELECT path FROM clips WHERE id = ?')
    .get(req.params.id) as { path: string | null } | undefined;
  if (!clip) {
    res.status(404).json({ error: 'ressource inconnue' });
    return;
  }
  getDb().prepare('DELETE FROM clips WHERE id = ?').run(req.params.id);
  if (clip.path) {
    try {
      fs.unlinkSync(clip.path);
    } catch {
      // fichier déjà absent
    }
  }
  res.json({ deleted: true });
});

apiRouter.delete('/captures/:id', (req, res) => {
  const row = getDb()
    .prepare('SELECT path FROM captures WHERE id = ?')
    .get(req.params.id) as { path: string } | undefined;
  if (!row) {
    res.status(404).json({ error: 'ressource inconnue' });
    return;
  }
  getDb().prepare('DELETE FROM captures WHERE id = ?').run(req.params.id);
  try {
    fs.unlinkSync(row.path);
  } catch {
    // fichier déjà absent
  }
  res.json({ deleted: true });
});

// Erreurs upload : 413 (trop gros) / 415 (type non supporté) — docs/04 §4
apiRouter.use(
  (
    err: unknown,
    _req: import('express').Request,
    res: import('express').Response,
    next: import('express').NextFunction
  ) => {
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({ error: 'fichier trop volumineux' });
    } else if (err instanceof UnsupportedType) {
      res.status(415).json({ error: 'type de fichier non supporté' });
    } else {
      next(err);
    }
  }
);
