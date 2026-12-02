import type { AudioClip, AudioControl, AudioDevice, AudioSnapshot, AudioTrack } from '../../../packages/shared/src/audio';

export const AUDIO_PROFILE = 'profiles/multioutils-son';
export const AUDIO_KEY = 'com.supernon0.multioutils.audio-panel';

export type Mode = 'mix' | 'microphone' | 'soundboards';
export type Navigation = 'back' | 'previous' | 'next';

export interface Page {
  mode: Mode;
  number: number;
  bank?: string;
  routing?: AudioTrack;
  /** Écran de sortie : la touche 15 élargit le choix à toutes les pistes visibles. */
  routeAll?: boolean;
  masterColumn?: boolean;
  step: number;
}

export interface Slot {
  title?: string;
  icon?: string;
  /** Icône de l'atelier MultiOutils (dessinée par l'app). */
  design?: string;
  muted?: boolean;
  locked?: boolean;
  active?: boolean;
  gauge?: 'upper' | 'lower';
  volume?: number;
  nav?: Navigation;
  backTo?: 'profile' | 'banks' | 'mix';
  bank?: string;
  track?: AudioTrack;
  command?: AudioControl;
  /** Touche grisée, sans effet. */
  disabled?: boolean;
  /** Touche 15 de l'écran de sortie : bascule « Toutes les pistes ». */
  toggleAll?: boolean;
  /** Quitte l'écran de sortie une fois la commande envoyée. */
  closeRouting?: boolean;
}

const CONTENT = [1, 2, 3, 4, 6, 7, 8, 9, 11, 12, 13];
type VolumeTarget = AudioTrack | AudioDevice;

function column(slots: Slot[], col: number, target: VolumeTarget, id: string, title: string, step: number): void {
  const track = 'active' in target ? target : undefined;
  const { muted, volume } = target;
  slots[col] = { title, icon: track?.icon, muted, locked: track?.locked, track, command: { action: 'mute', target: id } };
  for (const [index, gauge, direction] of [[col + 5, 'upper', 1], [col + 10, 'lower', -1]] as const) {
    slots[index] = { gauge, volume, muted, locked: track?.locked, command: { action: 'step', target: id, value: direction * step } };
  }
}

function paginate(slots: Slot[], page: Page, count: number, capacity: number): number {
  const last = Math.max(0, Math.ceil(count / capacity) - 1);
  page.number = Math.min(page.number, last);
  if (page.number < last) slots[5] = { title: 'Suivante', nav: 'next' };
  if (page.number > 0) slots[10] = { title: 'Précédente', nav: 'previous' };
  return page.number * capacity;
}

export function audioSlots(state: AudioSnapshot | null, page: Page): Slot[] {
  const slots: Slot[] = Array.from({ length: 15 }, () => ({}));
  slots[0] = { title: 'Retour', nav: 'back', backTo: 'profile' };
  if (!state) {
    slots[2] = { title: 'MultiOutils', icon: '!' };
    return slots;
  }

  if (page.routing) {
    const track = state.tracks.find((item) => item.id === page.routing?.id) ?? page.routing;
    slots[0] = { title: 'Annuler', nav: 'back', backTo: 'mix' };
    slots[7] = { title: page.routeAll ? 'Toutes les pistes' : track.name, icon: page.routeAll ? '≡' : track.icon };
    if (state.status !== 'ready') return slots;
    if (!state.canRoute) {
      // Windows ne permet pas le changement direct : on ouvre son mixeur.
      slots[1] = { title: 'Sortie dans Windows', command: { action: 'windows-mixer' }, icon: '↗', closeRouting: true };
      return slots;
    }
    if (track.locked && !page.routeAll) {
      slots[2] = { title: 'Piste verrouillée', icon: '🔒' };
    } else {
      state.routes.forEach((route, index) => {
        const ready = route.device !== null && route.connected;
        slots[1 + index] = {
          title: route.name,
          icon: ready ? String(index + 1) : '–',
          active: !page.routeAll && ready && track.assigned === route.device,
          disabled: !ready,
          command: ready ? { action: 'route', target: page.routeAll ? 'visible' : track.id, route: index } : undefined,
          closeRouting: ready
        };
        if (!ready) slots[1 + index].title = route.name + (route.device ? ' débranchée' : ' à régler');
      });
      slots[3] = { title: 'Les deux · bientôt', icon: '⇉', disabled: true };
    }
    slots[14] = { title: 'Toutes les pistes', icon: page.routeAll ? '✓' : '≡', active: page.routeAll, toggleAll: true };
    return slots;
  }

  if (page.mode === 'soundboards') {
    const bank = state.banks.find((item) => item.id === page.bank);
    if (bank) slots[0] = { title: 'Banques', nav: 'back', backTo: 'banks' };
    const entries = bank?.clips ?? state.banks;
    const from = paginate(slots, page, entries.length, CONTENT.length);
    entries.slice(from, from + CONTENT.length).forEach((entry, index) => {
      if ('volume' in entry) {
        const clip: AudioClip = entry;
        slots[CONTENT[index]] = {
          title: clip.name, icon: clip.icon || '▶', design: clip.design, active: clip.id === state.playing,
          command: { action: 'play', target: clip.id }
        };
      } else {
        slots[CONTENT[index]] = { title: entry.name, bank: entry.id, icon: '▤' };
      }
    });
    slots[14] = { title: 'Arrêt', icon: '■', command: { action: 'stop' } };
    return slots;
  }

  const master = state.outputs.find((item) => item.id === state.master);
  if (page.mode === 'microphone') {
    const mic = state.inputs.find((item) => item.id === state.microphone);
    if (mic) column(slots, 1, mic, 'mic', mic.muted ? 'Micro coupé' : 'Micro', page.step);
    else slots[1] = { title: 'Micro indisponible' };
    if (master) column(slots, 2, master, 'master', master.muted ? 'PC muet' : 'Audio PC', page.step);
    return slots;
  }

  if (state.status !== 'ready') {
    slots[2] = { title: 'Son indisponible', icon: '!' };
    return slots;
  }
  let col = 1;
  if (master && page.masterColumn) column(slots, col++, master, 'master', 'Volume général', page.step);
  const tracks = state.tracks.filter((item) => item.active || item.muted || item.pinned);
  const capacity = 5 - col;
  const from = paginate(slots, page, tracks.length, capacity);
  tracks.slice(from, from + capacity).forEach((track) => column(slots, col++, track, track.id, track.name, page.step));
  return slots;
}

export function profileManifest(): Record<string, unknown> {
  const entries = Array.from({ length: 15 }, (_, slot) => {
    const pos = (slot % 5) + ',' + Math.floor(slot / 5);
    return [pos, {
      Name: 'Son MultiOutils',
      Settings: { slot },
      State: 0,
      States: [{ FFamily: '', FSize: '', FStyle: '', FUnderline: '', Image: '', Title: '', TitleAlignment: '', TitleColor: '', TitleShow: '' }],
      UUID: AUDIO_KEY
    }];
  });
  return {
    Actions: Object.fromEntries(entries),
    DeviceModel: '20GAA9902',
    InstalledByPluginUUID: 'com.supernon0.multioutils',
    Name: 'MultiOutils Son',
    PreconfiguredName: 'MultiOutils Son',
    Version: '1.0'
  };
}
