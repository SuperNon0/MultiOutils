/**
 * Batteries des appareils Logitech G (casque, souris…) lues dans G HUB.
 *
 * G HUB ouvre sur le PC un service WebSocket local (ws://localhost:9010,
 * sous-protocole « json ») : c'est lui qui affiche la batterie dans son
 * application. On lui demande la liste des appareils, la batterie de chacun,
 * et on s'abonne aux changements. Même méthode que LGSTrayBattery et que les
 * plugins Stream Deck « Battery ».
 *
 * Sans dépendance : l'appelant fournit la fonction qui ouvre le WebSocket
 * (`ws` dans le logiciel et dans le plugin Stream Deck).
 */
import type { WsLike } from './ha/socket';

export const GHUB_URL = 'ws://localhost:9010';

export type GhubDeviceType = 'headset' | 'mouse' | 'keyboard' | 'other';

export interface GhubDevice {
  id: string;
  name: string;
  type: GhubDeviceType;
  /** Pourcentage 0 à 100, null tant qu'il n'est pas connu (appareil éteint). */
  level: number | null;
  charging: boolean;
  /** Moment de la dernière lecture de la batterie (ms), null si jamais lue. */
  at: number | null;
}

/** absent : G HUB ne répond pas (fermé ou pas installé). */
export type GhubState = 'off' | 'connecting' | 'connected' | 'absent';

export interface GhubSnapshot {
  state: GhubState;
  devices: GhubDevice[];
}

interface GhubMessage {
  verb?: string;
  path?: string;
  result?: { code?: string };
  payload?: unknown;
}

function typeOf(raw: unknown): GhubDeviceType {
  const v = String(raw ?? '').toLowerCase();
  if (v.includes('headset') || v.includes('audio')) return 'headset';
  if (v.includes('mouse')) return 'mouse';
  if (v.includes('keyboard')) return 'keyboard';
  return 'other';
}

function str(v: unknown, max = 80): string {
  return typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max) : '';
}

/** Appareils avec batterie dans la réponse de GET /devices/list. */
export function parseDeviceList(payload: unknown): Array<Pick<GhubDevice, 'id' | 'name' | 'type'>> {
  const infos = (payload as { deviceInfos?: unknown } | null)?.deviceInfos;
  if (!Array.isArray(infos)) return [];
  const out: Array<Pick<GhubDevice, 'id' | 'name' | 'type'>> = [];
  for (const d of infos) {
    if (!d || typeof d !== 'object') continue;
    const r = d as Record<string, unknown>;
    const id = str(r.id, 64);
    if (!id || !/^[\w.-]+$/.test(id)) continue;
    const caps = (r.capabilities ?? {}) as Record<string, unknown>;
    if (caps.hasBatteryStatus === false) continue;
    const name = str(r.extendedDisplayName) || str(r.displayName) || str(r.name) || id;
    out.push({ id, name, type: typeOf(r.deviceType) });
  }
  return out;
}

/** Batterie lue dans GET /battery/<id>/state ou /battery/state/changed. */
export function parseBatteryState(payload: unknown): { id: string; level: number; charging: boolean } | null {
  if (!payload || typeof payload !== 'object') return null;
  const r = payload as Record<string, unknown>;
  const id = str(r.deviceId, 64);
  const n = typeof r.percentage === 'number' ? r.percentage : Number(r.percentage);
  if (!id || !Number.isFinite(n)) return null;
  return { id, level: Math.min(100, Math.max(0, Math.round(n))), charging: r.charging === true || r.charging === 'true' };
}

export interface GhubOptions {
  /** Ouvre le WebSocket de G HUB (sous-protocole « json »). */
  open: (url: string) => WsLike;
  /** Appelé à chaque changement (état, appareils, niveaux). */
  onChange?: (snap: GhubSnapshot) => void;
  url?: string;
  /** Relecture des batteries (ms) en plus des abonnements. */
  pollMs?: number;
  log?: (...args: unknown[]) => void;
  now?: () => number;
}

const RETRY_MIN = 5_000;
const RETRY_MAX = 60_000;

export class GhubBatteries {
  private ws: WsLike | null = null;
  private state: GhubState = 'off';
  private devices = new Map<string, GhubDevice>();
  private retry = RETRY_MIN;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private running = false;

  constructor(private readonly opts: GhubOptions) {}

  snapshot(): GhubSnapshot {
    return { state: this.state, devices: [...this.devices.values()].map((d) => ({ ...d })) };
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.connect();
    this.pollTimer = setInterval(() => this.readAll(), this.opts.pollMs ?? 60_000);
  }

  stop(): void {
    this.running = false;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    if (this.pollTimer) clearInterval(this.pollTimer);
    this.retryTimer = null;
    this.pollTimer = null;
    const ws = this.ws;
    this.ws = null;
    if (ws) {
      ws.onclose = ws.onerror = ws.onmessage = ws.onopen = null;
      try {
        ws.close();
      } catch {
        /* déjà fermé */
      }
    }
    this.set('off');
  }

  /** Redemande la liste et toutes les batteries (appui sur la touche). */
  refresh(): void {
    if (this.state === 'connected') this.send('GET', '/devices/list');
    else if (this.running && !this.ws) {
      if (this.retryTimer) clearTimeout(this.retryTimer);
      this.retryTimer = null;
      this.retry = RETRY_MIN;
      this.connect();
    }
  }

  private now(): number {
    return this.opts.now ? this.opts.now() : Date.now();
  }

  private set(state: GhubState): void {
    if (this.state === state) return;
    this.state = state;
    this.emit();
  }

  private emit(): void {
    try {
      this.opts.onChange?.(this.snapshot());
    } catch (e) {
      this.opts.log?.('ghub onChange', e);
    }
  }

  private connect(): void {
    if (!this.running) return;
    if (this.state !== 'absent') this.set('connecting');
    let ws: WsLike;
    try {
      ws = this.opts.open(this.opts.url ?? GHUB_URL);
    } catch (e) {
      this.opts.log?.('ghub open', e);
      this.lost();
      return;
    }
    this.ws = ws;
    ws.onopen = () => {
      this.retry = RETRY_MIN;
      this.set('connected');
      this.send('SUBSCRIBE', '/devices/state/changed');
      this.send('SUBSCRIBE', '/battery/state/changed');
      this.send('GET', '/devices/list');
    };
    ws.onmessage = (ev) => this.onMessage(ev.data);
    ws.onerror = () => {
      /* la fermeture suit */
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      this.lost();
    };
  }

  private lost(): void {
    if (!this.running) return;
    this.set('absent');
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      this.connect();
    }, this.retry);
    this.retry = Math.min(RETRY_MAX, this.retry * 2);
  }

  private send(verb: string, path: string): void {
    const ws = this.ws;
    if (!ws || ws.readyState !== 1) return;
    try {
      ws.send(JSON.stringify({ msgId: '', verb, path }));
    } catch (e) {
      this.opts.log?.('ghub send', e);
    }
  }

  private readAll(): void {
    for (const id of this.devices.keys()) this.send('GET', `/battery/${id}/state`);
  }

  /** Message de G HUB (public pour les essais). */
  onMessage(data: unknown): void {
    let m: GhubMessage;
    try {
      m = JSON.parse(typeof data === 'string' ? data : String(data)) as GhubMessage;
    } catch {
      return;
    }
    const path = typeof m.path === 'string' ? m.path : '';
    if (path === '/devices/list') {
      if (m.result?.code && m.result.code !== 'SUCCESS') return; // G HUB démarre encore
      const list = parseDeviceList(m.payload);
      const next = new Map<string, GhubDevice>();
      for (const d of list) {
        const old = this.devices.get(d.id);
        next.set(d.id, { ...d, level: old?.level ?? null, charging: old?.charging ?? false, at: old?.at ?? null });
      }
      this.devices = next;
      this.emit();
      this.readAll();
      return;
    }
    if (path === '/devices/state/changed') {
      // appareil branché, allumé ou éteint : on relit tout
      this.send('GET', '/devices/list');
      return;
    }
    const one = /^\/battery\/([\w.-]+)\/state$/.exec(path);
    if (path === '/battery/state/changed' || one) {
      const b = parseBatteryState(m.payload);
      if (!b) {
        // appareil éteint ou hors de portée : niveau inconnu
        const d = one ? this.devices.get(one[1]!) : undefined;
        if (d && d.level !== null) {
          d.level = null;
          d.charging = false;
          this.emit();
        }
        return;
      }
      const d = this.devices.get(b.id);
      if (!d) {
        // batterie d'un appareil pas encore dans la liste
        this.send('GET', '/devices/list');
        return;
      }
      const changed = d.level !== b.level || d.charging !== b.charging;
      d.level = b.level;
      d.charging = b.charging;
      d.at = this.now();
      if (changed) this.emit();
    }
  }
}
