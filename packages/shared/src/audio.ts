export interface AudioDevice {
  id: string;
  name: string;
  volume: number;
  muted: boolean;
}

/** Une application qui joue du son dans Windows (toutes ses sessions réunies). */
export interface AudioTrack {
  id: string;
  name: string;
  volume: number;
  muted: boolean;
  peak: number;
  /** A émis du son dans les dernières secondes. */
  active: boolean;
  /** Sorties Windows sur lesquelles l'application joue. */
  outputs: string[];
  /** Reste visible sur le Stream Deck même silencieuse. */
  pinned: boolean;
  icon?: string;
}

export interface AudioSnapshot {
  /** Augmente à chaque changement visible (volume, muet, appli qui apparaît…). */
  revision: number;
  status: 'ready' | 'unsupported' | 'unavailable';
  tracks: AudioTrack[];
  outputs: AudioDevice[];
  /** Sortie Windows par défaut (volume général). */
  master: string | null;
}

/** Commandes acceptées depuis le Stream Deck. `target` : id d'application ou « master ». */
export type AudioControl =
  | { action: 'volume' | 'step'; target: string; value: number }
  | { action: 'mute'; target: string };

export type AudioCommand = AudioControl | { action: 'pin'; target: string; value: boolean };

export function audioVolume(value: number): number {
  return Math.round(Math.min(100, Math.max(0, value)));
}
