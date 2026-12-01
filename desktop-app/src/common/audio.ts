import type { AudioCommand, AudioSnapshot } from '@multioutils/shared';

export interface ClipPlayback {
  request: number;
  clip: string;
  volume: number;
}

export interface AudioApi {
  /** Attend un changement après `since` (-1 : état actuel tout de suite). */
  wait(since: number): Promise<AudioSnapshot>;
  execute(command: AudioCommand): Promise<AudioSnapshot>;
  importClips(bank: string): Promise<AudioSnapshot>;
  player: {
    onPlayback(callback: (play: ClipPlayback | null) => void): () => void;
    ready(): void;
    finished(request: number, failed: boolean): void;
  };
}
