import { app } from 'electron';
import { audioVolume, type AudioCommand, type AudioSnapshot, type AudioTrack } from '@multioutils/shared';
import { CoreAudio, type NativeAudioState, type NativeTrack } from './core-audio';
import type { AudioTrackOptions } from './track-options';
import { audioSignature, collectTracks } from './tracks';
import { AudioWatch } from './watch';

const SILENCE_MS = 8000;
/** Deux lectures très rapprochées (appli + Stream Deck) partagent le même relevé Windows. */
const CACHE_MS = 150;

const FRIENDLY: Record<string, string> = {
  chrome: 'Google Chrome', msedge: 'Microsoft Edge', firefox: 'Firefox',
  discord: 'Discord', discordcanary: 'Discord Canary', discordptb: 'Discord PTB',
  ts3client_win64: 'TeamSpeak', teamspeak: 'TeamSpeak', spotify: 'Spotify',
  obs64: 'OBS Studio', vlc: 'VLC', steam: 'Steam', multioutils: 'MultiOutils'
};

export class Mixer {
  private backend: Promise<CoreAudio | null> | null = null;
  private cache: { state: NativeAudioState | null; time: number } | null = null;
  private heardAt = new Map<string, number>();
  private readonly icons = new Map<string, string | null>();
  private unavailable = false;
  private readonly watch = new AudioWatch<AudioSnapshot>(() => this.read(), audioSignature);

  constructor(private readonly options: AudioTrackOptions) {}

  /** État actuel, ou le prochain changement après `since` (le client attend au lieu de redemander). */
  wait(since: number): Promise<AudioSnapshot> {
    return this.watch.wait(since);
  }

  private core(): Promise<CoreAudio | null> {
    if (!this.backend) {
      this.backend = process.platform === 'win32' ? CoreAudio.open().catch((error) => {
        console.warn('[audio] Core Audio indisponible', error);
        return null;
      }) : Promise.resolve(null);
    }
    return this.backend;
  }

  dispose(): void {
    this.watch.dispose();
    void this.backend?.then((core) => core?.dispose());
  }

  private scan(core: CoreAudio | null): NativeAudioState | null {
    const now = Date.now();
    if (this.cache && now - this.cache.time < CACHE_MS) return this.cache.state;
    let state: NativeAudioState | null = null;
    if (core) {
      try {
        state = core.snapshot();
        this.unavailable = false;
      } catch (error) {
        if (!this.unavailable) console.warn('[audio] Lecture de Core Audio', error);
        this.unavailable = true;
      }
    }
    this.cache = { state, time: now };
    return state;
  }

  private icon(track: NativeTrack): string | undefined {
    const file = track.executable;
    if (!file) return undefined;
    if (!this.icons.has(file)) {
      this.icons.set(file, null);
      void app.getFileIcon(file, { size: 'normal' }).then((image) => {
        if (!image.isEmpty()) this.icons.set(file, image.toDataURL());
      }).catch(() => undefined);
    }
    return this.icons.get(file) ?? undefined;
  }

  private async read(): Promise<Omit<AudioSnapshot, 'revision'>> {
    const native = this.scan(await this.core());
    const now = Date.now();
    const tracks: AudioTrack[] = collectTracks(native?.tracks ?? []).map((track) => {
      if (track.peak > 0.0001) this.heardAt.set(track.id, now);
      return {
        id: track.id, name: FRIENDLY[track.name.toLowerCase()] ?? track.name,
        volume: track.volume, muted: track.muted, peak: track.peak, outputs: track.outputs,
        active: now - (this.heardAt.get(track.id) ?? -Infinity) < SILENCE_MS,
        pinned: this.options.get(track.id).pinned ?? false, icon: this.icon(track)
      };
    });
    const ids = new Set(tracks.map((item) => item.id));
    for (const id of this.heardAt.keys()) if (!ids.has(id)) this.heardAt.delete(id);
    return {
      status: process.platform !== 'win32' ? 'unsupported' : native ? 'ready' : 'unavailable',
      tracks,
      outputs: native?.outputs ?? [],
      master: native?.defaultOutput ?? null
    };
  }

  async execute(command: AudioCommand): Promise<AudioSnapshot> {
    if (command.action === 'pin') this.options.setPinned(command.target, command.value);
    else await this.changeLevel(command);
    // Réveille aussi l'autre côté (appli ou Deck) qui attend un changement.
    return this.watch.refresh();
  }

  private async changeLevel(command: Exclude<AudioCommand, { action: 'pin' }>): Promise<void> {
    const core = await this.core();
    const native = this.scan(core);
    if (!core || !native) throw new Error('audio-unavailable');
    const { target } = command;
    const device = target === 'master' ? native.outputs.find((item) => item.id === native.defaultOutput) : undefined;
    const track = device ? undefined : collectTracks(native.tracks).find((item) => item.id === target);
    const level = device ?? track;
    if (!level) throw new Error('audio-unavailable');
    const change = command.action === 'mute' ? { muted: !level.muted }
      : { volume: audioVolume(command.value + (command.action === 'step' ? level.volume : 0)) };
    const applied = device ? core.changeDevice(device.id, change) : core.changeTrack(target, change);
    this.cache = null;
    if (!applied) throw new Error('audio-unavailable');
  }
}
