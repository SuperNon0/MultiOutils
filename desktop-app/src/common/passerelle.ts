/**
 * Lanceur des sites (« Mes sites ») et panel de la Passerelle : types et
 * règles partagés par main, preload et renderer.
 *
 * Cahier : passerelle/futur/multioutils-lanceur/partie-multioutils.md du dépôt
 * SuperNon0/site. Contrat « hôte » v1 : modules/commun/LISEZMOI.md du hub
 * (§ Mode intégré) ; il est suivi à la lettre ici.
 */

/** Adresse du hub quand site.json ne l'a pas encore donnée. */
export const HUB_PAR_DEFAUT = 'https://super-nono.cc';
/** Version du contrat « hôte » parlée par le logiciel. */
export const HOTE_VERSION = 1;
/**
 * Sites gardés ouverts en même temps, selon la mémoire du PC. Au-delà, le site
 * le plus ancien se ferme et se recharge en entier au clic suivant (la cause des
 * attentes quand on passe d'un site à l'autre). Un site caché est mis en pause :
 * il ne coûte que sa mémoire, autour de 100 Mo.
 */
export function vuesMax(memoireOctets: number): number {
  const go = memoireOctets / 1024 ** 3;
  // un PC de 16 Go en annonce un peu moins (mémoire réservée à la carte graphique)
  if (go >= 14) return 12;
  if (go >= 7) return 8;
  return 6;
}
/** Sans message « pret » après ce délai : site pas encore en mode intégré. */
export const PRET_DELAI_MS = 5000;
/** Changement de page : l'image de l'ancienne page reste au plus ce temps-là. */
export const TRANSITION_MAX_MS = 4000;

/** Image de la page précédente, gardée pendant le chargement de la suivante (null : fini). */
export interface TransitionSite {
  siteId: number;
  image: string | null;
}

export type EtatSite = 'ok' | 'panne' | 'maintenance';

/** Un site de GET /api/lanceur/sites (module « lanceur » du hub). */
export interface SiteLanceur {
  id: number;
  nom: string;
  adresse: string;
  logo: string;
  couleur: string;
  icone: string;
  ordre: number;
  etat: EtatSite;
  version: string;
  nouvelle_version: string;
}

/** Un menu reçu d'un site (message « menus »). */
export interface MenuSite {
  nom: string;
  icone: string;
  adresse: string;
  groupe?: string;
}

/** Ce que le logiciel sait des pages d'un site (gardé d'une fois sur l'autre). */
export interface PagesSite {
  menus: MenuSite[];
  actif: string;
  parametres: string;
}

/** Message site → hôte, une fois vérifié. */
export type MessageSite =
  | { passerelle: 'pret'; site: { nom: string; version: string } }
  | { passerelle: 'menus'; menus: MenuSite[]; actif: string; parametres: string }
  | { passerelle: 'titre'; titre: string }
  | { passerelle: 'touche'; touche: 'ctrl+k' | 'ctrl+,' };

/** Message hôte → site. */
export type MessageHote =
  | { passerelle: 'integre'; hote: 'multioutils'; v: number }
  | { passerelle: 'aller'; adresse: string; v: number }
  | { passerelle: 'retour'; v: number }
  | { passerelle: 'chercher'; texte: string; v: number };

/** État d'une vue, envoyé à la fenêtre principale. */
export interface EtatVue {
  siteId: number;
  /** chargement | pret (mode intégré) | brut (pas de mode intégré) | erreur */
  etat: 'chargement' | 'pret' | 'brut' | 'erreur';
  titre: string;
  adresse: string;
  /** Message d'erreur de chargement (jamais affiché brut : pour le journal). */
  erreur?: string;
}

/** Ce que la fenêtre principale affiche pour « Mes sites ». */
export interface EtatSites {
  hub: string;
  /** Liste rangée selon les choix de Noë, sites masqués retirés. */
  sites: SiteLanceur[];
  /** Tous les sites connus (Paramètres → MultiOutils → Mes sites). */
  tous: SiteLanceur[];
  /** La liste vient du cache (pas encore relue, ou hub injoignable). */
  cache: boolean;
  /** Le hub a répondu 401 : connexion expirée ou jamais faite. */
  connexion: boolean;
  /** Le hub ne répond pas (hors ligne…). */
  horsLigne: boolean;
  pages: Record<number, PagesSite>;
  vues: EtatVue[];
  actif: number | null;
  /** Site ouvert à côté (deux sites côte à côte), à droite de `actif`. */
  aCote: number | null;
  /**
   * La personne connectée, si le hub la donne avec la liste (« moi ») :
   * le bas de barre la montre comme sur les sites.
   */
  moi?: { nom: string; email: string } | null;
}

export interface ChoixSites {
  /** Sites cachés de la barre. */
  masques: number[];
  /** Ordre choisi (ids) ; les nouveaux sites viennent après. */
  ordre: number[];
}

/** État du branchement au panel (Paramètres → Identification). */
export interface EtatPanel {
  /** agent.json présent : l'agent a été installé par la commande du hub. */
  agentInstalle: boolean;
  /** L'agent tourne (lancé par le logiciel). */
  agentLance: boolean;
  /** site.json reçu du hub (date ISO), '' sinon. */
  siteJson: string;
  /** Copie de l'interface commune utilisée : 'agent' ou 'secours'. */
  commun: 'agent' | 'secours';
  hub: string;
  /** Dossier de l'agent (%APPDATA%\MultiOutils\passerelle). */
  dossier: string;
  /** Dossier du logiciel à donner au hub (celui de passerelle.json). */
  dossierLogiciel: string;
}

// ── Adresses ─────────────────────────────────────────────────────────────

function url(texte: string): URL | null {
  try {
    return new URL(texte);
  } catch {
    return null;
  }
}

/** Domaine des sites (super-nono.cc) d'après l'adresse du hub. */
export function domaineDe(hub: string): string {
  return url(hub)?.hostname.toLowerCase() ?? 'super-nono.cc';
}

/** https://<domaine> ou https://*.<domaine> : reste dans la fenêtre. */
export function dansLeDomaine(adresse: string, domaine: string): boolean {
  const u = url(adresse);
  if (!u || u.protocol !== 'https:' || u.username || u.password) return false;
  const h = u.hostname.toLowerCase();
  return h === domaine || h.endsWith(`.${domaine}`);
}

/**
 * Pages de connexion de Google : elles restent dans la vue pendant une
 * connexion (sinon la connexion ne revient jamais à Authentik).
 */
export function connexionGoogle(adresse: string): boolean {
  const u = url(adresse);
  return !!u && u.protocol === 'https:' && /^accounts\.google\.[a-z.]+$/.test(u.hostname.toLowerCase());
}

/** Même origine que le site (pour « aller » et les messages). */
export function memeSite(adresse: string, siteAdresse: string): boolean {
  const a = url(adresse);
  const b = url(siteAdresse);
  return !!a && !!b && a.origin === b.origin;
}

/** Chemin accepté par « aller » : commence par /, jamais //, \, javascript:. */
export function cheminSur(chemin: unknown): chemin is string {
  return (
    typeof chemin === 'string' &&
    chemin.length > 0 &&
    chemin.length <= 500 &&
    chemin.startsWith('/') &&
    !chemin.startsWith('//') &&
    !chemin.includes('\\') &&
    !/^\/*javascript:/i.test(chemin) &&
    // eslint-disable-next-line no-control-regex
    !/[\u0000-\u001f]/.test(chemin)
  );
}

// ── Messages du contrat « hôte » v1 ──────────────────────────────────────

const texte = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '');

/** Vérifie un message reçu d'un site ; null s'il n'est pas du contrat. */
export function lireMessageSite(m: unknown): MessageSite | null {
  if (!m || typeof m !== 'object') return null;
  const o = m as Record<string, unknown>;
  if (o.v !== undefined && o.v !== HOTE_VERSION) return null;
  switch (o.passerelle) {
    case 'pret': {
      const s = (o.site && typeof o.site === 'object' ? o.site : {}) as Record<string, unknown>;
      return { passerelle: 'pret', site: { nom: texte(s.nom, 80), version: texte(s.version, 40) } };
    }
    case 'menus': {
      const brut = Array.isArray(o.menus) ? o.menus.slice(0, 60) : [];
      const menus: MenuSite[] = [];
      for (const x of brut) {
        if (!x || typeof x !== 'object') continue;
        const e = x as Record<string, unknown>;
        const nom = texte(e.nom, 80).trim();
        if (!nom || !cheminSur(e.adresse)) continue;
        const menu: MenuSite = { nom, icone: texte(e.icone, 40).replace(/[^a-z0-9-]/gi, ''), adresse: e.adresse };
        const groupe = texte(e.groupe, 60).trim();
        if (groupe) menu.groupe = groupe;
        menus.push(menu);
      }
      return {
        passerelle: 'menus',
        menus,
        actif: cheminSur(o.actif) ? o.actif : '',
        parametres: cheminSur(o.parametres) ? o.parametres : ''
      };
    }
    case 'titre':
      return { passerelle: 'titre', titre: texte(o.titre, 120) };
    case 'touche':
      return o.touche === 'ctrl+k' || o.touche === 'ctrl+,' ? { passerelle: 'touche', touche: o.touche } : null;
    default:
      return null;
  }
}

// ── Liste des sites ──────────────────────────────────────────────────────

const ETATS: EtatSite[] = ['ok', 'panne', 'maintenance'];

/** Lit la réponse de /api/lanceur/sites ; [] si elle n'est pas au format 1. */
export function lireListeSites(corps: unknown, domaine: string): SiteLanceur[] {
  if (!corps || typeof corps !== 'object') return [];
  const o = corps as Record<string, unknown>;
  if (o.format !== undefined && o.format !== 1) return [];
  const brut = Array.isArray(o.sites) ? o.sites.slice(0, 100) : [];
  const out: SiteLanceur[] = [];
  for (const x of brut) {
    if (!x || typeof x !== 'object') continue;
    const s = x as Record<string, unknown>;
    const id = typeof s.id === 'number' && Number.isInteger(s.id) ? s.id : -1;
    const adresse = texte(s.adresse, 300);
    if (id < 0 || !dansLeDomaine(adresse, domaine) || out.some((y) => y.id === id)) continue;
    const logo = texte(s.logo, 300);
    out.push({
      id,
      nom: texte(s.nom, 60).trim() || adresse,
      adresse: adresse.replace(/\/+$/, '') + '/',
      logo: dansLeDomaine(logo, domaine) ? logo : '',
      couleur: texte(s.couleur, 20).replace(/[^a-z-]/g, '') || 'lavande',
      icone: texte(s.icone, 40).replace(/[^a-z0-9-]/gi, ''),
      ordre: typeof s.ordre === 'number' ? s.ordre : id,
      etat: ETATS.includes(s.etat as EtatSite) ? (s.etat as EtatSite) : 'ok',
      version: texte(s.version, 40),
      nouvelle_version: texte(s.nouvelle_version, 40)
    });
  }
  return out.sort((a, b) => a.ordre - b.ordre || a.id - b.id);
}

/** « moi » de la réponse du hub (absent des anciens hubs). */
export function lireMoi(corps: unknown): { nom: string; email: string } | null {
  const m = corps && typeof corps === 'object' ? (corps as Record<string, unknown>).moi : null;
  if (!m || typeof m !== 'object') return null;
  const o = m as Record<string, unknown>;
  const nom = texte(o.nom, 80).trim();
  const email = texte(o.email, 120).trim();
  return nom || email ? { nom, email } : null;
}

/** Range les sites selon le choix de Noë (Paramètres → MultiOutils → Mes sites). */
export function rangerSites(sites: SiteLanceur[], choix: ChoixSites): SiteLanceur[] {
  const rang = (s: SiteLanceur): number => {
    const i = choix.ordre.indexOf(s.id);
    return i < 0 ? choix.ordre.length + s.ordre : i;
  };
  return sites
    .filter((s) => !choix.masques.includes(s.id))
    .sort((a, b) => rang(a) - rang(b) || a.ordre - b.ordre);
}

/** Vues gardées : le site ouvert passe en tête ; au-delà de max, la plus ancienne sort. */
export function garderVues(ouvertes: number[], id: number, max = 6): { garder: number[]; fermer: number[] } {
  const garder = [id, ...ouvertes.filter((x) => x !== id)];
  return { garder: garder.slice(0, max), fermer: garder.slice(max) };
}

// ── Recherche (Alt+Espace, Ctrl+K) ───────────────────────────────────────

/** Minuscules sans accents, comme la recherche des Paramètres. */
export function normaliser(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

export interface TrouveSite {
  site: SiteLanceur;
  /** Page du site (absent : le site lui-même). */
  page?: MenuSite;
  /** 0 à 100 : plus haut = meilleur. */
  score: number;
}

/**
 * « ciné » → Ciné ; « ciné listes » → la page Listes de Ciné ; « listes » →
 * les pages « Listes » de tous les sites. Seulement les pages déclarées par
 * les sites (message « menus ») : pas de recherche dans leur contenu.
 */
export function chercherSites(
  sites: SiteLanceur[],
  pages: Record<number, PagesSite>,
  requete: string
): TrouveSite[] {
  const q = normaliser(requete);
  if (!q) return [];
  const out: TrouveSite[] = [];
  for (const site of sites) {
    const nom = normaliser(site.nom);
    const menus = pages[site.id]?.menus ?? [];
    if (nom.startsWith(q)) out.push({ site, score: nom === q ? 100 : 90 });
    else if (nom.includes(q)) out.push({ site, score: 70 });
    // « <site> <page> » : le début correspond au nom du site
    const mots = q.split(/\s+/);
    for (let n = 1; n < mots.length; n++) {
      const debut = mots.slice(0, n).join(' ');
      const reste = mots.slice(n).join(' ');
      if (!nom.startsWith(debut) || !reste) continue;
      for (const page of menus) {
        const p = normaliser(page.nom);
        if (p.startsWith(reste)) out.push({ site, page, score: p === reste ? 98 : 95 });
        else if (p.includes(reste)) out.push({ site, page, score: 80 });
      }
    }
    // le nom d'une page seul
    for (const page of menus) {
      const p = normaliser(page.nom);
      if (q.length >= 3 && p.startsWith(q)) out.push({ site, page, score: 60 });
    }
  }
  // une page n'apparaît qu'une fois (son meilleur score)
  const vus = new Map<string, TrouveSite>();
  for (const t of out) {
    const cle = `${t.site.id}|${t.page?.adresse ?? ''}`;
    const deja = vus.get(cle);
    if (!deja || deja.score < t.score) vus.set(cle, t);
  }
  return [...vus.values()].sort((a, b) => b.score - a.score);
}

// ── Apparence (site.json → logiciel) ─────────────────────────────────────

/** Apparence du hub (module apparence : accent, theme, taille, contraste, mouvement, t). */
export interface ApparenceHub {
  accent?: string;
  theme?: string;
  taille?: string;
  contraste?: string;
  mouvement?: string;
  t?: number;
}

/**
 * Logo d'un site à (re)télécharger : pas encore gardé, ou gardé depuis une autre
 * adresse (le hub change l'adresse, ?v=<empreinte>, quand le logo ou la couleur
 * d'accent change). Sans logo annoncé : on garde l'ancien.
 */
export function logoAReprendre(
  cache: { logos: Record<number, string>; logosSrc?: Record<number, string> },
  site: Pick<SiteLanceur, 'id' | 'logo'>
): boolean {
  if (!site.logo) return false;
  if (!cache.logos[site.id]?.startsWith('data:')) return true;
  return cache.logosSrc?.[site.id] !== site.logo;
}
