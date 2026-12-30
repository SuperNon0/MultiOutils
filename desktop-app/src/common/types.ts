/**
 * Types communs aux trois cibles de l'app (main / preload / renderer).
 * Les types partagés app ↔ serveur restent dans @multioutils/shared.
 */
import type { Capture, Folder, Tag } from '@multioutils/shared';
import type { NotifSettings } from './notifications';

export type Language = 'fr' | 'en';

export type ShortcutId =
  | 'fullscreen'
  | 'region'
  | 'window'
  | 'delayed'
  | 'lastRegion'
  | 'scrolling'
  | 'record'
  | 'pin'
  | 'livePin'
  | 'text';

/**
 * Raccourcis par défaut (docs/00 §1.2). Les outils ajoutés en 0.24 n'en ont
 * pas : un raccourci global prendrait la combinaison aux autres logiciels.
 */
export const DEFAULT_SHORTCUTS: Record<ShortcutId, string> = {
  fullscreen: 'PrintScreen',
  region: 'CommandOrControl+Shift+S',
  window: 'CommandOrControl+Shift+W',
  delayed: 'CommandOrControl+Shift+D',
  lastRegion: '',
  scrolling: '',
  record: '',
  pin: '',
  livePin: '',
  text: ''
};

/** Empêcher la mise en veille : coupé, une heure, ou jusqu'à l'arrêt. */
export type AwakeMode = 'off' | 'hour' | 'on';
export interface AwakeState {
  active: boolean;
  /** Fin prévue (ms) ; null = jusqu'à l'arrêt, ou coupé. */
  until: number | null;
}

/** Format d'un enregistrement de zone. */
export type RecordFormat = 'gif' | 'video';

/** Ce qu'on ajoute à un enregistrement de zone (le son : vidéo seulement). */
export interface RecordOptions {
  /** Le son du PC. */
  system: boolean;
  /** La voix, par le micro par défaut de Windows. */
  mic: boolean;
  /** Un cercle à chaque clic de souris. */
  clicks: boolean;
}

/** Dernière zone capturée (coordonnées de l'écran, en points, pas en pixels). */
export interface LastRegion {
  displayId: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Couleurs d'accent d'Encre (interface commune du hub). Depuis Encre 1.4 la
 * menthe (un vert) est remplacée par le rose : une ancienne « menthe » devient
 * « rose ».
 */
export type AppearanceAccent = 'or' | 'ambre' | 'corail' | 'rose' | 'lavande';
/** Thème : automatique (suit le système), sombre ou clair forcé. */
export type AppearanceTheme = 'auto' | 'sombre' | 'clair';
export type AppearanceTaille = 'normale' | 'grande' | 'plus-grande' | 'tres-grande';

/**
 * Apparence de Noë, la même que sur tous les sites : elle vient du hub
 * (site.json de l'agent) et y retourne quand elle change ici.
 */
export interface AppearanceSettings {
  accent: AppearanceAccent;
  theme: AppearanceTheme;
  taille: AppearanceTaille;
  contraste: 'normal' | 'renforce';
  mouvement: 'normal' | 'reduit';
  /** Moment du choix (ms) : le plus récent gagne entre le hub et le logiciel. */
  t: number;
}

export const APPEARANCE_ACCENTS: AppearanceAccent[] = ['or', 'ambre', 'corail', 'rose', 'lavande'];
export const APPEARANCE_THEMES: AppearanceTheme[] = ['auto', 'clair', 'sombre'];
export const APPEARANCE_TAILLES: AppearanceTaille[] = ['normale', 'grande', 'plus-grande', 'tres-grande'];
export const DEFAULT_APPEARANCE: AppearanceSettings = {
  accent: 'lavande',
  theme: 'auto',
  taille: 'normale',
  contraste: 'normal',
  mouvement: 'normal',
  t: 0
};

export interface AppSettings {
  language: Language;
  /** Ancien réglage (sombre seul) : remplacé par `appearance`, gardé pour la migration. */
  theme: 'dark';
  /** Apparence « encre » : couleur d'accent + thème. */
  appearance: AppearanceSettings;
  autostart: boolean;
  startMinimized: boolean;
  closeToTray: boolean;
  clipboardAuto: boolean;
  openEditorAfterCapture: boolean;
  /** Pas encore supporté par desktopCapturer — exposé mais grisé (docs/06). */
  includeCursor: boolean;
  defaultFormat: 'png' | 'jpg';
  jpgQuality: number;
  storageDir: string;
  filenameTemplate: string;
  /** Masquer les fenêtres MultiOutils avant une capture. */
  hideAppDuringCapture: boolean;
  captureAllScreens: boolean;
  delayedSeconds: number;
  /** Enregistrement d'une zone : GIF ou vidéo. */
  recordFormat: RecordFormat;
  /** Derniers choix de son et de clics pour un enregistrement. */
  recordOptions: RecordOptions;
  /** Montrer ces choix avant chaque enregistrement (sinon il part tout de suite). */
  recordAsk: boolean;
  /** Dernière zone capturée, refaite par « Refaire la dernière zone ». */
  lastRegion: LastRegion | null;
  /** Compteur pour la variable {counter} du modèle de nom. */
  counter: number;
  /** Vidage auto de la corbeille après N jours (0 = jamais, docs/03 §7). */
  trashRetentionDays: number;
  firstRunDone: boolean;
  /** Dernière version dont l'utilisateur a vu « Quoi de neuf » ('' = inconnue). */
  lastSeenVersion: string;
  shortcuts: Record<ShortcutId, string>;
  /** Langue de l'OCR (« Extraire le texte » d'une capture, Tesseract). */
  ocrLang: OcrLang;
  /** Traduction IA : fournisseur choisi. */
  aiProvider: AiProviderId;
  /** Traduction IA : modèle retenu POUR CHAQUE fournisseur. */
  aiModels: Record<AiProviderId, string>;
  /** Traduction IA : langue cible (nom en clair, ex. « Français »). */
  aiTargetLang: string;
  /** Traduction IA : prix saisis à la main (USD par million de jetons), par modèle. */
  aiPrices: Record<string, AiPrice>;
  /** Traduction IA : clé Gemini sur l'offre gratuite d'AI Studio (coût 0). */
  aiGeminiFreeTier: boolean;
  /** Notifications (pop-ups) : emplacement, son, familles activées. */
  notifications: NotifSettings;
  /** Mes sites : sites cachés de la barre et ordre choisi. */
  mesSites: { masques: number[]; ordre: number[] };
}

// ── Extraire le texte / Traduction IA ─────────────────────────────────────

export type OcrLang = 'fra' | 'eng' | 'fra+eng';
export const OCR_LANGS: OcrLang[] = ['fra', 'eng', 'fra+eng'];

export type AiProviderId = 'anthropic' | 'openai' | 'gemini' | 'hub';
export const AI_PROVIDERS: AiProviderId[] = ['hub', 'anthropic', 'openai', 'gemini'];
/** Fournisseurs appelés avec une clé rangée dans le logiciel (pas « Par le hub »). */
export const AI_KEY_PROVIDERS: AiProviderId[] = ['anthropic', 'openai', 'gemini'];

/** Description d'un fournisseur, telle que l'affiche Réglages → Traduction IA. */
export interface AiProviderInfo {
  id: AiProviderId;
  label: string;
  /** Modèles proposés (id + clé i18n facultative d'un mot d'explication). */
  models: Array<{ id: string; hint?: string }>;
  defaultModel: string;
  /** true : liste fermée (sélecteur) ; false : champ libre + suggestions. */
  fixedModels: boolean;
  /** Page où créer une clé API. */
  keyUrl: string;
  /** Page du fournisseur où voir le solde et la facturation. */
  billingUrl: string;
}

export interface AiConfig {
  providers: AiProviderInfo[];
  /** Une clé est-elle enregistrée pour ce fournisseur ? (jamais la clé elle-même) */
  hasKey: Record<AiProviderId, boolean>;
  /** safeStorage disponible (sinon on refuse d'enregistrer une clé). */
  encryptionAvailable: boolean;
  /** Adresse du hub quand l'agent a relié le logiciel (site.json), sinon ''. Jamais le jeton. */
  hubUrl: string;
}

export type AiErrorCode =
  | 'noKey'
  | 'invalidKey'
  | 'rateLimit'
  | 'network'
  | 'server'
  | 'refusal'
  | 'truncated'
  | 'badResponse'
  | 'image'
  | 'notFound'
  | 'encryptionUnavailable'
  | 'api'
  /** « Par le hub » : le logiciel n'est pas relié au hub (pas de site.json). */
  | 'noHub'
  /** « Par le hub » : jeton refusé (401). */
  | 'hubToken'
  /** « Par le hub » : hub injoignable. */
  | 'hubOffline'
  /** « Par le hub » : refus du hub, son message est montré tel quel. */
  | 'hub';

export interface AiTranslation {
  sourceLanguage: string;
  original: string;
  translated: string;
  /** Modèle qui a répondu (peut différer du modèle demandé : repli serveur). */
  model: string;
  /** Jetons facturés pour cette réponse (absent si le fournisseur ne les donne pas). */
  usage?: AiUsage;
}

/** Jetons consommés par une réponse (la réflexion est comptée en sortie). */
export interface AiUsage {
  inputTokens: number;
  outputTokens: number;
}

/** Prix d'un modèle, en USD par million de jetons. */
export interface AiPrice {
  input: number;
  output: number;
}

export type AiRequestOperation = 'translation' | 'desktop' | 'text' | 'keyTest' | 'models';
export interface AiRequestEntry {
  id: number;
  provider: AiProviderId;
  operation: AiRequestOperation;
  model: string;
  status: 'running' | 'success' | 'error' | 'interrupted';
  createdAt: string;
  durationMs: number | null;
  inputTokens: number | null;
  outputTokens: number | null;
  costUsd: number | null;
  error: AiErrorCode | null;
}

/** Une traduction comptée dans le suivi des dépenses. */
export interface AiUsageEntry {
  id: number;
  provider: AiProviderId;
  model: string;
  inputTokens: number;
  outputTokens: number;
  /** Coût estimé en USD (null : prix du modèle inconnu). */
  costUsd: number | null;
  createdAt: string;
}

export interface AiUsageTotals {
  count: number;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  /** Traductions sans prix connu (non comptées dans costUsd). */
  unpriced: number;
}

/** Suivi local des dépenses (aucune API ne donne le solde avec une simple clé). */
export interface AiUsageSummary {
  month: AiUsageTotals;
  total: AiUsageTotals;
  /** Date de la première traduction comptée (null si aucune). */
  since: string | null;
  /** Les dernières traductions, de la plus récente à la plus ancienne. */
  recent: AiUsageEntry[];
}

/** Traduction enregistrée avec une capture (« Revoir la traduction »). */
export interface AiSavedTranslation extends AiTranslation {
  targetLang: string;
  createdAt: string;
}

export type AiTranslateResult =
  | ({ ok: true; costUsd?: number | null } & AiTranslation)
  | { ok: false; error: AiErrorCode; message?: string };

export type AiSimpleResult = { ok: true } | { ok: false; error: AiErrorCode; message?: string };

export interface DisplayInfo {
  id: number;
  index: number;
  /** Dimensions physiques (px réels, DPI inclus). */
  width: number;
  height: number;
  primary: boolean;
}

export interface CaptureTakeOptions {
  displayId?: number;
  /** Enregistrement : format voulu (sinon celui des réglages). */
  format?: RecordFormat;
}

export type LibraryView = 'library' | 'trash';
export type SortKey = 'date' | 'name' | 'size';

/** Requête de la bibliothèque : filtres orthogonaux et combinables (docs/03 §5). */
export interface LibraryQuery {
  view: LibraryView;
  sort: SortKey;
  search?: string;
  folderId?: string;
  favorites?: boolean;
  /** Dossier intelligent « Non triées » (aucun dossier). */
  unsorted?: boolean;
  /** Dossier intelligent « Récemment envoyées au serveur ». */
  sent?: boolean;
  /** Filtre de date : créées après cet instant (ISO). */
  dateFrom?: string;
  /** Toutes les étiquettes exigées (ET logique). */
  tagIds?: string[];
}

/** Capture + ses étiquettes, telle que rendue par library:list. */
export interface CaptureListItem extends Capture {
  tags: Tag[];
}

export type LibraryAction =
  | { action: 'rename'; id: string; name: string }
  | { action: 'trash'; ids: string[] }
  | { action: 'restore'; ids: string[] }
  | { action: 'destroy'; ids: string[] }
  | { action: 'emptyTrash' }
  | { action: 'copy'; id: string }
  | { action: 'saveAs'; id: string }
  | { action: 'reveal'; id: string }
  | { action: 'pin'; id: string }
  | { action: 'setFolder'; ids: string[]; folderId: string | null }
  | { action: 'favorite'; ids: string[]; value: boolean }
  | { action: 'addTag'; ids: string[]; tagId: string }
  | { action: 'removeTag'; ids: string[]; tagId: string }
  | { action: 'export'; ids: string[] }
  | { action: 'send'; ids: string[] };

export type { Folder, Tag };

export type QuickbarAction = 'edit' | 'copy' | 'saveAs' | 'send' | 'delete' | 'translate' | 'pin';

/** Ce que deviendra la zone tracée. */
export type RegionPurpose = 'capture' | 'scroll' | 'record' | 'pin' | 'livePin' | 'text';

export interface RegionShot {
  dataUrl: string;
  purpose: RegionPurpose;
  /** Ratio px physiques / px CSS de l'overlay (mise à l'échelle DPI). */
  scale: number;
  width: number;
  height: number;
}

/** Écran figé de la pipette : les points bruts (bleu, vert, rouge, alpha), sans
 *  passer par un PNG, long à fabriquer pour un grand écran. */
export interface ColorShot {
  pixels: Uint8Array;
  scale: number;
  width: number;
  height: number;
}

export interface RegionRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Image d'une capture épinglée, demandée par sa fenêtre. */
export interface PinImage {
  dataUrl: string;
  /** Vient-elle de la galerie ? (sinon « Garder dans la galerie » est proposé) */
  saved: boolean;
  /** Épingle en direct : ce qu'il faut filmer (sinon image fixe). */
  live?: PinLive | null;
}

/** Rectangle en pixels réels. */
export interface PxBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Épingle « en direct » (live-pin.ts) : la fenêtre d'un logiciel (ou, à
 * défaut, l'écran) est filmée, et l'épingle n'en montre que la zone choisie.
 */
export interface PinLive {
  /** Source de desktopCapturer (`window:…` ou `screen:…`). */
  sourceId: string;
  mode: 'window' | 'screen';
  /** Zone choisie, en pixels réels, dans le même repère que `origins`. */
  region: PxBox;
  /**
   * Où peut commencer l'image filmée (pixels réels). Pour une fenêtre,
   * Windows peut compter ou non ses bords invisibles : l'épingle garde celui
   * qui ressemble le plus à la zone figée.
   */
  origins: PxBox[];
}

/** live : la fenêtre se dessine ; minimized : réduite, image figée ; closed : fermée. */
export interface PinLiveState {
  state: 'live' | 'minimized' | 'closed';
  /** La fenêtre est rangée au bord de l'écran par MultiOutils. */
  parked: boolean;
}

/** Réglages d'un enregistrement de zone, lus par la fenêtre qui enregistre. */
export interface RecordConfig {
  sourceId: string;
  format: RecordFormat;
  /** Taille de l'écran en points (la vidéo reçue peut être en pixels). */
  displayWidth: number;
  displayHeight: number;
  /** Taille de l'écran en pixels réels. */
  physicalWidth: number;
  physicalHeight: number;
  /** Zone, en points, depuis le coin de l'écran. */
  rect: RegionRect;
  fps: number;
  /** Durée maximale (s) : l'enregistrement s'arrête seul. */
  maxSeconds: number;
  options: RecordOptions;
}

/** Ce qui n'a pas pu être ajouté : l'enregistrement continue sans. */
export type RecordMissing = 'system' | 'mic' | 'clicks';

/** État affiché par la petite barre d'enregistrement. */
/** Capture d'une page qui défile, pour sa petite barre. */
export interface ScrollState {
  /** Vues déjà recollées. */
  views: number;
  /** Arrêt demandé : on assemble l'image. */
  stopping: boolean;
}

export interface RecordState {
  format: RecordFormat;
  startedAt: number;
  maxSeconds: number;
  /** Zone tracée, on choisit le son et les clics avant de commencer. */
  ready: boolean;
  options: RecordOptions;
  /** Enregistrement terminé, fichier en cours d'écriture. */
  saving: boolean;
}

export interface PickerItem {
  id: string;
  name: string;
  thumbDataUrl: string;
  iconDataUrl: string | null;
}

export interface ShortcutStatus {
  id: string;
  accelerator: string;
  ok: boolean;
}

/** Configuration du serveur distant (le jeton n'est jamais relu en clair). */
export interface RemoteConfig {
  url: string;
  hasToken: boolean;
}

export type RemoteTestResult =
  | { ok: true; version: string }
  | { ok: false; error: 'unreachable' | 'badToken'; version?: string };

/** État du flux de mise à jour à la demande (docs/00 §5.3). */
export type UpdateStatus =
  | { state: 'idle' }
  | { state: 'dev' }
  | { state: 'checking' }
  | { state: 'none'; version: string }
  | { state: 'available'; version: string; notes?: string }
  | { state: 'downloading'; percent: number }
  | { state: 'downloaded'; version: string }
  | { state: 'installing'; version: string }
  | { state: 'error'; message: string };

export type NavAction = 'select' | 'edit' | 'ocr' | 'translate' | 'montage';

export type NavigateMsg =
  | { view: 'settings'; section?: string }
  /** Un site de « Mes sites » (et une de ses pages : chemin du site). */
  | { view: 'site'; siteId: number; chemin?: string }
  | {
      view: 'tool';
      toolId: string;
      captureId?: string;
      /** 'edit' ouvre l'éditeur sur la capture, 'select' la met en avant,
       * 'ocr' / 'translate' ouvrent la feuille « Extraire le texte » /
       * « Traduire (IA) » (captureId 'latest' = la plus récente),
       * 'montage' ouvre un enregistrement (captureId = nom du fichier). */
      action?: NavAction;
    };

/** Élément du presse-papiers (module clipboard, docs/00 §9.4). */
export interface ClipItem {
  id: string;
  kind: 'text' | 'image' | 'file';
  /** Texte (kind=text), coupé à 4000 caractères dans la liste (voir truncated). */
  content: string | null;
  /** Vrai si content est coupé : le texte entier se lit avec clips.text(id). */
  truncated?: boolean;
  /** Aperçu : texte tronqué, ou nom du fichier (kind=file). Pour une image : data URL de
   *  la miniature avec pinnedOnly, sinon vide (miniature lue avec clips.thumb(id)). */
  preview: string;
  pinned: boolean;
  /** 'local' = copié/ajouté sur ce PC · 'remote' = reçu du serveur (iPhone/iPad…). */
  source: 'local' | 'remote';
  /** Id serveur si l'élément a été envoyé ou importé. */
  remoteId: string | null;
  /** Dossier (taxonomie propre au presse-papiers). */
  folderId: string | null;
  /** Tags (ids de la taxonomie propre au presse-papiers). */
  tagIds: string[];
  /** Nom d'origine (kind=file, et kind=image importée depuis un fichier). */
  filename: string | null;
  /** Taille en octets (kind=file / image). */
  sizeBytes: number | null;
  createdAt: string;
}

/** Réglages du module presse-papiers (persistés en base). */
export interface ClipsSettings {
  /** Surveillance du presse-papiers active. */
  enabled: boolean;
  /** Heures avant purge des éléments non épinglés (0 = jamais). */
  retentionHours: number;
  /** Récupération auto des clips du serveur (iPhone) quand configuré. */
  sync: boolean;
}

// ── Autoclic (docs/00 §9.5) ───────────────────────────────────────────────

export type AutoclickButton = 'left' | 'right' | 'middle';
export type AutoclickClick = 'single' | 'double';
export type AutoclickRepeat = 'infinite' | 'count';
/** Où cliquer : là où est la souris, ou à plusieurs endroits enregistrés, dans l'ordre. */
export type AutoclickTarget = 'cursor' | 'points';

/** Un endroit de l'écran, en pixels réels (ceux de Windows, pas ceux d'Electron). */
export interface AutoclickPoint {
  x: number;
  y: number;
}

/** Ce que fait un profil : cliquer, appuyer sur une touche, ou refaire des gestes enregistrés. */
export type AutoclickAction = 'mouse' | 'key' | 'gestures';

/** Touche répétée : sa place sur le clavier (`code`) et son nom affiché. */
export interface AutoclickKey {
  code: string;
  /** Comme un raccourci : « Control+C », « E ». */
  label: string;
  ctrl?: boolean;
  alt?: boolean;
  shift?: boolean;
}

/** Un geste enregistré : une touche (code virtuel Windows) ou un bouton de souris. */
export interface AutoclickGesture {
  /** Millisecondes depuis le premier geste. */
  at: number;
  down: boolean;
  key?: number;
  button?: AutoclickButton;
  /** Endroit du clic, en pixels réels. */
  x?: number;
  y?: number;
}

/** Réglages d'un clic (indépendants du nom/id de profil). */
export interface AutoclickConfig {
  /** Intervalle entre deux clics : décomposé pour l'UI (h/m/s/ms). */
  hours: number;
  minutes: number;
  seconds: number;
  milliseconds: number;
  button: AutoclickButton;
  clickType: AutoclickClick;
  repeat: AutoclickRepeat;
  /** Nombre de clics quand repeat = 'count'. */
  repeatCount: number;
  /** Délai avant le tout premier clic (ms). */
  startDelayMs: number;
  /** Absent dans les profils d'avant la 0.24.0 : 'cursor'. */
  target?: AutoclickTarget;
  /** Endroits cliqués l'un après l'autre quand target = 'points'. */
  points?: AutoclickPoint[];
  /** S'arrête dès que la souris est bougée à la main. Absent : non. */
  stopOnMove?: boolean;
  /** Absent dans les profils d'avant la 0.25.0 : 'mouse'. */
  action?: AutoclickAction;
  /** Touche appuyée quand action = 'key'. */
  key?: AutoclickKey | null;
  /** Gestes refaits quand action = 'gestures'. */
  gestures?: AutoclickGesture[];
}

/** Un profil d'autoclic nommé : des réglages + une identité. */
export interface AutoclickProfile extends AutoclickConfig {
  id: string;
  name: string;
}

/** Magasin persistant de l'autoclic (clé `autoclick.store`). */
export interface AutoclickStore {
  profiles: AutoclickProfile[];
  /** Profil ciblé par le raccourci global / dernier profil choisi. */
  selectedId: string | null;
  /** Raccourci global de bascule (accélérateur Electron) ; '' = aucun. */
  shortcut: string;
}

export const DEFAULT_AUTOCLICK: AutoclickConfig = {
  hours: 0,
  minutes: 0,
  seconds: 0,
  milliseconds: 100,
  button: 'left',
  clickType: 'single',
  repeat: 'infinite',
  repeatCount: 50,
  startDelayMs: 0,
  target: 'cursor',
  points: [],
  stopOnMove: true,
  action: 'mouse',
  key: null,
  gestures: []
};

export interface AutoclickState {
  /** Profil en cours d'exécution (null = arrêté). */
  runningProfileId: string | null;
  /** Clics restants (null = illimité). */
  remaining: number | null;
  /** Clics déjà effectués dans la série courante. */
  done: number;
  /** Mode « plusieurs endroits » : numéro (à partir de 0) du prochain endroit cliqué. */
  pointIndex: number | null;
  /** Enregistrement de gestes en cours : profil, départ, nombre de gestes. */
  recording: { profileId: string; startedAt: number; count: number } | null;
  /** Clic système disponible (faux hors Windows ou si le natif manque). */
  available: boolean;
}

export type { Capture };

/** Plugin Stream Deck : version installée vs version fournie avec l'app. */
export interface StreamDeckPluginInfo {
  /** Faux hors Windows / macOS (Stream Deck n'existe pas). */
  supported: boolean;
  /** Version du plugin actuellement installé dans Stream Deck, ou null. */
  installed: string | null;
  /** Version livrée avec cette version de MultiOutils, ou null si inconnue. */
  bundled: string | null;
  /** Vrai si installed < bundled (ou plugin absent). */
  outdated: boolean;
}

export type StreamDeckInstallResult = { ok: true } | { ok: false; error: string };

/** Compare deux versions « 0.6.0.0 » / « 0.6.0 » : <0, 0 ou >0. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}
