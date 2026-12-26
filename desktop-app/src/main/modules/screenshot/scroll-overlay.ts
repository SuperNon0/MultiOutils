import { BrowserWindow, ipcMain, screen } from 'electron';
import type { Rectangle } from 'electron';
import type { ScrollState } from '../../../common/types';
import { loadRenderer, preloadPath } from '../../windows';

/** Épaisseur du trait autour de la zone, en points. */
const BORDER = 2;
const BAR_WIDTH = 500;
const BAR_HEIGHT = 44;

/**
 * Ce qui reste à l'écran pendant la capture d'une page qui défile : le trait
 * autour de la zone et une petite barre « ne touche à rien ».
 *
 * Rien de tout ça n'entre dans l'image : le trait est posé juste à l'extérieur
 * de la zone, et les deux fenêtres sont exclues des captures d'écran
 * (setContentProtection, Windows 10 2004+). Le trait laisse passer la souris :
 * la molette arrive bien à la page qui est dessous.
 */
export class ScrollOverlay {
  private frame: BrowserWindow | null = null;
  private bar: BrowserWindow | null = null;
  private state: ScrollState | null = null;

  constructor(onStop: () => void) {
    ipcMain.handle('scroll:state', () => this.state);
    ipcMain.on('scroll:stop', () => onStop());
  }

  /** `r` : zone en points, coordonnées de l'écran entier. */
  open(r: Rectangle): void {
    this.close();
    this.state = { views: 1, stopping: false };
    this.frame = openFrame(r);
    this.bar = openBar(r);
  }

  update(patch: Partial<ScrollState>): void {
    if (!this.state) return;
    this.state = { ...this.state, ...patch };
    if (this.bar && !this.bar.isDestroyed()) this.bar.webContents.send('scroll:state', this.state);
  }

  close(): void {
    for (const w of [this.frame, this.bar]) if (w && !w.isDestroyed()) w.destroy();
    this.frame = null;
    this.bar = null;
    this.state = null;
  }
}

/**
 * Une seule fenêtre découpée en cadre (setShape), comme pour l'enregistrement
 * d'une zone : sous Windows, quatre petites fenêtres auraient une taille
 * minimale, des coins arrondis et une ombre.
 */
function openFrame(r: Rectangle): BrowserWindow {
  const outer: Rectangle = {
    x: Math.round(r.x - BORDER),
    y: Math.round(r.y - BORDER),
    width: Math.round(r.width + BORDER * 2),
    height: Math.round(r.height + BORDER * 2)
  };
  const w = new BrowserWindow({
    ...outer,
    frame: false,
    show: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    focusable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: false,
    thickFrame: false,
    roundedCorners: false,
    enableLargerThanScreen: true,
    backgroundColor: '#e5484d'
  });
  w.setAlwaysOnTop(true, 'screen-saver');
  w.setIgnoreMouseEvents(true);
  w.setContentProtection(true);
  w.setBounds(outer);
  w.setShape([
    { x: 0, y: 0, width: outer.width, height: BORDER },
    { x: 0, y: outer.height - BORDER, width: outer.width, height: BORDER },
    { x: 0, y: BORDER, width: BORDER, height: outer.height - BORDER * 2 },
    { x: outer.width - BORDER, y: BORDER, width: BORDER, height: outer.height - BORDER * 2 }
  ]);
  w.showInactive();
  return w;
}

/** Sous la zone, au-dessus s'il n'y a pas la place, sinon en bas dans la zone. */
export function barBounds(r: Rectangle, area: Rectangle): Rectangle {
  const width = Math.min(BAR_WIDTH, area.width);
  let y = r.y + r.height + BORDER + 8;
  if (y + BAR_HEIGHT > area.y + area.height) y = r.y - BORDER - 8 - BAR_HEIGHT;
  if (y < area.y) y = r.y + r.height - BAR_HEIGHT - 8;
  const x = Math.min(Math.max(Math.round(r.x + (r.width - width) / 2), area.x), area.x + area.width - width);
  return { x, y: Math.round(y), width, height: BAR_HEIGHT };
}

function openBar(r: Rectangle): BrowserWindow {
  const bar = new BrowserWindow({
    ...barBounds(r, screen.getDisplayMatching(r).workArea),
    frame: false,
    transparent: true,
    show: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: false,
    webPreferences: {
      preload: preloadPath(),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  bar.setAlwaysOnTop(true, 'screen-saver');
  bar.setContentProtection(true);
  loadRenderer(bar, 'scroll-bar');
  bar.once('ready-to-show', () => bar.showInactive());
  return bar;
}
