# 🖥️ Installation du serveur MultiOutils (le « site »)

Ce dossier contient tout pour installer le **serveur auto-hébergé** qui permet de
**consulter tes captures à distance**. Trois méthodes, de la plus simple à la plus
manuelle. Ensuite, la **passerelle Authentik** de super-nono.cc pour l'accès distant.

> Rappel : le serveur est **optionnel**. Le logiciel fonctionne seul. Le serveur sert
> uniquement à voir tes captures depuis l'extérieur. Voir `../docs/02-demarrage.md`.

---

## Méthode 1 — Script Proxmox (recommandé, crée un conteneur LXC)

Sur le **shell de ton hôte Proxmox** (le nœud, en root) :

```bash
bash -c "$(curl -fsSL https://raw.githubusercontent.com/SuperNon0/MultiOutils/main/install/proxmox-lxc.sh)"
```

Le script ([`proxmox-lxc.sh`](proxmox-lxc.sh)) est **interactif** : il pose les
questions (CTID, RAM, disque, réseau, **port**, branche) avec des valeurs par défaut —
Entrée pour accepter. Aucune clé ni mot de passe n'est demandé. Il :
1. crée un conteneur **LXC Debian 12** (non privilégié) ;
2. installe **Node.js 22** (22.18 ou plus) + le serveur (isolé du monorepo, pas d'Electron),
   dans un compte système `multioutils` (le site ne tourne pas en root) ;
3. crée un **service systemd** (`multioutils`, `User=multioutils`) qui redémarre tout seul ;
4. affiche l'**IP**, le **port** et les étapes pour la passerelle.

> ℹ️ **Branche** : le code serveur est désormais sur `main` (branche proposée par
> défaut). En fin d'installation, le script **vérifie que le serveur répond** et
> affiche l'**adresse d'accès** (`http://<IP>:<port>`).

**Mode non-interactif** (tout pré-rempli, sans questions) :
```bash
ASSUME_YES=1 CTID=150 HOSTNAME=multioutils RAM_MB=1024 DISK_GB=8 CORES=2 \
BRIDGE=vmbr0 STORAGE=local-lvm APP_PORT=3010 \
REPO_BRANCH=main \
bash -c "$(curl -fsSL .../install/proxmox-lxc.sh)"
```

### Changer le port du serveur

Le port est **interne au conteneur** : seule la passerelle le joint (pare-feu). Pour le
modifier après coup :
```bash
pct exec <CTID> -- sed -i 's/^PORT=.*/PORT=8080/' /opt/multioutils/server/.env
pct exec <CTID> -- systemctl restart multioutils
```
Puis change la **cible** du site dans le hub de la passerelle (`IP:8080`) et la règle
du pare-feu Proxmox.

---

## Méthode 2 — Docker Compose

Dans une VM/LXC Debian (ou tout hôte Docker) :
```bash
git clone https://github.com/SuperNon0/MultiOutils.git
cd MultiOutils/install
cp .env.example .env      # règle APP_PORT, DATA_DIR…
docker compose up -d
```
Les images et la base sont persistées dans le dossier `DATA_DIR`.

---

## Méthode 3 — Manuelle (tout Linux)

```bash
git clone https://github.com/SuperNon0/MultiOutils.git
cd MultiOutils/server
npm install
npm run build
npm start                 # écoute sur le port 3010
```

---

## Accès distant — passerelle Authentik et panel (super-nono.cc)

La passerelle se place devant le site : **Authentik** connecte les personnes, puis le
**kit de la Passerelle** (dans `server/src/passerelle-kit/`) lit qui est là, en mode
« Moi seul ». Le site n'a **ni page de connexion, ni mot de passe, ni comptes**.

1. **Pare-feu Proxmox du conteneur (obligatoire)** : *Pare-feu → Options → Pare-feu :
   Oui*, politique d'entrée **DROP**, puis **ACCEPT** depuis l'IP de la passerelle vers
   le port `3010` (et SSH depuis ton réseau si besoin).
2. **Hub → Sites → Ajouter** : nom `MultiOutils`, sous-domaine `multioutils`, cible
   `IP-du-conteneur:3010`, **chemins ouverts sans connexion** (une ligne chacun) :
   ```
   /api/health
   /api/captures
   /api/clips
   ```
   Le hub ouvre aussi toujours le manifeste, les icônes et `/commun/`.
3. **Hub → le site → Brancher l'agent** : dossier `/opt/multioutils/server`, branche
   `main`. L'agent écrit `site.json` (la clé que le kit accepte) et fait les mises à
   jour : le site n'a plus de bouton « Mettre à jour » à lui.
4. Ouvre `https://multioutils.super-nono.cc` → **Paramètres → Jetons d'API → Créer** —
   copie le jeton (affiché une seule fois).
5. Dans le logiciel : **Paramètres → Serveur distant** → l'adresse + le jeton.
   Raccourcis iPhone : voir [`../docs/guide-iphone.md`](../docs/guide-iphone.md).

Ces trois adresses sont ouvertes parce que le logiciel PC et les Raccourcis iPhone les
appellent depuis Internet : chacune exige quand même le jeton `mo_…` (sauf
`/api/health`). Tout le reste, `/api/commun/…` compris, passe par la connexion.

Vérification, sur la passerelle :
```bash
hub/hub/static/kit/verifier-site.sh multioutils IP-du-conteneur:3010 \
  --chemins "/api/health,/api/captures,/api/clips" --page-privee /parametres --sans-mcp
```

### Passer une ancienne installation au panel

Une installation faite avant la version 0.7.0 (Node 20, service en root) se met à
niveau une fois, dans le conteneur, en root :
```bash
bash /opt/multioutils/server/scripts/passer-au-panel.sh
# ou, pour essayer une branche : BRANCHE=panel-passerelle bash …
```
Le script sauvegarde `data/` et `.env` dans `/root/multioutils-avant-panel-<date>.tar.gz`,
installe Node 22, crée le compte `multioutils`, refait le service, vérifie que le site
répond, et remet tout comme avant au premier problème. On peut le relancer.

---

## Mises à jour

Elles passent par le **panel de la Passerelle** (l'agent suit `main`, `git pull` en
avance rapide, `npm install`, build, redémarrage, retour en arrière si le site ne
répond plus). La mise à jour **ne touche ni au `.env` ni à `data/`**.

---

## Sauvegarde

Tout ce qui compte est dans **`server/data/`** (images + base SQLite). Sauvegarde ce
dossier (ou snapshot du conteneur via Proxmox Backup). Les copies automatiques de la
base faites avant une migration sont dans `server/data/sauvegardes/`.

---

## Dépannage

| Symptôme | Piste |
|---|---|
| Le service ne démarre pas | `systemctl status multioutils` puis `journalctl -u multioutils -e` |
| Page inaccessible en local | Vérifie l'IP du conteneur (`pct exec <CTID> -- hostname -I`) et le port |
| Inaccessible à distance | Hub de la passerelle (cible IP:port), pare-feu Proxmox (IP de la passerelle autorisée), `verifier-site.sh` |
| Le logiciel PC dit « jeton invalide » | Les chemins `/api/health`, `/api/captures`, `/api/clips` doivent être ouverts dans le hub ; sinon jeton révoqué |
| Page « Accès refusé » alors que je suis connecté | Agent pas branché (pas de `site.json`) ou clé différente : *Brancher l'agent* dans le hub |
| `pveam` ne trouve pas Debian 12 | `pveam update` puis relance |
