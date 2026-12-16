#!/usr/bin/env bash
# =============================================================================
#  MultiOutils · passage de l'installation actuelle au panel de la Passerelle
# -----------------------------------------------------------------------------
#  À lancer UNE SEULE FOIS, en root, DANS le conteneur LXC de MultiOutils :
#
#    BRANCHE=panel-passerelle bash -c "$(curl -fsSL https://raw.githubusercontent.com/SuperNon0/MultiOutils/panel-passerelle/server/scripts/passer-au-panel.sh)"
#
#  (BRANCHE vaut « main » si on ne la donne pas.) Il est relançable : une
#  deuxième fois, il refait seulement ce qui manque.
#
#  Ce qu'il fait, sans perdre une donnée :
#    1. arrête le service multioutils ;
#    2. sauvegarde data/ et le .env dans /root/multioutils-avant-panel-<date>.tar.gz ;
#    3. passe Node.js en version 22 (22.18 ou plus) ;
#    4. crée le compte système « multioutils » ;
#    5. récupère tout l'historique du dépôt et passe sur la branche demandée ;
#    6. donne /opt/multioutils au compte multioutils (le .env reste à root) ;
#    7. ajoute PASSERELLE_URL_SITE au .env s'il n'y est pas (une ligne ajoutée,
#       rien d'autre n'est touché) ;
#    8. installe et compile le site sous le compte multioutils ;
#    9. remet l'unité systemd (même nom), qui tourne sous ce compte ;
#   10. redémarre et vérifie /sante et /api/health.
#
#  Au premier problème, il s'arrête et remet l'ancien état (code et service).
#  La sauvegarde de /root n'est jamais supprimée. Le logiciel PC et les
#  Raccourcis iPhone gardent leur adresse et leur jeton.
# =============================================================================
set -Eeuo pipefail

DEPOT="${DEPOT:-/opt/multioutils}"
SITE="$DEPOT/server"
COMPTE="multioutils"
MAISON="/var/lib/multioutils"
SERVICE="multioutils"
UNITE="/etc/systemd/system/$SERVICE.service"
BRANCHE="${BRANCHE:-main}"
URL_SITE="${URL_SITE:-https://multioutils.super-nono.cc}"
DATE="$(date +%Y%m%d-%H%M%S)"
SAUVEGARDE="/root/multioutils-avant-panel-$DATE.tar.gz"

msg()  { echo -e "\e[1;33m[MultiOutils]\e[0m $*"; }
ok()   { echo -e "\e[1;34m[ OK ]\e[0m $*"; }
warn() { echo -e "\e[1;35m[ ! ]\e[0m $*"; }
die()  { echo -e "\e[1;31m[ERREUR]\e[0m $*" >&2; exit 1; }

g() { git -c safe.directory="$DEPOT" -C "$DEPOT" "$@"; }

# ─── Vérifications ────────────────────────────────────────────────────────────
[ "$(id -u)" -eq 0 ] || die "Lance ce script en root, dans le conteneur de MultiOutils."
[ -d "$DEPOT/.git" ] || die "$DEPOT n'est pas un dépôt git : ce n'est pas une installation de MultiOutils."
[ -f "$SITE/.env" ] || die "$SITE/.env introuvable : rien n'est changé."
[[ "$BRANCHE" =~ ^[A-Za-z0-9._/-]+$ ]] || die "Nom de branche refusé : $BRANCHE"
command -v systemctl >/dev/null || die "systemd est nécessaire."

PORT="$(sed -n 's/^[[:space:]]*PORT[[:space:]]*=[[:space:]]*["'\'']\{0,1\}\([0-9]\{1,5\}\).*/\1/p' "$SITE/.env" | tail -n1)"
PORT="${PORT:-3010}"

# Ce qu'il faut pour revenir en arrière.
ANCIEN_COMMIT="$(g rev-parse HEAD)"
ANCIENNE_BRANCHE="$(g rev-parse --abbrev-ref HEAD)"
ANCIENNE_UNITE=""
[ -f "$UNITE" ] && ANCIENNE_UNITE="$(cat "$UNITE")"
CHANGE=0   # 1 dès que le code ou le service a bougé
FINI=0

retour_arriere() {
  local code=$?
  trap - EXIT
  [ "$FINI" = "1" ] && exit 0
  [ "$code" = "0" ] && code=1
  [ "$CHANGE" = "1" ] || { warn "Arrêt avant tout changement du code : rien à remettre."; systemctl start "$SERVICE" 2>/dev/null || true; exit "$code"; }
  warn "Un problème est arrivé : retour à l'ancien état (commit ${ANCIEN_COMMIT:0:7}, service sous root)…"
  set +e
  systemctl stop "$SERVICE" 2>/dev/null
  g checkout -q -f "$ANCIENNE_BRANCHE" 2>/dev/null || g checkout -q -f "$ANCIEN_COMMIT"
  g reset -q --hard "$ANCIEN_COMMIT"
  if [ -n "$ANCIENNE_UNITE" ]; then printf '%s\n' "$ANCIENNE_UNITE" > "$UNITE"; fi
  ( cd "$SITE" && env -u NODE_ENV npm install --no-workspaces --include=dev --no-package-lock --no-audit --no-fund \
      && npm rebuild && env -u NODE_ENV npm run build ) > /root/multioutils-retour-$DATE.log 2>&1
  systemctl daemon-reload
  systemctl start "$SERVICE"
  sleep 3
  if curl -fsS -o /dev/null "http://127.0.0.1:$PORT/api/health"; then
    warn "Ancien état remis : le site répond comme avant. Détail : /root/multioutils-retour-$DATE.log"
  else
    warn "Ancien état remis, mais le site ne répond pas encore. Regarde : journalctl -u $SERVICE -n 50"
  fi
  warn "Tes données sont aussi dans $SAUVEGARDE (jamais supprimée)."
  exit "$code"
}
trap retour_arriere EXIT

# ─── 1. Arrêt du service ─────────────────────────────────────────────────────
msg "1/10 Arrêt du service $SERVICE…"
systemctl stop "$SERVICE" 2>/dev/null || true
ok "Service arrêté."

# ─── 2. Sauvegarde complète ──────────────────────────────────────────────────
msg "2/10 Sauvegarde de data/ et du .env…"
mkdir -p "$SITE/data"
tar -czf "$SAUVEGARDE" -C "$SITE" data .env
chmod 600 "$SAUVEGARDE"
ok "Sauvegarde : $SAUVEGARDE ($(du -h "$SAUVEGARDE" | cut -f1))"

# ─── 3. Node.js 22 ───────────────────────────────────────────────────────────
node_ok() { command -v node >/dev/null && node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=18)?0:1)'; }
msg "3/10 Node.js 22…"
if node_ok; then
  ok "Node.js $(node --version) déjà là."
else
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -qq
  apt-get install -y -qq curl ca-certificates gnupg build-essential python3 >/dev/null
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash - >/dev/null
  apt-get install -y -qq nodejs >/dev/null
  node_ok || die "Node.js 22.18 ou plus attendu, trouvé : $(node --version 2>/dev/null || echo aucun)."
  ok "Node.js $(node --version) installé."
fi

# ─── 4. Compte système ───────────────────────────────────────────────────────
msg "4/10 Compte système $COMPTE…"
if id -u "$COMPTE" >/dev/null 2>&1; then
  ok "Le compte $COMPTE existe déjà."
else
  useradd --system --home-dir "$MAISON" --create-home --shell /usr/sbin/nologin "$COMPTE"
  ok "Compte $COMPTE créé."
fi
mkdir -p "$MAISON" && chown "$COMPTE:$COMPTE" "$MAISON"

# ─── 5. Tout l'historique, puis la branche demandée ──────────────────────────
msg "5/10 Dépôt : historique complet, branche $BRANCHE…"
if [ -n "$(g status --porcelain --untracked-files=no)" ]; then
  die "Des fichiers suivis par git ont été modifiés à la main dans $DEPOT : rien n'est changé. (git -C $DEPOT status)"
fi
CHANGE=1
g config remote.origin.fetch '+refs/heads/*:refs/remotes/origin/*'
if [ "$(g rev-parse --is-shallow-repository)" = "true" ]; then
  g fetch -q --unshallow origin
fi
g fetch -q origin
g rev-parse -q --verify "origin/$BRANCHE^{commit}" >/dev/null || die "La branche $BRANCHE n'existe pas sur GitHub."
if g rev-parse -q --verify "refs/heads/$BRANCHE" >/dev/null; then
  g checkout -q "$BRANCHE"
  g merge -q --ff-only "origin/$BRANCHE" || die "La branche locale $BRANCHE ne peut pas avancer simplement vers origin/$BRANCHE."
else
  g checkout -q -b "$BRANCHE" "origin/$BRANCHE"
fi
g branch -q --set-upstream-to="origin/$BRANCHE" "$BRANCHE"
[ -f "$SITE/passerelle.json" ] || die "La branche $BRANCHE n'a pas encore server/passerelle.json : elle n'est pas prête pour le panel."
ok "Code sur $BRANCHE ($(g rev-parse --short HEAD))."

# ─── 6. Propriétaire ─────────────────────────────────────────────────────────
msg "6/10 /opt/multioutils au compte $COMPTE…"
chown -R "$COMPTE:$COMPTE" "$DEPOT"
chown root:root "$SITE/.env"
chmod 600 "$SITE/.env"
# Un agent déjà installé garde son site.json en root seul : le site, qui tourne
# maintenant sous $COMPTE, ne pourrait plus le lire et refuserait tout le monde.
# On fait comme l'agent : root:<groupe du site>, 0750 pour le dossier, 0640 pour le fichier.
ETAT_AGENT="/var/lib/passerelle-agent"
if [ -d "$ETAT_AGENT" ]; then
  chgrp "$COMPTE" "$ETAT_AGENT" && chmod 750 "$ETAT_AGENT"
  if [ -f "$ETAT_AGENT/site.json" ]; then chgrp "$COMPTE" "$ETAT_AGENT/site.json" && chmod 640 "$ETAT_AGENT/site.json"; fi
  ok "site.json de l'agent lisible par $COMPTE."
fi
ok "Fait (le .env reste à root : systemd le lit)."

# ─── 7. PASSERELLE_URL_SITE ──────────────────────────────────────────────────
msg "7/10 .env : adresse du site pour l'interface commune…"
if grep -q '^[[:space:]]*PASSERELLE_URL_SITE[[:space:]]*=' "$SITE/.env"; then
  ok "PASSERELLE_URL_SITE est déjà dans le .env : rien n'est touché."
else
  [ -z "$(tail -c1 "$SITE/.env")" ] || echo >> "$SITE/.env"
  echo "PASSERELLE_URL_SITE=$URL_SITE" >> "$SITE/.env"
  ok "Ligne ajoutée : PASSERELLE_URL_SITE=$URL_SITE"
fi

# ─── 8. Installation et compilation, sous le compte du site ──────────────────
msg "8/10 Installation et compilation (npm rebuild refait argon2 et better-sqlite3 pour Node 22)…"
runuser -u "$COMPTE" -- env -u NODE_ENV HOME="$MAISON" sh -c "cd '$SITE' \
  && npm install --no-workspaces --include=dev --no-package-lock --no-audit --no-fund \
  && npm rebuild \
  && npm run build"
[ -f "$SITE/dist/index.js" ] || die "Compilation incomplète : dist/index.js manque."
ok "Site compilé."

# ─── 9. Unité systemd ────────────────────────────────────────────────────────
msg "9/10 Service systemd $SERVICE (sous le compte $COMPTE)…"
cat > "$UNITE" <<UNIT
[Unit]
Description=MultiOutils (site, branché au panel de la Passerelle)
After=network.target

[Service]
Type=simple
User=$COMPTE
Group=$COMPTE
WorkingDirectory=$SITE
EnvironmentFile=$SITE/.env
ExecStart=/usr/bin/node dist/index.js
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable -q "$SERVICE"
ok "Unité remise."

# ─── 10. Redémarrage et vérification ─────────────────────────────────────────
msg "10/10 Redémarrage et vérification…"
systemctl restart "$SERVICE"
REPOND=0
for _ in $(seq 1 30); do
  if curl -fs -o /dev/null "http://127.0.0.1:$PORT/sante" && curl -fs -o /dev/null "http://127.0.0.1:$PORT/api/health"; then
    REPOND=1; break
  fi
  sleep 1
done
[ "$REPOND" = "1" ] || { journalctl -u "$SERVICE" -n 30 --no-pager || true; die "Le site ne répond pas sur /sante ou /api/health."; }
VERSION="$(curl -fsS "http://127.0.0.1:$PORT/api/health" | sed -n 's/.*"version":"\([^"]*\)".*/\1/p')"
ok "Le site répond : version $VERSION, sous le compte $COMPTE."

echo
FINI=1
echo "══════════════════════════════════════════════════════════════"
ok "MultiOutils est prêt pour le panel de la Passerelle."
echo "  Sauvegarde d'avant : $SAUVEGARDE (garde-la)"
echo
echo "  Ce qu'il reste à faire :"
echo "  1. Passerelle → Sites → MultiOutils → « Brancher l'agent »."
echo "     Dossier : $SITE · Branche : $BRANCHE"
echo "     Colle la commande donnée ici, dans ce conteneur."
echo "  2. Passerelle → Sites → MultiOutils → chemins ouverts sans connexion :"
echo "     remplace /api par trois lignes : /api/health, /api/captures, /api/clips"
echo "  3. Ouvre $URL_SITE et vérifie la galerie, les clips et Paramètres."
echo
echo "  En attendant l'agent, les pages du site peuvent refuser l'entrée : c'est"
echo "  normal, l'agent apporte la clé du site. Le logiciel PC et les Raccourcis"
echo "  iPhone marchent déjà, avec leur jeton habituel."
echo "══════════════════════════════════════════════════════════════"
