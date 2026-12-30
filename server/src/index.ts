import express from 'express';
import helmet from 'helmet';
import { enteteCache, publicDir } from './assets.ts';
import { ensureDirs, env } from './env.ts';
import { messagePage } from './html.ts';
import { migrerVersPasserelle } from './migrations.ts';
import { brancherKit } from './passerelle.ts';
import type { Kit } from './passerelle-kit/passerelle-kit.ts';
import { ADRESSE_HUB, anciennesAdresses, adresseSite, confianceProxy } from './reglages.ts';
import { apiRouter } from './routes/api.ts';
import { parametresRouter } from './routes/parametres.ts';
import { lotsRouter } from './routes/lots.ts';
import { webRouter } from './routes/web.ts';
import { nettoyerEnvoisCoupes } from './uploads.ts';
import { VERSION } from './version.ts';

/**
 * Bootstrap Express (docs/01 §3) : API + interface web sur le même port.
 *
 * Le site est branché au panel de la Passerelle par son kit (passerelle.ts) :
 * Authentik connecte devant le site, et le kit vérifie la personne (clé du
 * site écrite par l'agent dans site.json). « Moi seul » : pas de comptes, pas
 * de rôles, pas de page de connexion. Seules les adresses du logiciel PC et
 * des Raccourcis iPhone sont ouvertes sans personne vérifiée, et elles
 * restent sous jeton « mo_… » (sauf GET /api/health).
 *
 * L'ordre compte :
 *   1. helmet, anciennes adresses, lecteurs de corps, /public ;
 *   2. le kit : sa garde, puis ses adresses communes ;
 *   3. /api (garde-fou des jetons en tête) ;
 *   4. refus des formulaires venus d'un autre site, puis les pages ;
 *   5. kit.terminer() à la fin (erreurs notées dans le journal du site).
 */
async function main(): Promise<void> {
  ensureDirs();
  nettoyerEnvoisCoupes();
  // Ancien passage à la passerelle (0.5.0) : ne fait rien s'il est déjà fait.
  await migrerVersPasserelle().catch((err) => {
    console.error('Passage à la passerelle : ménage reporté.', err);
  });
  const app = express();
  let kit: Kit | null = null;

  // Derrière la passerelle : on fait confiance au premier proxy (réglable
  // dans Paramètres → Adresse, sinon TRUST_PROXY du .env).
  app.set('trust proxy', (_ip: string, rang: number) => rang === 0 && confianceProxy());
  app.disable('x-powered-by');
  app.use(
    helmet({
      // Pages servies par le site lui-même, interface commune comprise (même
      // origine, /commun/v1/…) : aucun script ni style en ligne.
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          imgSrc: ["'self'", 'data:'],
          styleSrc: ["'self'"],
          // Le logo du site, dessiné par le hub, est demandé au hub par la barre commune.
          connectSrc: ["'self'", ADRESSE_HUB],
          formAction: ["'self'"],
          manifestSrc: ["'self'"],
          workerSrc: ["'self'"],
          // Servi en HTTP simple derrière la passerelle (HTTPS en façade).
          upgradeInsecureRequests: null
        }
      },
      // HSTS : géré par la passerelle, qui termine le TLS.
      hsts: false
    })
  );

  // Ancienne adresse (Paramètres → Adresse) : les PAGES sont renvoyées vers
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

  // Import de Mes données : un fichier peut dépasser 1 Mo (textes des clips).
  // Lu en grand seulement pour un admin ou le hub (vérifiés par le kit).
  const jsonGros = express.json({ limit: '64mb' });
  app.use('/api/commun/donnees/import', (req, res, next) => {
    if (kit && (kit.hub(req) || kit.estAdmin(req))) jsonGros(req, res, next);
    else next();
  });
  // Page « Déposer » : un texte collé peut être long (un million de caractères
  // au plus, et un accent en prend six une fois encodé).
  app.use(express.urlencoded({ extended: false, limit: '7mb' }));
  // clips texte envoyés en JSON par le Raccourci iOS et l'app (docs/00 §9.4)
  app.use(express.json({ limit: '1mb' }));

  // Fichiers du site (site.css, site.js, icônes). Cache long seulement avec
  // la bonne empreinte ?v= (assets.ts).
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

  // Le kit : garde (personne vérifiée, X-Site, maintenance) puis adresses communes.
  kit = brancherKit(app);

  // /api : chaque route y exige un jeton (garde-fou en tête d'apiRouter).
  app.use('/api', apiRouter);

  // Pages : on refuse les envois de formulaires venus d'un AUTRE site
  // (protection contre la falsification de requête). Les écrans communs
  // (/api/commun/…) sont déjà servis par le kit, plus haut.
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
        messagePage({
          titre: 'Envoi refusé',
          texte: "Ce formulaire ne vient pas d'une page de MultiOutils. Rien n'a été modifié.",
          icone: 'lock'
        })
      );
      return;
    }
    next();
  });
  app.use(parametresRouter);
  app.use(lotsRouter);
  app.use(webRouter);

  // Page introuvable (hors API, qui garde la réponse d'Express).
  app.use((req, res, next) => {
    if (req.path.startsWith('/api') || req.method !== 'GET') {
      next();
      return;
    }
    res.status(404).send(
      messagePage({
        titre: 'Page introuvable',
        texte: 'Cette adresse ne mène nulle part. Le lien est peut-être ancien, ou mal recopié.',
        icone: 'compass'
      })
    );
  });

  kit.terminer();

  // Toutes les interfaces IPv4 (0.0.0.0) : accès par l'IP du conteneur (la
  // passerelle), même si l'IPv6 est désactivé dans le LXC.
  app.listen(env.port, env.host, () => {
    console.log(`MultiOutils server v${VERSION} — http://${env.host}:${env.port}`);
    console.log(`Données : ${env.dataDir}`);
  });
}

void main();
