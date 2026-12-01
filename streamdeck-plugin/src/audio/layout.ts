import type { AudioControl, AudioDevice, AudioSnapshot, AudioTrack } from '../../../packages/shared/src/audio';

export const AUDIO_PROFILE = 'profiles/multioutils-son';
export const AUDIO_KEY = 'com.supernon0.multioutils.audio-panel';

export type Navigation = 'back' | 'previous' | 'next';

export interface Page {
  number: number;
  masterColumn?: boolean;
  step: number;
}

export interface Slot {
  title?: string;
  icon?: string;
  muted?: boolean;
  active?: boolean;
  gauge?: 'upper' | 'lower';
  volume?: number;
  nav?: Navigation;
  backTo?: 'profile';
  command?: AudioControl;
}

type VolumeTarget = AudioTrack | AudioDevice;

/**
 * Une colonne de trois touches : logo (appui = muet), puis + et − avec la jauge
 * de volume dessinée à cheval sur les deux touches.
 */
function column(slots: Slot[], col: number, target: VolumeTarget, id: string, title: string, step: number): void {
  const track = 'active' in target ? target : undefined;
  const { muted, volume } = target;
  slots[col] = { title, icon: track?.icon, muted, active: track?.active, command: { action: 'mute', target: id } };
  for (const [index, gauge, direction] of [[col + 5, 'upper', 1], [col + 10, 'lower', -1]] as const) {
    slots[index] = { gauge, volume, muted, command: { action: 'step', target: id, value: direction * step } };
  }
}

function paginate(slots: Slot[], page: Page, count: number, capacity: number): number {
  const last = Math.max(0, Math.ceil(count / capacity) - 1);
  page.number = Math.min(page.number, last);
  if (page.number < last) slots[5] = { title: 'Suivante', nav: 'next' };
  if (page.number > 0) slots[10] = { title: 'Précédente', nav: 'previous' };
  return page.number * capacity;
}

/**
 * Les 15 touches du profil Son : colonne 1 = navigation, puis une colonne par
 * application (4 par page, 3 si le volume général occupe la colonne 2).
 */
export function audioSlots(state: AudioSnapshot | null, page: Page): Slot[] {
  const slots: Slot[] = Array.from({ length: 15 }, () => ({}));
  slots[0] = { title: 'Retour', nav: 'back', backTo: 'profile' };
  if (!state) {
    slots[2] = { title: 'MultiOutils fermé', icon: '!' };
    return slots;
  }
  if (state.status !== 'ready') {
    slots[2] = { title: 'Son indisponible', icon: '!' };
    return slots;
  }
  const master = state.outputs.find((item) => item.id === state.master);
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
