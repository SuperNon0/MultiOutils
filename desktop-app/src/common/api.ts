/**
 * Contrat de l'API exposée au renderer par le preload (window.api).
 * Implémentée dans src/preload/index.ts via contextBridge (docs/01 §5).
 */
import type { Capture, CaptureType, Folder, Tag } from '@multioutils/shared';
import type { ColorFolder, ColorLibrary, SavedColor } from './colors';
import type {
  AppSettings,
  AutoclickPoint,
  AutoclickProfile,
  AutoclickState,
  AutoclickStore,
  CaptureListItem,
  CaptureTakeOptions,
  DisplayInfo,
  LibraryAction,
  LibraryQuery,
  NavigateMsg,
  PickerItem,
  QuickbarAction,
  RegionRect,
  ColorShot,
  RegionShot,
  ShortcutStatus
} from './types';

export type Unsubscribe = () => void;

export type IconLibraryPublic = import('./icons').IconLibraryState & { builtinThemes: import('./icons').IconTheme[] };

export interface HaPickerEntity {
  id: string;
  name: string;
  domain: string;
  state: string;
  area?: string;
  areaName?: string;
  floorName?: string;
  icon?: string;
  unit?: string;
}
export interface HaPickerData {
  entities: HaPickerEntity[];
  areas: Array<{ id: string; name: string; floor?: string }>;
  floors: Array<{ id: string; name: string; level?: number }>;
  /** Tracés SVG (viewBox 24) des icônes mdi:… utilisées. */
  icons: Record<string, string>;
  current: string;
  /** Types d'entités acceptés (vide = tous). */
  domains: string[];
  title: string;
}

export interface PreloadApi {
  audio: import('./audio').AudioApi;
  haKeyEditor: {
    init(): Promise<{ action: string; settings: Record<string, unknown> }>;
    send(message: { event: string; payload: Record<string, unknown> }): void;
    onMessage(cb: (message: { event: string; payload?: Record<string, unknown>; settings?: Record<string, unknown> }) => void): Unsubscribe;
  };
  /** Grand sélecteur d'entités Home Assistant ouvert depuis le Stream Deck. */
  haPicker: {
    data(): Promise<HaPickerData>;
    choose(id: string | null): void;
    onRefresh(cb: () => void): Unsubscribe;
  };
  /** Module Icônes : atelier d'icônes (common/icons.ts). */
  icons: {
    state(): Promise<IconLibraryPublic>;
    saveDesigns(list: import('./icons').IconDesign[]): Promise<import('./icons').IconDesign[]>;
    removeDesigns(ids: string[]): Promise<import('./icons').IconDesign[]>;
    saveFolder(f: import('./icons').IconFolder): Promise<import('./icons').IconFolder | null>;
    removeFolder(id: string): Promise<void>;
    saveTheme(t: import('./icons').IconTheme): Promise<import('./icons').IconTheme | null>;
    removeTheme(id: string): Promise<void>;
    saveStyle(s: import('./icons').IconStyle): Promise<import('./icons').IconStyle | null>;
    removeStyle(id: string): Promise<void>;
    pushRecent(key: string): Promise<void>;
    catalog(lib: import('./icons').SymbolLib, pack?: string): Promise<import('./icons').SymbolCatalog>;
    packs(): Promise<import('./icons').StreamDeckPackInfo[]>;
    arts(refs: import('./icons').SymbolRef[]): Promise<Record<string, import('./icons').SymbolArt | null>>;
    exportFiles(files: Array<{ name: string; data: string; base64?: boolean }>): Promise<{ ok: boolean; canceled?: boolean; dir?: string; count?: number }>;
    copyImage(dataUrl: string): Promise<boolean>;
    /** Glisse des images hors du logiciel (sur une touche de Stream Deck, dans un dossier). */
    startDrag(files: Array<{ name: string; png: string }>): void;
    /** Empreinte des icônes au dernier envoi du pack Stream Deck ; vide = jamais envoyé. */
    deckPack(): Promise<string>;
    /** Prépare le pack et l'ouvre : Stream Deck l'installe. */
    installDeckPack(items: Array<{ id: string; name: string; tags: string[]; png: string }>, preview: string, signature: string): Promise<{ ok: boolean; count?: number; error?: 'absent' | 'vide' | 'echec' }>;
    /** Adresse du hub si l'agent du panel a écrit site.json (hub et jeton), sinon vide. */
    hubPret(): Promise<string>;
    /** Envoie au hub toute la liste du dossier « Hub » (PNG en base64). */
    envoyerHub(items: Array<{ id: string; name: string; png: string }>): Promise<{ ok: boolean; icones?: number; message?: string }>;
    onChanged(cb: (state: IconLibraryPublic) => void): Unsubscribe;
  };
  backup: {
    create(): Promise<{ ok: boolean; path?: string; canceled?: boolean; error?: string }>;
    restore(): Promise<{ ok: boolean; canceled?: boolean; error?: string }>;
    status(): Promise<{ automaticFolder: string; latest: string | null; retention: number }>;
  };
  /** Module Bureau : zones sur le bureau Windows (common/desktop.ts). */
  desktop: {
    getState(): Promise<import('./desktop').DesktopState>;
    notes: {
      list(): Promise<import('./desktop').SavedNote[]>;
      save(note: { id?: string; title: string; body: string }): Promise<import('./desktop').SavedNote>;
      remove(id: string): Promise<boolean>;
      onChanged(cb: () => void): Unsubscribe;
    };
    setSettings(patch: Partial<import('./desktop').DesktopSettings>): Promise<import('./desktop').DesktopState>;
    /** Crée une zone à un emplacement libre (zone-dossier : choix du dossier). */
    createZone(kind: import('./desktop').ZoneKind | import('./desktop').ZonePreset): Promise<import('./desktop').Zone | null>;
    /** Ouvre le calque pour dessiner une zone sur l'écran. */
    draw(): Promise<void>;
    /** Rangement de départ (Programmes, Dossiers, Documents, Images, À trier). */
    starter(): Promise<void>;
    /** Rangement proposé par l'IA (clé IA des Réglages), puis appliqué. */
    aiPlan(): Promise<{ ok: true; plan: import('./desktop').AiPlanZone[] } | { ok: false; error: string }>;
    aiApply(plan: import('./desktop').AiPlanZone[]): Promise<void>;
    updateZone(id: string, patch: Partial<import('./desktop').Zone>): Promise<import('./desktop').DesktopState>;
    deleteZone(id: string): Promise<void>;
    restoreZone(zone: import('./desktop').Zone): Promise<import('./desktop').DesktopState>;
    icon(path: string, size: 'small' | 'normal' | 'large'): Promise<string | null>;
    onState(cb: (state: import('./desktop').DesktopState) => void): Unsubscribe;
    onZoneDeleted(cb: (zone: import('./desktop').Zone) => void): Unsubscribe;
    /** Aperçu au-dessus des fenêtres, masquage, « Afficher le bureau ». */
    peek(): Promise<void>;
    peekStop(): void;
    toggleHide(): Promise<void>;
    showDesktop(): Promise<void>;
    shortcutStatus(): Promise<Array<{ id: string; accelerator: string; ok: boolean }>>;
    /** Pages du bureau. */
    page: {
      switch(id: string): Promise<void>;
      add(name: string): Promise<import('./desktop').DesktopPage>;
      rename(id: string, name: string): Promise<void>;
      move(id: string, dir: -1 | 1): Promise<void>;
      delete(id: string): Promise<void>;
    };
    /** Pipette : couleur prise à l'écran pour une zone (null = style par défaut). */
    pickColor(zoneId: string | null, field: 'bg' | 'titleColor' | 'iconTint' | 'color'): Promise<boolean>;
    saveStyle(name: string, style: Partial<import('./desktop').ZoneStyle>): Promise<import('./desktop').SavedStyle>;
    /** Dispositions : écrans, instantanés, sauvegardes, fichier. */
    layout: {
      swapScreens(): Promise<void>;
      list(): Promise<Array<{ id: string; name: string; at: number; type: 'manual' | 'daily'; zones: number }>>;
      save(name: string): Promise<{ id: string; name: string; at: number; type: 'manual' | 'daily'; zones: number }>;
      rename(id: string, name: string): Promise<void>;
      delete(id: string): Promise<void>;
      restore(id: string): Promise<boolean>;
      undo(): Promise<boolean>;
      exportFile(withRules: boolean): Promise<string | null>;
      importFile(): Promise<'ok' | 'cancel' | 'invalid'>;
    };
    pickFolder(): Promise<string | null>;
    dropToZone(zoneId: string, paths: string[], copy: boolean): Promise<boolean>;
    /** Règles de rangement et journal. */
    rules: {
      get(): Promise<{ rules: import('./desktop').Rule[]; log: import('./desktop').RuleLogEntry[] }>;
      set(rules: import('./desktop').Rule[]): Promise<import('./desktop').Rule[]>;
      preview(rule: import('./desktop').Rule): Promise<{ count: number; names: string[] }>;
      apply(id: string): Promise<number>;
      applyAll(): Promise<number>;
      undo(logId: string): Promise<boolean>;
      clearLog(): Promise<void>;
      onChange(cb: (data: { rules: import('./desktop').Rule[]; log: import('./desktop').RuleLogEntry[] }) => void): Unsubscribe;
    };
    /** Fenêtre d'une zone. */
    zone: {
      hello(): Promise<import('./desktop').ZoneWindowMsg | null>;
      onUpdate(cb: (msg: import('./desktop').ZoneWindowMsg) => void): Unsubscribe;
      onEdit(cb: (msg: { type: 'title' | 'item' | 'tab'; path?: string; id?: string }) => void): Unsubscribe;
      onFade(cb: (hidden: boolean) => void): Unsubscribe;
      onMergeHint(cb: (on: boolean) => void): Unsubscribe;
      expand(on: boolean): void;
      roll(): void;
      activity(): void;
      tab(id: string): void;
      tabMenu(id: string): void;
      bounds(rect: import('./desktop').Rect, final: boolean, mode: 'move' | 'resize'): void;
      open(path: string): Promise<void>;
      up(): Promise<void>;
      home(): Promise<void>;
      drop(paths: string[], copy: boolean, before?: string, tabId?: string): Promise<void>;
      rename(title: string, tabId?: string): Promise<void>;
      renameItem(path: string, name: string): Promise<boolean>;
      startDrag(paths: string[]): void;
      menu(target: { path?: string } | null): void;
      /** Zone « Notes » : enregistre le texte de la note `id` (l'onglet affiché a pu changer entre-temps). */
      note(id: string, text: string): void;
    };
    /** Calque de dessin. */
    drawDone(payload: { displayId: string; rect: import('./desktop').Rect; kind: import('./desktop').ZoneKind | import('./desktop').ZonePreset }): void;
    drawCancel(): void;
  };
  settings: {
    get(): Promise<AppSettings>;
    set(patch: Partial<AppSettings>): Promise<AppSettings>;
    chooseFolder(): Promise<string | null>;
    onChanged(cb: (settings: AppSettings) => void): Unsubscribe;
  };
  /** Réglages → Notifications. */
  notifications: {
    /** Affiche une notification d'exemple (même si elles sont coupées). */
    test(): Promise<void>;
  };
  capture: {
    take(type: CaptureType, opts?: CaptureTakeOptions): Promise<void>;
    onDone(cb: (capture: Capture) => void): Unsubscribe;
  };
  library: {
    list(query: LibraryQuery): Promise<CaptureListItem[]>;
    update(action: LibraryAction): Promise<void>;
    onChanged(cb: () => void): Unsubscribe;
    /** Drag natif : fichiers réels, déposables sur un dossier interne ou une autre app. */
    startDrag(ids: string[]): void;
    /** Retrouve les ids de captures depuis des chemins déposés. */
    dropPaths(paths: string[]): Promise<string[]>;
  };
  folders: {
    list(): Promise<Folder[]>;
    create(name: string, parentId: string | null, color: string | null): Promise<Folder>;
    update(id: string, patch: { name?: string; color?: string | null }): Promise<void>;
    remove(id: string): Promise<void>;
  };
  tags: {
    list(): Promise<Tag[]>;
    create(name: string, color: string | null): Promise<Tag>;
    update(id: string, patch: { name?: string; color?: string | null }): Promise<void>;
    remove(id: string): Promise<void>;
  };
  files: {
    /** Chemins réels de fichiers déposés (webUtils.getPathForFile). */
    pathsFor(files: File[]): string[];
  };
  shortcuts: {
    set(id: string, accelerator: string): Promise<ShortcutStatus | null>;
    status(): Promise<ShortcutStatus[]>;
  };
  system: {
    displays(): Promise<DisplayInfo[]>;
    version(): Promise<string>;
    copyText(text: string): Promise<void>;
  };
  colorpicker: {
    start(): Promise<void>;
    cancel(): void;
    shot(displayId: string): Promise<ColorShot | null>;
    pick(payload: {
      r: number;
      g: number;
      b: number;
      hex: string;
      formatted: string;
    }): void;
    /** Maj + clic : garde la couleur et laisse la pipette ouverte. */
    keep(payload: { r: number; g: number; b: number; hex: string; formatted: string }): void;
    /** Retire la dernière couleur gardée. */
    unkeep(): void;
    /** La souris est sur cet écran : il reçoit les touches. */
    hover(): void;
    onKept(cb: (hexes: string[]) => void): Unsubscribe;
    history(): Promise<
      Array<{ r: number; g: number; b: number; hex: string; formatted: string; pickedAt: string }>
    >;
    clearHistory(): Promise<void>;
    /** « Mes couleurs » : couleurs nommées, rangées en dossiers. */
    library(): Promise<ColorLibrary>;
    saveColor(c: SavedColor): Promise<SavedColor | null>;
    removeColor(id: string): Promise<void>;
    saveFolder(f: ColorFolder): Promise<ColorFolder | null>;
    removeFolder(id: string): Promise<void>;
    /** Range une liste de couleurs dans un nouveau dossier de « Mes couleurs ». */
    savePalette(name: string, hexes: string[]): Promise<ColorFolder | null>;
    /** Image réduite d'une capture ('latest' = la dernière), pour en tirer une palette. */
    captureImage(id: string): Promise<{ name: string; dataUrl: string } | null>;
    getFormat(): Promise<'hex' | 'rgb' | 'hsl'>;
    setFormat(format: 'hex' | 'rgb' | 'hsl'): Promise<void>;
    onHistoryChanged(cb: () => void): Unsubscribe;
  };
  ocr: {
    /** lang absent = langue des Réglages. */
    extract(
      captureId: string,
      lang?: import('./types').OcrLang
    ): Promise<{ ok: true; text: string } | { ok: false; error: string }>;
  };
  /** Traduction IA d'une capture (la clé API ne quitte jamais le process main). */
  ai: {
    requests(provider?: import('./types').AiProviderId): Promise<import('./types').AiRequestEntry[]>;
    clearRequests(): Promise<void>;
    onRequestsChanged(cb: () => void): Unsubscribe;
    getConfig(): Promise<import('./types').AiConfig>;
    /** '' efface la clé ; refusé si le chiffrement du système est indisponible. */
    setKey(provider: import('./types').AiProviderId, key: string): Promise<import('./types').AiSimpleResult>;
    /** Petit appel avec la clé enregistrée du fournisseur. */
    testKey(provider: import('./types').AiProviderId): Promise<import('./types').AiSimpleResult>;
    /** Modèles proposés par le fournisseur pour la clé enregistrée ([] si inconnu). */
    listModels(provider: import('./types').AiProviderId): Promise<string[]>;
    /** Traduction déjà enregistrée pour cette capture (null s'il n'y en a pas). */
    getSaved(captureId: string): Promise<import('./types').AiSavedTranslation | null>;
    /** Enregistre les textes corrigés à la main dans la traduction de la capture. */
    saveEdit(captureId: string, original: string, translated: string): Promise<void>;
    /** Fournisseur et modèle des Réglages ; targetLang absent = langue des Réglages. */
    translate(captureId: string, targetLang?: string): Promise<import('./types').AiTranslateResult>;
    /** Suivi local des dépenses : résumé du mois, total et dernières traductions. */
    getUsage(provider?: import('./types').AiProviderId): Promise<import('./types').AiUsageSummary>;
    /** Remet le compteur à zéro (provider absent = tous les fournisseurs). */
    resetUsage(provider?: import('./types').AiProviderId): Promise<void>;
  };
  /** Fonds d'écran animés (module wallpaper). */
  fonds: {
    get(): Promise<{ reglages: import('./wallpaper').FondsReglages; etat: import('./wallpaper').FondsEtat }>;
    set(reglages: import('./wallpaper').FondsReglages): Promise<import('./wallpaper').FondsReglages>;
    /** Couleurs principales du fond d'écran actuel de Windows. */
    couleursWindows(): Promise<string[]>;
    /** Couleurs principales d'une image choisie (null : annulé). */
    couleursImage(): Promise<string[] | null>;
    onEtat(cb: (etat: import('./wallpaper').FondsEtat) => void): Unsubscribe;
    onReglages(cb: (reglages: import('./wallpaper').FondsReglages) => void): Unsubscribe;
    /* fenêtre d'un écran */
    pret(ecranId: string): void;
    onRendu(cb: (rendu: import('./wallpaper').FondRendu) => void): Unsubscribe;
  };
  autoclicker: {
    getStore(): Promise<AutoclickStore>;
    getState(): Promise<AutoclickState>;
    createProfile(): Promise<{ store: AutoclickStore; createdId: string }>;
    updateProfile(id: string, patch: Partial<AutoclickProfile>): Promise<AutoclickStore>;
    duplicateProfile(
      id: string
    ): Promise<{ store: AutoclickStore; createdId: string | null }>;
    deleteProfile(id: string): Promise<AutoclickStore>;
    setSelected(id: string): Promise<AutoclickStore>;
    setShortcut(shortcut: string): Promise<AutoclickStore>;
    /** Position actuelle du curseur (pixels réels), pour enregistrer un endroit. */
    cursorPos(): Promise<AutoclickPoint | null>;
    start(id: string): Promise<void>;
    stop(): Promise<void>;
    toggle(id: string): Promise<void>;
    /** Enregistre les clics et les touches dans le profil ; false = impossible ici. */
    record(id: string): Promise<boolean>;
    /** Termine l'enregistrement et garde les gestes. */
    stopRecord(): Promise<void>;
    onState(cb: (state: AutoclickState) => void): Unsubscribe;
    onStore(cb: (store: AutoclickStore) => void): Unsubscribe;
  };
  clips: {
    /** pinnedOnly : seulement les épinglés, avec leurs miniatures (widget du bureau). */
    list(opts?: { pinnedOnly?: boolean }): Promise<import('./types').ClipItem[]>;
    /** Miniature (data URL) d'une image du presse-papiers. */
    thumb(id: string): Promise<string | null>;
    /** Texte entier d'un clip texte. */
    text(id: string): Promise<string | null>;
    /** Ids des longs textes dont la partie hors liste contient la recherche. */
    searchLong(query: string): Promise<string[]>;
    copy(id: string): Promise<void>;
    pin(id: string, pinned: boolean): Promise<void>;
    /** Dossier + tags — taxonomie PROPRE au presse-papiers (clip_folders/clip_tags). */
    organize(
      id: string,
      patch: { folderId?: string | null; tagIds?: string[] }
    ): Promise<void>;
    folders: {
      list(): Promise<Folder[]>;
      create(name: string, parentId: string | null, color: string | null): Promise<Folder>;
      update(id: string, patch: { name?: string; color?: string | null }): Promise<void>;
      remove(id: string): Promise<void>;
    };
    tags: {
      list(): Promise<Tag[]>;
      create(name: string, color: string | null): Promise<Tag>;
      update(id: string, patch: { name?: string; color?: string | null }): Promise<void>;
      remove(id: string): Promise<void>;
    };
    remove(id: string): Promise<void>;
    clearUnpinned(): Promise<void>;
    /** Envoi explicite d'un élément au serveur (local-first, docs/00 §6). */
    send(id: string): Promise<{ ok: boolean; error?: string }>;
    /** Force une récupération des clips du serveur (iPhone/iPad). */
    syncNow(): Promise<number>;
    /** Ouvre le sélecteur de fichiers OS et ajoute les fichiers choisis (PDF, docs, zip…). */
    importFiles(): Promise<void>;
    /** Ajoute des fichiers depuis leurs chemins réels (glisser-déposer). */
    addPaths(paths: string[]): Promise<void>;
    /** Ouvre le fichier d'un clip (kind='file'/'image' importé) avec l'app par défaut. */
    open(id: string): Promise<void>;
    /** Révèle le fichier d'un clip dans l'explorateur. */
    reveal(id: string): Promise<void>;
    getSettings(): Promise<import('./types').ClipsSettings>;
    setSettings(
      patch: Partial<import('./types').ClipsSettings>
    ): Promise<import('./types').ClipsSettings>;
    onChanged(cb: () => void): Unsubscribe;
  };
  host: {
    onNavigate(cb: (nav: NavigateMsg) => void): Unsubscribe;
  };
  overlay: {
    /** Calque plein écran (zone, pipette) : l'écran figé est dessiné, on peut l'afficher. */
    painted(): void;
  };
  region: {
    shot(displayId: string): Promise<RegionShot | null>;
    select(displayId: string, rect: RegionRect): void;
    cancel(): void;
  };
  picker: {
    list(): Promise<PickerItem[]>;
    pick(sourceId: string): void;
    cancel(): void;
  };
  quickbar: {
    action(captureId: string, action: QuickbarAction): Promise<void>;
    hover(hovering: boolean): void;
  };
  /** Fenêtre d'une capture épinglée (pin.ts). */
  pin: {
    image(): Promise<import('./types').PinImage | null>;
    move(dx: number, dy: number): void;
    /** steps > 0 agrandit ; (fx, fy) : point fixe dans la fenêtre, de 0 à 1. */
    zoom(steps: number, fx: number, fy: number): void;
    opacity(steps: number): void;
    menu(): void;
    close(): void;
    /** Épingle en direct : état de la fenêtre filmée (null : pas de fenêtre suivie). */
    liveState(): Promise<import('./types').PinLiveState | null>;
    onLiveState(cb: (state: import('./types').PinLiveState) => void): () => void;
    /** Range la fenêtre filmée au bord de l'écran, ou la remet à sa place. */
    park(): void;
  };
  /** Enregistrement d'une zone (record.ts) : fenêtre cachée et petite barre. */
  record: {
    config(): Promise<import('./types').RecordConfig | null>;
    /** Démarré ; `missing` : ce qui n'a pas pu être ajouté (micro absent…). */
    started(missing: import('./types').RecordMissing[]): void;
    /** Barre : son et clics choisis avant de commencer. */
    options(options: import('./types').RecordOptions): void;
    begin(): void;
    /** Fenêtre cachée : un clic de souris, en points depuis le coin de la zone. */
    onClick(cb: (click: { x: number; y: number; button: 'left' | 'right' | 'middle' }) => void): Unsubscribe;
    chunk(data: Uint8Array): void;
    done(ext: string): void;
    failed(message: string): void;
    state(): Promise<import('./types').RecordState | null>;
    onState(cb: (state: import('./types').RecordState | null) => void): Unsubscribe;
    stop(): void;
    cancel(): void;
    /** Fenêtre cachée : la barre a demandé l'arrêt. */
    onStop(cb: () => void): Unsubscribe;
  };
  /** Barre pendant la capture d'une page qui défile (screenshot/scroll-overlay.ts). */
  scroll: {
    state(): Promise<import('./types').ScrollState | null>;
    onState(cb: (state: import('./types').ScrollState) => void): Unsubscribe;
    stop(): void;
  };
  /** Mes enregistrements et leur montage (screenshot/montage.ts). */
  montage: {
    list(): Promise<import('./montage').Recording[]>;
    /** Prépare un enregistrement (au premier usage, FFmpeg est téléchargé). */
    open(name: string): Promise<import('./montage').MontageSource>;
    /** Nom du nouveau fichier, dans le dossier « Enregistrements ». */
    export(request: import('./montage').MontageExport): Promise<string>;
    close(): void;
    act(name: string, action: 'open' | 'reveal' | 'trash'): Promise<void>;
    onProgress(cb: (progress: import('./montage').MontageProgress) => void): Unsubscribe;
  };
  remote: {
    getConfig(): Promise<import('./types').RemoteConfig>;
    /** token : undefined = inchangé · '' = effacé · sinon remplacé. */
    setConfig(url: string, token?: string): Promise<import('./types').RemoteConfig>;
    test(): Promise<import('./types').RemoteTestResult>;
    onConfigChanged(
      cb: (config: import('./types').RemoteConfig) => void
    ): Unsubscribe;
  };
  /** « Mes sites » : les sites de la Passerelle dans la fenêtre (main/passerelle/sites.ts). */
  sites: {
    etat(): Promise<{ etat: import('./passerelle').EtatSites; logos: Record<number, string> }>;
    onEtat(cb: (etat: import('./passerelle').EtatSites) => void): Unsubscribe;
    /** Ouvre un site, et une de ses pages (chemin du site). */
    ouvrir(id: number, chemin?: string): void;
    /** Depuis une zone du bureau : montre la fenêtre de MultiOutils sur ce site. */
    ouvrirFenetre(id: number): void;
    /** Revient aux outils (les sites restent chargés). */
    quitter(): void;
    /** Place d'un site affiché, en px CSS (null : il n'est plus affiché). */
    zone(id: number, rect: { x: number; y: number; width: number; height: number } | null): void;
    /** Une feuille passe au-dessus : les vues se cachent ; rend leur dernière image (par site). */
    couvrir(oui: boolean): Promise<Record<number, string>>;
    /** Ouvre un site à côté du site affiché (deux sites côte à côte). */
    ouvrirACote(id: number, chemin?: string): void;
    /** Ferme un des deux côtés ; l'autre reprend toute la place. */
    fermerCote(id: number): void;
    /** Échange les deux côtés. */
    echanger(): void;
    /** Changement de page : image de la page précédente (null : la nouvelle est là). */
    onTransition(cb: (t: import('./passerelle').TransitionSite) => void): Unsubscribe;
    recharger(id?: number): void;
    /** Survol d'une page du site ouvert : elle est préchargée pour s'ouvrir plus vite. */
    precharger(id: number, chemin: string): void;
    retour(): void;
    chercher(texte: string): void;
    rafraichir(): Promise<void>;
    deconnecter(): Promise<void>;
    /** Ctrl K ou Ctrl , tapés dans un site. */
    onTouche(cb: (touche: 'ctrl+k' | 'ctrl+,') => void): Unsubscribe;
  };
  /** Le logiciel dans le panel de la Passerelle (agent, journal d'erreurs). */
  panel: {
    etat(): Promise<import('./passerelle').EtatPanel>;
    onChange(cb: () => void): Unsubscribe;
    erreur(e: { message: string; detail?: string; chemin?: string }): void;
  };
  /** Empêcher la mise en veille du PC. */
  awake: {
    get(): Promise<import('./types').AwakeState>;
    set(mode: import('./types').AwakeMode): Promise<import('./types').AwakeState>;
    onChanged(cb: (state: import('./types').AwakeState) => void): Unsubscribe;
  };
  /** Casque et souris Logitech lus dans G HUB. */
  batteries: {
    get(): Promise<import('@multioutils/shared/src/ghub').GhubSnapshot>;
    refresh(): Promise<import('@multioutils/shared/src/ghub').GhubSnapshot>;
    onChanged(cb: (snap: import('@multioutils/shared/src/ghub').GhubSnapshot) => void): Unsubscribe;
  };
  update: {
    check(): Promise<import('./types').UpdateStatus>;
    download(): Promise<void>;
    install(): Promise<void>;
    status(): Promise<import('./types').UpdateStatus>;
    onStatus(cb: (status: import('./types').UpdateStatus) => void): Unsubscribe;
  };
  streamdeck: {
    info(): Promise<import('./types').StreamDeckPluginInfo>;
    /** Ouvre le paquet .streamDeckPlugin : Stream Deck installe / remplace le plugin. */
    install(): Promise<import('./types').StreamDeckInstallResult>;
  };
  editor: {
    /** Annotations (JSON) + éventuel écrasement du fichier aplati. */
    save(payload: {
      id: string;
      annotations: string | null;
      dataUrl?: string;
    }): Promise<boolean>;
    /** « Enregistrer sous… » / « Exporter » (PNG/JPG/WebP). */
    exportAs(payload: {
      id: string;
      dataUrl: string;
      ext: 'png' | 'jpg' | 'webp';
    }): Promise<boolean>;
    copy(dataUrl: string): Promise<void>;
  };
  /** Module « Lanceur » (recréation de Flow Launcher, docs/07-lanceur.md). */
  launcher: {
    getState(): Promise<import('./launcher').LauncherState>;
    /** Les résultats arrivent par onResults (au fil des fournisseurs). */
    query(text: string, queryId: number): Promise<void>;
    execute(
      resultId: string,
      mode: import('./launcher').LauncherExecMode,
      query: string
    ): Promise<import('./launcher').LauncherOutcome>;
    actions(resultId: string): Promise<import('./launcher').LauncherAction[]>;
    runAction(
      resultId: string,
      actionId: string,
      query: string
    ): Promise<import('./launcher').LauncherOutcome>;
    /** Icône système d'un fichier (data URL) ou null. */
    icon(path: string): Promise<string | null>;
    hide(): void;
    resize(height: number): void;
    open(): Promise<void>;
    getSettings(): Promise<LauncherSettingsInfo>;
    setSettings(patch: import('./launcher').LauncherSettingsPatch): Promise<LauncherSettingsInfo>;
    resetSettings(): Promise<LauncherSettingsInfo>;
    reindex(): Promise<import('./launcher').LauncherStats>;
    clearHistory(): Promise<void>;
    clearUsage(): Promise<void>;
    /** Home Assistant : jeton chiffré côté main (jamais relu par le renderer). */
    haStatus(): Promise<{ hasToken: boolean }>;
    haSetToken(token: string): Promise<{ hasToken: boolean }>;
    haTest(): Promise<{ ok: true; count: number } | { ok: false; error: string }>;
    /** Spotify : connexion OAuth par le navigateur, jeton chiffré côté main. */
    spotifyStatus(): Promise<{ connected: boolean; user?: string; playlists?: boolean }>;
    spotifyConnect(): Promise<{ ok: true; user: string } | { ok: false; error: string }>;
    spotifyDisconnect(): Promise<{ connected: boolean }>;
    onResults(cb: (msg: import('./launcher').LauncherResultsMsg) => void): Unsubscribe;
    onShown(cb: () => void): Unsubscribe;
    onHidden(cb: () => void): Unsubscribe;
    onState(cb: (state: import('./launcher').LauncherState) => void): Unsubscribe;
  };
  /** Liaison PC ↔ Home Assistant (pop-ups, mini tableau de bord, capteurs). */
  ha: {
    control(entityId: string, action: import('./desktop').HaWidgetAction, value?: number): Promise<{ ok: boolean }>;
    /** Entités pilotables et capteurs (zones Home Assistant du bureau) ; `ids` : celles-là seulement. */
    entities(ids?: string[]): Promise<{ ok: true; list: import('./desktop').HaEntity[] } | { ok: false; error: string }>;
    toggle(entityId: string): Promise<boolean>;
    series(entityId: string, hours: 24 | 168): Promise<{ ok: true; points: Array<{ at: number; value: number }> } | { ok: false; error: string }>;
    status(): Promise<import('./launcher').HaLinkStatus>;
    onStatus(cb: (status: import('./launcher').HaLinkStatus) => void): Unsubscribe;
    /** Oublie l'enregistrement et se réenregistre (si la liaison est active). */
    forget(): Promise<import('./launcher').HaLinkStatus>;
    reconnect(): Promise<import('./launcher').HaLinkStatus>;
    history(): Promise<import('./launcher').HaNotification[]>;
    onHistory(cb: (list: import('./launcher').HaNotification[]) => void): Unsubscribe;
    clearHistory(): Promise<void>;
    testToast(): Promise<void>;
    openDashboard(path?: string): Promise<void>;
    /** Sons intégrés et fichiers du dossier des sons. */
    sounds(): Promise<import('./launcher').HaSoundList>;
    openSoundsFolder(): Promise<string>;
    soundPreview(name: string): Promise<{ soundName?: string; soundSrc?: string; volume: number } | null>;
    /* fenêtre des pop-ups */
    toasts(): Promise<import('./launcher').HaToastMsg | null>;
    onToasts(cb: (msg: import('./launcher').HaToastMsg) => void): Unsubscribe;
    toastResize(height: number): void;
    toastDismiss(id: string): void;
    toastOpen(id: string): void;
    toastAction(id: string, action: string): void;
    /* barre de la mini fenêtre */
    dash: {
      reload(): void;
      back(): void;
      home(): void;
      external(): void;
      hide(): void;
      pin(): Promise<boolean>;
      onTitle(cb: (title: string) => void): Unsubscribe;
      onError(cb: (error: string | null) => void): Unsubscribe;
    };
  };
}

export interface LauncherSettingsInfo {
  settings: import('./launcher').LauncherSettings;
  shortcutOk: boolean;
  /** Raccourci de la mini fenêtre Home Assistant enregistré (ou vide). */
  haShortcutOk?: boolean;
  stats: import('./launcher').LauncherStats;
}
