import { BrowserWindow, ipcMain, screen } from 'electron';
import type { MenuItemConstructorOptions } from 'electron';
import { randomUUID } from 'node:crypto';
import type {
  AutoclickConfig,
  AutoclickPoint,
  AutoclickProfile,
  AutoclickState,
  AutoclickStore
} from '../../../common/types';
import { DEFAULT_AUTOCLICK } from '../../../common/types';
import type { MainHostContext, MainToolModule } from '../../module-registry';
import {
  clickerAvailable,
  clickerError,
  cursorControlAvailable,
  ensureClicker,
  gesturesAvailable,
  keyboardAvailable,
  moveCursor,
  performClick,
  readCursor,
  readHeld,
  sendButton,
  sendKey,
  sendVirtualKey
} from './clicker';
import { cleanGestures, GesturePlayer, GestureRecorder, MAX_RECORD_MS } from './gestures';
import { keyChord } from '../../../common/autoclick-keys';
import { actionOf, missingPoints, movedByHand, plannedClicks, targetPoints } from './sequence';

const STORE_KEY = 'autoclick.store';
const LEGACY_KEY = 'autoclick.config'; // v0.4.0 : config unique
const SHORTCUT_ID = 'autoclick.toggle';
const PROGRESS_MS = 100;
/** Une touche reste enfoncée ce temps-là : plus court, certains jeux ne la voient pas. */
const KEY_HOLD_MS = 25;
/** Relevé du clavier et de la souris pendant l'enregistrement. */
const RECORD_EVERY_MS = 8;
/** Lancé depuis la fenêtre de MultiOutils : le temps d'aller dans le jeu. */
const FROM_APP_DELAY_MS = 3000;

/** Intervalle total (ms) entre deux clics, plancher à 1 ms. */
function intervalMs(cfg: AutoclickConfig): number {
  const total =
    cfg.hours * 3_600_000 +
    cfg.minutes * 60_000 +
    cfg.seconds * 1000 +
    cfg.milliseconds;
  return Math.max(1, Math.round(total));
}

/**
 * Module « Autoclic » (docs/00 §9.5) : clique automatiquement à la position du
 * curseur, ou à plusieurs endroits enregistrés dans l'ordre, selon des PROFILS
 * nommés. Option : s'arrêter dès que la souris est bougée à la main. Pilotable depuis l'app, un raccourci global
 * et le Stream Deck (une action « profil » dont la liste se met à jour toute
 * seule via le service localhost). Un seul profil s'exécute à la fois.
 */
export function createAutoclickerMainModule(): MainToolModule {
  let ctx: MainHostContext;
  let timer: NodeJS.Timeout | null = null;
  let runningId: string | null = null;
  let remaining = 0; // > 0 : clics restants ; -1 : illimité
  let done = 0;
  let startedAt: number | null = null;
  let stoppedAt: number | null = null;
  let lastProfileId: string | null = null;
  let runTarget: number | null = null;
  let lastShortcut = '';
  // Série en cours : endroits à cliquer, prochain endroit, et position où la
  // souris devrait être (pour voir si elle a été bougée à la main).
  let runPoints: AutoclickPoint[] = [];
  let pointIndex = 0;
  let expectedPos: AutoclickPoint | null = null;
  /** Relâche ce qui est resté enfoncé (touche ou gestes) quand on arrête. */
  let release: (() => void) | null = null;
  let recorder: { profileId: string; startedAt: number; gestures: GestureRecorder; timer: NodeJS.Timeout } | null = null;

  const kvGet = (key: string): string | null => {
    const row = ctx.db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as
      | { value: string }
      | undefined;
    return row?.value ?? null;
  };
  const kvSet = (key: string, value: string): void => {
    ctx.db
      .prepare(
        'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
      )
      .run(key, value);
  };

  const makeProfile = (name: string, base?: Partial<AutoclickConfig>): AutoclickProfile => ({
    ...DEFAULT_AUTOCLICK,
    ...base,
    // en dernier : une copie ne garde ni l'identité ni le nom du profil copié
    id: `p_${randomUUID().replaceAll('-', '').slice(0, 10)}`,
    name
  });

  const saveStore = (store: AutoclickStore): void =>
    kvSet(STORE_KEY, JSON.stringify(store));

  /** Charge le magasin, migre l'ancienne config unique, garantit ≥ 1 profil. */
  const getStore = (): AutoclickStore => {
    const raw = kvGet(STORE_KEY);
    let store: AutoclickStore | null = null;
    if (raw) {
      try {
        store = JSON.parse(raw) as AutoclickStore;
      } catch {
        store = null;
      }
    }
    if (!store || !Array.isArray(store.profiles) || store.profiles.length === 0) {
      // Migration depuis la 0.4.0 (clé autoclick.config) ou amorçage par défaut.
      let base: Partial<AutoclickConfig> = {};
      let shortcut = 'F6';
      const legacy = kvGet(LEGACY_KEY);
      if (legacy) {
        try {
          const old = JSON.parse(legacy) as Partial<AutoclickConfig> & { shortcut?: string };
          base = old;
          if (typeof old.shortcut === 'string') shortcut = old.shortcut;
        } catch {
          // ignore
        }
      }
      const profile = makeProfile('Profil 1', base);
      store = { profiles: [profile], selectedId: profile.id, shortcut };
      saveStore(store);
    }
    // Garde-fous : selectedId valide, shortcut défini.
    if (typeof store.shortcut !== 'string') store.shortcut = 'F6';
    if (!store.profiles.some((p) => p.id === store!.selectedId)) {
      store.selectedId = store.profiles[0]?.id ?? null;
    }
    return store;
  };

  const getState = (): AutoclickState => ({
    runningProfileId: runningId,
    remaining: remaining < 0 ? null : remaining,
    done,
    pointIndex: runningId && runPoints.length > 0 ? pointIndex : null,
    recording: recorder ? { profileId: recorder.profileId, startedAt: recorder.startedAt, count: recorder.gestures.count } : null,
    available: clickerAvailable()
  });

  let lastBroadcast = 0;
  const broadcastState = (): void => {
    lastBroadcast = Date.now();
    ctx.broadcast('autoclick:state', getState());
  };
  /** Compteur pendant les clics : 10 fois par seconde au plus, même à 1 ms d'intervalle. */
  const broadcastProgress = (): void => {
    if (Date.now() - lastBroadcast >= PROGRESS_MS) broadcastState();
  };
  const broadcastStore = (): void => ctx.broadcast('autoclick:store', getStore());

  const letGo = (): void => {
    release?.();
    release = null;
  };
  /** Texte d'une notification : clics, appuis ou tours selon le profil. */
  const said = (key: string, id: string | null): string => {
    const profile = getStore().profiles.find((p) => p.id === id);
    const what = profile ? actionOf(profile) : 'mouse';
    return ctx.i18n.t(`autoclick.notif.${key}`, { name: profile?.name ?? '', n: ctx.i18n.t(`autoclick.done.${what}`, { n: done }) });
  };

  const stop = (notify: boolean): void => {
    if (timer) clearTimeout(timer);
    timer = null;
    letGo();
    if (!runningId) return;
    const text = said('stopped', runningId);
    runningId = null;
    stoppedAt = Date.now();
    if (notify) ctx.notify(text);
    ctx.events.emit('tray-refresh');
    broadcastState();
  };

  /** Arrêt parce que la souris a été bougée à la main. */
  const stopMoved = (): void => {
    timer = null;
    letGo();
    const text = said('moved', runningId);
    runningId = null;
    stoppedAt = Date.now();
    ctx.notify(text);
    ctx.events.emit('tray-refresh');
    broadcastState();
  };

  /** Souris bougée à la main depuis le dernier geste (si le profil le surveille) ? */
  const handMoved = (profile: AutoclickProfile): boolean => {
    if (profile.stopOnMove !== true || !expectedPos || !cursorControlAvailable()) return false;
    const now = readCursor();
    return !!now && movedByHand(expectedPos, now);
  };

  /** Un clic, un appui ou un tour de plus ; false = c'était le dernier. */
  const counted = (): boolean => {
    done += 1;
    if (remaining > 0) {
      remaining -= 1;
      if (remaining === 0) {
        timer = null;
        letGo();
        const text = said('done', runningId);
        runningId = null;
        stoppedAt = Date.now();
        ctx.notify(text);
        ctx.events.emit('tray-refresh');
        broadcastState();
        return false;
      }
    }
    broadcastProgress();
    return true;
  };

  /** Touche répétée : enfoncée un court instant, puis relâchée. */
  const tickKey = (profile: AutoclickProfile, interval: number, chord: NonNullable<ReturnType<typeof keyChord>>): void => {
    if (handMoved(profile)) return stopMoved();
    if (profile.stopOnMove === true && !expectedPos) expectedPos = readCursor();
    for (const key of chord) sendKey(key, true);
    release = () => {
      for (const key of [...chord].reverse()) sendKey(key, false);
    };
    const hold = Math.min(KEY_HOLD_MS, Math.floor(interval / 2));
    const up = (): void => {
      letGo();
      if (counted()) timer = setTimeout(() => tickKey(profile, interval, chord), Math.max(1, interval - hold));
    };
    if (hold < 4) up();
    else timer = setTimeout(up, hold);
  };

  /** Gestes enregistrés : rejoués à la même vitesse, puis l'intervalle, puis encore. */
  const playGestures = (profile: AutoclickProfile, interval: number, player: GesturePlayer): void => {
    release = () => player.release();
    const start = Date.now();
    const next = (): void => {
      if (handMoved(profile)) return stopMoved();
      if (profile.stopOnMove === true && !expectedPos) expectedPos = readCursor();
      while (player.nextAt !== null && start + player.nextAt <= Date.now()) {
        const point = player.step();
        if (point) expectedPos = readCursor() ?? point;
      }
      if (player.nextAt === null) {
        player.rewind();
        if (counted()) timer = setTimeout(() => playGestures(profile, interval, player), interval);
        return;
      }
      // au plus 100 ms : une longue attente laisse quand même voir la souris bouger
      timer = setTimeout(next, Math.min(PROGRESS_MS, Math.max(1, start + player.nextAt - Date.now())));
    };
    next();
  };

  const tick = (profile: AutoclickProfile, interval: number): void => {
    const watch = profile.stopOnMove === true && cursorControlAvailable();
    if (handMoved(profile)) return stopMoved();
    if (runPoints.length > 0) {
      const point = runPoints[pointIndex];
      moveCursor(point);
      // Windows peut ramener le curseur sur un écran existant : on retient
      // l'endroit où il est vraiment.
      expectedPos = readCursor() ?? point;
      pointIndex = (pointIndex + 1) % runPoints.length;
    } else if (watch && !expectedPos) {
      // Là où est la souris : la référence est prise au premier clic, après
      // le délai de démarrage (le temps de placer la souris).
      expectedPos = readCursor();
    }
    performClick(profile.button, profile.clickType === 'double');
    if (counted()) timer = setTimeout(() => tick(profile, interval), interval);
  };

  const refuse = (text: string): void => {
    ctx.notify(text, undefined, { error: true });
    broadcastState();
  };

  const startProfile = async (id: string, fromApp = false): Promise<void> => {
    if (recorder) return;
    const store = getStore();
    const profile = store.profiles.find((p) => p.id === id);
    if (!profile) return;
    const ok = await ensureClicker();
    if (!ok) {
      ctx.notify(
        clickerError() === 'platform'
          ? ctx.i18n.t('autoclick.notif.windowsOnly')
          : ctx.i18n.t('autoclick.notif.unavailable'),
        undefined,
        { error: true }
      );
      broadcastState();
      return;
    }
    if (missingPoints(profile)) {
      ctx.notify(ctx.i18n.t('autoclick.notif.noPoints', { name: profile.name }), undefined, {
        error: true
      });
      broadcastState();
      return;
    }
    const points = targetPoints(profile);
    if (points.length > 0 && !cursorControlAvailable()) {
      ctx.notify(ctx.i18n.t('autoclick.notif.unavailable'), undefined, { error: true });
      broadcastState();
      return;
    }
    const action = actionOf(profile);
    const chord = action === 'key' ? keyChord(profile.key) : null;
    const gestures = action === 'gestures' ? cleanGestures(profile.gestures) : [];
    if (action === 'key') {
      if (!keyboardAvailable()) return refuse(ctx.i18n.t('autoclick.notif.unavailable'));
      if (!chord) return refuse(ctx.i18n.t('autoclick.notif.noKey', { name: profile.name }));
      // sinon la touche arrêterait elle-même l'autoclic
      if (profile.key?.label && profile.key.label === store.shortcut) return refuse(ctx.i18n.t('autoclick.notif.sameKey', { name: profile.name }));
    }
    if (action === 'gestures') {
      if (!gesturesAvailable()) return refuse(ctx.i18n.t('autoclick.notif.unavailable'));
      if (!gestures.length) return refuse(ctx.i18n.t('autoclick.notif.noGestures', { name: profile.name }));
    }
    letGo();
    if (timer) clearTimeout(timer); // stoppe un éventuel profil en cours
    // Mémorise ce profil comme sélection courante (raccourci / Stream Deck).
    if (store.selectedId !== id) {
      store.selectedId = id;
      saveStore(store);
      broadcastStore();
    }
    remaining = plannedClicks(profile) ?? -1;
    done = 0;
    runPoints = points;
    pointIndex = 0;
    expectedPos = null;
    runningId = id;
    lastProfileId = id;
    startedAt = Date.now();
    stoppedAt = null;
    runTarget = remaining < 0 ? null : remaining;
    ctx.notify(ctx.i18n.t('autoclick.notif.started', { name: profile.name }));
    ctx.events.emit('tray-refresh');
    broadcastState();
    const interval = intervalMs(profile);
    const delay = Math.max(0, Math.floor(profile.startDelayMs), fromApp && action !== 'mouse' ? FROM_APP_DELAY_MS : 0);
    timer = setTimeout(() => {
      if (chord) tickKey(profile, interval, chord);
      else if (gestures.length) {
        playGestures(profile, interval, new GesturePlayer(gestures, { key: sendVirtualKey, button: sendButton, move: (pt) => void moveCursor(pt) }));
      } else tick(profile, interval);
    }, delay);
  };

  /* ── enregistrer mes gestes ─────────────────────────────────────── */

  /** Ce point de l'écran est-il sur la fenêtre de MultiOutils au premier plan ? */
  const onApp = ({ x, y }: AutoclickPoint): boolean => {
    const win = BrowserWindow.getFocusedWindow();
    if (!win || win.isDestroyed()) return false;
    const b = win.getBounds();
    return x >= b.x && x < b.x + b.width && y >= b.y && y < b.y + b.height;
  };

  const startRecord = async (id: string): Promise<boolean> => {
    if (recorder || !getStore().profiles.some((p) => p.id === id)) return false;
    if (!(await ensureClicker()) || !gesturesAvailable()) return false;
    stop(false);
    const gestures = new GestureRecorder(readHeld());
    const startedAt = Date.now();
    let shown = 0;
    recorder = {
      profileId: id,
      startedAt,
      gestures,
      timer: setInterval(() => {
        gestures.sample(Date.now(), readHeld(), onApp(screen.getCursorScreenPoint()) ? null : readCursor());
        if (gestures.full || Date.now() - startedAt > MAX_RECORD_MS) return endRecord(false);
        if (gestures.count !== shown) {
          shown = gestures.count;
          broadcastProgress();
        }
      }, RECORD_EVERY_MS)
    };
    broadcastState();
    return true;
  };

  /** `byButton` : terminé en cliquant dans MultiOutils, ce clic-là ne compte pas. */
  function endRecord(byButton: boolean): void {
    if (!recorder) return;
    const { profileId, gestures, timer: poll } = recorder;
    clearInterval(poll);
    recorder = null;
    // les gestes sont en pixels réels, les fenêtres en pixels d'affichage
    if (byButton) gestures.dropLastClick((p) => onApp(process.platform === 'win32' ? screen.screenToDipPoint(p) : p));
    const steps = gestures.finish();
    const store = getStore();
    const profile = store.profiles.find((p) => p.id === profileId);
    if (profile && steps.length) {
      profile.gestures = steps;
      saveStore(store);
      broadcastStore();
    }
    ctx.notify(ctx.i18n.t(steps.length ? 'autoclick.notif.recorded' : 'autoclick.notif.recordedNone'));
    broadcastState();
  }

  /** Explicit start must not stop a running profile (unlike toggle). */
  const startSelected = (): void => {
    if (runningId) return;
    const store = getStore();
    const id = store.selectedId ?? store.profiles[0]?.id;
    if (id) void startProfile(id);
  };

  const toggleProfile = (id: string, fromApp = false): void => {
    if (runningId === id) stop(true);
    else void startProfile(id, fromApp);
  };

  /** Raccourci global / tray : bascule le profil sélectionné. */
  const toggleSelected = (): void => {
    if (recorder) {
      endRecord(false);
      return;
    }
    if (runningId) {
      stop(true);
      return;
    }
    const store = getStore();
    const id = store.selectedId ?? store.profiles[0]?.id;
    if (id) void startProfile(id);
  };

  const applyShortcut = (shortcut: string): void => {
    if (shortcut === lastShortcut) return;
    lastShortcut = shortcut;
    ctx.shortcuts.setAccelerator(SHORTCUT_ID, shortcut);
    ctx.shortcuts.applyAll();
  };

  return {
    id: 'autoclicker',

    activate(hostCtx: MainHostContext): void {
      ctx = hostCtx;

      const store = getStore();
      lastShortcut = store.shortcut;
      ctx.shortcuts.register({
        id: SHORTCUT_ID,
        accelerator: store.shortcut,
        run: () => toggleSelected()
      });

      // Commandes du service localhost (Stream Deck, docs/00 §8).
      ctx.registerLocalCommand('autoclick.toggle', () => toggleSelected());
      ctx.registerLocalCommand('autoclick.start', () => startSelected());
      ctx.registerLocalCommand('autoclick.stop', () => stop(true));

      // Routes enrichies : le plugin et son panneau de configuration lisent la
      // liste des profils EN DIRECT (nouveau profil → apparaît tout seul) et
      // basculent un profil précis par son id.
      ctx.registerLocalRoute('GET', /^\/autoclick\/profiles$/, async () => {
        await ensureClicker();
        const s = getStore();
        return {
          profiles: s.profiles.map((p) => ({ id: p.id, name: p.name })),
          runningProfileId: runningId,
          selectedId: s.selectedId,
          available: clickerAvailable()
        };
      });
      // Une photographie cohérente pour les touches d'information Stream Deck.
      ctx.registerLocalRoute('GET', /^\/autoclick\/progress$/, () => {
        const store = getStore();
        const currentId = runningId ?? store.selectedId;
        const profile = store.profiles.find((p) => p.id === currentId);
        const hasRun = currentId != null && currentId === lastProfileId && startedAt != null;
        return {
          running: runningId != null,
          elapsedMs: hasRun ? Math.max(0, (stoppedAt ?? Date.now()) - startedAt!) : 0,
          done: hasRun ? done : 0,
          target: runningId && hasRun ? runTarget : profile ? plannedClicks(profile) : null
        };
      });
      // Touche « profil » du Stream Deck : SÉLECTIONNE le profil (ne lance pas).
      ctx.registerLocalRoute('POST', /^\/autoclick\/select$/, (url) => {
        const id = url.searchParams.get('id');
        if (!id) return { ok: false, error: 'id manquant' };
        const s = getStore();
        if (s.profiles.some((p) => p.id === id)) {
          s.selectedId = id;
          saveStore(s);
          broadcastStore();
        }
        return { ok: true, selectedId: getStore().selectedId, runningProfileId: runningId };
      });
      // Touche « marche/arrêt » : démarre / stoppe le profil sélectionné.
      ctx.registerLocalRoute('POST', /^\/autoclick\/toggle$/, async (url) => {
        const id = url.searchParams.get('id');
        if (id) toggleProfile(id);
        else toggleSelected();
        await new Promise((r) => setTimeout(r, 0));
        return { ok: true, runningProfileId: runningId };
      });

      // ── IPC ─────────────────────────────────────────────────────────
      ipcMain.handle('autoclick:getStore', () => getStore());
      ipcMain.handle('autoclick:getState', async (): Promise<AutoclickState> => {
        await ensureClicker();
        return getState();
      });
      ipcMain.handle('autoclick:createProfile', () => {
        const s = getStore();
        const n = s.profiles.length + 1;
        const profile = makeProfile(`Profil ${n}`);
        s.profiles.push(profile);
        s.selectedId = profile.id;
        saveStore(s);
        broadcastStore();
        return { store: getStore(), createdId: profile.id };
      });
      ipcMain.handle(
        'autoclick:updateProfile',
        (_e, id: string, patch: Partial<AutoclickProfile>) => {
          const s = getStore();
          const p = s.profiles.find((x) => x.id === id);
          if (p) {
            Object.assign(p, patch, { id: p.id }); // l'id ne change jamais
            saveStore(s);
            broadcastStore();
          }
          return getStore();
        }
      );
      ipcMain.handle('autoclick:duplicateProfile', (_e, id: string) => {
        const s = getStore();
        const src = s.profiles.find((x) => x.id === id);
        if (!src) return { store: getStore(), createdId: null };
        const copy = makeProfile(`${src.name} (copie)`, src);
        const idx = s.profiles.findIndex((x) => x.id === id);
        s.profiles.splice(idx + 1, 0, copy);
        s.selectedId = copy.id;
        saveStore(s);
        broadcastStore();
        return { store: getStore(), createdId: copy.id };
      });
      ipcMain.handle('autoclick:deleteProfile', (_e, id: string) => {
        if (runningId === id) stop(false);
        const s = getStore();
        s.profiles = s.profiles.filter((x) => x.id !== id);
        if (s.profiles.length === 0) s.profiles.push(makeProfile('Profil 1'));
        if (!s.profiles.some((p) => p.id === s.selectedId)) {
          s.selectedId = s.profiles[0].id;
        }
        saveStore(s);
        broadcastStore();
        return getStore();
      });
      ipcMain.handle('autoclick:setSelected', (_e, id: string) => {
        const s = getStore();
        if (s.profiles.some((p) => p.id === id)) {
          s.selectedId = id;
          saveStore(s);
          broadcastStore();
        }
        return getStore();
      });
      ipcMain.handle('autoclick:setShortcut', (_e, shortcut: string) => {
        const s = getStore();
        s.shortcut = shortcut;
        saveStore(s);
        applyShortcut(shortcut);
        broadcastStore();
        return getStore();
      });
      // Enregistrer un endroit : position actuelle du curseur, en pixels réels.
      ipcMain.handle('autoclick:cursorPos', async (): Promise<AutoclickPoint | null> => {
        await ensureClicker();
        return readCursor();
      });
      ipcMain.handle('autoclick:record', (_e, id: string) => startRecord(id));
      ipcMain.handle('autoclick:stopRecord', () => endRecord(true));
      ipcMain.handle('autoclick:start', (_e, id: string) => startProfile(id, true));
      ipcMain.handle('autoclick:stop', () => stop(true));
      ipcMain.handle('autoclick:toggle', (_e, id: string) => toggleProfile(id, true));
    },

    trayMenuItems(hostCtx: MainHostContext): MenuItemConstructorOptions[] {
      const { t } = hostCtx.i18n;
      const store = getStore();
      const selected = store.profiles.find((p) => p.id === store.selectedId);
      const runningName = store.profiles.find((p) => p.id === runningId)?.name ?? '';
      return [
        {
          label: runningId
            ? t('autoclick.tray.stop', { name: runningName })
            : t('autoclick.tray.start', { name: selected?.name ?? '' }),
          click: () => toggleSelected()
        }
      ];
    },

    deactivate(): void {
      if (recorder) clearInterval(recorder.timer);
      recorder = null;
      stop(false);
    }
  };
}
