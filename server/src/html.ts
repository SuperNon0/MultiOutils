/**
 * Rendu HTML des pages du site, avec l'interface commune de la Passerelle
 * (charte Encre, servie par le kit sous /commun/v1/).
 *
 * - `layout()` : pages de l'application (galerie, clips, déposer, Paramètres),
 *   sans barre : le hub la dessine (voir passerelle/docs/barre-commune.md).
 * - `messagePage()` : une page avec un seul message (introuvable, envoi refusé).
 *
 * Chaque page a deux lignes communes dans son <head> (commun.css et commun.js),
 * puis les fichiers propres au site (site.css, site.js) avec « ?v=<empreinte> »
 * (voir assets.ts). Aucun script ni style en ligne : la CSP reste stricte.
 *
 * Règle de Noë : le site ne redéfinit jamais l'interface commune. Il écrit ses
 * propres composants (classes « mo-… ») par-dessus, avec les jetons d'Encre.
 */
import { asset } from './assets.ts';
import { getDb } from './db.ts';

export function e(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Jeu d'icônes de l'interface commune. */
export const SPRITE = '/commun/v1/icones.svg';

/** Une icône du jeu commun : `ic('trash', 's18')`. */
export function ic(nom: string, cls = ''): string {
  return `<svg class="i${cls ? ` ${cls}` : ''}" aria-hidden="true"><use href="${SPRITE}#i-${nom}"/></svg>`;
}

/** Bulle d'aide « ? » : toute explication passe par là (règle de Noë). */
export function aide(titre: string, texte: string): string {
  return `<button type="button" class="q" data-t="${e(titre)}" data-d="${e(texte)}" aria-label="Aide : ${e(titre)}">?</button>`;
}

function head(title: string): string {
  return `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${e(title)} · MultiOutils</title>
<link rel="stylesheet" href="/commun/v1/commun.css">
<script src="/commun/v1/commun.js"></script>
<link rel="stylesheet" href="${asset('site.css')}">
<script defer src="${asset('site.js')}"></script>`;
}

const HTML_OPEN = `<!doctype html>
<html lang="fr" data-accent-defaut="lavande" data-encre-partage="super-nono.cc">`;

type Active = 'gallery' | 'clips' | 'deposer' | 'parametres';

const PAGE_OF: Record<Active, string> = {
  gallery: 'galerie',
  clips: 'clips',
  deposer: 'deposer',
  parametres: 'parametres'
};

/** Nombre de captures, montré en pastille à côté de « Galerie » (barre du hub). */
export function captureCount(): number {
  try {
    return (getDb().prepare('SELECT COUNT(*) AS n FROM captures').get() as { n: number }).n;
  } catch {
    return 0;
  }
}

/**
 * Squelette d'une page : la barre (menu de gauche, barre du haut, onglets du
 * téléphone, « Plus », bas de barre) est dessinée par le hub à partir des pages
 * déclarées avec `kit.menu` (passerelle.ts). Le site ne dessine jamais de barre.
 */
export function layout(title: string, content: string, opts: { active?: Active } = {}): string {
  const page = opts.active ? PAGE_OF[opts.active] : '';
  return `${HTML_OPEN}
<head>
${head(title)}
</head>
<body data-page="${page}">
<div class="app">
  <div class="main">
    <main class="pages">
      <section class="page on">
${content}
      </section>
    </main>
  </div>
</div>
</body>
</html>`;
}

/** Une page avec un seul message (introuvable, envoi refusé…), dans l'application. */
export function messagePage(o: {
  titre: string;
  texte: string;
  icone: string;
  retour?: { href: string; label: string };
  active?: Active;
}): string {
  const retour = o.retour ?? { href: '/', label: 'Retour à la galerie' };
  return layout(
    o.titre,
    `<div class="carte vide mo-message">
      ${ic(o.icone)}
      <b>${e(o.titre)}</b>
      <span>${e(o.texte)}</span>
      <a class="btn sm pri" href="${e(retour.href)}">${ic('chevl', 's16')}${e(retour.label)}</a>
    </div>`,
    { active: o.active }
  );
}

/** « 2026-11-04T10:01:… » → « 04/11/2026 10:01 » (heure telle qu'enregistrée). */
export function dateFr(iso: string | null | undefined): string {
  const s = String(iso ?? '');
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(s);
  if (!m) return e(s);
  return `${m[3]}/${m[2]}/${m[1]}${m[4] ? ` ${m[4]}:${m[5]}` : ''}`;
}

/**
 * Filtres d'une liste (galerie, clips) : en ligne sur ordinateur, dans une
 * feuille du bas sur téléphone (bouton « Filtres », géré par site.js).
 * `actifs` = puces des filtres en cours, chacune avec le lien qui la retire.
 */
export function filtersBlock(o: {
  id: string;
  action: string;
  champs: string;
  resetHref: string;
  actifs: Array<{ label: string; href: string }>;
}): string {
  const n = o.actifs.length;
  return `<div class="mo-filtres-barre${n ? ' mo-avec-actifs' : ''}">
    <button class="btn sm mo-filtres-btn" type="button" data-filtres="${o.id}">${ic('filter', 's16')}Filtres${
      n ? `<span class="pastille">${n}</span>` : ''
    }</button>
    ${
      n
        ? `<div class="chips mo-filtres-actifs">${o.actifs
            .map(
              (a) =>
                `<a class="chip on" href="${e(a.href)}" aria-label="Retirer le filtre ${e(a.label)}">${e(a.label)}${ic('x', 's16')}</a>`
            )
            .join('')}</div>`
        : ''
    }
  </div>
  <form class="mo-filtres" id="${o.id}" method="get" action="${o.action}">
    ${o.champs}
    <div class="mo-filtres-bts">
      <button class="btn pri sm" type="submit">${ic('filter', 's16')}Filtrer</button>
      <a class="btn sm gh" href="${o.resetHref}">Réinitialiser</a>
    </div>
  </form>`;
}

/** Un champ de filtre : libellé + liste déroulante. */
export function selectField(
  label: string,
  name: string,
  values: Set<string>,
  current: string | undefined,
  tous: string
): string {
  const opts = [...values]
    .sort((a, b) => a.localeCompare(b))
    .map((v) => `<option value="${e(v)}"${v === current ? ' selected' : ''}>${e(v)}</option>`)
    .join('');
  return `<label class="mo-filtre-champ"><span class="lbl">${label}</span><select class="select" name="${name}"><option value="">${tous}</option>${opts}</select></label>`;
}
