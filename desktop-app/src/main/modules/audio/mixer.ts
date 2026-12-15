import { app, net, shell } from 'electron';
import { audioVolume, deckTracks, type AudioCommand, type AudioSnapshot, type AudioTrack } from '@multioutils/shared';
import { CABLE_NAME, CABLE_PAGE, CableError, findCable, installCable, type CableFailure } from './cable';
import { CoreAudio, type NativeAudioState, type NativeTrack } from './core-audio';
import type { AudioLibrary } from './library';
import type { SoundPlayer } from './sound-player';
import { audioSignature, collectTracks } from './tracks';
import { AudioWatch } from './watch';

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

const TRACK_ID = /^(system|(?:app|session):[a-f0-9]{32})$/;

export class Mixer {
  private backend: Promise<CoreAudio | null> | null = null;
  private cache: { state: NativeAudioState | null; time: number } | null = null;
  private heardAt = new Map<string, number>();
  private readonly icons = new Map<string, string | null>();
  private unavailable = false;
  private iconsVersion = 0;
  /** Un seul essai de nommage du micro virtuel par lancement. */
  private cableNaming = false;

  /** Une icône de l'atelier a changé : les touches de sons doivent se redessiner. */
  iconsChanged(): void {
    this.iconsVersion++;
    void this.refresh();
  }
  private readonly watch = new AudioWatch<AudioSnapshot>(() => this.read(), audioSignature);

  private installing = false;
  /** Dernier échec de l'installation du micro virtuel (affiché dans la carte). */
  private cableError: CableFailure | 'restart' | null = null;
  private readonly background: ReturnType<typeof setInterval>;

  constructor(private readonly library: AudioLibrary, private readonly player: SoundPlayer) {
    // Le micro virtuel doit marcher même quand personne ne regarde la page Son.
    if (library.call) void this.refresh().catch(() => undefined);
    this.background = setInterval(() => {
      if (this.library.call) void this.refresh().catch(() => undefined);
    }, 30000);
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

  /** État actuel, ou le prochain changement après `since` (le client attend au lieu de redemander). */
  wait(since: number): Promise<AudioSnapshot> {
    return this.watch.wait(since);
  }

  /** Niveaux instantanés pour les vumètres du mixeur (lus seulement quand la page les demande). */
  async levels(): Promise<Record<string, number>> {
    const native = this.scan(await this.core());
    if (!native) return {};
    const levels: Record<string, number> = {};
    for (const track of collectTracks(native.tracks)) levels[track.id] = track.peak;
    const mic = this.library.microphone ?? native.defaultInput;
    if (mic) levels.mic = native.inputPeaks[mic] ?? 0;
    return levels;
  }

  /** Relit tout de suite (après une modification) et réveille les clients qui attendent. */
  refresh(): Promise<AudioSnapshot> {
    return this.watch.refresh();
  }

  dispose(): void {
    clearInterval(this.background);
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
    const core = await this.core();
    let native = this.scan(core);
    if (core && native && this.nameCable(core, native)) native = this.scan(core);
    const now = Date.now();
    const silence = this.library.silence * 1000;
    // Sorties qu'on écoute : par défaut, Sortie 1/2. Le reste (micros virtuels…) ne compte pas.
    const listened = new Set([native?.defaultOutput, ...this.library.routes.map((route) => route.device)]);
    const tracks: AudioTrack[] = collectTracks(native?.tracks ?? []).map((track) => {
      if (track.peak > 0.0001) this.heardAt.set(track.id, now);
      const options = this.library.options(track.id);
      return {
        id: track.id, name: FRIENDLY[track.name.toLowerCase()] ?? track.name,
        volume: track.volume, muted: track.muted, peak: track.peak, outputs: track.outputs,
        active: now - (this.heardAt.get(track.id) ?? -Infinity) < silence,
        assigned: options.output ?? null,
        pending: Boolean(options.output) && !track.outputs.includes(options.output!),
        heard: track.outputs.some((output) => output === options.output || listened.has(output)),
        group: options.group === undefined ? autoGroup(track) : options.group,
        pinned: options.pinned ?? false, locked: options.locked ?? false, icon: this.icon(track)
      };
    });
    const call = this.applyCall(native);
    const ids = new Set(tracks.map((item) => item.id));
    for (const id of this.heardAt.keys()) if (!ids.has(id)) this.heardAt.delete(id);
    return {
      status: process.platform !== 'win32' ? 'unsupported' : native ? 'ready' : 'unavailable',
      tracks,
      inputs: native?.inputs ?? [], outputs: native?.outputs ?? [],
      microphone: this.library.microphone ?? native?.defaultInput ?? null,
      preferredMicrophone: this.library.microphone,
      master: native?.defaultOutput ?? null,
      routes: this.library.routes.map((route) => ({
        ...route, connected: Boolean(route.device && native?.outputs.some((item) => item.id === route.device))
      })),
      canRoute: core?.canRoute ?? false,
      silence: this.library.silence,
      icons: this.iconsVersion,
      overlap: this.library.overlap,
      call,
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
        const native = this.scan(await this.core());
        const bank = this.library.bankOf(clip.id);
        const sink = native?.outputs.find((item) => item.id === bank?.output)?.name ?? null;
        const cable = native && this.library.call ? findCable(native.outputs, native.inputs).input?.name ?? null : null;
        this.player.play({ clip: clip.id, volume: clip.volume, sink, call: cable, overlap: this.library.overlap });
        break;
      }
      case 'cable-install':
        if (!this.installing) {
          this.installing = true;
          this.cableError = null;
          void installCable((url) => net.fetch(url))
            .then(() => this.waitForCable())
            .catch((error) => {
              console.warn('[audio] VB-Cable', error);
              this.cableError = error instanceof CableError ? error.reason : 'failed';
            })
            .finally(() => {
              this.installing = false;
              this.cache = null;
              void this.refresh();
            });
        }
        break;
      case 'cable-page':
        await shell.openExternal(CABLE_PAGE);
        break;
      case 'sound-settings':
        if (process.platform === 'win32') await shell.openExternal('ms-settings:sound');
        break;
      case 'stop':
        this.player.stop();
        break;
      case 'volume':
      case 'step':
      case 'mute':
        await this.changeLevel(command);
        break;
      case 'route':
        await this.routeFromDeck(command.target, command.route);
        break;
      case 'track-output':
        await this.route([command.target], command.output);
        break;
      case 'route-set':
        if (command.device && !(await this.refresh()).outputs.some((item) => item.id === command.device)) {
          throw new Error('audio-device');
        }
        this.library.edit(command);
        break;
      default:
        if (command.action === 'clip-remove' && this.player.playing === command.target) this.player.stop();
        if (command.action === 'track-group' && command.group !== null && !this.library.groups.some((group) => group.id === command.group)) {
          throw new Error('audio-group');
        }
        if (command.action === 'pin' || command.action === 'lock' || command.action === 'track-group') {
          if (!TRACK_ID.test(command.target)) throw new Error('audio-track');
        }
        this.library.edit(command);
    }
    return this.refresh();
  }

  /**
   * Windows met quelques secondes à montrer le nouveau périphérique ; s'il
   * n'apparaît pas, il faut en général redémarrer l'ordinateur.
   */
  private async waitForCable(): Promise<void> {
    for (const delay of [1000, 2000, 4000, 8000]) {
      await new Promise((resolve) => setTimeout(resolve, delay));
      this.cache = null;
      if ((await this.refresh()).call.installed) return;
    }
    this.cableError = 'restart';
  }

  /**
   * Le micro virtuel s'appelle « Micro MultiOutils » dès son installation
   * (une seule fois : si on le renomme ensuite dans Windows, on n'y touche plus).
   */
  private nameCable(core: CoreAudio, native: NativeAudioState): boolean {
    if (this.library.cableNamed || this.cableNaming) return false;
    const output = findCable(native.outputs, native.inputs).output;
    if (!output) return false;
    this.cableNaming = true;
    if (!/^CABLE Output\b/i.test(output.name)) {
      this.library.markCableNamed();
      return false;
    }
    if (!core.renameDevice(output.id, CABLE_NAME)) return false;
    this.library.markCableNamed();
    this.cache = null;
    return true;
  }

  /**
   * Mode appel : la voix (micro choisi) et les sons partent dans « CABLE Input »,
   * que Discord entend comme le micro « CABLE Output ».
   */
  private applyCall(native: NativeAudioState | null): AudioSnapshot['call'] {
    const cable = native ? findCable(native.outputs, native.inputs) : {};
    const installed = Boolean(cable.input && cable.output);
    const enabled = this.library.call;
    const micId = this.library.microphone ?? native?.defaultInput ?? null;
    const mic = native?.inputs.find((item) => item.id === micId);
    // Le micro virtuel ne doit jamais se réécouter lui-même (boucle).
    const usable = enabled && installed && mic !== undefined && mic.id !== cable.output?.id;
    if (native) this.player.setCall(usable ? mic!.name : null, usable ? cable.input!.name : null);
    return {
      installed, enabled, installing: this.installing,
      error: installed ? null : this.cableError,
      microphone: cable.output?.name ?? null,
      working: !enabled ? null : usable ? this.player.callOk : false
    };
  }

  /** Sortie 1 ou 2 depuis le Deck, pour une piste ou pour toutes les pistes visibles. */
  private async routeFromDeck(target: string, index: number): Promise<void> {
    const device = this.library.routes[index]?.device;
    if (!device) throw new Error('audio-route');
    const state = await this.refresh();
    if (!state.outputs.some((item) => item.id === device)) throw new Error('audio-device');
    const ids = target === 'visible'
      ? deckTracks(state.tracks).filter((track) => !track.locked).map((track) => track.id)
      : [target];
    await this.route(ids, device);
  }

  /** Envoie des applications vers une sortie (null : suivre Windows) et mémorise le choix. */
  private async route(ids: string[], device: string | null): Promise<void> {
    const core = await this.core();
    if (!core?.canRoute) throw new Error('audio-route-unavailable');
    let applied = 0;
    for (const id of ids) {
      if (!TRACK_ID.test(id)) throw new Error('audio-track');
      if (this.library.options(id).locked) {
        if (ids.length === 1) throw new Error('audio-locked');
        continue;
      }
      if (core.routeTrack(id, device)) {
        this.library.edit({ action: 'track-output', target: id, output: device });
        applied++;
      }
    }
    this.cache = null;
    if (!applied) throw new Error('audio-unavailable');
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
