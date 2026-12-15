import fs from 'node:fs';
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
    try {
      fs.unlinkSync(file.path);
    } catch {
      // fichier déjà absent
    }
    return true;
  }
  return false;
}
