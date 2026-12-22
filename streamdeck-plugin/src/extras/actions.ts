/**
 * Trois touches de plus : Minuteur, État d'un site de la Passerelle,
 * Dernière couleur prise à la pipette. Elles dessinent leur image elles-mêmes.
 */
import streamDeck, {
  action,
  SingletonAction,
  type DidReceiveSettingsEvent,
  type JsonObject,
  type KeyDownEvent,
  type KeyUpEvent,
  type WillAppearEvent,
  type WillDisappearEvent
} from '@elgato/streamdeck';
import { colorImage, siteImage, timerImage, type SiteInfo, type SiteView } from './render';
import { durationOf, newTimer, press, remaining, reset, tick, withDuration, type TimerSettings, type TimerState } from './timer';

const APP = 'http://127.0.0.1:41320';
const LONG_PRESS_MS = 450;

/** Surface minimale d'une touche. */
interface Key {
  id: string;
  setImage(image?: string): Promise<void>;
  setTitle(title: string): Promise<void>;
  showOk(): Promise<void>;
  showAlert(): Promise<void>;
}

async function get<T>(path: string, ms = 2500): Promise<T | null> {
  try {
    const r = await fetch(APP + path, { signal: AbortSignal.timeout(ms) });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

async function post<T>(path: string): Promise<T | null> {
  try {
    const r = await fetch(APP + path, { method: 'POST', signal: AbortSignal.timeout(3000) });
    return r.ok ? ((await r.json().catch(() => ({}))) as T) : null;
  } catch {
    return null;
  }
}

/** N'envoie l'image au Deck que si elle a changé. */
class Painter {
  private last = new Map<string, string>();
  async paint(key: Key, image: string): Promise<void> {
    if (this.last.get(key.id) === image) return;
    this.last.set(key.id, image);
    await key.setImage(image);
  }
  forget(id: string): void {
    this.last.delete(id);
  }
}

/** Appui court / appui long sur une touche. */
class Hold {
  private timers = new Map<string, { timer?: ReturnType<typeof setTimeout>; held: boolean }>();
  down(id: string, onLong: () => void): void {
    const h = { held: false, timer: undefined as ReturnType<typeof setTimeout> | undefined };
    h.timer = setTimeout(() => {
      h.timer = undefined;
      h.held = true;
      onLong();
    }, LONG_PRESS_MS);
    this.timers.set(id, h);
  }
  /** true si c'était un appui court. */
  up(id: string): boolean {
    const h = this.timers.get(id);
    this.timers.delete(id);
    if (!h) return false;
    if (h.timer) clearTimeout(h.timer);
    return !h.held;
  }
}

// ── Minuteur ────────────────────────────────────────────────────────────

interface TimerEntry {
  key: Key;
  settings: TimerSettings;
  timer: TimerState;
}

const timers = new Map<string, TimerEntry>();
/** Gardé quand la touche disparaît (changement de page) : le minuteur continue. */
const timerMemory = new Map<string, { timer: TimerState; settings: TimerSettings }>();
const timerPaint = new Painter();
const timerHold = new Hold();
let flash = false;
let timerLoop: ReturnType<typeof setInterval> | null = null;

function timerName(s: TimerSettings): string {
  return typeof s.nom === 'string' ? s.nom.slice(0, 40) : '';
}

function remember(e: TimerEntry): void {
  timerMemory.set(e.key.id, { timer: e.timer, settings: e.settings });
}

async function drawTimer(e: TimerEntry): Promise<void> {
  const now = Date.now();
  await timerPaint.paint(
    e.key,
    timerImage({
      state: e.timer.state,
      remainingMs: remaining(e.timer, now),
      durationMs: e.timer.durationMs,
      name: timerName(e.settings),
      flash
    })
  );
}

function onRang(settings: TimerSettings): void {
  if (settings.prevenir === false) return;
  const nom = timerName(settings);
  void post(`/streamdeck/minuteur?nom=${encodeURIComponent(nom)}`);
}

/** Boucle des minuteurs : tourne tant qu'un minuteur est en marche ou sonne. */
function ensureLoop(): void {
  if (timerLoop) return;
  timerLoop = setInterval(() => {
    const now = Date.now();
    flash = !flash;
    let active = false;
    // minuteurs dont la touche n'est pas affichée : ils sonnent quand même
    for (const [id, m] of timerMemory) {
      if (timers.has(id)) continue;
      const r = tick(m.timer, now);
      if (r.rang) {
        m.timer = r.timer;
        onRang(m.settings);
      }
      if (r.timer.state === 'running') active = true;
    }
    for (const e of timers.values()) {
      const r = tick(e.timer, now);
      if (r.rang) {
        e.timer = r.timer;
        remember(e);
        onRang(e.settings);
      }
      if (e.timer.state === 'running' || e.timer.state === 'done') active = true;
      void drawTimer(e);
    }
    if (!active && timerLoop) {
      clearInterval(timerLoop);
      timerLoop = null;
    }
  }, 500);
}

@action({ UUID: 'com.supernon0.multioutils.timer' })
export class TimerKey extends SingletonAction<JsonObject> {
  override async onWillAppear(ev: WillAppearEvent<JsonObject>): Promise<void> {
    const key = ev.action as unknown as Key;
    const settings = (ev.payload.settings ?? {}) as TimerSettings;
    const known = timerMemory.get(key.id)?.timer;
    const timer = known ? withDuration(known, durationOf(settings)) : newTimer(durationOf(settings));
    const e: TimerEntry = { key, settings, timer };
    timers.set(key.id, e);
    timerPaint.forget(key.id);
    await key.setTitle('');
    await drawTimer(e);
    if (timer.state === 'running' || timer.state === 'done') ensureLoop();
  }
  override onWillDisappear(ev: WillDisappearEvent<JsonObject>): void {
    const id = (ev.action as unknown as Key).id;
    const e = timers.get(id);
    if (e) remember(e);
    timers.delete(id);
  }
  override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<JsonObject>): Promise<void> {
    const e = timers.get((ev.action as unknown as Key).id);
    if (!e) return;
    e.settings = (ev.payload.settings ?? {}) as TimerSettings;
    e.timer = withDuration(e.timer, durationOf(e.settings));
    remember(e);
    await drawTimer(e);
  }
  override onKeyDown(ev: KeyDownEvent<JsonObject>): void {
    const id = (ev.action as unknown as Key).id;
    timerHold.down(id, () => {
      const e = timers.get(id);
      if (!e) return;
      e.timer = reset(e.timer);
      remember(e);
      void drawTimer(e);
    });
  }
  override async onKeyUp(ev: KeyUpEvent<JsonObject>): Promise<void> {
    const id = (ev.action as unknown as Key).id;
    if (!timerHold.up(id)) return;
    const e = timers.get(id);
    if (!e) return;
    e.timer = press(e.timer, Date.now());
    remember(e);
    await drawTimer(e);
    if (e.timer.state === 'running') ensureLoop();
  }
}

// ── État d'un site de la Passerelle ─────────────────────────────────────

interface SitesAnswer {
  horsLigne: boolean;
  connexion: boolean;
  sites: SiteInfo[];
}

const siteKeys = new Map<string, { key: Key; siteId: number | null }>();
const sitePaint = new Painter();
const siteHold = new Hold();
let sitesData: SitesAnswer | null = null;
let sitesLoop: ReturnType<typeof setInterval> | null = null;
let sitesTurn = 0;

function siteIdOf(settings: JsonObject | undefined): number | null {
  const v = settings?.siteId;
  const n = typeof v === 'string' ? Number(v) : v;
  return typeof n === 'number' && Number.isInteger(n) && n >= 0 && v !== '' ? n : null;
}

export function siteView(data: SitesAnswer | null, siteId: number | null): SiteView {
  if (siteId == null) return { kind: 'none' };
  if (!data) return { kind: 'app' };
  const site = data.sites.find((s) => s.id === siteId);
  if (data.connexion) return { kind: 'login', site };
  if (data.horsLigne) return { kind: 'offline', site };
  return site ? { kind: 'site', site } : { kind: 'missing' };
}

async function drawSites(): Promise<void> {
  for (const s of siteKeys.values()) await sitePaint.paint(s.key, siteImage(siteView(sitesData, s.siteId)));
}

async function readSites(relire = false): Promise<void> {
  const turn = ++sitesTurn;
  const data = await get<SitesAnswer>(`/passerelle/sites${relire ? '?relire=1' : ''}`, relire ? 12000 : 2500);
  if (turn !== sitesTurn) return;
  sitesData = data && Array.isArray(data.sites) ? data : null;
  await drawSites();
}

let sitesTicks = 0;
function startSitesLoop(): void {
  if (sitesLoop) return;
  // Toutes les 15 s ; une fois par minute, le logiciel relit la liste du hub.
  sitesLoop = setInterval(() => {
    if (!siteKeys.size) {
      if (sitesLoop) clearInterval(sitesLoop);
      sitesLoop = null;
      return;
    }
    sitesTicks = (sitesTicks + 1) % 4;
    void readSites(sitesTicks === 0);
  }, 15_000);
}

@action({ UUID: 'com.supernon0.multioutils.site-status' })
export class SiteStatusKey extends SingletonAction<JsonObject> {
  override async onWillAppear(ev: WillAppearEvent<JsonObject>): Promise<void> {
    const key = ev.action as unknown as Key;
    siteKeys.set(key.id, { key, siteId: siteIdOf(ev.payload.settings) });
    sitePaint.forget(key.id);
    await key.setTitle('');
    await drawSites();
    startSitesLoop();
    void readSites();
  }
  override onWillDisappear(ev: WillDisappearEvent<JsonObject>): void {
    siteKeys.delete((ev.action as unknown as Key).id);
  }
  override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<JsonObject>): Promise<void> {
    const s = siteKeys.get((ev.action as unknown as Key).id);
    if (!s) return;
    s.siteId = siteIdOf(ev.payload.settings);
    await drawSites();
  }
  override onKeyDown(ev: KeyDownEvent<JsonObject>): void {
    const key = ev.action as unknown as Key;
    // appui long : relire l'état tout de suite
    siteHold.down(key.id, () => {
      void readSites(true).then(() => (sitesData ? key.showOk() : key.showAlert()));
    });
  }
  override async onKeyUp(ev: KeyUpEvent<JsonObject>): Promise<void> {
    const key = ev.action as unknown as Key;
    if (!siteHold.up(key.id)) return;
    const id = siteKeys.get(key.id)?.siteId;
    if (id == null) return key.showAlert();
    const r = await post<{ ok?: boolean }>(`/passerelle/ouvrir?id=${id}`);
    if (!r?.ok) await key.showAlert();
  }
}

// ── Dernière couleur prise ──────────────────────────────────────────────

const colorKeys = new Map<string, Key>();
const colorPaint = new Painter();
const colorHold = new Hold();
let lastHex: string | null = null;
let colorLoop: ReturnType<typeof setInterval> | null = null;
let colorsRead = false;

async function readColor(): Promise<void> {
  const data = await get<{ colors?: string[] }>('/colorpicker/colors');
  colorsRead = data != null;
  lastHex = data?.colors?.[0] ?? null;
  for (const key of colorKeys.values()) await colorPaint.paint(key, colorImage(lastHex));
}

async function startPipette(key: Key): Promise<void> {
  if (!(await post('/command/colorpicker.start'))) await key.showAlert();
}

@action({ UUID: 'com.supernon0.multioutils.color-last' })
export class ColorLastKey extends SingletonAction<JsonObject> {
  override async onWillAppear(ev: WillAppearEvent<JsonObject>): Promise<void> {
    const key = ev.action as unknown as Key;
    colorKeys.set(key.id, key);
    colorPaint.forget(key.id);
    await colorPaint.paint(key, colorImage(lastHex));
    if (!colorLoop) {
      colorLoop = setInterval(() => {
        if (!colorKeys.size) {
          if (colorLoop) clearInterval(colorLoop);
          colorLoop = null;
          return;
        }
        void readColor();
      }, 2000);
    }
    void readColor();
  }
  override onWillDisappear(ev: WillDisappearEvent<JsonObject>): void {
    colorKeys.delete((ev.action as unknown as Key).id);
  }
  override onKeyDown(ev: KeyDownEvent<JsonObject>): void {
    const key = ev.action as unknown as Key;
    // appui long : prendre une nouvelle couleur
    colorHold.down(key.id, () => void startPipette(key));
  }
  override async onKeyUp(ev: KeyUpEvent<JsonObject>): Promise<void> {
    const key = ev.action as unknown as Key;
    if (!colorHold.up(key.id)) return;
    if (colorsRead && !lastHex) return startPipette(key);
    const r = await post<{ ok?: boolean; hex?: string }>('/colorpicker/copy-last');
    if (r?.ok) {
      await key.showOk();
      void readColor();
    } else if (r) {
      await startPipette(key); // aucune couleur encore : on en prend une
    } else {
      await key.showAlert(); // logiciel fermé
    }
  }
}

export function registerExtraActions(): void {
  streamDeck.actions.registerAction(new TimerKey());
  streamDeck.actions.registerAction(new SiteStatusKey());
  streamDeck.actions.registerAction(new ColorLastKey());
}
