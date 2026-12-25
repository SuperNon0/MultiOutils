/**
 * « Empêcher la mise en veille » : l'écran et le PC restent allumés, pendant
 * une heure ou jusqu'à l'arrêt. Jamais gardé d'un lancement à l'autre : un
 * oubli s'arrête au plus tard en quittant MultiOutils.
 */
import { ipcMain, powerSaveBlocker, type MenuItemConstructorOptions } from 'electron';
import type { AwakeMode, AwakeState } from '../common/types';
import type { MainHostContext } from './module-registry';

const HOUR = 3_600_000;

export interface Awake {
  trayItem(): MenuItemConstructorOptions;
  stop(): void;
}

export function setupAwake(ctx: MainHostContext): Awake {
  let blocker: number | null = null;
  let until: number | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const state = (): AwakeState => ({ active: blocker !== null, until });

  const release = (): void => {
    if (timer) clearTimeout(timer);
    timer = null;
    until = null;
    if (blocker !== null && powerSaveBlocker.isStarted(blocker)) powerSaveBlocker.stop(blocker);
    blocker = null;
  };
  const changed = (): void => {
    ctx.broadcast('awake:changed', state());
    ctx.events.emit('tray-refresh');
  };
  const time = (at: number): string =>
    new Date(at).toLocaleTimeString(ctx.i18n.language === 'en' ? 'en-GB' : 'fr-FR', { hour: '2-digit', minute: '2-digit' });

  const set = (mode: AwakeMode, tell = false): AwakeState => {
    const was = blocker !== null;
    release();
    if (mode !== 'off') {
      blocker = powerSaveBlocker.start('prevent-display-sleep');
      if (mode === 'hour') {
        until = Date.now() + HOUR;
        timer = setTimeout(() => {
          release();
          changed();
          ctx.notify(ctx.i18n.t('awake.ended'), undefined, { icon: 'tasse' });
        }, HOUR);
      }
    }
    changed();
    if (tell && (mode !== 'off' || was)) {
      const { t } = ctx.i18n;
      ctx.notify(t(mode === 'off' ? 'awake.off' : 'awake.on'), until ? t('awake.until', { time: time(until) }) : mode === 'on' ? t('awake.untilStop') : undefined, { icon: 'tasse' });
    }
    return state();
  };

  const isMode = (v: unknown): v is AwakeMode => v === 'off' || v === 'hour' || v === 'on';
  ipcMain.handle('awake:get', () => state());
  ipcMain.handle('awake:set', (_e, mode: unknown) => (isMode(mode) ? set(mode) : state()));

  // Lanceur
  ctx.registerLocalCommand('awake.hour', () => void set('hour', true));
  ctx.registerLocalCommand('awake.on', () => void set('on', true));
  ctx.registerLocalCommand('awake.off', () => void set('off', true));
  // Touche Stream Deck : son état, et l'appui (même mode = arrêt)
  ctx.registerLocalRoute('GET', /^\/veille$/, () => ({ now: Date.now(), ...state() }));
  ctx.registerLocalRoute(
    'POST',
    /^\/veille$/,
    (url) => {
      const mode = url.searchParams.get('mode');
      if (mode === 'bascule-heure' || mode === 'bascule') set(blocker !== null ? 'off' : mode === 'bascule' ? 'on' : 'hour');
      return { now: Date.now(), ...state() };
    },
    { nativeOnly: true }
  );

  return {
    trayItem(): MenuItemConstructorOptions {
      const { t } = ctx.i18n;
      return {
        label: until ? t('awake.trayUntil', { time: time(until) }) : t('awake.title'),
        submenu: [
          { type: 'radio', label: t('awake.modeOff'), checked: blocker === null, click: () => void set('off') },
          { type: 'radio', label: t('awake.modeHour'), checked: until !== null, click: () => void set('hour') },
          { type: 'radio', label: t('awake.modeOn'), checked: blocker !== null && until === null, click: () => void set('on') }
        ]
      };
    },
    stop: release
  };
}
