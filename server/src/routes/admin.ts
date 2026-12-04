import { Router } from 'express';
import fs from 'node:fs';
import { createToken, listTokens, revokeToken } from '../auth';
import { getDb } from '../db';
import { env, uploadsDir } from '../env';
import { dateFr, e, ic, layout, LIEN_DECONNEXION, LIEN_MON_COMPTE } from '../html';
import { infoMigration } from '../migrations';
import {
  adresseSite,
  anciennesAdresses,
  confianceProxy,
  setAdresseSite,
  setAnciennesAdresses,
  setConfianceProxy
} from '../reglages';
import { checkForUpdate, startUpdate, updateState } from '../update';
import { getMaxUploadMb, setMaxUploadMb, UPLOAD_CEILING_MB } from '../uploads';
import { VERSION } from '../version';

/** Réglages / administration : apparence, écran d'accueil, connexion, jetons d'API, site, mise à jour (docs/00 §7.2). */
export const adminRouter = Router();

// Aucune vérification ici : la passerelle Authentik est devant /admin comme
// devant toutes les pages. Qui peut entrer se règle dans le hub et Authentik.

function storageStats(): { count: number; sizeMb: number } {
  const count = (
    getDb().prepare('SELECT COUNT(*) AS n FROM captures').get() as { n: number }
  ).n;
  let size = 0;
  try {
    for (const file of fs.readdirSync(uploadsDir)) {
      try {
        size += fs.statSync(`${uploadsDir}/${file}`).size;
      } catch {
        // fichier disparu entre-temps
      }
    }
  } catch {
    // dossier pas encore créé
  }
  return { count, sizeMb: Math.round((size / (1024 * 1024)) * 10) / 10 };
}

/** Panneaux des réglages (l'ancre #… de l'adresse ouvre le bon). */
type Panneau = 'apparence' | 'installer' | 'compte' | 'jetons' | 'envois' | 'site' | 'maj';

/** Message dans un panneau : réussite, erreur ou information. */
function avis(ton: 'ok' | 'err' | 'info', texte: string): string {
  const icone = ton === 'ok' ? 'check' : ton === 'err' ? 'alert' : 'info';
  return `<p class="avis ${ton}" role="${ton === 'err' ? 'alert' : 'status'}">${ic(icone, 's18')}<span>${texte}</span></p>`;
}

/** Une question / réponse repliable (composant « faq » du design encre). */
function question(titre: string, reponse: string): string {
  return `<details><summary>${ic('help')}${titre}${ic('chev', 's18 chev')}</summary><div class="rep">${reponse}</div></details>`;
}

function adminPage(opts: {
  newToken?: { name: string; token: string };
  updateBlock?: string;
  uploadSaved?: boolean;
  siteMessage?: { ok: boolean; text: string };
  panneau?: Panneau;
}): string {
  const tokens = listTokens();
  const stats = storageStats();
  const migration = infoMigration();

  // Panneau ouvert d'office (après un envoi de formulaire).
  const ouvert: Panneau | undefined =
    opts.panneau ??
    (opts.newToken ? 'jetons' : opts.uploadSaved ? 'envois' : opts.updateBlock ? 'maj' : undefined);
  const montre: Panneau = ouvert ?? 'apparence';
  const panneau = (id: Panneau, icone: string, titre: string, intro: string, corps: string): string =>
    `<section class="carte reg-panneau" id="p-${id}" data-panneau="${id}"${id === montre ? '' : ' hidden'}>
      <h2>${ic(icone, 's22 acc')}${titre}</h2>
      <p class="intro">${intro}</p>
      ${corps}
    </section>`;

  const li = (id: Panneau, icone: string, titre: string, sous: string): string =>
    `<a class="li${id === montre ? ' on' : ''}" href="#${id}" data-reg="${id}"><span class="li-ic${
      id === 'apparence' ? ' acc' : ''
    }">${ic(icone)}</span><span class="tx">${titre}<small>${sous}</small></span>${ic('chev', 's18 muted')}</a>`;

  const actifs = tokens.filter((t) => !t.revoked).length;

  // ── Jetons ──
  const tokenRows = tokens
    .map(
      (t) => `<div class="li jeton${t.revoked ? ' revoque' : ''}">
        <span class="li-ic">${ic('key', 's18')}</span>
        <span class="tx">${e(t.name ?? 'Sans nom')}<small>Créé le ${dateFr(t.created_at)} · ${
          t.last_used_at ? `dernier usage le ${dateFr(t.last_used_at)}` : 'jamais utilisé'
        }</small></span>
        ${
          t.revoked
            ? '<span class="badge">Révoqué</span>'
            : `<form method="post" action="/admin/tokens/${e(t.id)}/revoke"
                 data-confirmer="Les apps qui l'utilisent ne pourront plus envoyer de captures."
                 data-titre="Révoquer ce jeton ?" data-ok="Révoquer" data-danger>
                 <button class="btn xs dn" type="submit">Révoquer</button></form>`
        }
      </div>`
    )
    .join('');

  const hoteSite = new URL(adresseSite()).host;

  const panneaux = [
    panneau(
      'apparence',
      'palette',
      'Apparence',
      "La couleur et le thème s'enregistrent tout de suite, sur cet appareil.",
      `<div class="reg-sec">
        <div class="lbl-mono">Couleur d'accent</div>
        <div class="pastilles" data-encre-accent role="radiogroup" aria-label="Couleur d'accent">
          <button type="button" class="past" data-v="or" role="radio"><i></i>Or</button>
          <button type="button" class="past" data-v="ambre" role="radio"><i></i>Ambre</button>
          <button type="button" class="past" data-v="corail" role="radio"><i></i>Corail</button>
          <button type="button" class="past" data-v="menthe" role="radio"><i></i>Menthe</button>
          <button type="button" class="past" data-v="lavande" role="radio"><i></i>Lavande</button>
        </div>
      </div>
      <div class="reg-sec">
        <div class="lbl-mono">Thème</div>
        <div class="seg" data-encre-theme role="group" aria-label="Thème">
          <button type="button" data-v="auto">Automatique</button><button type="button" data-v="clair">Clair</button><button type="button" data-v="sombre">Sombre</button>
        </div>
      </div>`
    ),
    panneau(
      'installer',
      'download',
      "Ajouter à l'écran d'accueil",
      "MultiOutils s'installe comme une appli, sans store : sur le téléphone et sur l'ordinateur. Il s'ouvre alors dans sa propre fenêtre, avec son icône.",
      `<div class="reg-sec">
        <div class="lbl-mono">Installer</div>
        <p class="muted petit" id="pwa-etat">Suis les étapes de ton appareil ci-dessous.</p>
        <div class="ligne"><button type="button" class="btn pri" id="installer-pwa" hidden>${ic('download', 's18')}Installer</button></div>
      </div>
      <div class="faq reg-sec">
        ${question(
          'Sur iPhone ou iPad (Safari)',
          `<ol>
            <li>Ouvre <b>${e(hoteSite)}</b> dans <b>Safari</b> (pas dans une autre appli).</li>
            <li>Touche le bouton <b>Partager</b> (le carré avec une flèche vers le haut).</li>
            <li>Fais défiler et touche <b>Sur l'écran d'accueil</b>.</li>
            <li>Touche <b>Ajouter</b> : l'icône MultiOutils apparaît sur l'écran d'accueil.</li>
          </ol>`
        )}
        ${question(
          'Sur Android (Chrome)',
          `<ol>
            <li>Touche le bouton <b>Installer</b> ci-dessus s'il est affiché.</li>
            <li>Sinon : touche le menu <b>⋮</b> en haut à droite, puis <b>Installer l'application</b> (ou <b>Ajouter à l'écran d'accueil</b>).</li>
            <li>Confirme avec <b>Installer</b>.</li>
          </ol>`
        )}
        ${question(
          "Sur l'ordinateur (Chrome ou Edge)",
          `<ol>
            <li>Clique <b>Installer</b> ci-dessus s'il est affiché.</li>
            <li>Sinon : clique l'<b>icône d'installation</b> au bout de la barre d'adresse (un écran avec une flèche).</li>
            <li>Ou par le menu : <b>⋮</b> → <b>Caster, enregistrer et partager</b> → <b>Installer la page en tant qu'application</b> (Chrome), ou <b>…</b> → <b>Applications</b> → <b>Installer ce site en tant qu'application</b> (Edge).</li>
          </ol>`
        )}
      </div>`
    ),
    panneau(
      'compte',
      'user',
      'Connexion',
      "La connexion se fait par la passerelle super-nono.cc, avant d'arriver sur MultiOutils. Qui peut entrer se règle dans le hub de la passerelle, pas ici.",
      `<div class="ligne reg-sec">
        <a class="btn" href="${LIEN_MON_COMPTE}" rel="noopener">${ic('user', 's18')}Mon compte</a>
        <a class="btn dn" href="${LIEN_DECONNEXION}">${ic('logout', 's18')}Se déconnecter</a>
      </div>
      <p class="muted petit">« Mon compte » : ton compte de la passerelle (connexion Google, sécurité). « Se déconnecter » ferme la session sur tous les sites super-nono.cc.</p>`
    ),
    panneau(
      'jetons',
      'key',
      "Jetons d'API",
      "Un jeton permet au logiciel PC et aux Raccourcis iPhone d'envoyer des captures et des clips (Paramètres → Serveur distant). Il n'est affiché qu'une seule fois.",
      `${
        opts.newToken
          ? `<div class="jeton-neuf">
              <p class="bandeau-c">${ic('alert', 's18')}<span>Jeton « ${e(opts.newToken.name)} » créé : copie-le maintenant, il ne sera plus jamais affiché.</span></p>
              <div class="copie"><code>${e(opts.newToken.token)}</code><button type="button" class="btn sm" data-copier="${e(opts.newToken.token)}">${ic('copy', 's16')}Copier</button></div>
            </div>`
          : ''
      }
      <form method="post" action="/admin/tokens" class="ligne reg-sec" data-occupe>
        <input class="input" type="text" name="name" placeholder="Nom (ex. PC bureau)" aria-label="Nom du jeton" required>
        <button class="btn pri" type="submit">${ic('plus', 's18')}Générer un jeton</button>
      </form>
      ${
        tokens.length > 0
          ? `<div class="reg-sec"><div class="lbl-mono">${tokens.length} jeton${tokens.length > 1 ? 's' : ''}</div><div class="liste-r">${tokenRows}</div></div>`
          : `<div class="vide">${ic('key')}<b>Aucun jeton</b><span>Génère-en un pour relier le logiciel au serveur.</span></div>`
      }`
    ),
    panneau(
      'envois',
      'upload',
      "Taille maximale d'envoi",
      "Limite appliquée aux captures et aux clips (texte, photo, fichier — PDF, docs, zip…) envoyés depuis l'app, l'iPhone/iPad ou le site. S'applique immédiatement, sans redémarrage.",
      `${opts.uploadSaved ? avis('ok', 'Limite enregistrée.') : ''}
      <form method="post" action="/admin/settings/max-upload" class="row-inline" data-occupe>
        <label><span class="lbl">Limite en Mo (max ${UPLOAD_CEILING_MB})</span>
          <input class="input small-input" type="number" name="maxUploadMb" min="1" max="${UPLOAD_CEILING_MB}" value="${getMaxUploadMb()}"></label>
        <button class="btn pri" type="submit">${ic('check', 's18')}Enregistrer</button>
      </form>`
    ),
    panneau(
      'site',
      'cloud',
      'Adresse du site',
      "Ces réglages s'appliquent tout de suite, sans redémarrage. Un réglage enregistré ici passe avant le fichier .env.",
      `${opts.siteMessage ? avis(opts.siteMessage.ok ? 'ok' : 'err', e(opts.siteMessage.text)) : ''}
      <form method="post" action="/admin/site" class="form" data-occupe>
        <label><span class="lbl">Adresse du site</span>
          <input class="input" type="text" name="siteUrl" value="${e(adresseSite())}" placeholder="https://multioutils.super-nono.cc" autocapitalize="off" autocomplete="off" spellcheck="false"></label>
        <label><span class="lbl">Anciennes adresses (une par ligne)</span>
          <textarea class="input" name="anciennes" rows="3" placeholder="ancienne.exemple.fr" autocapitalize="off" spellcheck="false">${e(anciennesAdresses().join('\n'))}</textarea></label>
        <p class="muted petit">Une page ouverte par une ancienne adresse est renvoyée vers l'adresse du site, au même endroit. Pas /api : le logiciel PC et les Raccourcis iPhone doivent recevoir la nouvelle adresse.</p>
        <label class="reg-l"><span class="tx"><b>Derrière la passerelle <button type="button" class="q" aria-label="Explication" data-t="Derrière la passerelle" data-d="Le site croit les en-têtes X-Forwarded envoyés par la passerelle (adresse d'origine, https). À laisser activé.">?</button></b><span>À laisser activé</span></span>
          <input type="checkbox" class="sw" name="proxy" value="1" ${confianceProxy() ? 'checked' : ''}></label>
        <div><button class="btn pri" type="submit">${ic('check', 's18')}Enregistrer</button></div>
      </form>
      <div class="reg-sec">
        <div class="lbl-mono">Restent dans le fichier .env</div>
        <div class="reg-l"><div class="tx"><b>Port</b><span class="mono">PORT = ${e(env.port)}</span></div></div>
        <div class="reg-l"><div class="tx"><b>Adresse d'écoute</b><span class="mono">HOST = ${e(env.host)}</span></div></div>
        <div class="reg-l"><div class="tx"><b>Dossier des données</b><span class="mono">DATA_DIR = ${e(env.dataDir)}</span></div></div>
        <p class="muted petit">Ces trois valeurs servent au démarrage du service : elles se changent dans /opt/multioutils/server/.env, puis <code>systemctl restart multioutils</code>. Aucune mise à jour ne touche à ce fichier.</p>
      </div>`
    ),
    panneau(
      'maj',
      'refresh',
      'Mise à jour du site',
      `Version installée : <b class="mono">${e(VERSION)}</b>. Récupère la branche main du dépôt public (aucune clé nécessaire), réinstalle, compile, puis redémarre le service. Le fichier .env et la base ne sont pas touchés.`,
      `${opts.updateBlock ?? ''}
      <div class="ligne">
        <form method="post" action="/admin/update/check" data-occupe>
          <button class="btn" type="submit">${ic('search', 's18')}Vérifier</button>
        </form>
        <form method="post" action="/admin/update"
              data-confirmer="Le service va redémarrer : le site sera indisponible quelques instants."
              data-titre="Mettre à jour le site ?" data-ok="Mettre à jour">
          <button class="btn pri" type="submit">${ic('download', 's18')}Mettre à jour le site</button>
        </form>
      </div>
      <div class="tuiles reg-sec">
        <div class="tuile"><div class="k">${ic('grid', 's16')}Captures</div><div class="v">${stats.count}</div></div>
        <div class="tuile"><div class="k">${ic('cloud', 's16')}Stockage</div><div class="v">${String(stats.sizeMb).replace('.', ',')}<small>Mo</small></div><div class="s">dans uploads/</div></div>
      </div>
      ${
        migration
          ? `<div class="reg-sec">
              <div class="lbl-mono">Sauvegarde avant le passage à la passerelle</div>
              <div class="copie"><code>${e(migration.sauvegarde)}</code><button type="button" class="btn sm" data-copier="${e(migration.sauvegarde)}">${ic('copy', 's16')}Copier</button></div>
              <p class="muted petit">Faite le ${dateFr(migration.le)}, avant le ménage des anciens réglages de connexion.</p>
            </div>`
          : ''
      }`
    )
  ].join('');

  return layout(
    'Réglages',
    `<div class="page-h"><h1 class="page-t">Réglages</h1></div>
    <div class="reglages${ouvert ? ' detail' : ''}" id="reglages" data-ouvert="${ouvert ?? ''}">
      <div class="reg-liste">
        <div>
          <div class="reg-g">Cet appareil</div>
          <div class="liste-r">
            ${li('apparence', 'palette', 'Apparence', "Couleur d'accent, thème")}
            ${li('installer', 'download', "Sur l'écran d'accueil", 'iPhone, Android, ordinateur')}
          </div>
        </div>
        <div>
          <div class="reg-g">Accès</div>
          <div class="liste-r">
            ${li('compte', 'user', 'Connexion', 'Mon compte, se déconnecter')}
            ${li('jetons', 'key', "Jetons d'API", `${actifs} actif${actifs > 1 ? 's' : ''}`)}
          </div>
        </div>
        <div>
          <div class="reg-g">Site</div>
          <div class="liste-r">
            ${li('site', 'cloud', 'Adresse du site', e(hoteSite))}
            ${li('envois', 'upload', "Taille maximale d'envoi", `${getMaxUploadMb()} Mo`)}
            ${li('maj', 'refresh', 'Mise à jour', `Version ${e(VERSION)} · ${stats.count} capture${stats.count > 1 ? 's' : ''}`)}
          </div>
        </div>
      </div>
      <div class="reg-det">
        <a class="btn sm gh reg-retour" href="#liste">${ic('chevl', 's18')}Réglages</a>
        ${panneaux}
      </div>
    </div>`,
    { nav: true, active: 'admin' }
  );
}

adminRouter.get('/admin', (_req, res) => {
  res.send(adminPage({}));
});

adminRouter.post('/admin/tokens', (req, res) => {
  const name = String((req.body as Record<string, string>).name ?? '').trim();
  void createToken(name).then(({ token }) => {
    res.send(adminPage({ newToken: { name, token } }));
  });
});

adminRouter.post('/admin/tokens/:id/revoke', (req, res) => {
  revokeToken(req.params.id);
  res.redirect('/admin#jetons');
});

// Compat contrat docs/04 §3 (DELETE)
adminRouter.delete('/admin/tokens/:id', (req, res) => {
  revokeToken(req.params.id);
  res.json({ revoked: true });
});

adminRouter.post('/admin/settings/max-upload', (req, res) => {
  const mb = Number((req.body as Record<string, string>).maxUploadMb);
  if (Number.isFinite(mb) && mb > 0) setMaxUploadMb(mb);
  res.send(adminPage({ uploadSaved: true }));
});

// ── Adresse du site, anciennes adresses, proxy (Réglages → Adresse du site) ─

adminRouter.post('/admin/site', (req, res) => {
  const b = req.body as Record<string, string>;
  const ok = setAdresseSite(b.siteUrl ?? '');
  setAnciennesAdresses(b.anciennes ?? '');
  setConfianceProxy(b.proxy === '1');
  res.send(
    adminPage({
      panneau: 'site',
      siteMessage: ok
        ? { ok: true, text: 'Réglages du site enregistrés.' }
        : { ok: false, text: 'Adresse du site invalide : écris par exemple multioutils.super-nono.cc. Les autres réglages sont enregistrés.' }
    })
  );
});

// Ancien lien /reglages → tout est désormais dans Réglages (/admin).
adminRouter.get('/reglages', (_req, res) => res.redirect('/admin'));

adminRouter.post('/admin/update/check', (_req, res) => {
  void checkForUpdate().then((check) => {
    const block = check.error
      ? avis('err', `Vérification impossible : ${e(check.error)}`)
      : check.behind === 0
        ? avis('ok', 'Le site est à jour.')
        : avis('info', `${check.behind} mise${check.behind === 1 ? '' : 's'} à jour disponible${check.behind === 1 ? '' : 's'}.`);
    res.send(adminPage({ updateBlock: block }));
  });
});

// Lance la mise à jour en ARRIÈRE-PLAN et redirige vers la page de suivi :
// la requête répond tout de suite (la passerelle coupe une requête trop
// longue, alors que npm install + build durent plusieurs minutes). Ne touche
// ni au .env ni à la base, et ne demande rien.
adminRouter.post('/admin/update', (_req, res) => {
  startUpdate();
  res.redirect('/admin/update/status');
});

adminRouter.get('/admin/update/status', (_req, res) => {
  const s = updateState();
  const refresh = s.status === 'running' ? '<meta http-equiv="refresh" content="3">' : '';
  const headline =
    s.status === 'running'
      ? `<div class="etat-maj">
          <div class="access-icon acc">${ic('spin', 'tourne')}</div>
          <div><b>Mise à jour en cours…</b><span>La page se rafraîchit toute seule.</span></div>
        </div>`
      : s.status === 'ok'
        ? `<div class="etat-maj">
            <div class="access-icon ok">${ic('check')}</div>
            <div><b>Mise à jour appliquée</b><span>Le service redémarre. Recharge <a href="/admin#maj">les réglages</a> dans une dizaine de secondes pour voir la nouvelle version.</span></div>
          </div>`
        : s.status === 'failed'
          ? `<div class="etat-maj">
              <div class="access-icon err">${ic('alert')}</div>
              <div><b>Échec de la mise à jour</b><span>Le service continue sur la version actuelle. Détail ci-dessous.</span></div>
            </div>`
          : `<div class="etat-maj">
              <div class="access-icon">${ic('clock')}</div>
              <div><b>Aucune mise à jour en cours</b><span>Lance-la depuis Réglages → Mise à jour.</span></div>
            </div>`;
  res.send(
    layout(
      'Mise à jour',
      `<a class="btn sm gh retour" href="/admin#maj">${ic('chevl', 's18')}Réglages</a>
      <div class="page-h"><h1 class="page-t">Mise à jour du site</h1></div>
      <div class="carte bloc-maj">
        ${headline}
        ${s.status === 'running' ? '<div class="pg acc"><i class="pg-indet"></i></div>' : ''}
        ${s.log ? `<pre class="bloc-code log">${e(s.log)}</pre>` : ''}
        ${
          s.status === 'failed'
            ? `<form method="post" action="/admin/update" data-occupe><button class="btn pri" type="submit">${ic('refresh', 's18')}Réessayer</button></form>`
            : ''
        }
      </div>`,
      { nav: true, active: 'admin', head: refresh }
    )
  );
});
