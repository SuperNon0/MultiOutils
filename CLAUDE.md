# MultiOutils — consignes pour Claude

Monorepo : `desktop-app/` (logiciel Windows, Electron), `streamdeck-plugin/`,
`packages/shared/`, `server/` (le **site** : Node/Express, port 3010, SQLite).

- Fusionner sur `main` **publie** (installeur + mise à jour du site) : jamais sans
  l'accord de Noë.
- Tout texte visible en **français simple**. Jamais d'`alert()`, `confirm()` ou
  `prompt()` du navigateur : passer par Encre (`E.confirmer`, `E.toast`…).

## Site (`server/`) : panel de la Passerelle (super-nono.cc)

Le site est publié derrière la passerelle de Noë, à `https://multioutils.super-nono.cc`
(Authentik), et fait partie du **panel** : kit, agent, interface commune.

- **Node 22.18+, ESM** (`"type": "module"`, NodeNext, `rewriteRelativeImportExtensions`).
  Les imports relatifs du site finissent par **`.ts`** (Node lance `src/` et les tests
  directement ; `tsc` les réécrit en `.js` dans `dist/`). Pas de `__dirname` :
  `import.meta.dirname`. Vérifs : `npm run typecheck`, `npm run build`,
  `npm run verifier` (tests `node:test`, pas `npm test` : la CI racine est en Node 20).
- **Kit** : `server/src/passerelle-kit/` (copie **inchangée** du dépôt SuperNon0/site ;
  ne jamais le modifier). Branché dans `server/src/passerelle.ts` :
  `identite: 'seul'` (« Moi seul »), sections `jetons` (libre), `envois`, `adresse`,
  `kit.donnees()` (format `multioutils-export/1`), modules MCP et BotPanel coupés.
  Ordre dans `index.ts` : helmet, analyseurs, `/public` → kit → `/api` → refus des
  envois d'un autre site + pages → `kit.terminer()`.
- **Identité** : lue **uniquement** par le kit. Un en-tête `X-Authentik-*` n'est cru
  que si `X-Passerelle-Cle` est une clé acceptée (`site.json` écrit par l'agent, sinon
  `PASSERELLE_CLE`). Ne jamais affaiblir ce contrôle. **Pas de page de connexion, pas
  de mot de passe, pas de comptes ni de rôles** dans MultiOutils.
- **Adresses ouvertes dans le hub** : `/api/health`, `/api/captures`, `/api/clips`
  seulement (`publics` du kit). **Tout `/api` du site reste sous jeton `mo_…`**
  (`Authorization: Bearer`, hachés argon2id, `MAX_TOKEN_CHECKS`, format strict), sauf
  `GET /api/health`. Garde-fou en tête de `apiRouter` (`server/src/routes/api.ts`).
  Pas de `SERVICE_JETONS`, ne jamais demander une nouvelle clé à Noë. Ne pas changer
  l'URL, le format ni les réponses de ces routes (logiciel PC ; Raccourcis iPhone :
  `docs/guide-iphone.md`). Sous `/api`, aucun cookie.
- Envois de formulaires des pages : refusés s'ils viennent d'un autre site
  (`Sec-Fetch-Site` / `Origin`, dans `server/src/index.ts`). Les appels JSON des pages
  envoient `X-Site: 1`.
- **Paramètres** (`/parametres`) : page commune du kit (`data-commun-parametres`) ;
  Apparence, Mise à jour, Mes données, Se déconnecter viennent du kit. Réglages du
  site dans `server/src/reglages.ts` (`reglages.json` du kit > `.env` > défaut). Les
  anciennes valeurs de la table `settings` ont été reprises une fois ; la table reste.
- **Mises à jour** : par l'**agent** du panel (`main` seule). Plus de bouton maison ni
  de `update.ts`. `server/passerelle.json` décrit l'installation pour l'agent. Le
  passage d'une ancienne installation se fait une fois avec
  `server/scripts/passer-au-panel.sh` (service en compte `multioutils`).
- Manifeste, icônes (`server/public/icones/`), `/sw.js` : servis par le kit. Tout
  **nouveau chemin public** doit être ajouté dans le hub et signalé à Noë.
- **Pas de MCP, pas de notifications** sur ce site : n'en ajoute pas sans demande.

### `.env`, données et versions

- Le `.env` du conteneur (`/opt/multioutils/server/.env`, root, 600) garde `PORT`,
  `HOST`, `DATA_DIR`, `NODE_ENV`, `PASSERELLE_URL_SITE`, et en valeurs par défaut
  `MAX_UPLOAD_MB`, `TRUST_PROXY`. Ni l'agent ni une mise à jour ne le réécrivent.
- Toute migration qui touche la base commence par une **sauvegarde datée** dans
  `data/sauvegardes/` (`sauvegarderBase()`). Ne jamais supprimer ni réécrire de
  captures, clips, dossiers, étiquettes ou jetons sans l'accord de Noë. Une colonne ou
  une table qui ne sert plus reste là.
- À chaque changement du site : monter `server/package.json` (0.7.1, 0.7.2…) et
  ajouter l'entrée dans `server/nouveautes.json`. Idées pour plus tard :
  `server/IDEES.md`.

### Style : charte commune

- **La barre est dessinée par le hub** (menu de gauche, barre du haut, onglets du
  téléphone, « Plus », bas de barre avec Paramètres, Aide, Se déconnecter). Le site
  déclare seulement ses pages avec `kit.menu` dans `server/src/passerelle.ts` (voir
  `passerelle/docs/barre-commune.md` du dépôt SuperNon0/site). `layout()` de
  `html.ts` ne garde que `.app > .main > main.pages`, avec `data-page` sur `<body>`.
  **Ne jamais redessiner de barre**, ni redéfinir `.side`, `.top`, `.tabbar`… Pas de
  recherche Ctrl K dans le site (les recherches dans les pages restent).
- Le `<head>` charge `/commun/v1/commun.css` et `/commun/v1/commun.js` (servis par la
  Passerelle). `server/public/site.css` ne contient que des composants propres à
  MultiOutils, en classes **`mo-…`**, avec les jetons Encre. **Jamais** redéfinir une
  classe ou un jeton commun (règle B17 du hub), pas de `backdrop-filter`, pas de vert,
  pas de style « Verre ».
- Outils : `Encre.feuille`, `Encre.confirmer` (`{danger:true}` pour supprimer),
  `Encre.menu`, `Encre.toast`, `Encre.copier`, `Commun.section`. Explications dans
  les bulles « ? » (`aide()` de `html.ts`), un seul bouton principal par écran, le
  reste dans le menu « ⋯ ». Pas d'emoji dans le site.
- Chaque lien vers un CSS/JS du site passe par `asset()` (`server/src/assets.ts`).
- CSP helmet stricte : pas de script ni de style en ligne.

Guides de la passerelle : `passerelle/docs/brancher-un-projet.md` et
`passerelle/docs/migrer-un-site.md` du dépôt SuperNon0/site.
