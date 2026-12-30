/**
 * « Mes sites » : les sites de Noë DANS la fenêtre de MultiOutils (M3 à M6 et
 * M9 du cahier « Lanceur MultiOutils, partie 2 »).
 *
 * - La liste vient du hub (GET /api/lanceur/sites), appelée avec la session
 *   des vues : une seule connexion Authentik pour tout, gardée un mois.
 * - Une WebContentsView par site ouvert, à droite de la barre ; 6 à 12 restent
 *   chargées selon la mémoire du PC (la plus ancienne se ferme). Une vue cachée
 *   est mise en pause (animations, minuteurs), elle ne prend plus de processeur.
 * - Contrat « hôte » v1 (modules/commun/LISEZMOI.md du hub) : le preload des
 *   vues (preload/sites.ts) expose window.passerelleHote aux seules pages du
 *   domaine ; les messages ne sont crus que venant de LA vue du site.
 * - Tout lien hors du domaine s'ouvre dans le navigateur normal, sauf les
 *   pages de connexion de Google pendant une connexion.
 */
import {
  app,
  BrowserWindow,
  clipboard,
  dialog,
  ipcMain,
  Menu,
  session,
  shell,
  WebContentsView,
  type Event as ElectronEvent,
  type Rectangle,
  type Session,
  type WebContents
} from 'electron';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  cheminSur,
  connexionGoogle,
  dansLeDomaine,
  domaineDe,
  garderVues,
  HOTE_VERSION,
  HUB_PAR_DEFAUT,
  lireListeSites,
  lireMessageSite,
  lireMoi,
  logoAReprendre,
  memeSite,
  PRET_DELAI_MS,
  TRANSITION_MAX_MS,
  rangerSites,
  vuesMax,
  type ChoixSites,
  type EtatSites,
  type EtatVue,
  type MessageHote,
  type PagesSite,
  type SiteLanceur,
  type TransitionSite
} from '../../common/passerelle';
import { noterErreur } from './agent';

export const PARTITION_SITES = 'persist:sites';
/** Rafraîchissement de la liste (pastilles « panne », « nouvelle version »). */
const RAFRAICHIR_MS = 2 * 60_000;
/** Une page préchargée sert pendant un moment : pas de nouveau préchargement avant. */
const PRECHARGE_MS = 60_000;
/** Après une page du hub (mise à jour lancée, site ajouté…), la liste se relit, au plus toutes les 20 s. */
const RELIRE_APRES_HUB_MS = 20_000;
/** Le hub ne répond pas : on abandonne, la liste sera relue au prochain passage. */
const DELAI_HUB_MS = 15_000;
/** Durée gardée des cookies du domaine sans date (connexion gardée un mois). */
const UN_MOIS_S = 30 * 24 * 3600;

interface Cache {
  hub: string;
  sites: SiteLanceur[];
  pages: Record<number, PagesSite>;
  /** Dernière adresse de chaque site (la vue revient où on l'a laissée). */
  dernieres: Record<number, string>;
  logos: Record<number, string>;
  /** Adresse d'où vient chaque logo gardé : une autre adresse = logo repris. */
  logosSrc: Record<number, string>;
}

interface Vue {
  site: SiteLanceur;
  view: WebContentsView;
  etat: EtatVue;
  pretMinuteur: NodeJS.Timeout | null;
  /** La page affichée est celle d'une erreur de chargement (Chromium la « charge » comme une autre). */
  echec: boolean;
  /** Une page se charge (entre le début de la navigation et la fin du chargement). */
  navigue: boolean;
  /** État d'avant la navigation en cours, rendu si elle n'aboutit pas (téléchargement). */
  avantNavigation: 'pret' | 'brut' | null;
  /** L'image de la page précédente est affichée à sa place pendant le chargement. */
  transition: boolean;
  transitionJeton: number;
  transitionMinuteur: NodeJS.Timeout | null;
}

export interface SitesDeps {
  fenetre(): BrowserWindow | null;
  choix(): ChoixSites;
  /** Couleur de fond des vues (pas d'éclair blanc au chargement). */
  fond(): string;
  /** Envoi à la fenêtre principale. */
  envoyer(canal: string, donnees?: unknown): void;
  /** Le hub a dit que la connexion est faite (pour l'apparence…). */
  onConnecte?(): void;
  /** Chaque lecture de la liste : les sites lus, ou null si le hub n'a pas répondu (alertes de panne). */
  onLecture?(sites: SiteLanceur[] | null): void;
}

export class MesSites {
  private hub = HUB_PAR_DEFAUT;
  private domaine = domaineDe(HUB_PAR_DEFAUT);
  private cache: Cache = { hub: HUB_PAR_DEFAUT, sites: [], pages: {}, dernieres: {}, logos: {}, logosSrc: {} };
  private depuisCache = true;
  private connexion = false;
  private horsLigne = false;
  private vues = new Map<number, Vue>();
  /** Ordre d'usage des vues (la première = la plus récente). */
  private ordre: number[] = [];
  private actif: number | null = null;
  /** Deuxième site, ouvert à côté du premier. */
  private aCote: number | null = null;
  /** Vue qui a la main en dernier (retour, rechargement, recherche). */
  private focus: number | null = null;
  /** Site de gauche avant d'aller sur un outil (pour retrouver les deux côtés). */
  private avantQuitter: number | null = null;
  /** Place de chaque site affiché (une seule, ou deux côte à côte). */
  private zones = new Map<number, Rectangle>();
  private readonly max = vuesMax(os.totalmem());
  private couvert = false;
  private minuteur: NodeJS.Timeout | null = null;
  private ecriture: NodeJS.Timeout | null = null;
  private brutsSignales = new Set<number>();
  private sessionPrete = false;
  private relueApresHub = 0;
  private enCours: Promise<void> | null = null;
  private moi: { nom: string; email: string } | null = null;

  constructor(
    private readonly deps: SitesDeps,
    private readonly fichierCache: string,
    private readonly preload: string
  ) {
    this.lireCache();
  }

  // ── Session des vues ───────────────────────────────────────────────────

  private get ses(): Session {
    const ses = session.fromPartition(PARTITION_SITES);
    if (!this.sessionPrete) {
      this.sessionPrete = true;
      this.preparerSession(ses);
    }
    return ses;
  }

  private preparerSession(ses: Session): void {
    // Google refuse les connexions d'un « navigateur intégré » reconnu à son
    // nom : on se présente comme le Chrome sur lequel Electron est bâti.
    ses.setUserAgent(
      ses.getUserAgent().replace(/\s(Electron|MultiOutils|multioutils)\/\S+/gi, '')
    );
    // Permissions : tout refusé, sauf écrire dans le presse-papiers.
    const permis = (p: string): boolean => p === 'clipboard-sanitized-write';
    ses.setPermissionRequestHandler((_wc, permission, rappel) => rappel(permis(permission)));
    ses.setPermissionCheckHandler((_wc, permission) => permis(permission));
    ses.setDevicePermissionHandler(() => false);
    // Téléchargements : fenêtre « Enregistrer sous » de Windows, dossier Téléchargements.
    ses.on('will-download', (_e, item) => {
      item.setSaveDialogOptions({
        title: 'Enregistrer sous',
        defaultPath: path.join(app.getPath('downloads'), item.getFilename())
      });
    });
    // Connexion gardée un mois : un cookie du domaine sans date d'expiration
    // (cookie « de session ») serait perdu à la fermeture du logiciel.
    ses.cookies.on('changed', (_e, cookie, _cause, supprime) => {
      if (supprime || !cookie.session || !cookie.domain) return;
      const d = cookie.domain.replace(/^\./, '').toLowerCase();
      if (d !== this.domaine && !d.endsWith(`.${this.domaine}`)) return;
      void ses.cookies
        .set({
          url: `https://${d}${cookie.path ?? '/'}`,
          name: cookie.name,
          value: cookie.value,
          domain: cookie.hostOnly ? undefined : cookie.domain,
          path: cookie.path,
          secure: cookie.secure,
          httpOnly: cookie.httpOnly,
          sameSite: cookie.sameSite,
          expirationDate: Math.floor(Date.now() / 1000) + UN_MOIS_S
        })
        .catch(() => undefined);
    });
  }

  // ── Hub et liste des sites ─────────────────────────────────────────────

  /** Adresse du hub (site.json de l'agent). Change le domaine accepté. */
  regler(hub: string): void {
    if (!hub || hub === this.hub) return;
    this.hub = hub;
    this.domaine = domaineDe(hub);
    if (this.cache.hub !== hub) {
      this.cache = { hub, sites: [], pages: {}, dernieres: {}, logos: {}, logosSrc: {} };
      this.fermerTout();
    }
    this.diffuser();
    void this.rafraichir();
  }

  demarrer(): void {
    this.installerIpc();
    void this.rafraichir();
    this.minuteur = setInterval(() => void this.rafraichir(), RAFRAICHIR_MS);
  }

  arreter(): void {
    if (this.minuteur) clearInterval(this.minuteur);
    this.ecrireCache(true);
  }

  /** Le hub lui-même (numéro 0), même sans liste (première connexion). */
  private hubSite(): SiteLanceur {
    return (
      this.cache.sites.find((s) => s.id === 0) ?? {
        id: 0,
        nom: 'Passerelle',
        adresse: `${this.hub}/`,
        logo: '',
        couleur: 'lavande',
        icone: 'home',
        ordre: 0,
        etat: 'ok',
        version: '',
        nouvelle_version: ''
      }
    );
  }

  rafraichir(): Promise<void> {
    if (this.enCours) return this.enCours;
    this.enCours = this.lireListe().finally(() => {
      this.enCours = null;
    });
    return this.enCours;
  }

  private async lireListe(): Promise<void> {
    try {
      const r = await this.ses.fetch(`${this.hub}/api/lanceur/sites`, {
        headers: { Accept: 'application/json' },
        redirect: 'manual',
        signal: AbortSignal.timeout(DELAI_HUB_MS)
      });
      this.horsLigne = false;
      if (r.status === 401 || r.status === 302 || r.status === 303 || r.type === 'opaqueredirect') {
        this.connexion = true;
        this.diffuser();
        return;
      }
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const corps: unknown = await r.json();
      const sites = lireListeSites(corps, this.domaine);
      this.moi = lireMoi(corps);
      const etaitDeconnecte = this.connexion;
      this.connexion = false;
      this.depuisCache = false;
      if (sites.length) {
        this.cache.sites = sites;
        // pages et adresses des sites disparus : oubliées
        for (const id of Object.keys(this.cache.pages).map(Number)) {
          if (!sites.some((s) => s.id === id)) delete this.cache.pages[id];
        }
        this.ecrireCache();
        void this.lireLogos(sites);
      }
      // vues ouvertes : leur fiche suit (pastilles)
      for (const v of this.vues.values()) v.site = sites.find((s) => s.id === v.site.id) ?? v.site;
      this.diffuser();
      if (etaitDeconnecte) this.deps.onConnecte?.();
      if (sites.length) this.deps.onLecture?.(sites);
    } catch (err) {
      this.horsLigne = true;
      this.depuisCache = true;
      this.diffuser();
      this.deps.onLecture?.(null);
      void err;
    }
  }

  /** Logos gardés en data: (affichés même hors ligne, sans session dans la fenêtre). */
  private async lireLogos(sites: SiteLanceur[]): Promise<void> {
    let change = false;
    for (const s of sites) {
      if (!logoAReprendre(this.cache, s)) continue;
      try {
        const r = await this.ses.fetch(s.logo, { redirect: 'manual', signal: AbortSignal.timeout(DELAI_HUB_MS) });
        const type = r.headers.get('content-type') ?? '';
        if (!r.ok || !/^image\/(png|jpeg|webp|svg\+xml|x-icon|vnd\.microsoft\.icon)/.test(type)) continue;
        const b = Buffer.from(await r.arrayBuffer());
        if (b.length > 200_000) continue;
        this.cache.logos[s.id] = `data:${type.split(';')[0]};base64,${b.toString('base64')}`;
        this.cache.logosSrc[s.id] = s.logo;
        change = true;
      } catch {
        // pas de logo : la pastille de couleur le remplace
      }
    }
    if (change) {
      this.ecrireCache();
      this.diffuser();
    }
  }

  // ── État pour la fenêtre principale ────────────────────────────────────

  etat(): EtatSites {
    const tous = this.cache.sites.length ? this.cache.sites : [];
    return {
      hub: this.hub,
      sites: rangerSites(tous, this.deps.choix()),
      tous,
      cache: this.depuisCache,
      connexion: this.connexion,
      horsLigne: this.horsLigne,
      pages: this.cache.pages,
      vues: [...this.vues.values()].map((v) => v.etat),
      actif: this.actif,
      aCote: this.actif !== null ? this.aCote : null,
      moi: this.moi
    };
  }

  logos(): Record<number, string> {
    return this.cache.logos;
  }

  private diffuserMinuteur: NodeJS.Timeout | null = null;
  private dernierEtat = '';
  /** Envoie l'état s'il a changé : chaque envoi redessine la fenêtre principale. */
  diffuser(): void {
    if (this.diffuserMinuteur) return;
    this.diffuserMinuteur = setTimeout(() => {
      this.diffuserMinuteur = null;
      const etat = this.etat();
      const empreinte = JSON.stringify(etat);
      if (empreinte === this.dernierEtat) return;
      this.dernierEtat = empreinte;
      this.deps.envoyer('sites:etat', etat);
    }, 30);
  }

  // ── Les vues ───────────────────────────────────────────────────────────

  private trouver(id: number): SiteLanceur | null {
    if (id === 0) return this.hubSite();
    return this.cache.sites.find((s) => s.id === id) ?? null;
  }

  /** Ouvre un site (et une de ses pages : chemin du site, ou adresse complète du domaine). */
  ouvrir(id: number, chemin?: string): void {
    const site = this.trouver(id);
    const win = this.deps.fenetre();
    if (!site || !win) return;
    this.suivreFenetre(win);
    let v = this.vues.get(id);
    if (!v) {
      v = this.creerVue(win, site);
      this.vues.set(id, v);
      const derniere = this.cache.dernieres[id];
      const depart = chemin ? this.adresse(site, chemin) : derniere && memeSite(derniere, site.adresse) ? derniere : site.adresse;
      void v.view.webContents.loadURL(depart ?? site.adresse).catch(() => undefined);
    } else if (chemin) {
      const cible = this.adresse(site, chemin);
      if (cible && v.etat.etat === 'pret' && memeSite(cible, site.adresse) && memeSite(v.view.webContents.getURL(), site.adresse)) {
        const u = new URL(cible);
        this.envoyerAuSite(v, { passerelle: 'aller', adresse: u.pathname + u.search + u.hash, v: HOTE_VERSION });
      } else if (cible) {
        void v.view.webContents.loadURL(cible).catch(() => undefined);
      }
    } else if (v.etat.etat === 'erreur') {
      this.recharger(id);
    }
    this.garder(id);
    // un site remplace l'autre au même endroit : affiché tout de suite, sans
    // attendre que la fenêtre ait mesuré sa place (un éclair de fond vide sinon)
    const place = this.actif !== null && this.aCote === null ? this.zones.get(this.actif) : undefined;
    if (place && !this.zones.has(id)) this.zones.set(id, place);
    // le site de droite : il reste à droite, on y navigue seulement
    if (id === this.aCote && this.actif === null && this.avantQuitter !== null && this.vues.has(this.avantQuitter)) {
      this.actif = this.avantQuitter; // retour depuis un outil : les deux côtés reviennent
    }
    if (id === this.aCote && this.actif !== null) {
      this.focus = id;
    } else {
      this.actif = id;
      if (this.aCote === id) this.aCote = null;
      this.focus = id;
    }
    this.placer();
    v.view.webContents.focus();
    this.diffuser();
  }

  /** Garde la vue parmi les plus récentes ; au-delà de `max`, la plus ancienne se ferme (jamais une affichée). */
  private garder(id: number): void {
    const { garder, fermer } = garderVues(this.ordre, id, this.max);
    this.ordre = garder;
    for (const f of fermer) {
      if (f === this.aCote || f === this.actif) this.ordre.push(f);
      else this.fermer(f);
    }
  }

  /**
   * Ouvre un site à côté du site affiché (deux sites côte à côte). Sans site
   * affiché, il s'ouvre simplement.
   */
  ouvrirACote(id: number, chemin?: string): void {
    if (this.actif === null || this.actif === id) {
      this.ouvrir(id, chemin);
      return;
    }
    const ancien = this.actif;
    this.aCote = id;
    this.ouvrir(id, chemin); // id === aCote : reste à droite
    this.actif = ancien;
    this.placer();
    this.diffuser();
  }

  /** Ferme un des deux côtés : l'autre site reprend toute la place. */
  fermerCote(id: number): void {
    if (this.aCote === null) return;
    if (id === this.aCote) this.aCote = null;
    else if (id === this.actif) {
      this.actif = this.aCote;
      this.aCote = null;
    } else return;
    this.focus = this.actif;
    this.placer();
    this.diffuser();
  }

  /** Échange les deux côtés. */
  echanger(): void {
    if (this.actif === null || this.aCote === null) return;
    [this.actif, this.aCote] = [this.aCote, this.actif];
    this.placer();
    this.diffuser();
  }

  /** Les sites affichés en ce moment (un, ou deux côte à côte). */
  private affiches(): number[] {
    if (this.actif === null) return [];
    return this.aCote !== null && this.aCote !== this.actif ? [this.actif, this.aCote] : [this.actif];
  }

  /** La vue qui reçoit retour, rechargement et recherche. */
  private vueFocus(): Vue | undefined {
    const id = this.focus !== null && this.affiches().includes(this.focus) ? this.focus : this.actif;
    return id !== null ? this.vues.get(id) : undefined;
  }

  /** Fenêtre fermée puis rouverte : les vues de l'ancienne ne s'afficheraient plus, on les ferme avec elle. */
  private hote: BrowserWindow | null = null;
  private suivreFenetre(win: BrowserWindow): void {
    if (this.hote === win) return;
    this.hote = win;
    win.once('closed', () => {
      if (this.hote === win) this.hote = null;
      this.fermerTout();
      this.couvert = false;
    });
  }

  /** Chemin du site (/x) ou adresse complète du même site → adresse complète. */
  private adresse(site: SiteLanceur, chemin: string): string | null {
    if (cheminSur(chemin)) return new URL(chemin, site.adresse).toString();
    return memeSite(chemin, site.adresse) ? chemin : null;
  }

  /** Revient aux outils : les vues restent chargées, cachées. */
  quitter(): void {
    if (this.actif !== null) this.avantQuitter = this.actif;
    this.actif = null;
    this.placer();
    this.diffuser();
  }

  /**
   * Précharge une page du site (survol d'un menu de la barre) : le clic qui suit
   * la trouve déjà téléchargée. Le site reste maître : simple <link rel=prefetch>
   * posé par le preload, sur une adresse du même site.
   */
  private prechargees = new Map<string, number>();
  precharger(id: number, chemin: string): void {
    const v = this.vues.get(id);
    if (!v) {
      this.preconnecter(id);
      return;
    }
    if (!v || !cheminSur(chemin)) return;
    const cible = this.adresse(v.site, chemin);
    if (!cible || !memeSite(cible, v.site.adresse) || !memeSite(v.view.webContents.getURL(), v.site.adresse)) return;
    const u = new URL(cible);
    if (u.pathname === new URL(v.view.webContents.getURL()).pathname) return;
    const cle = `${id}|${u.pathname}${u.search}`;
    const maintenant = Date.now();
    if ((this.prechargees.get(cle) ?? 0) > maintenant - PRECHARGE_MS) return;
    this.prechargees.set(cle, maintenant);
    if (this.prechargees.size > 200) this.prechargees.clear();
    try {
      v.view.webContents.send('hote:precharger', u.pathname + u.search);
    } catch {
      // vue fermée
    }
  }

  /** Survol d'un site pas encore ouvert : la connexion est prête quand le clic arrive. */
  private preconnecter(id: number): void {
    const site = this.trouver(id);
    const cle = `${id}|`;
    if (!site || (this.prechargees.get(cle) ?? 0) > Date.now() - PRECHARGE_MS) return;
    this.prechargees.set(cle, Date.now());
    this.ses.preconnect({ url: site.adresse, numSockets: 2 });
  }

  recharger(id = this.vueFocus()?.site.id ?? -1): void {
    const v = this.vues.get(id);
    if (!v) return;
    v.etat = { ...v.etat, etat: 'chargement', erreur: undefined };
    const wc = v.view.webContents;
    const url = wc.getURL();
    if (!url || url.startsWith('chrome-error:')) void wc.loadURL(this.cache.dernieres[id] ?? v.site.adresse).catch(() => undefined);
    else wc.reload();
    this.placer();
    this.diffuser();
  }

  retour(): void {
    const v = this.vueFocus();
    if (v?.view.webContents.navigationHistory.canGoBack()) v.view.webContents.navigationHistory.goBack();
  }

  private fermer(id: number): void {
    const v = this.vues.get(id);
    if (!v) return;
    this.vues.delete(id);
    this.ordre = this.ordre.filter((x) => x !== id);
    if (v.pretMinuteur) clearTimeout(v.pretMinuteur);
    if (v.transitionMinuteur) clearTimeout(v.transitionMinuteur);
    try {
      this.deps.fenetre()?.contentView.removeChildView(v.view);
    } catch {
      // fenêtre déjà fermée
    }
    try {
      v.view.webContents.close();
    } catch {
      // déjà fermée
    }
    if (this.actif === id) {
      this.actif = this.aCote;
      this.aCote = null;
    }
    if (this.aCote === id) this.aCote = null;
    this.zones.delete(id);
  }

  fermerTout(): void {
    for (const id of [...this.vues.keys()]) this.fermer(id);
    this.actif = null;
    this.aCote = null;
    this.diffuser();
  }

  /** Place d'un site affiché (envoyée par la fenêtre principale) ; null : il n'est plus affiché. */
  reglerZone(id: number, zone: Rectangle | null): void {
    if (!zone) this.zones.delete(id);
    else
      this.zones.set(id, {
        x: Math.round(zone.x),
        y: Math.round(zone.y),
        width: Math.max(0, Math.round(zone.width)),
        height: Math.max(0, Math.round(zone.height))
      });
    this.placer();
  }

  /**
   * Une feuille de la fenêtre (Ctrl K, Paramètres…) passe au-dessus : la vue
   * se cache le temps qu'elle est ouverte, et sa dernière image la remplace.
   */
  private demandeCouvrir = 0;
  async couvrir(oui: boolean): Promise<Record<number, string>> {
    const demande = ++this.demandeCouvrir;
    const images: Record<number, string> = {};
    if (oui && !this.couvert) {
      for (const id of this.affiches()) {
        const v = this.vues.get(id);
        if (!v || v.etat.etat === 'erreur' || !this.zones.has(id)) continue;
        const image = await photo(v);
        if (image) images[id] = image;
      }
    }
    // Feuille refermée pendant la photo : la demande la plus récente gagne.
    if (demande !== this.demandeCouvrir) return images;
    this.couvert = oui;
    this.placer();
    return images;
  }

  private placer(): void {
    const affiches = this.affiches();
    for (const [id, v] of this.vues) {
      const zone = this.zones.get(id);
      // site que le hub voit en panne : l'écran « ne répond pas » tant qu'il ne s'est pas chargé
      const attente = v.site.etat === 'panne' && v.etat.etat === 'chargement';
      const visible =
        affiches.includes(id) &&
        !this.couvert &&
        !!zone &&
        zone.width > 0 &&
        v.etat.etat !== 'erreur' &&
        !attente &&
        !v.transition;
      if (visible && zone) {
        v.view.setBounds(zone);
        v.view.setVisible(true);
        this.pause(v, true); // agit quand la fenêtre se cache (zone de notification)
      } else if (affiches.includes(id)) {
        // caché un instant sous son image ou une feuille : il continue de se dessiner
        this.pause(v, false);
        v.view.setVisible(false);
      } else {
        // Site pas affiché : en pause. Sans ça, 6 sites cachés occupaient autant le
        // processeur que s'ils étaient tous à l'écran. Le réglage n'agit que s'il
        // est posé sur une vue visible (Electron la croit montrée sinon).
        if (!v.view.webContents.backgroundThrottling) v.view.setVisible(true);
        this.pause(v, true);
        v.view.setVisible(false);
      }
    }
  }

  /** Oui : une vue cachée arrête animations et minuteurs ; non : elle continue de se dessiner. */
  private pause(v: Vue, oui: boolean): void {
    const wc = v.view.webContents;
    if (!wc.isDestroyed() && wc.backgroundThrottling !== oui) wc.setBackgroundThrottling(oui);
  }

  // ── Changement de page : l'ancienne page reste affichée ─────────────────
  //
  // Une page du hub se refait entièrement à chaque clic : entre l'ancienne et
  // la nouvelle, on voyait une image vide. L'ancienne page est photographiée au
  // début de la navigation et montrée à la place de la vue jusqu'à ce que la
  // nouvelle soit prête (« pret » du site, sinon fin du chargement).

  private commencerTransition(v: Vue): void {
    const id = v.site.id;
    if (v.transition || this.couvert || !this.affiches().includes(id) || !this.zones.has(id)) return;
    if (v.etat.etat === 'erreur' || v.echec) return;
    const jeton = ++v.transitionJeton;
    void photo(v).then((image) => {
      // la page est déjà là, ou une autre navigation a pris la suite
      if (!image || jeton !== v.transitionJeton || !v.navigue || this.couvert) return;
      v.transition = true;
      this.deps.envoyer('sites:transition', { siteId: id, image } satisfies TransitionSite);
      this.placer();
      v.transitionMinuteur = setTimeout(() => this.finirTransition(v), TRANSITION_MAX_MS);
    });
  }

  private finirTransition(v: Vue, delai = 0): void {
    v.transitionJeton++;
    if (v.transitionMinuteur) clearTimeout(v.transitionMinuteur);
    v.transitionMinuteur = null;
    if (!v.transition) return;
    const fin = (): void => {
      v.transition = false;
      this.placer();
      // l'image s'en va juste après : la vue, déjà peinte, la recouvre
      setTimeout(() => {
        // une autre page a pu être demandée entre-temps : son image reste
        if (!v.transition) this.deps.envoyer('sites:transition', { siteId: v.site.id, image: null } satisfies TransitionSite);
      }, 120);
    };
    if (delai) v.transitionMinuteur = setTimeout(fin, delai);
    else fin();
  }

  private creerVue(win: BrowserWindow, site: SiteLanceur): Vue {
    const view = new WebContentsView({
      webPreferences: {
        partition: PARTITION_SITES,
        preload: this.preload,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        spellcheck: false,
        // réglé ensuite par placer() : une vue cachée pendant son propre chargement se dessine quand même
        backgroundThrottling: true,
        additionalArguments: [`--mo-domaine=${this.domaine}`]
      }
    });
    void this.ses; // session prête (permissions, téléchargements) avant le premier chargement
    view.setBackgroundColor(this.deps.fond());
    view.setVisible(false);
    win.contentView.addChildView(view);
    const v: Vue = {
      site,
      view,
      etat: { siteId: site.id, etat: 'chargement', titre: site.nom, adresse: site.adresse },
      pretMinuteur: null,
      echec: false,
      navigue: false,
      avantNavigation: null,
      transition: false,
      transitionJeton: 0,
      transitionMinuteur: null
    };
    this.brancher(v);
    return v;
  }

  private brancher(v: Vue): void {
    const wc = v.view.webContents;
    const id = v.site.id;
    const majEtat = (patch: Partial<EtatVue>): void => {
      v.etat = { ...v.etat, ...patch };
      this.placer();
      this.diffuser();
    };

    // Navigation : le domaine reste dans la fenêtre, le reste part dans le navigateur.
    const garder = (e: ElectronEvent, url: string, cadrePrincipal = true): void => {
      if (!cadrePrincipal) return;
      if (dansLeDomaine(url, this.domaine) || connexionGoogle(url)) return;
      e.preventDefault();
      if (/^(https?|mailto):/i.test(url)) void shell.openExternal(url);
    };
    wc.on('will-navigate', (e) => garder(e, e.url, e.isMainFrame));
    wc.on('will-redirect', (e) => garder(e, e.url, e.isMainFrame));
    wc.on('will-frame-navigate', (e) => {
      // les cadres d'un site (lecteur vidéo…) chargent ce qu'ils veulent ; seule la page compte
      if (e.isMainFrame) garder(e, e.url);
    });
    wc.setWindowOpenHandler(({ url }) => {
      const autre = this.siteDe(url);
      if (autre) setImmediate(() => this.ouvrir(autre.id, url));
      else if (/^(https?|mailto):/i.test(url)) void shell.openExternal(url);
      return { action: 'deny' };
    });

    // Contrat « hôte » : dès le chargement, « integre » ; sans « pret » : affiché tel quel.
    wc.on('did-start-navigation', (d) => {
      if (!d.isMainFrame || d.isSameDocument) return;
      if (v.pretMinuteur) clearTimeout(v.pretMinuteur);
      v.pretMinuteur = null;
      v.echec = false;
      if (v.etat.etat === 'pret' || v.etat.etat === 'brut') v.avantNavigation = v.etat.etat;
      v.navigue = true;
      // une page déjà montrée : son image reste pendant le chargement de la suivante
      if (v.etat.etat === 'pret' || v.etat.etat === 'brut') this.commencerTransition(v);
      if (v.etat.etat === 'pret') v.etat = { ...v.etat, etat: 'chargement' };
    });
    // La nouvelle page a remplacé l'ancienne : plus de retour à l'état d'avant.
    wc.on('did-navigate', () => {
      v.avantNavigation = null;
    });
    // Chargement fini sans nouvelle page (fichier téléchargé, réponse vide) : la page
    // est toujours là et ne redira pas « pret ». Sans ceci, le site restait figé sous
    // son image, puis ses menus rechargeaient tout.
    wc.on('did-stop-loading', () => {
      if (!v.navigue || v.echec) return;
      v.navigue = false;
      const avant = v.avantNavigation;
      v.avantNavigation = null;
      this.finirTransition(v);
      if (avant && v.etat.etat === 'chargement') majEtat({ etat: avant });
    });
    // Page avec une saisie pas enregistrée : sans question, le changement de page
    // était refusé en silence et le site semblait figé.
    wc.on('will-prevent-unload', (e) => {
      const win = this.deps.fenetre();
      const options = {
        type: 'question' as const,
        buttons: ['Quitter la page', 'Rester'],
        defaultId: 1,
        cancelId: 1,
        title: v.site.nom,
        message: 'Quitter cette page ?',
        detail: 'Ce que tu as écrit et pas encore enregistré sera perdu.'
      };
      const choix = win ? dialog.showMessageBoxSync(win, options) : dialog.showMessageBoxSync(options);
      if (choix === 0) e.preventDefault();
    });
    wc.on('focus', () => {
      this.focus = id;
    });
    wc.on('dom-ready', () => {
      if (v.echec || !dansLeDomaine(wc.getURL(), this.domaine)) return;
      this.envoyerAuSite(v, { passerelle: 'integre', hote: 'multioutils', v: HOTE_VERSION });
      if (v.pretMinuteur) clearTimeout(v.pretMinuteur);
      v.pretMinuteur = setTimeout(() => {
        v.pretMinuteur = null;
        if (v.etat.etat === 'pret' || v.etat.etat === 'erreur') return;
        majEtat({ etat: 'brut' });
        // page de connexion (auth.) : normal ; le site lui-même : pas encore en mode intégré
        if (memeSite(wc.getURL(), v.site.adresse) && !this.brutsSignales.has(id)) {
          this.brutsSignales.add(id);
          noterErreur({
            message: `${v.site.nom} n'est pas encore en mode intégré (affiché tel quel)`,
            chemin: `mes sites · ${new URL(v.site.adresse).hostname}`
          });
        }
      }, PRET_DELAI_MS);
    });
    wc.on('did-finish-load', () => {
      v.navigue = false;
      // un site en mode intégré envoie « pret » ; sinon la page chargée suffit
      if (v.transition) this.finirTransition(v, v.etat.etat === 'pret' ? 0 : 250);
      if (v.echec) return; // la page d'erreur : l'écran « ne répond pas » reste
      if (v.etat.etat === 'chargement' && !memeSite(wc.getURL(), v.site.adresse)) majEtat({ etat: 'brut' });
      else if (v.etat.etat === 'erreur') majEtat({ etat: 'chargement' });
      // de retour d'une connexion sur le hub : la liste se relit
      if (this.connexion && dansLeDomaine(wc.getURL(), this.domaine) && !/^auth\./.test(new URL(wc.getURL()).hostname)) {
        void this.rafraichir();
      } else if (id === 0 && Date.now() - this.relueApresHub > RELIRE_APRES_HUB_MS) {
        // pastilles (nouvelle version, panne) à jour sans attendre 5 minutes
        this.relueApresHub = Date.now();
        void this.rafraichir();
      }
    });
    wc.on('did-fail-load', (_e, code, description, url, cadrePrincipal) => {
      // -3 : chargement interrompu (nouvelle navigation) ; ce n'est pas une panne
      if (!cadrePrincipal || code === -3) return;
      v.navigue = false;
      this.finirTransition(v);
      v.echec = true;
      majEtat({ etat: 'erreur', erreur: `${description} (${code})`, adresse: url });
    });
    wc.on('render-process-gone', (_e, d) => {
      if (d.reason !== 'clean-exit') majEtat({ etat: 'erreur', erreur: d.reason });
    });
    const retenir = (url: string): void => {
      if (!memeSite(url, v.site.adresse)) return;
      this.cache.dernieres[id] = url;
      v.etat = { ...v.etat, adresse: url };
      this.ecrireCache();
    };
    wc.on('did-navigate', (_e, url) => retenir(url));
    wc.on('did-navigate-in-page', (_e, url, principal) => principal && retenir(url));
    wc.on('page-title-updated', (_e, titre) => {
      if (v.etat.etat !== 'pret') majEtat({ titre });
    });

    // Raccourcis : F5 / Ctrl+R rechargent ; Ctrl K et Ctrl , vont à la fenêtre.
    wc.on('before-input-event', (e, input) => {
      if (input.type !== 'keyDown') return;
      const k = input.key.toLowerCase();
      const ctrl = input.control || input.meta;
      if (k === 'f5' || (ctrl && !input.shift && !input.alt && k === 'r')) {
        e.preventDefault();
        this.recharger(id);
      } else if (ctrl && !input.alt && !input.shift && (k === 'k' || k === ',')) {
        e.preventDefault();
        this.deps.envoyer('sites:touche', k === 'k' ? 'ctrl+k' : 'ctrl+,');
      } else if (input.alt && !ctrl && k === 'arrowleft') {
        e.preventDefault();
        this.retour();
      }
    });

    // Clic droit : Copier, Coller, Ouvrir le lien dans le navigateur, Recharger.
    wc.on('context-menu', (_e, p) => {
      const items: Electron.MenuItemConstructorOptions[] = [];
      if (p.selectionText || p.isEditable) items.push({ label: 'Copier', role: 'copy', enabled: p.editFlags.canCopy });
      if (p.isEditable) items.push({ label: 'Coller', role: 'paste', enabled: p.editFlags.canPaste });
      if (p.linkURL && /^https?:/i.test(p.linkURL)) {
        if (items.length) items.push({ type: 'separator' });
        items.push({ label: 'Ouvrir le lien dans le navigateur', click: () => void shell.openExternal(p.linkURL) });
        items.push({ label: "Copier l'adresse du lien", click: () => clipboard.writeText(p.linkURL) });
      }
      if (items.length) items.push({ type: 'separator' });
      items.push({ label: 'Recharger', accelerator: 'F5', click: () => this.recharger(id) });
      const win = this.deps.fenetre();
      if (win) Menu.buildFromTemplate(items).popup({ window: win });
    });
  }

  /** Le site connu d'une adresse (un lien vers un autre site s'ouvre dans sa vue). */
  private siteDe(url: string): SiteLanceur | null {
    if (!dansLeDomaine(url, this.domaine)) return null;
    return this.cache.sites.find((s) => memeSite(url, s.adresse)) ?? null;
  }

  private envoyerAuSite(v: Vue, m: MessageHote): void {
    try {
      v.view.webContents.send('hote:vers-site', m);
    } catch {
      // vue fermée
    }
  }

  /** Envoie « chercher » ou « retour » au site ouvert. */
  versSite(m: MessageHote): void {
    const v = this.vueFocus();
    if (v && v.etat.etat === 'pret') this.envoyerAuSite(v, m);
  }

  // ── Messages des sites (preload/sites.ts) ──────────────────────────────

  private vueDe(wc: WebContents): Vue | null {
    for (const v of this.vues.values()) if (v.view.webContents === wc) return v;
    return null;
  }

  private installerIpc(): void {
    ipcMain.on('hote:message', (e, brut: unknown) => {
      const v = this.vueDe(e.sender);
      // seulement la page principale de LA vue du site, et seulement le site lui-même
      if (!v || e.senderFrame !== e.sender.mainFrame || !memeSite(e.sender.getURL(), v.site.adresse)) return;
      const m = lireMessageSite(brut);
      if (!m) return;
      switch (m.passerelle) {
        case 'pret':
          if (v.pretMinuteur) clearTimeout(v.pretMinuteur);
          v.pretMinuteur = null;
          v.etat = { ...v.etat, etat: 'pret' };
          this.finirTransition(v, 80); // le temps que la page se dessine
          break;
        case 'menus':
          this.cache.pages[v.site.id] = { menus: m.menus, actif: m.actif, parametres: m.parametres };
          this.ecrireCache();
          break;
        case 'titre':
          v.etat = { ...v.etat, titre: m.titre };
          break;
        case 'touche':
          this.deps.envoyer('sites:touche', m.touche);
          return;
      }
      this.placer();
      this.diffuser();
    });
  }

  // ── Connexion ──────────────────────────────────────────────────────────

  /** Se déconnecter : Authentik, puis les cookies des vues, puis les vues. */
  async deconnecter(): Promise<void> {
    try {
      await this.ses.fetch(`${this.hub}/outpost.goauthentik.io/sign_out`, { redirect: 'follow' });
    } catch {
      // hors ligne : on efface quand même ce qui est gardé ici
    }
    await this.ses.clearStorageData({ storages: ['cookies'] }).catch(() => undefined);
    this.fermerTout();
    this.connexion = true;
    this.moi = null;
    this.diffuser();
  }

  /** Session des vues, pour un appel au hub (apparence). */
  appelHub(chemin: string, init: RequestInit = {}): Promise<Response> {
    return this.ses.fetch(`${this.hub}${chemin}`, {
      ...init,
      redirect: 'manual',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(init.headers ?? {}) }
    });
  }

  // ── Cache sur le disque ────────────────────────────────────────────────

  private lireCache(): void {
    try {
      const c = JSON.parse(fs.readFileSync(this.fichierCache, 'utf8')) as Partial<Cache>;
      if (typeof c.hub === 'string') {
        this.hub = c.hub;
        this.domaine = domaineDe(c.hub);
        this.cache = {
          hub: c.hub,
          sites: lireListeSites({ sites: c.sites ?? [] }, this.domaine),
          pages: c.pages ?? {},
          dernieres: c.dernieres ?? {},
          logos: c.logos ?? {},
          logosSrc: c.logosSrc ?? {}
        };
      }
    } catch {
      // pas encore de cache
    }
  }

  private ecrireCache(maintenant = false): void {
    if (this.ecriture) clearTimeout(this.ecriture);
    const ecrire = (): void => {
      this.ecriture = null;
      try {
        fs.writeFileSync(`${this.fichierCache}.tmp`, JSON.stringify(this.cache));
        fs.renameSync(`${this.fichierCache}.tmp`, this.fichierCache);
      } catch {
        // disque plein… la liste sera relue au prochain démarrage
      }
    };
    if (maintenant) ecrire();
    else this.ecriture = setTimeout(ecrire, 1500);
  }
}

/** Photo de la page d'une vue (JPEG : trois fois plus rapide que le PNG, ce n'est qu'un fond). */
async function photo(v: { view: WebContentsView }): Promise<string | null> {
  try {
    const p = await v.view.webContents.capturePage();
    if (p.isEmpty()) return null;
    return `data:image/jpeg;base64,${p.toJPEG(85).toString('base64')}`;
  } catch {
    return null;
  }
}
