/**
 * Passage à la passerelle Authentik (serveur 0.5.0) : sauvegarde datée de la
 * base, PUIS ménage des réglages devenus inutiles (Cloudflare Access et mot de
 * passe de secours). Rien d'autre n'est supprimé ni réécrit : captures, clips,
 * dossiers, étiquettes et jetons d'API restent tels quels.
 *
 * Ne fait rien si les anciens réglages sont déjà absents (installation neuve,
 * ou migration déjà faite) : aucune sauvegarde inutile à chaque démarrage.
 */
import fs from 'node:fs';
import path from 'node:path';
import { getDb, getSetting, setSetting } from './db.ts';
import { env } from './env.ts';

/** Réglages retirés par la migration (rien d'autre n'est touché). */
export const REGLAGES_OBSOLETES = ['cf_team', 'cf_aud', 'cf_verify', 'local_pw_hash', 'allow_local_login'];

export const dossierSauvegardes = (): string => path.join(env.dataDir, 'sauvegardes');

function horodatage(d = new Date()): string {
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

/**
 * Copie cohérente du fichier SQLite (API de sauvegarde de SQLite, sûre même
 * base ouverte en WAL). Retourne le chemin de la copie.
 */
export async function sauvegarderBase(motif: string): Promise<string> {
  fs.mkdirSync(dossierSauvegardes(), { recursive: true });
  const fichier = path.join(dossierSauvegardes(), `multioutils-server-${horodatage()}-${motif}.db`);
  await getDb().backup(fichier);
  return fichier;
}

/** Au démarrage : sauvegarde puis ménage, seulement s'il reste un ancien réglage. */
export async function migrerVersPasserelle(): Promise<void> {
  const db = getDb();
  const presents = REGLAGES_OBSOLETES.filter((k) => getSetting(k) !== null);
  if (presents.length === 0) return;

  const fichier = await sauvegarderBase('avant-passerelle');
  const taille = fs.statSync(fichier).size;
  if (taille === 0) throw new Error(`sauvegarde vide : ${fichier} (migration annulée)`);

  const suppr = db.prepare('DELETE FROM settings WHERE key = ?');
  db.transaction(() => {
    for (const k of presents) suppr.run(k);
  })();
  setSetting('migration_passerelle', JSON.stringify({ le: new Date().toISOString(), sauvegarde: fichier }));
  console.log(`Passage à la passerelle : base sauvegardée dans ${fichier}`);
  console.log(`Réglages retirés : ${presents.join(', ')}`);
}

/** Pour la page Réglages : où est la sauvegarde faite avant la migration. */
export function infoMigration(): { le: string; sauvegarde: string } | null {
  try {
    const v = JSON.parse(getSetting('migration_passerelle') ?? 'null');
    return v && typeof v.sauvegarde === 'string' ? v : null;
  } catch {
    return null;
  }
}
