import { BrowserWindow, clipboard, ipcMain, Menu, screen } from 'electron';
import type { NativeImage, Rectangle } from 'electron';
import type { PinImage, PinLive, PinLiveState } from '../../../common/types';
import type { MainHostContext } from '../../module-registry';
import { loadRenderer, preloadPath } from '../../windows';
import { parkPlace } from './live-pin';
import { parkWindow, unparkWindow, windowState, type ParkedWindow } from './live-window';

interface Pin {
  win: BrowserWindow;
  image: NativeImage;
  /** Capture de la galerie d'où vient l'image (sinon image seulement à l'écran). */
  captureId: string | null;
  /** Taille de l'image en points, à 100 %. */
  natural: { width: number; height: number };
  /** Épingle en direct : ce qui est filmé, et la fenêtre suivie. */
  live: LiveInfo | null;
}

interface LiveInfo {
  config: PinLive;
  /** Fenêtre filmée (Windows), sinon l'écran est filmé. */
  hwnd: number | bigint | null;
  state: PinLiveState;
  /** Position d'avant, quand MultiOutils a rangé la fenêtre au bord de l'écran. */
  parked: ParkedWindow | null;
  timer: NodeJS.Timeout | null;
}

/** Ce qu'il faut pour une épingle en direct (live-pin.ts). */
export interface LiveTarget {
  live: PinLive;
  hwnd: number | bigint | null;
}

/** Toutes les combien de millisecondes on regarde si la fenêtre est réduite. */
const WATCH_MS = 1000;

const MIN_SIDE = 40;

export interface PinHooks {
  /** Enregistre l'image dans la galerie ; rend l'id de la capture créée. */
  save(image: NativeImage): string | null;
  /** Ouvre la capture dans l'éditeur. */
  edit(captureId: string): void;
}

/**
 * Captures épinglées : petites fenêtres toujours au-dessus des autres, sans
 * bord, que l'on déplace à la souris. Molette : taille ; Ctrl + molette :
 * transparence ; double-clic ou Échap : fermer ; clic droit : menu.
 */
export class PinManager {
  private pins = new Map<number, Pin>();

  constructor(
    private ctx: MainHostContext,
    private hooks: PinHooks
  ) {
    ipcMain.handle('pin:image', (event): PinImage | null => {
      const pin = this.pinOf(event.sender);
      if (!pin) return null;
      return { dataUrl: pin.image.toDataURL(), saved: pin.captureId !== null, live: pin.live?.config ?? null };
    });
    ipcMain.handle('pin:liveState', (event): PinLiveState | null => this.pinOf(event.sender)?.live?.state ?? null);
    ipcMain.on('pin:park', (event) => {
      const pin = this.pinOf(event.sender);
      if (pin) this.togglePark(pin);
    });
    ipcMain.on('pin:move', (event, dx: number, dy: number) => {
      const pin = this.pinOf(event.sender);
      if (!pin) return;
      const [x, y] = pin.win.getPosition();
      pin.win.setPosition(Math.round(x + dx), Math.round(y + dy));
    });
    ipcMain.on('pin:zoom', (event, steps: number, fx: number, fy: number) => {
      const pin = this.pinOf(event.sender);
      if (pin) this.zoom(pin, steps, fx, fy);
    });
    ipcMain.on('pin:opacity', (event, steps: number) => {
      const pin = this.pinOf(event.sender);
      if (!pin) return;
      const next = Math.min(1, Math.max(0.2, pin.win.getOpacity() + steps * 0.1));
      pin.win.setOpacity(next);
    });
    ipcMain.on('pin:menu', (event) => {
      const pin = this.pinOf(event.sender);
      if (pin) this.menu(pin);
    });
    ipcMain.on('pin:close', (event) => {
      const pin = this.pinOf(event.sender);
      if (pin && !pin.win.isDestroyed()) pin.win.close();
    });
  }

  get count(): number {
    return this.pins.size;
  }

  /**
   * Épingle une image. `at` : zone de l'écran (en points) où la poser, sinon
   * au centre de l'écran de la souris.
   */
  open(
    image: NativeImage,
    opts: { at?: Rectangle; captureId?: string | null; scale?: number; live?: LiveTarget } = {}
  ): void {
    if (image.isEmpty()) return;
    const cursorDisplay = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    const scale = opts.scale ?? (opts.at ? screen.getDisplayMatching(opts.at).scaleFactor : cursorDisplay.scaleFactor);
    const px = image.getSize();
    const natural = {
      width: Math.max(1, Math.round(px.width / scale)),
      height: Math.max(1, Math.round(px.height / scale))
    };
    let bounds: Rectangle;
    if (opts.at) {
      bounds = { x: opts.at.x, y: opts.at.y, width: natural.width, height: natural.height };
    } else {
      // Une grande capture est réduite pour tenir dans 70 % de l'écran.
      const area = cursorDisplay.workArea;
      const fit = Math.min(1, (area.width * 0.7) / natural.width, (area.height * 0.7) / natural.height);
      const width = Math.max(MIN_SIDE, Math.round(natural.width * fit));
      const height = Math.max(MIN_SIDE, Math.round(natural.height * fit));
      // décalage en cascade pour ne pas empiler les épingles exactement
      const shift = (this.pins.size % 6) * 24;
      bounds = {
        x: Math.round(area.x + (area.width - width) / 2) + shift,
        y: Math.round(area.y + (area.height - height) / 2) + shift,
        width,
        height
      };
    }

    const win = new BrowserWindow({
      ...bounds,
      frame: false,
      show: false,
      resizable: true,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      hasShadow: true,
      backgroundColor: '#000000',
      title: 'MultiOutils',
      webPreferences: {
        preload: preloadPath(),
        contextIsolation: true,
        nodeIntegration: false,
        // l'image filmée doit continuer d'arriver même si l'épingle est recouverte
        backgroundThrottling: !opts.live
      }
    });
    win.setAlwaysOnTop(true, 'floating');
    win.setAspectRatio(natural.width / natural.height);
    win.setMinimumSize(MIN_SIDE, MIN_SIDE);
    // setBounds après création : Windows applique bien la taille en points
    win.setBounds(bounds);
    const id = win.id;
    const live: LiveInfo | null = opts.live
      ? { config: opts.live.live, hwnd: opts.live.hwnd, state: { state: 'live', parked: false }, parked: null, timer: null }
      : null;
    const pin: Pin = { win, image, captureId: opts.captureId ?? null, natural, live };
    this.pins.set(id, pin);
    if (live?.hwnd != null) live.timer = setInterval(() => this.watch(pin), WATCH_MS);
    win.on('closed', () => {
      if (live) {
        if (live.timer) clearInterval(live.timer);
        // une fenêtre rangée au bord revient à sa place avec l'épingle
        if (live.parked && live.hwnd != null) unparkWindow(live.hwnd, live.parked);
      }
      this.pins.delete(id);
      this.ctx.events.emit('tray-refresh');
    });
    this.ctx.events.emit('tray-refresh');
    loadRenderer(win, `pin/${id}`);
    win.once('ready-to-show', () => win.show());
  }

  closeAll(): void {
    for (const pin of [...this.pins.values()]) {
      if (!pin.win.isDestroyed()) pin.win.close();
    }
  }

  /** Regarde si la fenêtre filmée est réduite ou fermée, et prévient l'épingle. */
  private watch(pin: Pin): void {
    const live = pin.live;
    if (!live || live.hwnd == null || pin.win.isDestroyed()) return;
    const state = windowState(live.hwnd);
    if (state === 'closed') live.parked = null;
    const next: PinLiveState = { state, parked: live.parked !== null };
    if (next.state === live.state.state && next.parked === live.state.parked) return;
    live.state = next;
    pin.win.webContents.send('pin:liveState', next);
    if (state === 'closed' && live.timer) {
      clearInterval(live.timer);
      live.timer = null;
    }
  }

  /** Range la fenêtre filmée au bord de l'écran, ou la remet à sa place. */
  private togglePark(pin: Pin): void {
    const live = pin.live;
    if (!live || live.hwnd == null) return;
    if (live.parked) {
      unparkWindow(live.hwnd, live.parked);
      live.parked = null;
    } else {
      live.parked = parkWindow(live.hwnd, parkPlace);
      if (!live.parked) this.ctx.notify(this.ctx.i18n.t('pin.live.parkFailed'), undefined, { error: true });
    }
    // l'épingle reste devant la fenêtre rangée
    if (!pin.win.isDestroyed()) pin.win.moveTop();
    this.watch(pin);
  }

  /** L'image affichée à cet instant (épingle en direct : ce qu'on voit). */
  private async snapshot(pin: Pin): Promise<NativeImage> {
    if (!pin.live || pin.win.isDestroyed()) return pin.image;
    const shot = await pin.win.webContents.capturePage();
    return shot.isEmpty() ? pin.image : shot;
  }

  private pinOf(sender: Electron.WebContents): Pin | null {
    const win = BrowserWindow.fromWebContents(sender);
    return win ? (this.pins.get(win.id) ?? null) : null;
  }

  /** Agrandit / réduit autour du point (fx, fy) de la fenêtre (0..1). */
  private zoom(pin: Pin, steps: number, fx = 0.5, fy = 0.5): void {
    const b = pin.win.getBounds();
    const factor = Math.pow(1.1, steps);
    const ratio = pin.natural.width / pin.natural.height;
    let width = Math.round(b.width * factor);
    width = Math.min(Math.max(width, MIN_SIDE), pin.natural.width * 8);
    const height = Math.max(MIN_SIDE, Math.round(width / ratio));
    this.resize(pin, width, height, fx, fy);
  }

  private resize(pin: Pin, width: number, height: number, fx = 0.5, fy = 0.5): void {
    const b = pin.win.getBounds();
    pin.win.setBounds({
      x: Math.round(b.x + (b.width - width) * fx),
      y: Math.round(b.y + (b.height - height) * fy),
      width,
      height
    });
  }

  private menu(pin: Pin): void {
    const { t } = this.ctx.i18n;
    const opacity = Math.round(pin.win.getOpacity() * 100);
    const live = pin.live;
    const first: Electron.MenuItemConstructorOptions[] = live
      ? [
          {
            label: t('pin.menu.copyNow'),
            click: () =>
              void this.snapshot(pin).then((image) => {
                clipboard.writeImage(image);
                this.ctx.notify(t('notif.copied'));
              })
          },
          {
            label: t('pin.menu.saveNow'),
            click: () => void this.snapshot(pin).then((image) => this.hooks.save(image))
          },
          ...(live.hwnd != null && live.state.state !== 'closed'
            ? [
                { type: 'separator' as const },
                {
                  label: t(live.parked ? 'pin.menu.unpark' : 'pin.menu.park'),
                  click: () => this.togglePark(pin)
                }
              ]
            : [])
        ]
      : [
          {
            label: t('pin.menu.copy'),
            click: () => {
              clipboard.writeImage(pin.image);
              this.ctx.notify(t('notif.copied'));
            }
          },
          pin.captureId
            ? {
                label: t('pin.menu.edit'),
                click: () => {
                  if (pin.captureId) this.hooks.edit(pin.captureId);
                }
              }
            : {
                label: t('pin.menu.save'),
                click: () => {
                  pin.captureId = this.hooks.save(pin.image);
                }
              }
        ];
    const template: Electron.MenuItemConstructorOptions[] = [
      ...first,
      { type: 'separator' },
      {
        label: t('pin.menu.actualSize'),
        click: () => this.resize(pin, pin.natural.width, pin.natural.height, 0, 0)
      },
      {
        label: t('pin.menu.opacity'),
        submenu: [100, 80, 60, 40].map((v) => ({
          label: `${v} %`,
          type: 'radio' as const,
          checked: Math.abs(opacity - v) < 5,
          click: () => pin.win.setOpacity(v / 100)
        }))
      },
      { type: 'separator' },
      { label: t('pin.menu.close'), click: () => pin.win.close() },
      ...(this.pins.size > 1
        ? [{ label: t('pin.menu.closeAll', { n: this.pins.size }), click: () => this.closeAll() }]
        : [])
    ];
    Menu.buildFromTemplate(template).popup({ window: pin.win });
  }
}
