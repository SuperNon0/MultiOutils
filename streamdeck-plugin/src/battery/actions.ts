/**
 * Touche « Batterie » : niveau du casque ou de la souris Logitech (G HUB).
 *
 * Le niveau vient du logiciel MultiOutils (GET /batteries) ; s'il est fermé,
 * le plugin lit G HUB lui-même (même client, packages/shared/src/ghub.ts).
 * Appui : relire tout de suite.
 */
import streamDeck, {
  action,
  SingletonAction,
  type DidReceiveSettingsEvent,
  type JsonObject,
  type JsonValue,
  type KeyDownEvent,
  type SendToPluginEvent,
  type WillAppearEvent,
  type WillDisappearEvent
} from '@elgato/streamdeck';
import WebSocket from 'ws';
import { GhubBatteries, type GhubDevice, type GhubSnapshot } from '../../../packages/shared/src/ghub';
import type { WsLike } from '../../../packages/shared/src/ha/socket';
import { get, Painter, type Key } from '../extras/shared';
import { batteryImage, CHARGE_FRAMES, cleanHex, type BatteryView } from './render';

export interface BatterySettings {
  deviceId?: string;
  nom?: string;
  fond?: string;
  /** Couleur de l'écriture (absente = selon le fond). */
  texte?: string;
  /** Couleur du contour de la batterie (absente = celle de l'écriture). */
  contour?: string;
  pourcentage?: boolean;
  afficherNom?: boolean;
  animation?: boolean;
}

const keys = new Map<string, { key: Key; settings: BatterySettings }>();
const paint = new Painter();
let snap: GhubSnapshot | null = null;
let fromApp = false;
let frame = 0;
let readLoop: ReturnType<typeof setInterval> | null = null;
let animLoop: ReturnType<typeof setInterval> | null = null;
let direct: GhubBatteries | null = null;

/** Nom court par défaut : « Casque », « Souris », sinon le nom G HUB. */
export function defaultName(d: Pick<GhubDevice, 'type' | 'name'>): string {
  if (d.type === 'headset') return 'Casque';
  if (d.type === 'mouse') return 'Souris';
  if (d.type === 'keyboard') return 'Clavier';
  return d.name;
}

export function batteryView(data: GhubSnapshot | null, s: BatterySettings, f: number): BatteryView {
  const colors = {
    background: cleanHex(s.fond),
    ...(s.texte ? { ink: cleanHex(s.texte) } : {}),
    ...(s.contour ? { outline: cleanHex(s.contour) } : {})
  };
  if (!s.deviceId) return { kind: 'none', ...colors };
  if (!data || data.state !== 'connected') return { kind: 'app', ...colors };
  const d = data.devices.find((x) => x.id === s.deviceId);
  const custom = typeof s.nom === 'string' ? s.nom.trim().slice(0, 30) : '';
  const name = s.afficherNom === false ? '' : custom || (d ? defaultName(d) : '');
  if (!d || d.level === null) return { kind: 'off', ...colors, name };
  return {
    kind: 'level',
    ...colors,
    name,
    level: d.level,
    charging: d.charging,
    showPercent: s.pourcentage !== false,
    frame: s.animation === false ? 0 : f
  };
}

async function drawAll(): Promise<void> {
  for (const k of keys.values()) await paint.paint(k.key, batteryImage(batteryView(snap, k.settings, frame)));
  syncAnimation();
}

/** L'animation ne tourne que si une touche montre un appareil en charge. */
function syncAnimation(): void {
  const needed = [...keys.values()].some((k) => {
    const v = batteryView(snap, k.settings, 1);
    return v.kind === 'level' && v.charging && k.settings.animation !== false;
  });
  if (needed && !animLoop) {
    animLoop = setInterval(() => {
      frame = (frame + 1) % CHARGE_FRAMES;
      void drawAll();
    }, 700);
  } else if (!needed && animLoop) {
    clearInterval(animLoop);
    animLoop = null;
    frame = 0;
  }
}

function startDirect(): void {
  if (direct) return;
  direct = new GhubBatteries({
    open: (url) => new WebSocket(url, 'json', { origin: 'file://', handshakeTimeout: 4000 }) as unknown as WsLike,
    onChange: (s) => {
      if (fromApp) return;
      snap = s;
      void drawAll();
    }
  });
  direct.start();
}

function stopDirect(): void {
  direct?.stop();
  direct = null;
}

async function read(relire = false): Promise<void> {
  const data = await get<GhubSnapshot>(`/batteries${relire ? '?relire=1' : ''}`);
  if (data && Array.isArray(data.devices)) {
    fromApp = true;
    stopDirect();
    snap = data;
  } else {
    // logiciel fermé : le plugin lit G HUB lui-même
    fromApp = false;
    startDirect();
    if (relire) direct?.refresh();
    snap = direct?.snapshot() ?? null;
  }
  await drawAll();
}

function startLoop(): void {
  if (readLoop) return;
  readLoop = setInterval(() => {
    if (!keys.size) {
      if (readLoop) clearInterval(readLoop);
      readLoop = null;
      stopDirect();
      syncAnimation();
      return;
    }
    void read();
  }, 10_000);
}

@action({ UUID: 'com.supernon0.multioutils.battery' })
export class BatteryKey extends SingletonAction<JsonObject> {
  override async onWillAppear(ev: WillAppearEvent<JsonObject>): Promise<void> {
    const key = ev.action as unknown as Key;
    keys.set(key.id, { key, settings: (ev.payload.settings ?? {}) as BatterySettings });
    paint.forget(key.id);
    await key.setTitle('');
    await drawAll();
    startLoop();
    void read();
  }
  override onWillDisappear(ev: WillDisappearEvent<JsonObject>): void {
    keys.delete((ev.action as unknown as Key).id);
    syncAnimation();
  }
  override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<JsonObject>): Promise<void> {
    const k = keys.get((ev.action as unknown as Key).id);
    if (!k) return;
    k.settings = (ev.payload.settings ?? {}) as BatterySettings;
    await drawAll();
  }
  override async onKeyDown(ev: KeyDownEvent<JsonObject>): Promise<void> {
    const key = ev.action as unknown as Key;
    await read(true);
    // G HUB répond en une fraction de seconde : on redessine juste après
    setTimeout(() => void read(), 1200);
    const v = batteryView(snap, keys.get(key.id)?.settings ?? {}, 0);
    if (v.kind === 'app') await key.showAlert();
  }
  override async onSendToPlugin(ev: SendToPluginEvent<JsonValue, JsonObject>): Promise<void> {
    const p = ev.payload as { cmd?: string } | null;
    if (p?.cmd !== 'devices') return;
    if (!snap) await read();
    await streamDeck.ui.current?.sendToPropertyInspector({
      cmd: 'devices',
      state: snap?.state ?? 'off',
      devices: (snap?.devices ?? []).map((d) => ({ id: d.id, name: d.name, type: d.type, level: d.level, charging: d.charging }))
    });
  }
}

export function registerBatteryActions(): void {
  streamDeck.actions.registerAction(new BatteryKey());
}
