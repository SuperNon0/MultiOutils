import { app, shell } from 'electron';
import { audioVolume, type AudioCommand, type AudioSnapshot, type AudioTrack } from '@multioutils/shared';
import { CoreAudio, type NativeAudioState, type NativeTrack } from './core-audio';
import type { AudioLibrary } from './library';
import type { SoundPlayer } from './sound-player';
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

function autoGroup(track: NativeTrack): string | null {
  const appName = track.name.toLowerCase();
  if (/^(discord|teamspeak|ts3client|ts5client|ts6client)/.test(appName)) return 'vocal';
  if (track.executable?.toLowerCase().includes('\\steamapps\\common\\')) return 'games';
  if (['chrome', 'msedge', 'firefox', 'spotify', 'vlc'].includes(appName)) return 'media';
  return null;
}

export class Mixer {
  private backend: Promise<CoreAudio | null> | null = null;
  private cache: { state: NativeAudioState | null; time: number } | null = null;
  private heardAt = new Map<string, number>();
  private readonly icons = new Map<string, string | null>();
  private unavailable = false;
  private readonly watch = new AudioWatch<AudioSnapshot>(() => this.read(), audioSignature);

  constructor(private readonly library: AudioLibrary, private readonly player: SoundPlayer) {}

  private core(): Promise<CoreAudio | null> {
    if (!this.backend) {
      this.backend = process.platform === 'win32' ? CoreAudio.open().catch((error) => {
        console.warn('[audio] Core Audio indisponible', error);
        return null;
      }) : Promise.resolve(null);
    }
    return this.backend;
  }

  /** État actuel, ou le prochain changement après `since` (le client attend au lieu de redemander). */
  wait(since: number): Promise<AudioSnapshot> {
    return this.watch.wait(since);
  }

  /** Relit tout de suite (après une modification) et réveille les clients qui attendent. */
  refresh(): Promise<AudioSnapshot> {
    return this.watch.refresh();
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
      void app.getFileIcon(file, { size: 'small' }).then((image) => {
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
      const options = this.library.options(track.id);
      return {
        id: track.id, name: FRIENDLY[track.name.toLowerCase()] ?? track.name,
        volume: track.volume, muted: track.muted, peak: track.peak, outputs: track.outputs,
        active: now - (this.heardAt.get(track.id) ?? -Infinity) < SILENCE_MS,
        group: options.group === undefined ? autoGroup(track) : options.group,
        pinned: options.pinned ?? false, locked: options.locked ?? false, icon: this.icon(track)
      };
    });
    const ids = new Set(tracks.map((item) => item.id));
    for (const id of this.heardAt.keys()) if (!ids.has(id)) this.heardAt.delete(id);
    return {
      status: process.platform !== 'win32' ? 'unsupported' : native ? 'ready' : 'unavailable',
      tracks,
      inputs: native?.inputs ?? [], outputs: native?.outputs ?? [],
      microphone: this.library.microphone ?? native?.defaultInput ?? null,
      preferredMicrophone: this.library.microphone,
      master: native?.defaultOutput ?? null,
      banks: this.library.banks, groups: this.library.groups, playing: this.player.playing,
      playbackError: this.player.failed
    };
  }

  async execute(command: AudioCommand): Promise<AudioSnapshot> {
    switch (command.action) {
      case 'windows-mixer':
        if (process.platform === 'win32') await shell.openExternal('ms-settings:apps-volume');
        break;
      case 'play': {
        const clip = this.library.clip(command.target);
        if (!clip) throw new Error('audio-clip');
        this.player.play(clip.id, clip.volume);
        break;
      }
      case 'stop':
        this.player.stop();
        break;
      case 'volume':
      case 'step':
      case 'mute':
        await this.changeLevel(command);
        break;
      default:
        if (command.action === 'clip-remove' && this.player.playing === command.target) this.player.stop();
        if (command.action === 'track-group' && command.group !== null && !this.library.groups.some((group) => group.id === command.group)) {
          throw new Error('audio-group');
        }
        if (command.action === 'pin' || command.action === 'lock' || command.action === 'track-group') {
          if (!/^(system|(?:app|session):[a-f0-9]{32})$/.test(command.target)) throw new Error('audio-track');
        }
        this.library.edit(command);
    }
    return this.refresh();
  }

  private async changeLevel(command: Extract<AudioCommand, { action: 'volume' | 'step' | 'mute' }>): Promise<void> {
    const core = await this.core();
    const native = this.scan(core);
    if (!core || !native) throw new Error('audio-unavailable');
    const target = command.target;
    if (this.library.options(target).locked) throw new Error('audio-locked');
    const deviceId = target === 'mic' ? (this.library.microphone ?? native.defaultInput)
      : target === 'master' ? native.defaultOutput
        : target.startsWith('output:') ? target.slice('output:'.length) : null;
    const device = (target === 'mic' ? native.inputs : native.outputs).find((item) => item.id === deviceId);
    const track = collectTracks(native.tracks).find((item) => item.id === target);
    const level = device ?? track;
    if (!level) throw new Error('audio-unavailable');
    const change = command.action === 'mute' ? { muted: !level.muted }
      : { volume: audioVolume(command.value + (command.action === 'step' ? level.volume : 0)) };
    const applied = device ? core.changeDevice(device.id, change) : core.changeTrack(target, change);
    this.cache = null;
    if (!applied) throw new Error('audio-unavailable');
  }
}
