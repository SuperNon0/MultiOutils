# 02 · Démarrage — lancer le logiciel et le site pour la première fois

Ce document explique **tout, pas à pas** : comment lancer **le logiciel** (sur le PC
Windows), comment lancer **le site** (le serveur, sur Proxmox), et **s'ils doivent être
connectés** (réponse courte : **non, c'est optionnel**) ainsi que **comment les
connecter** si tu le veux.

---

## 0. Réponse rapide à « doivent-ils être connectés ensemble ? »

**Non.** Le logiciel fonctionne **totalement seul**. Le site sert **uniquement** à
consulter tes captures **à distance**. Trois scénarios possibles :

| Tu veux… | Le logiciel | Le site |
|---|---|---|
| Juste capturer/éditer/ranger sur ton PC | ✅ requis | ❌ inutile |
| Capturer **et** consulter à distance | ✅ requis | ✅ requis + **connexion** |
| Regarder tes captures depuis le téléphone | (source) | ✅ requis |

La connexion se fait **dans un sens** : le logiciel **envoie** les captures choisies au
site ; ensuite tu regardes le site depuis n'importe où. Détail en §4.

---

## 1. Prérequis

**Pour développer / lancer depuis les sources :**
- Node.js 22.18+ et npm (ou pnpm), Git (le site lance le TypeScript directement).
- Windows 10/11 pour l'app.

**Pour le site :**
- Un serveur Proxmox (le script d'install crée un conteneur LXC — voir `../install/`).
- La **passerelle Authentik** de super-nono.cc pour l'accès distant (elle a son propre tunnel).

---

## 2. Lancer LE LOGICIEL pour la première fois

### 2.1 Option A — depuis l'installeur (utilisateur final)
1. Va dans les **Releases** GitHub du dépôt, télécharge le dernier `MultiOutils-Setup-x.y.z.exe`.
2. Lance l'installeur, suis l'assistant, ouvre l'application.

### 2.2 Option B — depuis les sources (développement)
```bash
git clone https://github.com/SuperNon0/MultiOutils.git
cd MultiOutils
npm install                 # installe tout le monorepo (workspaces)
npm run dev:app             # lance l'app Electron en mode développement
```

### 2.3 Assistant de première utilisation (first-run wizard)
Au tout premier lancement, l'app propose :
1. **Langue** (FR par défaut) et **thème** (sombre par défaut).
2. **Dossier de stockage** des captures (ex. `C:\Users\<toi>\Pictures\MultiOutils`).
3. **Raccourcis** clavier (valeurs par défaut proposées, modifiables).
4. **Lancement au démarrage** de Windows (oui/non).
5. Fin → l'icône apparaît dans la **barre des tâches** (system tray).

### 2.4 Vérifier que ça marche
- Appuie sur `Impr. écran` → une capture doit apparaître et être enregistrée.
- Double-clique la capture dans la bibliothèque → l'**éditeur** s'ouvre.

> À ce stade, **le logiciel est pleinement utilisable sans aucun site.**

---

## 3. Lancer LE SITE (serveur) pour la première fois

Tu as **trois façons** d'installer le serveur. La plus simple sur ton infra, c'est le
**script Proxmox** (§3.1). Détails complets et passerelle dans `../install/README.md`.

### 3.1 Le plus simple — script Proxmox (crée un conteneur LXC)
Sur l'**hôte Proxmox** (shell du nœud), lance :
```bash
bash -c "$(curl -fsSL https://raw.githubusercontent.com/SuperNon0/MultiOutils/main/install/proxmox-lxc.sh)"
```
Le script crée un conteneur Debian, installe Node + le serveur, et affiche à la fin
l'**adresse IP** et le **port** (par défaut `http://IP:3010`). Voir `../install/`.

### 3.2 Alternative — Docker (dans une VM/LXC)
```bash
cd install
cp .env.example .env        # règle le port, le dossier de données…
docker compose up -d
```

### 3.3 Alternative — manuel (n'importe quel Linux)
```bash
git clone https://github.com/SuperNon0/MultiOutils.git
cd MultiOutils/server
npm install
npm run build
npm start                   # écoute sur le port 3010 par défaut
```

### 3.4 Brancher le site sur la passerelle (accès distant)
Résumé (détails dans `../install/README.md`) :
1. **Pare-feu Proxmox** du conteneur : port `3010` ouvert **seulement** à l'IP de la
   passerelle (obligatoire : c'est la seule barrière des pages en accès direct).
2. **Hub → Sites → Ajouter** : `MultiOutils`, sous-domaine `multioutils`, cible
   `IP:3010`, chemins ouverts sans connexion : **`/api/health`**, **`/api/captures`**,
   **`/api/clips`** (une ligne chacun). Puis **Brancher l'agent** (dossier
   `/opt/multioutils/server`).
3. Ouvre `https://multioutils.super-nono.cc` : la connexion Authentik apparaît, puis
   la **galerie**. Le site n'a ni page de connexion ni mot de passe : c'est Authentik
   qui décide qui entre.
4. Va dans **Paramètres → Jetons d'API** et clique **« Créer »**.
   ⚠️ **Copie le jeton maintenant**, il ne sera **plus jamais réaffiché** (seul son
   empreinte est stockée). Garde-le pour l'étape 4.

### 3.5 Envoyer depuis l'iPhone/iPad
Les Raccourcis appellent `https://multioutils.super-nono.cc/api/clips` avec le jeton
`mo_…` (voir `guide-iphone.md`). Ces adresses sont ouvertes dans le hub, sans connexion
Authentik : c'est le jeton qui protège chaque route. Un ancien en-tête
`CF-Access-Client-Id` / `CF-Access-Client-Secret` resté dans un Raccourci est
simplement ignoré.

---

## 4. CONNECTER le logiciel et le site

À faire **une seule fois**, seulement si tu veux l'accès distant.

1. Dans le **logiciel** → **Paramètres → Serveur distant**.
2. **URL du serveur** : mets l'adresse du site
   - en local : `http://IP:3010`
   - à distance : `https://multioutils.super-nono.cc`
3. **Jeton d'API** : colle le jeton généré en §3.4.
4. Clique **« Tester la connexion »** → doit afficher ✅ *Connecté*.
5. C'est fini. Désormais, sur n'importe quelle capture, le bouton **« Envoyer au
   serveur »** l'enverra sur le site.

### 4.1 Ce qui se passe quand tu envoies une capture
```
[Logiciel]  clic "Envoyer au serveur"
     │  POST /api/captures  (image + métadonnées, en-tête Authorization: Bearer <jeton>)
     ▼
[Serveur]   stocke l'image dans data/uploads + une ligne en base
     │
     ▼
[Web]       la capture apparaît dans la galerie du site → visible à distance
```
- Seules les captures **choisies** partent (jamais automatiquement).
- L'état de chaque capture est visible dans l'app : ⚪ non envoyée / 🟢 envoyée / 🔴 erreur.

---

## 5. Tenir à jour (logiciel ET site) — par bouton, à la demande

Le dépôt étant **public**, aucune authentification supplémentaire n'est nécessaire.

### 5.1 Mettre à jour le LOGICIEL
- **Paramètres → Mises à jour → « Vérifier les mises à jour »** (ou menu du tray).
- Si une version existe : notes de version + **« Télécharger et installer »** → redémarrage.
- Techniquement : `electron-updater` lit les **GitHub Releases**.

### 5.2 Mettre à jour le SITE
- Par le **panel de la Passerelle** (hub, ou **Paramètres → Mise à jour** dans le site) :
  l'agent fait `git pull` de **main** + `npm install` + build + redémarrage, et revient
  en arrière si le site ne répond plus. Le `.env` et `data/` ne sont jamais touchés.

> **Cas « dépôt privé »** : si un jour tu passes le dépôt en privé, il faut ajouter une
> **deploy key** (clé SSH lecture seule) dans le conteneur pour que `git pull` fonctionne.
> Tant que c'est public : rien à faire.

---

## 6. Dépannage (FAQ)

| Problème | Cause probable | Solution |
|---|---|---|
| Le raccourci ne capture pas | Conflit avec une autre app | Change le raccourci dans Paramètres → Raccourcis |
| « Tester la connexion » échoue | Mauvaise URL / jeton / site éteint | Vérifie l'URL, régénère un jeton, vérifie que le site tourne |
| Le site ne s'ouvre pas à distance | Site absent du hub, ou pare-feu | Vérifie la fiche du site dans le hub et le pare-feu Proxmox (`verifier-site.sh`) |
| Le Raccourci iPhone reçoit la page de connexion | Adresse pas ouverte dans le hub | Hub → Sites → MultiOutils → chemins ouverts sans connexion : `/api/health`, `/api/captures`, `/api/clips` |
| Capture 🔴 erreur | Jeton révoqué ou quota atteint | Régénère un jeton / libère de l'espace |
| L'app ne démarre pas avec Windows | Option désactivée | Paramètres → Général → Lancement au démarrage |
| Mise à jour du site échoue | Dépôt passé en privé sans deploy key | Ajoute une deploy key (§5.2) |

---

## 7. Récapitulatif express

1. **Logiciel** : installer → assistant (dossier, raccourcis, démarrage auto) → capturer.
   *Fonctionne seul.*
2. **Site** (optionnel) : script Proxmox → pare-feu + fiche dans le hub de la passerelle
   → créer un jeton dans Paramètres.
3. **Connexion** (optionnelle) : Paramètres → Serveur distant → URL + jeton → tester.
4. **Mises à jour** : bouton dans le logiciel, panel de la Passerelle pour le site.
