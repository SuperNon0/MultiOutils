import fs from 'node:fs';
import path from 'node:path';

/**
 * Configuration par variables d'environnement (voir install/.env.example).
 * Seuls le port, l'adresse d'écoute, le dossier de données et les valeurs par
 * défaut sont lus ici. Les anciennes variables (CF_ACCESS_*, CF_VERIFY_JWT,
 * ADMIN_PASSWORD, ALLOW_LOCAL_LOGIN, CLOUDFLARED_TOKEN) ne sont plus lues du
 * tout : si elles traînent encore dans le .env, elles sont ignorées sans erreur.
 */
export const env = {
  port: Number(process.env.PORT ?? 3010),
  host: process.env.HOST ?? '0.0.0.0',
  dataDir: path.resolve(process.env.DATA_DIR ?? 'data'),
  /** Valeur par défaut : un réglage enregistré dans Réglages passe avant. */
  maxUploadMb: Number(process.env.MAX_UPLOAD_MB ?? 25),
  /** Valeur par défaut : un réglage enregistré dans Réglages passe avant. */
  trustProxy: process.env.TRUST_PROXY === '1' || process.env.NODE_ENV === 'production'
};

export const uploadsDir = path.join(env.dataDir, 'uploads');
/** Cache des miniatures (miniatures.ts) : se refait tout seul, pas sauvegardé. */
export const miniaturesDir = path.join(env.dataDir, 'miniatures');

export function ensureDirs(): void {
  fs.mkdirSync(uploadsDir, { recursive: true });
  fs.mkdirSync(miniaturesDir, { recursive: true });
}
