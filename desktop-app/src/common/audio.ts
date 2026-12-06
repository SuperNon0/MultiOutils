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

/** Avancement de la récupération d'un son de vidéo. */
export interface VideoProgress {
  /** tools : premier téléchargement de yt-dlp et FFmpeg ; download : vidéo ; convert : MP3. */
  step: 'tools' | 'download' | 'convert';
  percent: number | null;
}

/** Son tiré d'une vidéo, prêt à découper. */
export interface VideoSound {
  id: string;
  title: string;
  /** Durée en secondes. */
  duration: number;
  /** Forme d'onde (0 à 1). */
  peaks: number[];
  /** Lien d'origine (null pour un fichier du PC). */
  source: string | null;
}

export interface VideoCut {
  id: string;
  start: number;
  end: number;
  name: string;
  /** Petit fondu au début et à la fin (évite les clics). */
  fade: boolean;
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
  video: {
    /** Son d'un lien (YouTube…) ; null si annulé. */
    fromLink(link: string): Promise<VideoSound>;
    /** Son d'un fichier vidéo ou audio du PC (null : choix annulé). */
    fromFile(): Promise<VideoSound | null>;
    /** Ajoute le passage choisi à une banque. */
    add(bank: string, cut: VideoCut): Promise<AudioSnapshot>;
    /** Enregistre le passage en MP3 sur le PC (false : annulé). */
    saveMp3(cut: VideoCut): Promise<boolean>;
    /** Enregistre la vidéo entière en MP4 (lien seulement ; false : annulé). */
    saveMp4(id: string): Promise<boolean>;
    forget(id: string): Promise<void>;
    onProgress(callback: (progress: VideoProgress) => void): () => void;
  };
  player: {
    onMessage(callback: (message: EngineMessage) => void): () => void;
    ready(): void;
    finished(request: number, failed: boolean): void;
    callStatus(ok: boolean): void;
  };
}
