import fs from 'node:fs';
import path from 'node:path';
import { uploadsDir } from './env.ts';
import { maxUploadMb, UPLOAD_CEILING_MB } from './reglages.ts';

/**
 * Taille maximale d'envoi (Paramètres → Envois) : réglable sans redémarrage.
 * Multer, lui, est configuré une fois au démarrage avec un plafond fixe
 * généreux (UPLOAD_CEILING_MB) qui borne la mémoire tampon ; la limite RÉELLE
 * est appliquée après coup dans chaque route via `rejectIfTooLarge`, ce qui
 * permet de la changer à chaud.
 */
export { UPLOAD_CEILING_MB };

export function getMaxUploadMb(): number {
  return maxUploadMb();
}

/**
 * Rejette (et supprime le fichier temporaire) si au-delà de la limite
 * configurée. Appeler AVANT que la route ne déplace le fichier hors de
 * `.tmp` (les fonctions insert*Clip le font via fs.renameSync).
 */
export function rejectIfTooLarge(file: Express.Multer.File | undefined): boolean {
  if (!file) return false;
  const maxBytes = getMaxUploadMb() * 1024 * 1024;
  if (file.size > maxBytes) {
    jeter(file);
    return true;
  }
  return false;
}

/** Supprime le fichier temporaire d'un envoi refusé. */
export function jeter(file: Express.Multer.File | undefined): void {
  if (file) fs.rmSync(file.path, { force: true });
}

/** Dossier des envois en cours de réception. */
export const envoisDir = path.join(uploadsDir, '.tmp');

/** Au démarrage : retire les restes d'envois coupés (arrêt du site en pleine réception). */
export function nettoyerEnvoisCoupes(): void {
  const limite = Date.now() - 24 * 3_600_000;
  try {
    for (const nom of fs.readdirSync(envoisDir)) {
      const chemin = path.join(envoisDir, nom);
      const infos = fs.statSync(chemin);
      if (infos.isFile() && infos.mtimeMs < limite) fs.rmSync(chemin, { force: true });
    }
  } catch {
    // pas encore de dossier, ou fichier déjà parti
  }
}

/**
 * Nom d'origine d'un fichier envoyé. Le lecteur de formulaires lit les noms en
 * latin1 alors que les navigateurs et l'iPhone les envoient en UTF-8 : « é »
 * devenait « Ã© ». On relit en UTF-8 quand c'en est bien (sinon, nom inchangé).
 */
export function nomPropre(nom: string): string {
  if (!/[\u0080-\u00ff]/.test(nom) || /[^\u0000-\u00ff]/.test(nom)) return nom;
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(Buffer.from(nom, 'latin1'));
  } catch {
    return nom;
  }
}

/** Extension gardée sur le disque : simple et courte, sinon aucune. */
export function extensionSure(nom: string): string {
  const ext = path.extname(nom);
  return /^\.[A-Za-z0-9]{1,12}$/.test(ext) ? ext : '';
}
