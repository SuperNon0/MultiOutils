/**
 * L'interface commune du hub (/commun/v1/ : Encre, dessin commun) pour les
 * fenêtres du logiciel (M2 du cahier) : servie par le protocole interne
 * mo-commun://v1/<fichier>, depuis la copie gardée par l'agent
 * (%APPDATA%\MultiOutils\passerelle\commun\v1\), sinon depuis la copie de
 * secours livrée dans l'installeur. Le logiciel s'affiche donc toujours, même
 * sans agent ni Internet.
 */
import { net, protocol } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { dossierCommunSecours, dossierPasserelle } from './chemins';

export const SCHEMA_COMMUN = 'mo-commun';
const RE_VERSION = /^v[0-9]{1,3}$/;
const RE_CHEMIN = /^[a-z0-9][a-z0-9._-]*(\/[a-z0-9][a-z0-9._-]*)*$/;
const TYPES: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2'
};

/** À appeler avant app.whenReady() (avec les autres schémas). */
export const SCHEMA_COMMUN_PRIVILEGES = {
  scheme: SCHEMA_COMMUN,
  privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true }
} as const;

const valide = (d: string): boolean => fs.existsSync(path.join(d, 'manifeste.json'));

/**
 * Copie de l'agent pour une version : le lien « v1 », sinon la plus récente
 * « v1-<empreinte> » (sous Windows, le lien peut manquer sans le mode
 * développeur : la copie est quand même là).
 */
export function copieAgent(version: string): string | null {
  const racine = path.join(dossierPasserelle(), 'commun');
  const lien = path.join(racine, version);
  if (valide(lien)) return lien;
  try {
    const copies = fs
      .readdirSync(racine)
      .filter((n) => n.startsWith(`${version}-`) && valide(path.join(racine, n)))
      .map((n) => ({ n, t: fs.statSync(path.join(racine, n)).mtimeMs }))
      .sort((a, b) => b.t - a.t);
    return copies[0] ? path.join(racine, copies[0].n) : null;
  } catch {
    return null;
  }
}

/** D'où vient le style affiché (Paramètres → Identification). */
export function sourceCommun(): 'agent' | 'secours' {
  return copieAgent('v1') ? 'agent' : 'secours';
}

export function servirCommun(): void {
  protocol.handle(SCHEMA_COMMUN, async (request) => {
    const u = new URL(request.url);
    const version = u.hostname;
    const chemin = decodeURIComponent(u.pathname.replace(/^\/+/, ''));
    if (!RE_VERSION.test(version) || !RE_CHEMIN.test(chemin)) return new Response(null, { status: 404 });
    for (const dossier of [copieAgent(version), path.join(dossierCommunSecours(), version)]) {
      if (!dossier) continue;
      const f = path.join(dossier, ...chemin.split('/'));
      if (!f.startsWith(dossier + path.sep) || !fs.existsSync(f)) continue;
      const r = await net.fetch(pathToFileURL(f).toString());
      const type = TYPES[path.extname(f)] ?? 'application/octet-stream';
      return new Response(r.body, {
        status: 200,
        headers: { 'Content-Type': type, 'Cache-Control': 'no-cache', 'Access-Control-Allow-Origin': '*' }
      });
    }
    return new Response(null, { status: 404 });
  });
}
