import { Router, type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import fs from 'node:fs';
import { dateFr, debutDuJour, jourValide } from '../dates.ts';
import { getDb, parseTags, type ServerCapture, type ServerClip } from '../db.ts';
import { aide, e, filtersBlock, ic, layout, messagePage, selectField } from '../html.ts';
import { envoisDir, getMaxUploadMb, nomPropre, rejectIfTooLarge, UPLOAD_CEILING_MB } from '../uploads.ts';
import {
  ALLOWED_MIME,
  CACHE_IMAGE,
  envoyerMiniature,
  insertFileClip,
  insertImageClip,
  insertTextClip,
  MAX_CLIP_TEXT,
  organizeClip,
  queryCaptures,
  sendClipRaw,
  supprimer
} from './api.ts';

/**
 * Interface web de consultation (docs/00 §7.1).
 *
 * Aucune vérification ici : la garde du kit de la Passerelle (posée avant ces
 * routes, dans index.ts) refuse toute requête sans personne vérifiée. Le site
 * est en « Moi seul » : qui entre peut tout faire, sans comptes ni rôles.
 */
export const webRouter = Router();

/** Dossiers et étiquettes déjà utilisés, pour les listes des filtres. */
function valeursDesFiltres(table: 'captures' | 'clips'): { dossiers: Set<string>; etiquettes: Set<string> } {
  const db = getDb();
  const lire = (colonne: 'folder' | 'tags'): string[] =>
    db.prepare(`SELECT DISTINCT ${colonne} FROM ${table} WHERE ${colonne} IS NOT NULL`).pluck().all() as string[];
  return {
    dossiers: new Set(lire('folder').filter(Boolean)),
    etiquettes: new Set(lire('tags').flatMap(parseTags))
  };
}

/** Bouton qui commence une sélection (site.js), avec son explication. */
function boutonChoisir(quoi: 'captures' | 'clips'): string {
  return `<button class="btn sm" type="button" data-lot-choisir>${ic('checks', 's16')}Choisir</button>${aide(
    'Choisir',
    `Coche plusieurs ${quoi}, puis range-les dans un dossier, télécharge-les en un seul zip ou supprime-les. Au doigt, un appui long commence aussi le choix. Majuscule + clic coche tout ce qui est entre deux.`
  )}`;
}

/** Les dossiers déjà utilisés, proposés en rangeant plusieurs éléments. */
function listeDossiers(dossiers: Set<string>): string {
  return `<datalist id="mo-dossiers">${[...dossiers].sort((a, b) => a.localeCompare(b)).map((d) => `<option value="${e(d)}">`).join('')}</datalist>`;
}

// ── Galerie (docs/00 §7.1 : filtres dossier/tag/date, responsive) ───────

webRouter.get('/', (req, res) => {
  const filters = {
    folder: req.query.folder ? String(req.query.folder) : undefined,
    tag: req.query.tag ? String(req.query.tag) : undefined,
    from: jourValide(req.query.from),
    to: jourValide(req.query.to),
    tagExact: true,
    page: Number(req.query.page ?? 1)
  };
  // Les jours choisis sont ceux de Paris, comme les heures affichées.
  const { items, total, page, pages } = queryCaptures({
    ...filters,
    from: filters.from && debutDuJour(filters.from),
    to: undefined,
    avant: filters.to && debutDuJour(filters.to, 1)
  });
  const { dossiers: folderSet, etiquettes: tagSet } = valeursDesFiltres('captures');

  type Filters = typeof filters;
  const qs = (p: number, without?: keyof Filters): string => {
    const params = new URLSearchParams();
    if (filters.folder && without !== 'folder') params.set('folder', filters.folder);
    if (filters.tag && without !== 'tag') params.set('tag', filters.tag);
    if (filters.from && without !== 'from') params.set('from', filters.from);
    if (filters.to && without !== 'to') params.set('to', filters.to);
    if (p > 1) params.set('page', String(p));
    const s = params.toString();
    return s ? `/?${s}` : '/';
  };

  const actifs: Array<{ label: string; href: string }> = [];
  if (filters.folder) actifs.push({ label: filters.folder, href: qs(1, 'folder') });
  if (filters.tag) actifs.push({ label: `#${filters.tag}`, href: qs(1, 'tag') });
  if (filters.from) actifs.push({ label: `Depuis le ${dateFr(filters.from)}`, href: qs(1, 'from') });
  if (filters.to) actifs.push({ label: `Jusqu'au ${dateFr(filters.to)}`, href: qs(1, 'to') });

  const cards = items
    .map((c) => {
      const tags = parseTags(c.tags);
      return `<a class="mo-shot" href="/captures/${e(c.id)}" data-lot-id="${e(c.id)}">
        <span class="mo-shot-img"><img src="/media/${e(c.id)}?mini=1" alt="${e(c.filename)}" loading="lazy" decoding="async"></span>
        <span class="mo-shot-meta">
          <b class="mo-shot-nom">${e(c.filename)}</b>
          <span class="mo-shot-sous">${e(dateFr(c.created_at))}${c.folder ? ` · ${e(c.folder)}` : ''}</span>
          ${tags.length > 0 ? `<span class="mo-shot-tags">${tags.map((t) => `<span class="mo-etq">${e(t)}</span>`).join('')}</span>` : ''}
        </span>
      </a>`;
    })
    .join('');

  const champs = `${selectField('Dossier', 'folder', folderSet, filters.folder, 'Tous les dossiers')}
    ${selectField('Étiquette', 'tag', tagSet, filters.tag, 'Toutes les étiquettes')}
    <label class="mo-filtre-champ"><span class="lbl">Depuis le</span><input class="input" type="date" name="from" value="${e(filters.from ?? '')}"></label>
    <label class="mo-filtre-champ"><span class="lbl">Jusqu'au</span><input class="input" type="date" name="to" value="${e(filters.to ?? '')}"></label>`;

  const empty = actifs.length
    ? `<div class="carte vide">${ic('filter')}<b>Aucune capture avec ces filtres</b><span>Essaie d'en retirer un, ou réinitialise.</span><a class="btn sm" href="/">Réinitialiser</a></div>`
    : `<div class="carte vide">${ic('grid')}<b>Aucune capture pour l'instant</b><span>Envoie-en une depuis le logiciel (bouton « Envoyer au serveur »).</span></div>`;

  res.send(
    layout(
      'Galerie',
      `<div class="page-h"><h1 class="page-t">Galerie<span class="n">${total}</span></h1>${items.length ? boutonChoisir('captures') : ''}</div>
      ${filtersBlock({ id: 'filtres-galerie', action: '/', champs, resetHref: '/', actifs })}
      ${items.length === 0 ? empty : `<div class="mo-grille-captures" data-lot="captures">${cards}</div>${listeDossiers(folderSet)}`}
      ${
        pages > 1
          ? `<nav class="mo-pager" aria-label="Pages">
              ${page > 1 ? `<a class="btn sm" href="${qs(page - 1)}">${ic('chevl', 's16')}Précédent</a>` : '<span></span>'}
              <span class="mo-pager-n">Page ${page} / ${pages}</span>
              ${page < pages ? `<a class="btn sm" href="${qs(page + 1)}">Suivant${ic('chev', 's16')}</a>` : '<span></span>'}
            </nav>`
          : ''
      }`,
      { active: 'gallery' }
    )
  );
});

// ── Vue d'une capture : grand aperçu + téléchargement + suppression ─────

webRouter.get('/captures/:id', (req, res) => {
  const c = getDb()
    .prepare('SELECT * FROM captures WHERE id = ?')
    .get(req.params.id) as ServerCapture | undefined;
  if (!c) {
    res.status(404).send(
      messagePage({
        titre: 'Capture introuvable',
        texte: "Elle a peut-être été supprimée, ou le lien n'est plus valable.",
        icone: 'compass',
        active: 'gallery'
      })
    );
    return;
  }
  const tags = parseTags(c.tags);
  res.send(
    layout(
      c.filename,
      `<a class="btn sm gh mo-retour" href="/">${ic('chevl', 's18')}Galerie</a>
      <div class="page-h"><h1 class="page-t mo-titre-long">${e(c.filename)}</h1>
        <a class="btn pri sm" href="/media/${e(c.id)}?download=1" download>${ic('download', 's16')}Télécharger</a>
        <button class="btn sm ico" type="button" data-mo-menu="menu-${e(c.id)}" aria-label="Plus d'actions" title="Plus d'actions">${ic('dots', 's16')}</button>
      </div>
      <template id="menu-${e(c.id)}">
        <button data-icone="external" data-href="/media/${e(c.id)}">Ouvrir l'image seule</button>
        <button data-icone="grid" data-action="qr" data-qr="/captures/${e(c.id)}">Code QR</button>
        <button data-icone="trash" data-danger data-form="suppr-${e(c.id)}">Supprimer</button>
      </template>
      <form id="suppr-${e(c.id)}" method="post" action="/captures/${e(c.id)}/delete" hidden
            data-confirmer="Cette capture sera supprimée du serveur. Le logiciel garde sa copie locale."
            data-titre="Supprimer la capture ?" data-ok="Supprimer" data-danger></form>
      <div class="chips mo-infos">
        <span class="chip">${ic('cal', 's16')}${e(dateFr(c.created_at))}</span>
        ${c.width && c.height ? `<span class="chip">${ic('layers', 's16')}${c.width} × ${c.height}</span>` : ''}
        ${c.folder ? `<a class="chip" href="/?folder=${encodeURIComponent(c.folder)}">${ic('lib', 's16')}${e(c.folder)}</a>` : ''}
        ${tags.map((t) => `<a class="chip" href="/?tag=${encodeURIComponent(t)}">${ic('hash', 's16')}${e(t)}</a>`).join('')}
      </div>
      <div class="carte mo-capture-view"><img src="/media/${e(c.id)}" alt="${e(c.filename)}"></div>`,
      { active: 'gallery' }
    )
  );
});

webRouter.post('/captures/:id/delete', (req, res) => {
  supprimer('captures', req.params.id);
  res.redirect('/');
});

// ── Clips : consultation + dépôt (docs/00 §9.4) ─────────────────────────
// Textes/photos partagés depuis l'iPhone (Raccourci), la page « Déposer »
// ou l'app. Derrière Authentik, comme la galerie.

// N'importe quel type de fichier est accepté (PDF, zip, docs…) — la taille
// reste bornée par le plafond fixe (sécurité) puis par la limite réglable
// (rejectIfTooLarge, vérifiée dans le handler).
const clipUpload = multer({
  dest: envoisDir,
  limits: { fileSize: UPLOAD_CEILING_MB * 1024 * 1024 }
});

function humanSize(bytes: number | null): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`;
}

/** Libellé et icône de la provenance d'un clip. */
function sourceOf(source: string | null): { label: string; icone: string } {
  if (source === 'iphone') return { label: 'iPhone', icone: 'share' };
  if (source === 'ipad') return { label: 'iPad', icone: 'share' };
  if (source === 'web') return { label: 'Site web', icone: 'cloud' };
  return { label: 'Logiciel PC', icone: 'tv' };
}

/** Nombre de clips affichés d'un coup sur /clips. */
const CLIPS_PAGE = 60;
/** Au-delà, la liste ne montre que le début du texte ; site.js va chercher la suite. */
const DEBUT_TEXTE = 2000;

/** Un clip de la liste : le texte y est coupé, `longueur` dit sa vraie taille. */
type ClipListe = Omit<ServerClip, 'path'> & { longueur: number | null };
const COLONNES_LISTE = `id, kind, substr(content, 1, ${DEBUT_TEXTE}) AS content, length(content) AS longueur,
              filename, size_bytes, source, folder, tags, mime, created_at`;

/** Les pages /clips filtrées par dossier et étiquette (« n » = nombre affiché). */
function adresseClips(folder: string, tag: string, n?: number): string {
  const p = new URLSearchParams();
  if (folder) p.set('folder', folder);
  if (tag) p.set('tag', tag);
  if (n) p.set('n', String(n));
  const s = p.toString();
  return s ? `/clips?${s}` : '/clips';
}

/** Un clip, dans la liste et sur sa propre page. */
function carteClip(clip: ClipListe): string {
  const src = sourceOf(clip.source);
  const tags = parseTags(clip.tags);
  const id = e(clip.id);
  const nom = nomPropre(clip.filename ?? '');
  const long = (clip.longueur ?? 0) > DEBUT_TEXTE;
  // Un bouton principal au plus ; le reste dans le menu « ⋯ ».
  const principal =
    clip.kind === 'text'
      ? `<button class="btn sm" type="button" data-copy>${ic('copy', 's16')}Copier</button>`
      : `<a class="btn sm" href="/clips/${id}/raw?download=1" download>${ic('download', 's16')}Télécharger</a>`;
  const body =
    clip.kind === 'text'
      ? `<pre class="mo-clip-text" data-clip${long ? ' data-long' : ''}>${e(clip.content ?? '')}${long ? '…' : ''}</pre>${
          long
            ? `<button class="btn sm gh mo-clip-suite" type="button" data-agrandir>${ic('external', 's16')}Tout le texte (${(clip.longueur ?? 0).toLocaleString('fr-FR')} caractères)</button>`
            : ''
        }`
      : clip.kind === 'image'
        ? `<a class="mo-clip-img" href="/clips/${id}/raw" target="_blank" rel="noopener">
             <img src="/clips/${id}/raw?mini=1" alt="${e(nom)}" loading="lazy" decoding="async">
           </a>`
        : `<a class="mo-clip-file" href="/clips/${id}/raw?download=1">
             <span class="li-ic">${ic('download', 's18')}</span>
             <span class="tx"><b>${e(nom || 'fichier')}</b><small>${clip.size_bytes ? humanSize(clip.size_bytes) : 'Fichier'}</small></span>
           </a>`;
  const org = `${clip.folder ? `<a class="mo-etq" href="${e(adresseClips(clip.folder, ''))}">${ic('lib', 's16')}${e(clip.folder)}</a>` : ''}${tags
    .map((tg) => `<a class="mo-etq" href="${e(adresseClips('', tg))}">#${e(tg)}</a>`)
    .join('')}`;
  return `<article class="carte mo-clip" id="${id}" data-clip-id="${id}" data-lot-id="${id}" data-folder="${e(clip.folder ?? '')}" data-tags="${e(JSON.stringify(tags))}">
    <div class="mo-clip-h">
      <span class="li-ic">${ic(src.icone, 's18')}</span>
      <span class="tx"><b>${src.label}</b><small>${e(dateFr(clip.created_at))}${nom && clip.kind !== 'file' ? ` · ${e(nom)}` : ''}</small></span>
      ${principal}
      <button class="btn sm ico gh" type="button" data-mo-menu="menu-${id}" aria-label="Plus d'actions" title="Plus d'actions">${ic('dots', 's16')}</button>
    </div>
    ${body}
    <div class="mo-clip-org-l"${org ? '' : ' hidden'}>${org}</div>
    <template id="menu-${id}">
      ${clip.kind === 'text' ? `<button data-icone="external" data-action="agrandir">Agrandir</button>` : `<button data-icone="external" data-href="/clips/${id}/raw">Ouvrir</button>`}
      <button data-icone="edit" data-action="organiser">Dossier et étiquettes</button>
      <button data-icone="grid" data-action="qr" data-qr="/clips/${id}">Code QR</button>
      <button data-icone="trash" data-danger data-form="suppr-${id}">Supprimer</button>
    </template>
    <form id="suppr-${id}" method="post" action="/clips/${id}/delete" hidden data-confirmer="Ce clip sera supprimé du serveur." data-titre="Supprimer le clip ?" data-ok="Supprimer" data-danger></form>
  </article>`;
}

webRouter.get('/clips', (req, res) => {
  const filterFolder = req.query.folder ? String(req.query.folder) : '';
  const filterTag = req.query.tag ? String(req.query.tag) : '';

  // « Afficher plus » augmente la limite.
  const limit = Math.min(Math.max(Math.trunc(Number(req.query.n)) || CLIPS_PAGE, CLIPS_PAGE), 5000);
  const db = getDb();

  const { dossiers: folderSet, etiquettes: tagSet } = valeursDesFiltres('clips');

  // Filtres appliqués AVANT la limite : les anciens clips restent accessibles.
  const where: string[] = [];
  const params: unknown[] = [];
  if (filterFolder) {
    where.push('folder = ?');
    params.push(filterFolder);
  }
  if (filterTag) {
    where.push(
      "EXISTS (SELECT 1 FROM json_each(CASE WHEN json_valid(clips.tags) THEN clips.tags ELSE '[]' END) WHERE value = ?)"
    );
    params.push(filterTag);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = db.prepare(`SELECT COUNT(*) FROM clips ${clause}`).pluck().get(...params) as number;
  const clips = db
    .prepare(
      `SELECT ${COLONNES_LISTE}
       FROM clips ${clause} ORDER BY created_at DESC LIMIT ?`
    )
    .all(...params, limit) as ClipListe[];
  const more = total > clips.length;

  const actifs: Array<{ label: string; href: string }> = [];
  if (filterFolder) actifs.push({ label: filterFolder, href: adresseClips('', filterTag) });
  if (filterTag) actifs.push({ label: `#${filterTag}`, href: adresseClips(filterFolder, '') });

  const rows = clips.map(carteClip).join('');

  const champs = `${selectField('Dossier', 'folder', folderSet, filterFolder, 'Tous les dossiers')}
    ${selectField('Étiquette', 'tag', tagSet, filterTag, 'Toutes les étiquettes')}`;

  const empty = actifs.length
    ? `<div class="carte vide">${ic('filter')}<b>Aucun clip avec ces filtres</b><span>Essaie d'en retirer un, ou réinitialise.</span><a class="btn sm" href="/clips">Réinitialiser</a></div>`
    : `<div class="carte vide">${ic('layers')}<b>Aucun clip pour l'instant</b><span>Dépose-en un, ou partage depuis ton iPhone (Raccourci « Envoyer à MultiOutils »).</span><a class="btn sm pri" href="/clips/deposer">${ic('upload', 's16')}Déposer un clip</a></div>`;

  res.send(
    layout(
      'Clips',
      `<div class="page-h">
        <h1 class="page-t">Clips<span class="n">${total}</span></h1>
        ${aide('Clips', "Les textes, photos et fichiers partagés depuis ton iPhone (menu Partager), la page Déposer ou le logiciel. Le logiciel PC les récupère tout seul toutes les 30 secondes.")}
        ${clips.length ? boutonChoisir('clips') : ''}
        <a class="btn sm pri" href="/clips/deposer">${ic('plus', 's16')}Déposer</a>
      </div>
      ${filtersBlock({ id: 'filtres-clips', action: '/clips', champs, resetHref: '/clips', actifs })}
      ${clips.length === 0 ? empty : `<div class="mo-grille-clips" data-lot="clips">${rows}</div>${listeDossiers(folderSet)}`}
      ${more ? `<div class="ligne"><a class="btn sm" href="${e(adresseClips(filterFolder, filterTag, limit + CLIPS_PAGE))}#${e(clips.at(-1)?.id)}">${ic('chevd', 's16')}Afficher plus de clips</a></div>` : ''}`,
      { active: 'clips' }
    )
  );
});

webRouter.post('/clips/:id/organize', (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const avant = getDb().prepare('SELECT folder, tags FROM clips WHERE id = ?').get(req.params.id) as
    | Pick<ServerClip, 'folder' | 'tags'>
    | undefined;
  const tags = Array.isArray(body.tags)
    ? body.tags.map((tg) => String(tg).trim()).filter((tg) => tg.length > 0)
    : String(body.tags ?? '')
        .split(',')
        .map((tg) => tg.trim())
        .filter((tg) => tg.length > 0);
  const ok = organizeClip(req.params.id, { folder: body.folder ? String(body.folder) : null, tags });
  // Appel de site.js (X-Site: 1) : réponse JSON, avec l'état d'avant pour « Annuler ».
  if (req.headers['x-site'] === '1') {
    if (!ok || !avant) {
      res.status(404).json({ ok: false, erreur: "Ce clip n'existe plus." });
      return;
    }
    const apres = getDb().prepare('SELECT folder, tags FROM clips WHERE id = ?').get(req.params.id) as Pick<
      ServerClip,
      'folder' | 'tags'
    >;
    res.json({
      ok: true,
      avant: { folder: avant.folder, tags: parseTags(avant.tags) },
      apres: { folder: apres.folder, tags: parseTags(apres.tags) }
    });
    return;
  }
  res.redirect('/clips');
});

webRouter.get('/clips/deposer', (_req, res) => {
  res.send(
    layout(
      'Déposer',
      `<a class="btn sm gh mo-retour" href="/clips">${ic('chevl', 's18')}Clips</a>
      <div class="page-h"><h1 class="page-t">Déposer un clip</h1>
        ${aide('Déposer un clip', `Un texte, une photo ou n'importe quel fichier (PDF, documents, zip…), jusqu'à ${getMaxUploadMb()} Mo. Le logiciel PC le récupère tout seul. Depuis l'iPhone, le Raccourci « Envoyer à MultiOutils » fait la même chose depuis le menu Partager.`)}
      </div>
      <div class="mo-grille-depot">
        <form method="post" action="/clips/deposer" class="carte mo-depot form" data-occupe>
          <h2 class="sec-t">${ic('type', 's18 acc')}Texte</h2>
          <textarea class="input" name="text" rows="6" placeholder="Colle ton texte ici…" aria-label="Texte" required></textarea>
          <button class="btn pri" type="submit">${ic('upload', 's18')}Envoyer</button>
        </form>
        <form method="post" action="/clips/deposer" enctype="multipart/form-data" class="carte mo-depot form" data-occupe>
          <h2 class="sec-t">${ic('download', 's18 acc')}Photo ou fichier</h2>
          <input class="input mo-fichier" type="file" name="file" aria-label="Fichier" required>
          <button class="btn pri" type="submit">${ic('upload', 's18')}Envoyer</button>
        </form>
      </div>`,
      { active: 'deposer' }
    )
  );
});

function refuserTropGros(res: Response): void {
  res.status(413).send(
    messagePage({
      titre: 'Fichier trop volumineux',
      texte: `La limite est de ${getMaxUploadMb()} Mo. Elle se règle dans Paramètres → Envois.`,
      icone: 'alert',
      retour: { href: '/clips/deposer', label: 'Réessayer' },
      active: 'deposer'
    })
  );
}

webRouter.post('/clips/deposer', clipUpload.single('file'), (req, res) => {
  if (req.file) {
    if (rejectIfTooLarge(req.file)) {
      refuserTropGros(res);
      return;
    }
    // Types connus décodables en miniature côté app → 'image' ; sinon 'file'.
    if (ALLOWED_MIME[req.file.mimetype]) insertImageClip(req.file, 'web');
    else insertFileClip(req.file, 'web');
  } else {
    const text = String((req.body as Record<string, string>).text ?? '').trim();
    if (text.length > MAX_CLIP_TEXT) {
      res.status(413).send(
        messagePage({
          titre: 'Texte trop long',
          texte: `Un clip garde ${MAX_CLIP_TEXT.toLocaleString('fr-FR')} caractères au plus, et ce texte en a ${text.length.toLocaleString('fr-FR')}. Rien n'a été enregistré : dépose-le plutôt en fichier.`,
          icone: 'alert',
          retour: { href: '/clips/deposer', label: 'Retour' },
          active: 'deposer'
        })
      );
      return;
    }
    if (text) insertTextClip(text, 'web');
  }
  res.redirect('/clips');
});

// Un seul clip : la page ouverte par son code QR. Après /clips/deposer.
webRouter.get('/clips/:id', (req, res) => {
  const clip = getDb().prepare(`SELECT ${COLONNES_LISTE} FROM clips WHERE id = ?`).get(req.params.id) as ClipListe | undefined;
  if (!clip) {
    res.status(404).send(
      messagePage({
        titre: 'Clip introuvable',
        texte: "Il a peut-être été supprimé, ou le lien n'est plus valable.",
        icone: 'compass',
        retour: { href: '/clips', label: 'Retour aux clips' },
        active: 'clips'
      })
    );
    return;
  }
  res.send(
    layout(
      'Clip',
      `<a class="btn sm gh mo-retour" href="/clips">${ic('chevl', 's18')}Clips</a>
      <div class="mo-un-clip">${carteClip(clip)}</div>`,
      { active: 'clips' }
    )
  );
});

webRouter.post('/clips/:id/delete', (req, res) => {
  supprimer('clips', req.params.id);
  res.redirect('/clips');
});

// ── Fichiers des captures et des clips pour les pages (docs/00 §7.3) ────
// Hors de /api, donc derrière Authentik (jamais lisibles sans connexion depuis
// Internet ; en direct sur le port 3010, c'est le pare-feu qui protège).

webRouter.get('/clips/:id/raw', sendClipRaw);

webRouter.get('/media/:id', (req, res) => {
  const row = getDb()
    .prepare('SELECT path, filename FROM captures WHERE id = ?')
    .get(req.params.id) as { path: string; filename: string } | undefined;
  if (!row || !fs.existsSync(row.path)) {
    res.status(404).end();
    return;
  }
  if ('download' in req.query) {
    res.download(row.path, row.filename);
  } else if ('mini' in req.query) {
    void envoyerMiniature(req.params.id, row.path, res);
  } else {
    res.sendFile(row.path, CACHE_IMAGE);
  }
});

// Au-delà du plafond fixe, l'envoi est coupé avant d'arriver à la page.
webRouter.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') refuserTropGros(res);
  else next(err);
});
