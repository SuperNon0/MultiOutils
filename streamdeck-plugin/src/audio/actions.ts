import streamDeck, {
  SingletonAction, type DidReceiveSettingsEvent, type JsonObject, type KeyDownEvent,
  type KeyUpEvent, type WillAppearEvent, type WillDisappearEvent
} from '@elgato/streamdeck';
import type { AudioControl, AudioSnapshot } from '../../../packages/shared/src/audio';
import { AUDIO_KEY, AUDIO_PROFILE, audioSlots, type Mode, type Navigation, type Page, type Slot } from './layout';
import { AUDIO_DARK, designMarkup, renderAudioSlot, type AudioLook } from './render';

const BASE = 'http://127.0.0.1:41320';

type Settings = JsonObject & {
  slot?: number;
  /** Ancienne touche « ouvrir un profil » : mix, soundboards (microphone → mixeur). */
  mode?: string;
  bank?: string;
  masterColumn?: boolean;
  step?: number;
  backIcon?: string;
  previousIcon?: string;
  nextIcon?: string;
  /** Icônes de navigation choisies dans l'atelier MultiOutils (prioritaires sur les images). */
  backDesign?: string;
  previousDesign?: string;
  nextDesign?: string;
  /** Action autonome « Volume général » : couper, monter ou baisser. */
  masterMode?: 'mute' | 'up' | 'down';
};

interface OpenPage extends Page {
  /** Par touche de navigation : une icône de l'atelier, sinon une image enregistrée. */
  icons: Partial<Record<Navigation, { design?: string; image?: string }>>;
}

type Key = KeyDownEvent<Settings>['action'];
interface KeyEntry {
  draw(image: string): Promise<void>;
  device: string;
  slot: number;
  last?: string;
}

const pages = new Map<string, OpenPage>();
const keys = new Map<string, KeyEntry>();
/** Touches « Volume général » posées sur n'importe quel profil. */
const masterKeys = new Map<string, { draw(image: string): Promise<void>; mode: 'mute' | 'up' | 'down'; step: number; last?: string }>();
const watched = (): boolean => keys.size + masterKeys.size > 0;
const held = new Map<string, { slot: Slot; timer: ReturnType<typeof setTimeout>; long: boolean }>();
let snapshot: AudioSnapshot | null = null;
let look = AUDIO_DARK;
let listening = false;
let mutations = Promise.resolve();
/** Icônes de l'atelier déjà dessinées (null : introuvable), vidées quand l'atelier change. */
const designs = new Map<string, string | null>();
const loadingDesigns = new Set<string>();
let designsVersion = -1;

function designFor(id: string | undefined): string | null {
  if (!id) return null;
  if (snapshot && snapshot.icons !== designsVersion) {
    designsVersion = snapshot.icons;
    designs.clear();
  }
  if (designs.has(id)) return designs.get(id) ?? null;
  if (!loadingDesigns.has(id)) {
    loadingDesigns.add(id);
    void get<{ image?: string }>('/icons/render?id=' + encodeURIComponent(id))
      .then((data) => designs.set(id, designMarkup(data.image)))
      // MultiOutils fermé : on réessaiera dans 10 s, sans boucle de requêtes
      .catch(() => { designs.set(id, null); setTimeout(() => designs.get(id) === null && designs.delete(id), 10000); })
      .finally(() => { loadingDesigns.delete(id); draw(); });
  }
  return null;
}

const text = (value: unknown): string | undefined => typeof value === 'string' && value ? value : undefined;

function newPage(settings: Settings = {}, forced?: Mode): OpenPage {
  const { mode, bank, step, masterColumn } = settings;
  const icon = (nav: Navigation) => ({ design: text(settings[nav + 'Design']), image: text(settings[nav + 'Icon']) });
  return {
    mode: forced ?? (mode === 'soundboards' ? mode : 'mix'),
    bank: typeof bank === 'string' ? bank : undefined,
    step: typeof step === 'number' && [2, 5, 10].includes(step) ? step : 5,
    masterColumn: masterColumn === true,
    number: 0,
    icons: { back: icon('back'), next: icon('next'), previous: icon('previous') }
  };
}

function pageFor(device: string): OpenPage {
  let page = pages.get(device);
  if (!page) {
    page = newPage();
    pages.set(device, page);
  }
  return page;
}

/** Image d'une touche « Volume général » (pourcentage en direct). */
export function masterSlot(state: AudioSnapshot | null, mode: 'mute' | 'up' | 'down'): Slot {
  const master = state?.outputs.find((item) => item.id === state.master);
  if (!master) return { title: 'Volume général', icon: '!' };
  const percent = master.volume + ' %';
  if (mode === 'up') return { title: 'Monter · ' + percent, icon: '+', muted: master.muted };
  if (mode === 'down') return { title: 'Baisser · ' + percent, icon: '−', muted: master.muted };
  return { title: 'Général · ' + percent, icon: master.muted ? '🔇' : '🔊', muted: master.muted };
}

function draw(): void {
  for (const key of masterKeys.values()) {
    const image = renderAudioSlot(masterSlot(snapshot, key.mode), look);
    if (image === key.last) continue;
    key.last = image;
    void key.draw(image).catch(() => { key.last = undefined; });
  }
  const available = new Map<string, Slot[]>();
  for (const key of keys.values()) {
    const page = pageFor(key.device);
    if (!available.has(key.device)) available.set(key.device, audioSlots(snapshot, page));
    const slot = available.get(key.device)![key.slot];
    const custom = slot.nav ? page.icons[slot.nav] : undefined;
    const image = renderAudioSlot(slot, look, custom?.image, designFor(custom?.design ?? slot.design));
    if (image === key.last) continue;
    key.last = image;
    void key.draw(image).catch((error) => {
      if (key.last === image) key.last = undefined;
      streamDeck.logger.warn('[audio] dessin', error);
    });
  }
}

async function get<T>(path: string, timeout = 2200): Promise<T> {
  const response = await fetch(BASE + path, { signal: AbortSignal.timeout(timeout) });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.json() as Promise<T>;
}

function accept(next: AudioSnapshot, since?: number): void {
  if (!Array.isArray(next.tracks)) throw new Error('format');
  // since > révision reçue : MultiOutils a redémarré, son compteur repart de zéro.
  const restarted = since !== undefined && next.revision < since;
  if (restarted || !snapshot || next.revision >= snapshot.revision) snapshot = next;
}

/**
 * Tant que des touches du profil Son sont affichées, le plugin attend le
 * prochain changement (la requête reste ouverte côté MultiOutils jusqu'à ce que
 * quelque chose bouge). Aucune requête en boucle quand rien ne change.
 */
async function listen(): Promise<void> {
  if (listening) return;
  listening = true;
  let since = -1;
  while (watched()) {
    try {
      const next = await get<AudioSnapshot>('/audio/state?since=' + since, 30000);
      accept(next, since);
      since = next.revision;
    } catch {
      snapshot = null;
      since = -1;
      draw();
      await new Promise((resolve) => setTimeout(resolve, 2000));
      continue;
    }
    draw();
  }
  listening = false;
}

async function refreshTheme(): Promise<void> {
  if (!watched()) return;
  const next = await get<AudioLook>('/theme').catch(() => null);
  if (!next || ![next.accent, next.background, next.live].every((value) => /^#[0-9a-f]{6}$/i.test(value))) return;
  if (JSON.stringify(next) === JSON.stringify(look)) return;
  look = next;
  draw();
}

/** Envoie une commande à MultiOutils ; renvoie false (et un ⚠ sur la touche) en cas d'échec. */
function send(command: AudioControl, key: Key): Promise<boolean> {
  const result = mutations.then(async () => {
    try {
      const response = await fetch(BASE + '/audio/control', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(command), signal: AbortSignal.timeout(3000)
      });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      accept(await response.json() as AudioSnapshot);
      draw();
      return true;
    } catch (error) {
      streamDeck.logger.warn('[audio]', error);
      await key.showAlert().catch(() => undefined);
      return false;
    }
  });
  mutations = result.then(() => undefined);
  return result;
}

/** Touche qui ouvre le profil Son : « Son : mixeur », « Son : soundboards » (ou l'ancienne touche à choix). */
class AudioProfileOpener extends SingletonAction<Settings> {
  override readonly manifestId: string;
  constructor(id: string, private readonly mode?: Mode) {
    super();
    this.manifestId = 'com.supernon0.multioutils.' + id;
  }

  override async onKeyDown(event: KeyDownEvent<Settings>): Promise<void> {
    const device = event.action.device.id;
    pages.set(device, newPage(event.payload.settings, this.mode));
    try {
      await streamDeck.profiles.switchToProfile(device, AUDIO_PROFILE);
    } catch (error) {
      pages.delete(device);
      streamDeck.logger.warn('[audio] profil', error);
      await event.action.showAlert();
    }
  }
}

class AudioMasterKey extends SingletonAction<Settings> {
  override readonly manifestId = 'com.supernon0.multioutils.audio-master';

  override onWillAppear(event: WillAppearEvent<Settings>): void {
    if (event.action.isKey()) this.register(event.action, event.payload.settings);
  }

  override onDidReceiveSettings(event: DidReceiveSettingsEvent<Settings>): void {
    if (event.action.isKey()) this.register(event.action, event.payload.settings);
  }

  override onWillDisappear(event: WillDisappearEvent<Settings>): void {
    masterKeys.delete(event.action.id);
  }

  private register(key: Key, settings: Settings): void {
    const mode = settings.masterMode === 'up' || settings.masterMode === 'down' ? settings.masterMode : 'mute';
    const step = typeof settings.step === 'number' && [2, 5, 10].includes(settings.step) ? settings.step : 5;
    masterKeys.set(key.id, { draw: (image) => key.setImage(image), mode, step });
    draw();
    void listen();
    void refreshTheme();
  }

  override async onKeyDown(event: KeyDownEvent<Settings>): Promise<void> {
    const key = masterKeys.get(event.action.id);
    const mode = key?.mode ?? 'mute';
    await send(mode === 'mute' ? { action: 'mute', target: 'master' }
      : { action: 'step', target: 'master', value: (mode === 'up' ? 1 : -1) * (key?.step ?? 5) }, event.action);
  }
}

class AudioPanelKey extends SingletonAction<Settings> {
  override readonly manifestId = AUDIO_KEY;

  override onWillAppear(event: WillAppearEvent<Settings>): void {
    if (event.action.isKey()) this.addKey(event.action, event.payload.settings.slot);
  }

  override onDidReceiveSettings(event: DidReceiveSettingsEvent<Settings>): void {
    if (event.action.isKey()) this.addKey(event.action, event.payload.settings.slot);
  }

  private addKey(key: Key, slot: number | undefined): void {
    if (slot === undefined || !Number.isInteger(slot) || slot < 0 || slot > 14) return;
    keys.set(key.id, { draw: (image) => key.setImage(image), device: key.device.id, slot });
    draw();
    void listen();
    void refreshTheme();
  }

  override onWillDisappear(event: WillDisappearEvent<Settings>): void {
    const id = event.action.id;
    clearTimeout(held.get(id)?.timer);
    held.delete(id);
    keys.delete(id);
  }

  override onKeyDown(event: KeyDownEvent<Settings>): void {
    const key = keys.get(event.action.id);
    if (!key || held.has(event.action.id)) return;
    const page = pageFor(key.device);
    const slot = audioSlots(snapshot, page)[key.slot];
    const press = {
      slot, long: false, timer: setTimeout(() => {
        if (!slot.track || page.mode !== 'mix' || page.routing) return;
        press.long = true;
        page.routing = slot.track;
        draw();
      }, 500)
    };
    held.set(event.action.id, press);
  }

  override async onKeyUp(event: KeyUpEvent<Settings>): Promise<void> {
    const id = event.action.id;
    const press = held.get(id);
    if (!press) return;
    clearTimeout(press.timer);
    held.delete(id);
    const key = keys.get(id);
    if (!key || press.long) return;
    const page = pageFor(key.device);
    const { slot } = press;
    if (slot.backTo === 'profile') {
      pages.delete(key.device);
      await streamDeck.profiles.switchToProfile(key.device).catch(() => event.action.showAlert());
      return;
    }
    if (slot.backTo === 'banks') {
      page.bank = undefined;
      page.number = 0;
    }
    if (slot.backTo === 'mix') {
      page.routing = undefined;
      page.routeAll = false;
    }
    if (slot.toggleAll) page.routeAll = !page.routeAll;
    if (slot.nav === 'next') page.number++;
    if (slot.nav === 'previous') page.number = Math.max(0, page.number - 1);
    if (slot.bank) {
      page.bank = slot.bank;
      page.number = 0;
    }
    if (slot.command) {
      if (slot.locked) await event.action.showAlert();
      else if (await send(slot.command, event.action) && slot.closeRouting) {
        page.routing = undefined;
        page.routeAll = false;
      }
    }
    draw();
  }
}

export function registerAudioActions(): void {
  streamDeck.actions.registerAction(new AudioProfileOpener('audio-mixer', 'mix'));
  streamDeck.actions.registerAction(new AudioProfileOpener('audio-soundboards', 'soundboards'));
  streamDeck.actions.registerAction(new AudioProfileOpener('audio-profile'));
  streamDeck.actions.registerAction(new AudioMasterKey());
  streamDeck.actions.registerAction(new AudioPanelKey());
  setInterval(() => void refreshTheme(), 5000);
}
