/**
 * Appli sur l'écran d'accueil : manifeste, icônes, favicon et service worker.
 *
 * Ces chemins sont EXACTEMENT ceux que le hub de la passerelle laisse toujours
 * passer sans connexion (SKIP_APPLI) : un téléphone les lit sans cookie. Ne pas
 * les déplacer (et surtout pas sous /public/…), sinon le raccourci prend
 * l'icône de la page de connexion.
 *   /manifest.webmanifest · /apple-touch-icon.png · /favicon.ico · /favicon.svg
 *   /favicon-32.png · /icones/<fichier>.png
 * /sw.js n'est PAS dans ces chemins : il est lu par le navigateur avec le
 * cookie de connexion (même origine), il n'a donc pas besoin d'être ouvert.
 */
import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { empreinte, enteteCache, publicDir } from './assets';

export const pwaRouter = Router();

const COULEUR_FOND = '#0b0f17';

/** Manifeste complet (name, icônes 192/512 + 512 « maskable »). */
function manifeste(): string {
  const icone = (fichier: string, taille: number, usage?: string): Record<string, string> => ({
    src: `/icones/${fichier}?v=${empreinte(`/icones/${fichier}`) ?? ''}`,
    sizes: `${taille}x${taille}`,
    type: 'image/png',
    ...(usage ? { purpose: usage } : {})
  });
  return JSON.stringify(
    {
      name: 'MultiOutils',
      short_name: 'MultiOutils',
      description: 'Captures et clips partagés entre le PC et le téléphone',
      lang: 'fr',
      dir: 'ltr',
      id: '/',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      orientation: 'any',
      theme_color: COULEUR_FOND,
      background_color: COULEUR_FOND,
      icons: [
        icone('icone-192.png', 192),
        icone('icone-512.png', 512),
        icone('icone-512-maskable.png', 512, 'maskable')
      ]
    },
    null,
    2
  );
}

pwaRouter.get('/manifest.webmanifest', (_req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.type('application/manifest+json').send(manifeste());
});

/** Sert un fichier de public/ à une adresse de la racine (cache selon ?v=). */
function servir(adresse: string, rel: string, type: string): void {
  pwaRouter.get(adresse, (req, res) => {
    enteteCache(res, rel, req.query.v);
    res.type(type).sendFile(path.join(publicDir, rel));
  });
}

servir('/apple-touch-icon.png', '/apple-touch-icon.png', 'image/png');
servir('/favicon.ico', '/favicon.ico', 'image/x-icon');
servir('/favicon.svg', '/favicon.svg', 'image/svg+xml');
servir('/favicon-32.png', '/favicon-32.png', 'image/png');

const ICONES = new Set(
  fs.existsSync(path.join(publicDir, 'icones')) ? fs.readdirSync(path.join(publicDir, 'icones')) : []
);
pwaRouter.get('/icones/:fichier', (req, res, next) => {
  const f = req.params.fichier;
  if (!ICONES.has(f) || !f.endsWith('.png')) {
    next();
    return;
  }
  enteteCache(res, `/icones/${f}`, req.query.v);
  res.type('image/png').sendFile(path.join(publicDir, 'icones', f));
});

/**
 * Service worker minimal : réseau d'abord, cache seulement hors ligne, jamais
 * de cache sur /api, ni sur la connexion de la passerelle, ni sur les fichiers
 * des captures et des clips (lourds). Nom du cache = empreinte du site.css,
 * site.js et encre : une nouvelle version vide l'ancien cache.
 */
pwaRouter.get('/sw.js', (_req, res) => {
  const version = ['/site.css', '/site.js', '/encre/encre.css', '/encre/encre.js']
    .map((f) => empreinte(f) ?? '')
    .join('').slice(0, 16);
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Service-Worker-Allowed', '/');
  res.type('application/javascript').send(`/* MultiOutils : réseau d'abord, cache seulement hors ligne. */
const CACHE = "multioutils-${version}";
const JAMAIS = [/^\\/api(\\/|$)/, /^\\/outpost\\.goauthentik\\.io\\//, /^\\/media\\//, /^\\/clips\\/[^/]+\\/raw/, /^\\/admin\\/update/, /^\\/sw\\.js$/];
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((cles) => Promise.all(cles.filter((c) => c !== CACHE).map((c) => caches.delete(c)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (JAMAIS.some((r) => r.test(url.pathname))) return;
  e.respondWith(
    fetch(req).then((rep) => {
      if (rep.ok && rep.type === "basic") {
        const copie = rep.clone();
        caches.open(CACHE).then((c) => c.put(req, copie)).catch(() => {});
      }
      return rep;
    }).catch(() => caches.match(req).then((r) => r || Response.error()))
  );
});
`);
});
