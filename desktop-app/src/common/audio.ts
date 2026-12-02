import type { AudioCommand, AudioSnapshot } from '@multioutils/shared';

/**
 * Ordres du processus principal vers la fenêtre de lecture cachée. Les
 * périphériques sont désignés par leur nom Windows : Chromium ne connaît pas
 * les identifiants Core Audio, seulement les noms (« CABLE Input (VB-Audio Virtual Cable) »).
 */
export type EngineMessage =
  | {
    type: 'play';
    request: number;
    clip: string;
    volume: number;
    /** Sortie d'écoute (null : sortie Windows par défaut). */
    sink: string | null;
    /** Entrée du micro virtuel où envoyer aussi le son (null : pas d'appel). */
    call: string | null;
    /** Laisser jouer les sons déjà lancés. */
    overlap: boolean;
  }
  | { type: 'stop' }
  /** Envoi de la voix dans le micro virtuel : mic null = micro Windows par défaut, cable null = arrêt. */
  | { type: 'call'; mic: string | null; cable: string | null };

/** Son trouvé sur Myinstants. */
export interface WebSound {
  title: string;
  /** Fichier du son (https://www.myinstants.com/media/sounds/…), null s'il faut le lire sur la page. */
  file: string | null;
  /** Page du son sur le site. */
  page: string | null;
  /** Couleur du bouton sur le site. */
  color: string | null;
}

export interface WebSearchResult {
  sounds: WebSound[];
  /** Recherches proposées par l'IA (vide si elle n'est pas configurée ou désactivée). */
  suggestions: string[];
  /** L'IA était demandée mais n'a pas répondu (pas de clé, erreur). */
  aiFailed: boolean;
}

export interface AudioApi {
  /** Attend un changement après `since` (-1 : état actuel tout de suite). */
  wait(since: number): Promise<AudioSnapshot>;
  execute(command: AudioCommand): Promise<AudioSnapshot>;
  /** Niveaux instantanés (vumètres) : id d'application ou « mic » → 0 à 1. */
  levels(): Promise<Record<string, number>>;
  importClips(bank: string): Promise<AudioSnapshot>;
  /** Recherche de sons sur Myinstants (ai : reformulation par l'IA configurée). */
  searchWeb(query: string, ai: boolean, page?: number): Promise<WebSearchResult>;
  /** Lit un lien Myinstants collé (page d'un son ou fichier). */
  resolveWeb(link: string): Promise<WebSound>;
  /** Télécharge un son du site dans une banque. */
  addWeb(bank: string, sound: WebSound): Promise<AudioSnapshot>;
  player: {
    onMessage(callback: (message: EngineMessage) => void): () => void;
    ready(): void;
    finished(request: number, failed: boolean): void;
    callStatus(ok: boolean): void;
  };
}
