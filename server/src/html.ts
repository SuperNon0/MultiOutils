/**
 * Rendu HTML des pages du site, avec l'interface commune de la Passerelle
 * (charte Encre, servie par le kit sous /commun/v1/).
 *
 * - `layout()` : pages de l'application (galerie, clips, déposer, Paramètres)
 *   avec le menu de gauche (ordinateur), la barre du haut, la barre d'onglets
 *   flottante (téléphone) et la recherche rapide (Ctrl K).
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
import { getDb, parseTags } from './db.ts';
import { VERSION } from './version.ts';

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

/** Dossiers et étiquettes connus, pour la recherche rapide (petite échelle). */
function searchData(): { capDossiers: string[]; capTags: string[]; clipDossiers: string[]; clipTags: string[] } {
  const collect = (table: 'captures' | 'clips'): { dossiers: string[]; tags: string[] } => {
    const rows = getDb().prepare(`SELECT folder, tags FROM ${table}`).all() as Array<{
      folder: string | null;
      tags: string | null;
    }>;
    const dossiers = new Set<string>();
    const tags = new Set<string>();
    for (const row of rows) {
      if (row.folder) dossiers.add(row.folder);
      for (const t of parseTags(row.tags)) tags.add(t);
    }
    const sort = (s: Set<string>): string[] => [...s].sort((a, b) => a.localeCompare(b));
    return { dossiers: sort(dossiers), tags: sort(tags) };
  };
  try {
    const cap = collect('captures');
    const clip = collect('clips');
    return { capDossiers: cap.dossiers, capTags: cap.tags, clipDossiers: clip.dossiers, clipTags: clip.tags };
  } catch {
    return { capDossiers: [], capTags: [], clipDossiers: [], clipTags: [] };
  }
}

function captureCount(): number {
  try {
    return (getDb().prepare('SELECT COUNT(*) AS n FROM captures').get() as { n: number }).n;
  } catch {
    return 0;
  }
}

export function layout(title: string, content: string, opts: { active?: Active } = {}): string {
  const page = opts.active ? PAGE_OF[opts.active] : '';

  const sideIt = (href: string, key: string, icone: string, nom: string, n?: number): string =>
    `<a class="side-it" href="${href}" data-page="${key}">${ic(icone)}<span class="nom">${nom}</span>${
      n !== undefined ? `<span class="n">${n}</span>` : ''
    }</a>`;
  const tab = (href: string, key: string, icone: string, nom: string): string =>
    `<a class="tab" href="${href}" data-page="${key}"><span class="ti">${ic(icone, 's22')}</span>${nom}</a>`;

  const data = searchData();

  return `${HTML_OPEN}
<head>
${head(title)}
</head>
<body data-page="${page}">
<div class="app">
  <aside class="side" aria-label="Menu principal">
    <div class="ligne"><a class="brand" href="/" data-commun-marque></a><span class="ver" title="Version du site">${e(VERSION)}</span></div>
    <button class="side-search" type="button" data-encre-recherche>${ic('search', 's18')}Rechercher…<span class="kbd">Ctrl K</span></button>
    <div class="side-lbl">MultiOutils</div>
    <nav aria-label="Pages">
      ${sideIt('/', 'galerie', 'grid', 'Galerie', captureCount())}
      ${sideIt('/clips', 'clips', 'layers', 'Clips')}
      ${sideIt('/clips/deposer', 'deposer', 'upload', 'Déposer')}
      ${sideIt('/parametres', 'parametres', 'gear', 'Paramètres')}
    </nav>
  </aside>
  <div class="main">
    <header class="top">
      <a class="brand" href="/" data-commun-marque></a>
      <span class="esp"></span>
      <button class="ib" type="button" data-encre-recherche aria-label="Rechercher">${ic('search')}</button>
    </header>
    <main class="pages">
      <section class="page on">
${content}
      </section>
    </main>
  </div>
</div>
<nav class="tabbar" aria-label="Navigation">
  ${tab('/', 'galerie', 'grid', 'Galerie')}
  ${tab('/clips', 'clips', 'layers', 'Clips')}
  ${tab('/clips/deposer', 'deposer', 'upload', 'Déposer')}
  ${tab('/parametres', 'parametres', 'gear', 'Paramètres')}
  <button class="tab" type="button" data-encre-plus="encre-plus" aria-haspopup="dialog"><span class="ti">${ic('dots', 's22')}</span>Plus</button>
</nav>
<template id="encre-plus">
  <div class="q-tuiles">
    <button type="button" class="qt" data-encre-recherche>${ic('search', 's22')}Rechercher</button>
    <a class="qt" href="/parametres#jetons">${ic('key', 's22')}Jetons</a>
    <a class="qt" href="/parametres#maj">${ic('refresh', 's22')}Mise à jour</a>
  </div>
  <a class="q-ext" href="/parametres#apparence">${ic('palette')}Apparence</a>
  <a class="q-ext" href="/parametres#ecran-accueil">${ic('download')}Sur l'écran d'accueil</a>
</template>
<div id="mo-donnees" hidden
  data-cap-dossiers="${e(JSON.stringify(data.capDossiers))}"
  data-cap-tags="${e(JSON.stringify(data.capTags))}"
  data-clip-dossiers="${e(JSON.stringify(data.clipDossiers))}"
  data-clip-tags="${e(JSON.stringify(data.clipTags))}"></div>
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
