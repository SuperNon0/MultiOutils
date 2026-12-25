import { Router, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { jourParis } from '../dates.ts';
import { getDb, parseTags } from '../db.ts';
import { messagePage } from '../html.ts';
import { qrSvg } from '../qr.ts';
import { adresseSite } from '../reglages.ts';
import { nomPropre } from '../uploads.ts';
import { envoyerZip, ZIP_MAXI, type EntreeZip } from '../zip.ts';
import { supprimer } from './api.ts';

/**
 * Pages : agir sur plusieurs captures ou clips à la fois (ranger, télécharger
 * en un zip, supprimer), et codes QR. Comme web.ts, derrière la garde du kit et
 * le refus des envois d'un autre site (index.ts).
 */
export const lotsRouter = Router();

type Table = 'captures' | 'clips';

/** Nombre d'éléments au plus dans une seule action. */
export const LOT_MAXI = 300;

interface Rangement {
  id: string;
  folder: string | null;
  tags: string[];
}

function lireIds(brut: unknown): string[] {
  const liste = Array.isArray(brut) ? brut.map(String) : String(brut ?? '').split('.');
  return [...new Set(liste)].filter((id) => /^[A-Za-z0-9_-]{1,64}$/.test(id));
}

function lireEtiquettes(brut: unknown): string[] {
  return Array.isArray(brut) ? [...new Set(brut.map((t) => String(t).trim()).filter(Boolean))] : [];
}

function lireRangements(table: Table, ids: string[]): Rangement[] {
  const une = getDb().prepare(`SELECT id, folder, tags FROM ${table} WHERE id = ?`);
  return ids
    .map((id) => une.get(id) as { id: string; folder: string | null; tags: string } | undefined)
    .filter((r) => r !== undefined)
    .map((r) => ({ id: r.id, folder: r.folder, tags: parseTags(r.tags) }));
}

function ecrireRangements(table: Table, liste: Rangement[]): void {
  const maj = getDb().prepare(`UPDATE ${table} SET folder = ?, tags = ? WHERE id = ?`);
  getDb().transaction(() => {
    for (const r of liste) maj.run(r.folder, JSON.stringify(r.tags), r.id);
  })();
}

for (const table of ['captures', 'clips'] as const) {
  // Appels de site.js (JSON). `avant` sert au bouton « Annuler ».
  lotsRouter.post(`/${table}/lot`, (req: Request, res: Response) => {
    const corps = (req.body ?? {}) as Record<string, unknown>;
    const refuser = (code: number, erreur: string): void => {
      res.status(code).json({ ok: false, erreur });
    };
    if (req.headers['x-site'] !== '1') return refuser(403, 'Envoi refusé.');

    if (corps.action === 'remettre') {
      const liste = (Array.isArray(corps.avant) ? corps.avant : []).slice(0, LOT_MAXI) as Array<Partial<Rangement>>;
      const connus = new Set(lireRangements(table, lireIds(liste.map((r) => r?.id))).map((r) => r.id));
      ecrireRangements(
        table,
        liste
          .filter((r) => r && connus.has(String(r.id)))
          .map((r) => ({ id: String(r.id), folder: r.folder ? String(r.folder) : null, tags: lireEtiquettes(r.tags) }))
      );
      res.json({ ok: true });
      return;
    }

    const ids = lireIds(corps.ids);
    if (ids.length === 0) return refuser(400, "Rien n'est choisi.");
    if (ids.length > LOT_MAXI) return refuser(400, `Pas plus de ${LOT_MAXI} à la fois.`);

    if (corps.action === 'supprimer') {
      res.json({ ok: true, nombre: ids.filter((id) => supprimer(table, id)).length });
      return;
    }
    if (corps.action === 'ranger') {
      const avant = lireRangements(table, ids);
      const ajouter = lireEtiquettes(corps.ajouter);
      const retirer = new Set(lireEtiquettes(corps.retirer));
      // `folder` absent : chacun garde son dossier. Vide : sorti de son dossier.
      const dossier = typeof corps.folder === 'string' ? corps.folder.trim() || null : undefined;
      const apres = avant.map((r) => ({
        id: r.id,
        folder: dossier === undefined ? r.folder : dossier,
        tags: [...new Set([...r.tags, ...ajouter])].filter((t) => !retirer.has(t))
      }));
      ecrireRangements(table, apres);
      res.json({ ok: true, nombre: apres.length, avant, apres });
      return;
    }
    refuser(400, 'Action inconnue.');
  });

  lotsRouter.get(`/${table}/zip`, (req, res) => {
    const ids = lireIds(req.query.ids);
    const active = table === 'captures' ? 'gallery' : 'clips';
    const retour = { href: table === 'captures' ? '/' : '/clips', label: 'Retour' };
    // Refusé, jamais raccourci : un zip où il manque des fichiers passerait inaperçu.
    if (ids.length > LOT_MAXI) {
      res.status(413).send(
        messagePage({ titre: 'Trop de fichiers pour un seul zip', texte: `Choisis-en ${LOT_MAXI} au plus à la fois.`, icone: 'alert', retour, active })
      );
      return;
    }
    const entrees: EntreeZip[] = [];
    let total = 0;
    for (const id of ids) {
      const r = getDb().prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id) as
        | { id: string; path: string | null; filename: string | null; created_at: string; kind?: string; content?: string | null }
        | undefined;
      if (!r) continue;
      const date = new Date(r.created_at);
      const jour = jourParis(date);
      if (r.kind === 'text') {
        entrees.push({ nom: `texte-${jour}.txt`, date, contenu: { texte: r.content ?? '' } });
      } else if (r.path && fs.existsSync(r.path)) {
        total += fs.statSync(r.path).size;
        entrees.push({ nom: nomPropre(r.filename ?? '') || path.basename(r.path), date, contenu: { fichier: r.path } });
      }
    }
    if (entrees.length === 0) {
      res.status(404).send(
        messagePage({ titre: 'Rien à télécharger', texte: "Ces éléments ne sont plus sur le site.", icone: 'compass', retour, active })
      );
      return;
    }
    if (total > ZIP_MAXI) {
      res.status(413).send(
        messagePage({ titre: 'Trop lourd pour un seul zip', texte: 'Choisis-en moins : un zip contient 4 Go au plus.', icone: 'alert', retour, active })
      );
      return;
    }
    res.attachment(`multioutils-${table}-${jourParis(new Date())}.zip`);
    res.type('application/zip');
    res.setHeader('Cache-Control', 'no-store');
    envoyerZip(res, entrees).catch((err: unknown) => {
      if (!res.destroyed) console.error('Zip interrompu :', err);
      res.destroy(); // téléchargement marqué comme raté, jamais un zip à moitié
    });
  });

  // Code QR d'une page du site : l'autre appareil doit passer la Passerelle.
  lotsRouter.get(`/${table}/:id/qr`, (req, res) => {
    const id = String(req.params.id);
    if (!getDb().prepare(`SELECT 1 FROM ${table} WHERE id = ?`).get(id)) {
      res.status(404).end();
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.type('image/svg+xml').send(qrSvg(`${adresseSite()}/${table}/${id}`));
  });
}
