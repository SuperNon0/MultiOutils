export interface AudioDevice {
  id: string;
  name: string;
  volume: number;
  muted: boolean;
}

export interface AudioTrack {
  id: string;
  name: string;
  volume: number;
  muted: boolean;
  peak: number;
  active: boolean;
  outputs: string[];
  group: string | null;
  pinned: boolean;
  locked: boolean;
  /** Sortie choisie pour cette application (null : suit la sortie Windows). */
  assigned: string | null;
  /** Une sortie est choisie mais Windows ne l'utilise pas encore (l'appli doit souvent relancer sa lecture). */
  pending: boolean;
  icon?: string;
}

/** « Sortie 1 » et « Sortie 2 » : deux périphériques Windows avec un nom lisible. */
export interface AudioRoute {
  name: string;
  device: string | null;
  /** Le périphérique choisi est branché et actif. */
  connected: boolean;
}

export interface AudioClip {
  id: string;
  name: string;
  volume: number;
  icon?: string;
  /** Icône de l'atelier MultiOutils (identifiant), prioritaire sur l'emoji. */
  design?: string;
}

export interface AudioBank {
  id: string;
  name: string;
  /** Sortie d'écoute de la banque (null : sortie Windows par défaut). */
  output: string | null;
  clips: AudioClip[];
}

export interface AudioGroup {
  id: string;
  name: string;
}

/** Micro virtuel (VB-Cable) pour faire entendre la voix et les sons dans Discord, Teams… */
export interface AudioCall {
  /** VB-Cable est installé (les deux côtés du câble sont présents). */
  installed: boolean;
  /** Nom actuel du micro virtuel à choisir dans Discord (ex. « CABLE Output (VB-Audio Virtual Cable) »). */
  microphone: string | null;
  enabled: boolean;
  /** null : désactivé ; false : la voix n'arrive pas dans le micro virtuel. */
  working: boolean | null;
  installing: boolean;
}

export interface AudioSnapshot {
  call: AudioCall;
  /** Plusieurs sons peuvent jouer en même temps. */
  overlap: boolean;
  routes: AudioRoute[];
  /** Le changement direct de sortie par application est possible sur ce Windows. */
  canRoute: boolean;
  /** Délai (secondes) avant qu'une application silencieuse quitte le Deck. */
  silence: number;
  /** Augmente à chaque changement visible : les clients attendent le suivant au lieu de redemander l'état. */
  revision: number;
  /** Change quand une icône de l'atelier est modifiée (le Stream Deck redessine les sons). */
  icons: number;
  status: 'ready' | 'unsupported' | 'unavailable';
  tracks: AudioTrack[];
  inputs: AudioDevice[];
  outputs: AudioDevice[];
  microphone: string | null;
  preferredMicrophone: string | null;
  master: string | null;
  groups: AudioGroup[];
  banks: AudioBank[];
  playing: string | null;
  playbackError: boolean;
}

export type AudioControl =
  | { action: 'volume' | 'step'; target: string; value: number }
  | { action: 'mute'; target: string }
  | { action: 'play'; target: string }
  | { action: 'stop' | 'windows-mixer' }
  /** Depuis le Deck : envoie une piste (ou toutes les pistes visibles et déverrouillées) vers Sortie 1 ou 2. */
  | { action: 'route'; target: string; route: number };

export type AudioCommand = AudioControl
  | { action: 'microphone'; target: string | null }
  | { action: 'track-output'; target: string; output: string | null }
  | { action: 'route-set'; route: number; name?: string; device?: string | null }
  | { action: 'silence'; value: number }
  | { action: 'bank-output'; target: string; output: string | null }
  | { action: 'overlap' | 'call'; value: boolean }
  | { action: 'cable-install' | 'sound-settings' }
  | { action: 'pin' | 'lock'; target: string; value: boolean }
  | { action: 'track-group'; target: string; group: string | null }
  | { action: 'group-add' | 'bank-add'; name: string }
  | { action: 'bank-rename'; target: string; name: string }
  /** Nouveau nom du micro virtuel (VB-Cable), comme dans les paramètres Son de Windows. */
  | { action: 'cable-rename'; name: string }
  | { action: 'clip-edit'; target: string; name?: string; value?: number; icon?: string; design?: string | null }
  | { action: 'clip-move'; target: string; before: string | null }
  | { action: 'clip-remove'; target: string };

export function audioVolume(value: number): number {
  return Math.round(Math.min(100, Math.max(0, value)));
}
