import express from 'express';
import helmet from 'helmet';
import { enteteCache, publicDir } from './assets';
import { ensureDirs, env } from './env';
import { accessCard, socleLayout } from './html';
import { migrerVersPasserelle } from './migrations';
import { pwaRouter } from './pwa';
import { anciennesAdresses, adresseSite, confianceProxy } from './reglages';
import { adminRouter } from './routes/admin';
import { apiRouter } from './routes/api';
import { webRouter } from './routes/web';
import { VERSION } from './version';

/**
 * Bootstrap Express (docs/01 §3) : API + interface web sur le même port.
 *
 * Connexion : la passerelle Authentik de super-nono.cc est DEVANT le site et
 * décide qui entre. Le site ne lit aucune identité, n'a ni page de connexion
 * ni mot de passe. Toutes les pages passent par Authentik ; /api est ouvert
 * dans le hub mais chaque route y exige un jeton « mo_… » (sauf /api/health).
 * Le pare-feu Proxmox n'ouvre le port 3010 qu'à la passerelle.
 */
async function main(): Promise<void> {
  ensureDirs();
  // Passage à la passerelle : sauvegarde datée de la base PUIS ménage des
  // anciens réglages (Cloudflare, mot de passe). Une erreur ici ne bloque
  // jamais le démarrage : les anciens réglages restent alors, inoffensifs.
  await migrerVersPasserelle().catch((err) => {
    console.error('Passage à la passerelle : ménage reporté.', err);
  });
  const app = express();

  // Derrière la passerelle : on fait confiance au premier proxy (réglable
  // dans Réglages → Site, sinon TRUST_PROXY du .env).
  app.set('trust proxy', (_ip: string, rang: number) => rang === 0 && confianceProxy());
  app.disable('x-powered-by');
  app.use(
    helmet({
      // pages HTML servies par nous-mêmes uniquement
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          imgSrc: ["'self'", 'data:'],
          styleSrc: ["'self'"],
          formAction: ["'self'"],
          manifestSrc: ["'self'"],
          workerSrc: ["'self'"],
          // On sert le site en HTTP simple sur le réseau local (l'HTTPS est
          // assuré en façade par la passerelle). Sans ce null, Helmet ajoute
          // `upgrade-insecure-requests`, qui force le navigateur à recharger
          // CSS/polices en HTTPS → échec et page cassée en accès direct.
          upgradeInsecureRequests: null
        }
      },
      // HSTS n'a de sens que servi en HTTPS ; ici TLS est terminé par la
      // passerelle, qui le gère.
      hsts: false
    })
  );

  // Ancienne adresse (Réglages → Site) : les PAGES sont renvoyées vers
  // l'adresse du site en gardant le chemin. Jamais /api : une redirection y
  // perdrait le jeton en route (le logiciel PC et l'iPhone changent l'adresse).
  app.use((req, res, next) => {
    const hote = String(req.headers.host ?? '').toLowerCase();
    if (
      (req.method === 'GET' || req.method === 'HEAD') &&
      !req.path.startsWith('/api') &&
      anciennesAdresses().includes(hote)
    ) {
      res.redirect(301, `${adresseSite()}${req.originalUrl}`);
      return;
    }
    next();
  });

  app.use(express.urlencoded({ extended: false }));
  // clips texte envoyés en JSON par le Raccourci iOS et l'app (docs/00 §9.4)
  app.use(express.json({ limit: '1mb' }));

  // Assets publics (design « encre », site.css, site.js, theme.js), sans
  // donnée. Cache long seulement avec la bonne empreinte ?v= (assets.ts).
  app.use(
    '/public',
    express.static(publicDir, {
      etag: true,
      setHeaders: (res, fichier) => {
        const rel = `/${fichier.slice(publicDir.length + 1).split(/[\\/]/).join('/')}`;
        enteteCache(res, rel, (res.req as express.Request).query.v);
      }
    })
  );

  // Manifeste, icônes, favicon et service worker (chemins ouverts par le hub).
  app.use(pwaRouter);

  // /api : chaque route y exige un jeton (garde-fou dans apiRouter).
  app.use('/api', apiRouter);

  // Pages (derrière Authentik) : on refuse les envois de formulaires venus
  // d'un AUTRE site (protection contre la falsification de requête).
  app.use((req, res, next) => {
    if (req.method === 'GET' || req.method === 'HEAD') {
      next();
      return;
    }
    const site = String(req.headers['sec-fetch-site'] ?? '');
    let refuse = site === 'cross-site' || site === 'same-site';
    if (!site && req.headers.origin) {
      try {
        const origine = new URL(String(req.headers.origin)).host.toLowerCase();
        const hotes = [req.headers.host, req.headers['x-forwarded-host']]
          .map((h) => String(h ?? '').split(',')[0].trim().toLowerCase())
          .filter(Boolean);
        refuse = !hotes.includes(origine);
      } catch {
        refuse = true;
      }
    }
    if (refuse) {
      res.status(403).send(
        socleLayout(
          'Envoi refusé',
          accessCard({
            icone: 'lock',
            ton: 'err',
            titre: 'Envoi refusé',
            texte: "Ce formulaire ne vient pas d'une page de MultiOutils. Rien n'a été modifié.",
            actions: `<a class="btn pri w" href="/">Retour à la galerie</a>`
          })
        )
      );
      return;
    }
    next();
  });
  app.use(adminRouter);
  app.use(webRouter);

  // Page introuvable (hors API, qui garde la réponse d'Express) : au design « encre ».
  app.use((req, res, next) => {
    if (req.path.startsWith('/api') || req.method !== 'GET') {
      next();
      return;
    }
    res.status(404).send(
      socleLayout(
        'Page introuvable',
        accessCard({
          icone: 'compass',
          ton: 'warn',
          titre: 'Page introuvable',
          texte: "Cette adresse ne mène nulle part. Le lien est peut-être ancien, ou mal recopié.",
          actions: `<a class="btn pri w" href="/">Retour à la galerie</a>`
        })
      )
    );
  });

  // On écoute explicitement sur toutes les interfaces IPv4 (0.0.0.0) pour
  // garantir l'accès par l'IP du conteneur (la passerelle), même si l'IPv6
  // est désactivé dans le LXC.
  app.listen(env.port, env.host, () => {
    console.log(`MultiOutils server v${VERSION} — http://${env.host}:${env.port}`);
    console.log(`Données : ${env.dataDir}`);
  });
}

void main();
