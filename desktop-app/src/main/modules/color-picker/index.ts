import { BrowserWindow, clipboard, ipcMain, nativeImage, screen } from 'electron';
import type { Display, NativeImage } from 'electron';
import {
  addColorFolder,
  cleanColorFolder,
  cleanColorLibrary,
  cleanSavedColor,
  upsertById,
  type ColorLibrary
} from '../../../common/colors';
import type { ColorShot } from '../../../common/types';
import type { MainHostContext, MainToolModule } from '../../module-registry';
import { captureDisplays, hideAppWindows } from '../../screen-utils';
import { CaptureRepo } from '../../storage/captures';
import { loadRenderer, preloadPath, showWhenPainted } from '../../windows';

export interface PickedColor {
  r: number;
  g: number;
  b: number;
  hex: string;
  /** Chaîne copiée (déjà au format choisi par l'utilisateur). */
  formatted: string;
  pickedAt: string;
}

const FORMAT_KEY = 'colorpicker.format';
const HISTORY_KEY = 'colorpicker.history';
const HISTORY_MAX = 12;
const LIBRARY_KEY = 'colorpicker.library';
/** Couleurs prises d'affilée (Maj + clic) : au-delà, les suivantes sont ignorées. */
const KEPT_MAX = 24;

/**
 * Module « Pipette de couleur » (docs/00 §9.2) : loupe plein écran sur image
 * gelée, clic = copie du code (HEX / RGB / HSL selon le réglage), historique
 * des dernières couleurs. Indépendant du module capture (docs/01 §2).
 */
export function createColorPickerMainModule(): MainToolModule {
  let ctx: MainHostContext;
  let overlays: BrowserWindow[] = [];
  const shots = new Map<string, { image: NativeImage; display: Display }>();
  let restoreWindows: (() => void) | null = null;
  /** Entre l'appui et l'affichage : un second appui est ignoré (sinon l'app restait masquée). */
  let starting = false;
  /** Couleurs gardées avec Maj + clic pendant la pipette ouverte (tous écrans confondus). */
  let kept: Array<Omit<PickedColor, 'pickedAt'>> = [];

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

  const getFormat = (): 'hex' | 'rgb' | 'hsl' => {
    const value = kvGet(FORMAT_KEY);
    return value === 'rgb' || value === 'hsl' ? value : 'hex';
  };

  /** « Mes couleurs » : couleurs nommées, rangées en dossiers. */
  const getLibrary = (): ColorLibrary => {
    try {
      return cleanColorLibrary(JSON.parse(kvGet(LIBRARY_KEY) ?? '{}'));
    } catch {
      return { colors: [], folders: [] };
    }
  };
  const setLibrary = (lib: ColorLibrary): ColorLibrary => {
    const clean = cleanColorLibrary(lib);
    kvSet(LIBRARY_KEY, JSON.stringify(clean));
    ctx.broadcast('colorpicker:historyChanged');
    return clean;
  };

  const getHistory = (): PickedColor[] => {
    try {
      const parsed = JSON.parse(kvGet(HISTORY_KEY) ?? '[]');
      return Array.isArray(parsed) ? (parsed as PickedColor[]) : [];
    } catch {
      return [];
    }
  };

  const addToHistory = (list: PickedColor[]): void => {
    const fresh = new Set(list.map((c) => c.hex));
    const history = [...list, ...getHistory().filter((c) => !fresh.has(c.hex))].slice(0, HISTORY_MAX);
    kvSet(HISTORY_KEY, JSON.stringify(history));
  };

  const sendKept = (): void => {
    const list = kept.map((c) => c.hex);
    for (const win of overlays) if (!win.isDestroyed()) win.webContents.send('colorpicker:kept', list);
  };

  /** Fin d'une pipette où des couleurs ont été gardées : un dossier à elles, codes copiés. */
  const storeKept = (list: Array<Omit<PickedColor, 'pickedAt'>>): void => {
    const now = new Date();
    const lang = ctx.settings.get().language === 'en' ? 'en-GB' : 'fr-FR';
    const when = now.toLocaleString(lang, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    const res = addColorFolder(getLibrary(), ctx.i18n.t('colorpicker.keptFolder', { when }), list.map((c) => c.hex));
    if (!res) return;
    clipboard.writeText(list.map((c) => c.formatted).join('\n'));
    addToHistory([...list].reverse().map((c) => ({ ...c, pickedAt: now.toISOString() })));
    setLibrary(res.library);
    ctx.notify(ctx.i18n.t(res.count > 1 ? 'colorpicker.keptDone' : 'colorpicker.keptDoneOne', { n: res.count, name: res.folder.name }));
  };

  const finish = (): void => {
    kept = [];
    for (const win of overlays) {
      if (!win.isDestroyed()) win.destroy();
    }
    overlays = [];
    shots.clear();
    restoreWindows?.();
    restoreWindows = null;
  };

  const start = async (): Promise<void> => {
    if (overlays.length > 0 || starting) return;
    starting = true;
    try {
      await open();
    } finally {
      starting = false;
    }
  };

  const open = async (): Promise<void> => {
    restoreWindows = await hideAppWindows();
    try {
      for (const shot of await captureDisplays(screen.getAllDisplays())) {
        shots.set(String(shot.display.id), shot);
      }
    } catch (err) {
      // Capture impossible : on réaffiche l'app au lieu de la laisser masquée.
      finish();
      throw err;
    }
    const cursorDisplayId = screen.getDisplayNearestPoint(
      screen.getCursorScreenPoint()
    ).id;
    for (const { display } of shots.values()) {
      const win = new BrowserWindow({
        x: display.bounds.x,
        y: display.bounds.y,
        width: display.bounds.width,
        height: display.bounds.height,
        frame: false,
        show: false,
        skipTaskbar: true,
        resizable: false,
        movable: false,
        minimizable: false,
        fullscreenable: false,
        hasShadow: false,
        alwaysOnTop: true,
        enableLargerThanScreen: true,
        backgroundColor: '#000000',
        webPreferences: {
          preload: preloadPath(),
          contextIsolation: true,
          nodeIntegration: false
        }
      });
      win.setAlwaysOnTop(true, 'screen-saver');
      win.setBounds(display.bounds);
      loadRenderer(win, `eyedropper/${display.id}`);
      showWhenPainted(win, display.id === cursorDisplayId);
      overlays.push(win);
    }
  };

  return {
    id: 'color-picker',

    activate(hostCtx: MainHostContext): void {
      ctx = hostCtx;

      ipcMain.handle('colorpicker:start', () => start());
      // Échap : ferme, sans perdre les couleurs déjà gardées avec Maj + clic.
      ipcMain.on('colorpicker:cancel', () => {
        const list = kept;
        finish();
        if (list.length) storeKept(list);
      });
      ipcMain.on('colorpicker:keep', (_event, payload: Omit<PickedColor, 'pickedAt'>) => {
        if (!overlays.length) return;
        if (kept.length < KEPT_MAX && !kept.some((c) => c.hex === payload.hex)) kept.push(payload);
        sendKept();
      });
      ipcMain.on('colorpicker:unkeep', () => {
        kept.pop();
        sendKept();
      });
      // Les flèches et Entrée vont à l'écran où se trouve la souris.
      ipcMain.on('colorpicker:hover', (event) => {
        const win = BrowserWindow.fromWebContents(event.sender);
        if (win && overlays.includes(win) && !win.isFocused()) win.focus();
      });

      ipcMain.handle('colorpicker:shot', (_event, displayId: string): ColorShot | null => {
        const entry = shots.get(displayId);
        if (!entry) return null;
        const { width, height } = entry.image.getSize();
        return {
          pixels: entry.image.toBitmap(),
          width,
          height,
          scale: width / entry.display.bounds.width
        };
      });

      ipcMain.on(
        'colorpicker:pick',
        (_event, payload: Omit<PickedColor, 'pickedAt'>) => {
          const list = kept;
          finish();
          const entry: PickedColor = { ...payload, pickedAt: new Date().toISOString() };
          if (list.length) {
            storeKept([...list.filter((c) => c.hex !== payload.hex), payload]);
            ctx.events.emit('colorpicker:picked', entry);
            return;
          }
          clipboard.writeText(payload.formatted);
          addToHistory([entry]);
          // d'autres modules peuvent attendre une couleur (Bureau : couleur prise sur le fond d'écran)
          ctx.events.emit('colorpicker:picked', entry);
          ctx.notify(ctx.i18n.t('colorpicker.copied', { code: payload.formatted }));
          ctx.broadcast('colorpicker:historyChanged');
        }
      );

      ipcMain.handle('colorpicker:history', () => getHistory());
      ipcMain.handle('colorpicker:clearHistory', () => {
        kvSet(HISTORY_KEY, '[]');
        ctx.broadcast('colorpicker:historyChanged');
      });
      ipcMain.handle('colorpicker:library', () => getLibrary());
      ipcMain.handle('colorpicker:saveColor', (_event, raw: unknown) => {
        const lib = getLibrary();
        const c = cleanSavedColor(raw, new Set(lib.folders.map((f) => f.id)));
        if (!c) return null;
        setLibrary({ ...lib, colors: upsertById(lib.colors, c) });
        return c;
      });
      ipcMain.handle('colorpicker:removeColor', (_event, id: string) => {
        const lib = getLibrary();
        setLibrary({ ...lib, colors: lib.colors.filter((c) => c.id !== id) });
      });
      ipcMain.handle('colorpicker:saveFolder', (_event, raw: unknown) => {
        const f = cleanColorFolder(raw);
        if (!f) return null;
        const lib = getLibrary();
        setLibrary({ ...lib, folders: upsertById(lib.folders, f) });
        return f;
      });
      // Supprimer un dossier garde ses couleurs (elles passent « sans dossier »).
      ipcMain.handle('colorpicker:removeFolder', (_event, id: string) => {
        const lib = getLibrary();
        setLibrary({
          folders: lib.folders.filter((f) => f.id !== id),
          colors: lib.colors.map((c) => (c.folder === id ? { ...c, folder: null } : c))
        });
      });
      ipcMain.handle('colorpicker:savePalette', (_event, name: unknown, hexes: unknown) => {
        if (typeof name !== 'string' || !Array.isArray(hexes)) return null;
        const res = addColorFolder(getLibrary(), name, hexes.filter((h): h is string => typeof h === 'string').slice(0, KEPT_MAX));
        if (!res) return null;
        setLibrary(res.library);
        return res.folder;
      });
      // Capture à résumer en palette ('latest' = la plus récente), réduite pour aller vite.
      const captures = new CaptureRepo(ctx.db);
      ipcMain.handle('colorpicker:captureImage', (_event, id: string) => {
        const capture = id === 'latest' ? captures.latest() : captures.get(id);
        if (!capture) return null;
        const image = nativeImage.createFromPath(capture.path);
        if (image.isEmpty()) return null;
        const { width, height } = image.getSize();
        const small = Math.max(width, height) > 900 ? image.resize(width >= height ? { width: 900 } : { height: 900 }) : image;
        return { name: capture.filename, dataUrl: small.toDataURL() };
      });
      ipcMain.handle('colorpicker:getFormat', () => getFormat());
      ipcMain.handle('colorpicker:setFormat', (_event, format: string) => {
        kvSet(FORMAT_KEY, format === 'rgb' || format === 'hsl' ? format : 'hex');
      });

      ctx.registerLocalCommand('colorpicker.start', () => start());
      // Plugin Stream Deck : couleurs prises à la pipette, pour les proposer dans ses réglages.
      ctx.registerLocalRoute('GET', /^\/colorpicker\/colors$/, () => {
        const history = getHistory().filter((c) => typeof c?.hex === 'string' && /^#[0-9a-f]{6}$/i.test(c.hex));
        return { colors: history.map((c) => c.hex.toLowerCase()), last: history[0]?.pickedAt ?? null, library: getLibrary() };
      });
      // Touche « Dernière couleur » : recopie la dernière couleur prise, au format choisi alors.
      ctx.registerLocalRoute(
        'POST',
        /^\/colorpicker\/copy-last$/,
        () => {
          const last = getHistory().find((c) => typeof c?.hex === 'string' && /^#[0-9a-f]{6}$/i.test(c.hex));
          if (!last) return { ok: false };
          const text = typeof last.formatted === 'string' && last.formatted.trim() ? last.formatted : last.hex;
          clipboard.writeText(text);
          return { ok: true, hex: last.hex.toLowerCase(), formatted: text };
        },
        { nativeOnly: true }
      );
    },

    trayMenuItems(hostCtx: MainHostContext) {
      return [
        {
          label: hostCtx.i18n.t('colorpicker.tray'),
          click: () =>
            void start().catch((err) =>
              hostCtx.notify(
                hostCtx.i18n.t('notif.captureError', { msg: err instanceof Error ? err.message : String(err) }),
                undefined,
                { error: true }
              )
            )
        }
      ];
    },

    deactivate(): void {
      finish();
    }
  };
}
