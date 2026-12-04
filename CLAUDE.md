# MultiOutils — consignes pour Claude

Monorepo : `desktop-app/` (logiciel Windows, Electron), `streamdeck-plugin/`,
`packages/shared/`, `server/` (le **site** : Node/Express, port 3010, SQLite).

- Fusionner sur `main` **publie** (installeur + mise à jour du site) : jamais sans
  l'accord de Noë.
- Tout texte visible en **français simple**. Jamais d'`alert()`, `confirm()` ou
  `prompt()` du navigateur : passer par Encre (`E.confirmer`, `E.toast`…).

## Site (`server/`) : passerelle Authentik (super-nono.cc)

Le site est publié derrière la passerelle de Noë, à `https://multioutils.super-nono.cc`
(Authentik). Ce projet **ne suit pas** la partie « lire l'identité » du kit
`CLAUDE-passerelle.md` : ici, **Authentik décide seul qui entre**.

- **Le site ne lit AUCUNE identité** : pas de `X-Authentik-*`, pas de
  `PASSERELLE_CLE`, pas de kit `passerelle-auth.ts`, pas de comptes, pas de rôles, pas
  de liste d'admins. Toute personne qui a passé la connexion peut tout faire. Qui peut
  se connecter se règle dans le hub et dans Authentik, jamais dans MultiOutils.
- **Pas de page de connexion, pas de mot de passe, pas de Cloudflare Access, pas de
  session** dans le site. Les pages ne vérifient rien elles-mêmes : la protection, c'est
  Authentik devant le site **plus le pare-feu Proxmox** qui n'ouvre le port 3010 qu'à
  la passerelle. Ne jamais réintroduire `/login`, `/setup`, `express-session`, JWT
  Cloudflare ou mot de passe.
- **`/api` est ouvert dans le hub** (sans connexion), car le logiciel PC et les 3
  Raccourcis iPhone l'appellent depuis Internet. **Tout `/api` est sous jeton `mo_…`**
  (`Authorization: Bearer`, hachés argon2id, Réglages → Jetons d'API), **sauf
  `GET /api/health`** (lecture seule, sans donnée). Le garde-fou est posé en tête de
  `apiRouter` (`server/src/routes/api.ts`) : une nouvelle route sous `/api` est sous
  jeton par défaut. Garder `MAX_TOKEN_CHECKS` et le format strict du jeton.
- **Jetons existants gardés** tels quels : pas de `SERVICE_JETONS`, ne jamais demander
  une nouvelle clé à Noë. Ne pas changer l'URL, le format ni les réponses des routes
  `/api` (logiciel PC : captures, clips relevés toutes les 30 s, « Tester la
  connexion » ; Raccourcis iPhone : `docs/guide-iphone.md`).
- Sous `/api`, **aucun cookie** : les pages web utilisent des routes hors `/api`
  (`/media/:id`, `/clips/:id/raw`), derrière Authentik.
- Envois de formulaires des pages : refusés s'ils viennent d'un autre site
  (`Sec-Fetch-Site` / `Origin`, dans `server/src/index.ts`).
- **Appli sur l'écran d'accueil** : `/manifest.webmanifest`, `/icones/*.png`,
  `/apple-touch-icon.png`, `/favicon.ico`, `/favicon.svg`, `/favicon-32.png` restent
  **à la racine** (le hub les laisse toujours passer sans connexion ; jamais sous
  `/public/…`). `/sw.js` : réseau d'abord, cache seulement hors ligne, jamais `/api`.
  Section « Ajouter à l'écran d'accueil » dans Réglages.
- Liens : « Se déconnecter » → `/outpost.goauthentik.io/sign_out` ; « Mon compte » →
  `https://auth.super-nono.cc/if/user/`.
- Tout **nouveau chemin public** (hors `/api`) doit être ajouté dans le hub (Sites →
  MultiOutils → Chemins ouverts sans connexion) et signalé à Noë. Aujourd'hui : `/api`
  seul.
- **Pas de MCP, pas de notifications** sur ce site : n'en ajoute pas sans demande.
  (Si un jour : notifications via BotPanel, `POST {BOTPANEL_URL}/api/notify`.)

### `.env` et mises à jour

- Le `.env` du conteneur (`/opt/multioutils/server/.env`) ne garde que `PORT`, `HOST`,
  `DATA_DIR`, `NODE_ENV`, et en valeurs par défaut `MAX_UPLOAD_MB`, `TRUST_PROXY`.
  **Aucune mise à jour ne le recrée, ne l'écrase ni ne demande de valeur.** Une
  ancienne variable `CF_*`, `ADMIN_PASSWORD` ou `ALLOW_LOCAL_LOGIN` est ignorée.
- Tout ce qui n'est pas un secret, un port ou un dossier se règle dans **Réglages** (un
  réglage enregistré dans la table `settings` passe avant le `.env`).
- Le bouton « Mettre à jour le site » suit **`main` seule** du dépôt **public**
  (`git pull --ff-only origin main`, sans jeton GitHub). N'ajoute aucun secret au dépôt.
- Toute migration qui touche la base commence par une **sauvegarde datée** dans
  `data/sauvegardes/` (`sauvegarderBase()` de `server/src/migrations.ts`). Ne jamais
  supprimer ni réécrire de captures, clips, dossiers, tags ou jetons sans le demander.
- Monter la version de `server/package.json` à chaque changement du site.

### Style

- Design **« Encre »** déjà en place (`server/public/encre/`, `site.css`) : **style
  inchangé**. Ne touche à aucune feuille de style existante ni à la mise en page ; tout
  ajout reprend les classes et composants présents. **Pas de vert, pas de style
  « Verre »**, pas de flou.
- Chaque lien vers un CSS/JS/sprite passe par `asset()` (`server/src/assets.ts`) :
  `?v=<empreinte du contenu>` calculée au démarrage ; cache long seulement avec la bonne
  empreinte, sinon `no-cache`.
- CSP helmet stricte : pas de script ni de style en ligne.

Guides de la passerelle : `passerelle/docs/brancher-un-projet.md` et
`passerelle/docs/migrer-un-site.md` du dépôt SuperNon0/site.
