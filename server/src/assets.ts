/**
 * Fichiers jamais bloqués en cache : chaque lien vers un CSS, un JS ou le jeu
 * d'icônes porte « ?v=<empreinte> », calculée AU DÉMARRAGE à partir du contenu
 * du fichier (pas du commit git). Cache long seulement quand l'empreinte
 * demandée est la bonne ; sinon « Cache-Control: no-cache » (le navigateur
 * revérifie à chaque fois).
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Response } from 'express';

export const publicDir = path.resolve(import.meta.dirname, '..', 'public');

const empreintes = new Map<string, string>();

function parcourir(dossier: string): void {
  for (const nom of fs.readdirSync(dossier, { withFileTypes: true })) {
    const complet = path.join(dossier, nom.name);
    if (nom.isDirectory()) parcourir(complet);
    else {
      const rel = `/${path.relative(publicDir, complet).split(path.sep).join('/')}`;
      empreintes.set(rel, createHash('sha256').update(fs.readFileSync(complet)).digest('hex').slice(0, 12));
    }
  }
}
parcourir(publicDir);

/** Empreinte d'un fichier de public/ (« /site.css » → « 3f2a… »). */
export function empreinte(rel: string): string | undefined {
  return empreintes.get(rel);
}

/** Adresse publique avec empreinte : asset('site.css') → « /public/site.css?v=… ». */
export function asset(rel: string): string {
  const cle = rel.startsWith('/') ? rel : `/${rel}`;
  const v = empreintes.get(cle);
  return `/public${cle}${v ? `?v=${v}` : ''}`;
}

/** En-têtes de cache : long seulement si ?v= correspond au contenu servi. */
export function enteteCache(res: Response, rel: string, v: unknown): void {
  const bonne = typeof v === 'string' && v.length > 0 && v === empreintes.get(rel);
  res.setHeader('Cache-Control', bonne ? 'public, max-age=31536000, immutable' : 'no-cache');
}
