#!/usr/bin/env bash
# =============================================================================
#  MultiOutils · Installeur serveur pour Proxmox VE (crée un conteneur LXC)
# -----------------------------------------------------------------------------
#  À LANCER SUR L'HÔTE PROXMOX (shell du nœud, en root), PAS dans un conteneur :
#
#     bash -c "$(curl -fsSL https://raw.githubusercontent.com/SuperNon0/MultiOutils/main/install/proxmox-lxc.sh)"
#
#  Le script est INTERACTIF : il pose les questions (avec des valeurs par
#  défaut entre crochets — appuie sur Entrée pour accepter). Tu peux aussi
#  tout pré-remplir par variables d'environnement (voir README).
#
#  Ce qu'il fait :
#    1. Vérifie qu'on est bien sur un hôte Proxmox.
#    2. Crée un conteneur LXC Debian 12 (non privilégié).
#    3. Installe Node.js 22 + le site MultiOutils (isolé du monorepo), sous
#       un compte système « multioutils » (clone complet du dépôt).
#    4. Crée un service systemd (démarrage auto, redémarrage auto).
#    5. Affiche l'adresse d'accès et les étapes pour la passerelle.
#
#  Accès depuis Internet : par la passerelle Authentik de super-nono.cc (le
#  tunnel Cloudflare est celui de la passerelle). Rien de Cloudflare ici, aucune
#  question de clé ou de mot de passe. Ensuite, le site se branche au panel de
#  la Passerelle (« Brancher l'agent ») : mises à jour, sauvegardes, retour en
#  arrière.
#
#  Mode non-interactif : passe ASSUME_YES=1 et les variables voulues.
# =============================================================================
set -euo pipefail

# ─── Aides d'affichage ────────────────────────────────────────────────────────
msg()  { echo -e "\e[1;33m[MultiOutils]\e[0m $*"; }
ok()   { echo -e "\e[1;32m[ OK ]\e[0m $*"; }
warn() { echo -e "\e[1;35m[ ! ]\e[0m $*"; }
die()  { echo -e "\e[1;31m[ERREUR]\e[0m $*" >&2; exit 1; }

ASSUME_YES="${ASSUME_YES:-0}"

# ask VAR "Question" "défaut"
#  - si VAR est déjà défini dans l'environnement → on le garde (non-interactif)
#  - sinon, si un terminal est dispo et ASSUME_YES≠1 → on demande
#  - sinon → valeur par défaut
ask() {
  local __var="$1" __prompt="$2" __default="$3" __input=""
  if [ -n "${!__var:-}" ]; then return; fi
  if [ "$ASSUME_YES" != "1" ] && [ -e /dev/tty ]; then
    read -r -p "$(echo -e "  \e[1;36m?\e[0m $__prompt [\e[1m$__default\e[0m] : ")" __input </dev/tty || true
  fi
  printf -v "$__var" '%s' "${__input:-$__default}"
}

# ─── Vérifications d'environnement ────────────────────────────────────────────
command -v pct >/dev/null 2>&1 || die "Ce script doit tourner sur un hôte Proxmox VE (commande 'pct' introuvable)."
[ "$(id -u)" -eq 0 ] || die "Lance ce script en root sur l'hôte Proxmox."

echo
msg "Configuration du conteneur — réponds aux questions (Entrée = valeur par défaut)."
echo

# ─── Questions : conteneur ────────────────────────────────────────────────────
DEFAULT_CTID="$(pvesh get /cluster/nextid 2>/dev/null || echo 150)"
ask CTID        "ID du conteneur (CTID)"                 "$DEFAULT_CTID"
ask HOSTNAME    "Nom d'hôte du conteneur"                "multioutils"
ask CORES       "Nombre de cœurs CPU"                    "2"
ask RAM_MB      "Mémoire RAM (Mo)"                       "1024"
ask DISK_GB     "Taille du disque (Go)"                  "8"
ask BRIDGE      "Pont réseau Proxmox"                    "vmbr0"
ask STORAGE     "Stockage du disque (rootfs)"            "local-lvm"
ask TEMPLATE_STORAGE "Stockage des templates"            "local"
ask NET         "Réseau ('dhcp' ou 'IP/masque,gw=passerelle')" "dhcp"

# ─── Questions : application ──────────────────────────────────────────────────
echo
ask APP_PORT    "Port du serveur MultiOutils (interne au conteneur)" "3010"
ask REPO_URL    "Dépôt Git à installer"                  "https://github.com/SuperNon0/MultiOutils.git"
ask REPO_BRANCH "Branche à installer"                    "main"

UNPRIVILEGED="${UNPRIVILEGED:-1}"

# ─── Récapitulatif + confirmation ─────────────────────────────────────────────
echo
echo "──────────────────────────────────────────────────────────────"
echo "  Récapitulatif :"
echo "    Conteneur   : CTID=$CTID, hostname=$HOSTNAME"
echo "    Ressources  : ${CORES} cœurs, ${RAM_MB} Mo RAM, ${DISK_GB} Go disque"
echo "    Réseau      : bridge=$BRIDGE, ip=$NET"
echo "    Serveur     : port $APP_PORT, branche $REPO_BRANCH"
echo "──────────────────────────────────────────────────────────────"
if [ "$ASSUME_YES" != "1" ] && [ -e /dev/tty ]; then
  read -r -p "  Lancer l'installation ? [O/n] : " __go </dev/tty || true
  case "${__go:-O}" in [nN]*) die "Annulé." ;; esac
fi

# ─── Template Debian 12 ───────────────────────────────────────────────────────
msg "Recherche du template Debian 12…"
pveam update >/dev/null 2>&1 || true
TEMPLATE="$(pveam available --section system | awk '/debian-12-standard/{print $2}' | sort | tail -n1)"
[ -n "$TEMPLATE" ] || die "Aucun template debian-12-standard trouvé via 'pveam available'."
if ! pveam list "$TEMPLATE_STORAGE" 2>/dev/null | grep -q "$TEMPLATE"; then
  msg "Téléchargement du template $TEMPLATE…"
  pveam download "$TEMPLATE_STORAGE" "$TEMPLATE"
fi
TEMPLATE_REF="${TEMPLATE_STORAGE}:vztmpl/${TEMPLATE}"
ok "Template prêt : $TEMPLATE_REF"

# ─── Création du conteneur ────────────────────────────────────────────────────
msg "Création du conteneur LXC $CTID…"
pct create "$CTID" "$TEMPLATE_REF" \
  --hostname "$HOSTNAME" \
  --cores "$CORES" \
  --memory "$RAM_MB" \
  --rootfs "${STORAGE}:${DISK_GB}" \
  --net0 "name=eth0,bridge=${BRIDGE},ip=${NET}" \
  --unprivileged "$UNPRIVILEGED" \
  --features nesting=1 \
  --onboot 1
ok "Conteneur $CTID créé."

msg "Démarrage du conteneur…"
pct start "$CTID"
sleep 5

# ─── Installation du serveur dans le conteneur ────────────────────────────────
msg "Installation de Node.js 22 + site MultiOutils (peut prendre quelques minutes)…"
pct exec "$CTID" -- env \
  APP_PORT="$APP_PORT" REPO_URL="$REPO_URL" REPO_BRANCH="$REPO_BRANCH" \
  bash -eux <<'EOF'
export DEBIAN_FRONTEND=noninteractive
apt-get update
# build-essential + python3 : nécessaires aux modules natifs (argon2, better-sqlite3)
apt-get install -y curl git ca-certificates build-essential python3

# Node.js 22 (NodeSource) : le kit de la Passerelle demande 22.18 ou plus
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt-get install -y nodejs
node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=18)?0:1)'

# Compte système du site : le code, l'installation et le service tournent sous lui.
id -u multioutils >/dev/null 2>&1 || useradd --system --home-dir /var/lib/multioutils --create-home --shell /usr/sbin/nologin multioutils

# Récupération du code : clone COMPLET (l'agent du panel fait les mises à jour
# et les retours en arrière avec git).
mkdir -p /opt
rm -rf /opt/multioutils
git clone --branch "$REPO_BRANCH" "$REPO_URL" /opt/multioutils

# Dossier de données + fichier d'environnement (créé seulement s'il n'existe
# pas : jamais écrasé). Aucun secret dedans.
mkdir -p /opt/multioutils/server/data
if [ ! -f /opt/multioutils/server/.env ]; then
cat > /opt/multioutils/server/.env <<ENV
PORT=$APP_PORT
HOST=0.0.0.0
DATA_DIR=/opt/multioutils/server/data
NODE_ENV=production
TRUST_PROXY=1
PASSERELLE_URL_SITE=https://multioutils.super-nono.cc
ENV
fi
chown -R multioutils:multioutils /opt/multioutils
chown root:root /opt/multioutils/server/.env
chmod 600 /opt/multioutils/server/.env

# Installation + build du SITE UNIQUEMENT (--no-workspaces ignore le monorepo,
# donc pas d'Electron ni d'app desktop installés sur le serveur). Mêmes
# commandes que « installer » dans server/passerelle.json.
runuser -u multioutils -- env -u NODE_ENV HOME=/var/lib/multioutils sh -c 'cd /opt/multioutils/server \
  && npm install --no-workspaces --include=dev --no-package-lock --no-audit --no-fund \
  && npm run build'

# Service systemd (même unité que server/scripts/passer-au-panel.sh)
cat > /etc/systemd/system/multioutils.service <<UNIT
[Unit]
Description=MultiOutils (site, branché au panel de la Passerelle)
After=network.target

[Service]
Type=simple
User=multioutils
Group=multioutils
WorkingDirectory=/opt/multioutils/server
EnvironmentFile=/opt/multioutils/server/.env
ExecStart=/usr/bin/node dist/index.js
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
UNIT

systemctl daemon-reload
systemctl enable multioutils
systemctl restart multioutils
sleep 2
systemctl --no-pager --lines=0 status multioutils || true
EOF
ok "Serveur installé et démarré."

# ─── Récupération de l'IP (avec ré-essais : le DHCP peut tarder) ───────────────
CT_IP=""
for _try in 1 2 3 4 5 6 7 8 9 10; do
  CT_IP="$(pct exec "$CTID" -- bash -c "hostname -I 2>/dev/null | awk '{print \$1}'" 2>/dev/null || true)"
  [ -n "$CT_IP" ] && break
  sleep 2
done

# ─── Auto-vérification : le serveur répond-il vraiment ? ──────────────────────
msg "Vérification que le serveur répond sur le port ${APP_PORT}…"
SERVER_OK=0
for _try in 1 2 3 4 5 6 7 8 9 10; do
  if pct exec "$CTID" -- bash -c "curl -fsS -o /dev/null http://127.0.0.1:${APP_PORT}/api/health" >/dev/null 2>&1; then
    SERVER_OK=1
    break
  fi
  sleep 2
done

if [ "$SERVER_OK" = "1" ]; then
  ok "Le serveur répond bien sur le port ${APP_PORT}."
else
  warn "Le serveur ne répond pas encore. Diagnostic :"
  pct exec "$CTID" -- systemctl --no-pager --lines=20 status multioutils || true
  echo
  warn "Voir les journaux détaillés : pct exec $CTID -- journalctl -u multioutils -n 50 --no-pager"
fi

echo
echo "══════════════════════════════════════════════════════════════"
ok  "Installation terminée · conteneur $CTID"
echo "──────────────────────────────────────────────────────────────"
echo -e "  \e[1;32m▶ Adresse d'accès (réseau local) :\e[0m"
echo -e "       \e[1;36mhttp://${CT_IP:-<IP-du-conteneur>}:${APP_PORT}\e[0m"
echo
echo "     IP du conteneur : ${CT_IP:-<inconnue — voir 'pct exec '"$CTID"' -- ip a'>}"
echo "     Port            : ${APP_PORT}"
echo
echo "  Brancher le site sur la passerelle (super-nono.cc) :"
echo "  1. Pare-feu Proxmox du conteneur $CTID : entrée DROP par défaut, puis"
echo "     ACCEPT depuis l'IP de la passerelle vers le port ${APP_PORT} (OBLIGATOIRE)."
echo "  2. Hub de la passerelle → Sites → Ajouter :"
echo "        Nom : MultiOutils · Sous-domaine : multioutils"
echo "        Cible : ${CT_IP:-<IP-du-conteneur>}:${APP_PORT}"
echo "        Chemins ouverts sans connexion (une par ligne) :"
echo "        /api/health  /api/captures  /api/clips"
echo "  3. Passerelle → Sites → MultiOutils → « Brancher l'agent » :"
echo "        dossier /opt/multioutils/server, puis colle la commande dans le conteneur."
echo "  4. Ouvre https://multioutils.super-nono.cc → Paramètres → Jetons d'API"
echo "     → « Créer un jeton » (copie-le)."
echo "  5. Dans le logiciel : Paramètres → Serveur distant → adresse + jeton."
echo
echo "  Changer le port plus tard :"
echo "     pct exec $CTID -- sed -i 's/^PORT=.*/PORT=NOUVEAU/' /opt/multioutils/server/.env"
echo "     pct exec $CTID -- systemctl restart multioutils"
echo "     (puis change la cible du site dans le hub de la passerelle et la règle du pare-feu)"
echo "══════════════════════════════════════════════════════════════"
