import { BrowserWindow, clipboard, ipcMain, Menu, screen } from 'electron';
import type { NativeImage, Rectangle } from 'electron';
import type { PinImage } from '../../../common/types';
import type { MainHostContext } from '../../module-registry';
import { loadRenderer, preloadPath } from '../../windows';

interface Pin {
  win: BrowserWindow;
  image: NativeImage;
  /** Capture de la galerie d'où vient l'image (sinon image seulement à l'écran). */
  captureId: string | null;
  /** Taille de l'image en points, à 100 %. */
  natural: { width: number; height: number };
}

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
      return { dataUrl: pin.image.toDataURL(), saved: pin.captureId !== null };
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
  open(image: NativeImage, opts: { at?: Rectangle; captureId?: string | null; scale?: number } = {}): void {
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
        nodeIntegration: false
      }
    });
    win.setAlwaysOnTop(true, 'floating');
    win.setAspectRatio(natural.width / natural.height);
    win.setMinimumSize(MIN_SIDE, MIN_SIDE);
    // setBounds après création : Windows applique bien la taille en points
    win.setBounds(bounds);
    const id = win.id;
    this.pins.set(id, { win, image, captureId: opts.captureId ?? null, natural });
    win.on('closed', () => {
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
    const template: Electron.MenuItemConstructorOptions[] = [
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
          },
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
