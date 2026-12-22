import { BrowserWindow, screen } from 'electron';
import type { Display, NativeImage } from 'electron';
import type { RegionRect, RegionShot } from '../../../common/types';
import { loadRenderer, preloadPath } from '../../windows';
import { captureDisplays, clamp, hideAppWindows } from './utils';

interface Shot {
  image: NativeImage;
  display: Display;
}

/**
 * Capture de zone (docs/00 §1.1) : gèle chaque écran, affiche un overlay
 * plein écran par moniteur (assombrissement + croix + dimensions + loupe côté
 * renderer), puis rogne l'image gelée à la sélection. Échap annule.
 */
export class RegionFlow {
  private overlays: BrowserWindow[] = [];
  private shots = new Map<string, Shot>();
  private restoreWindows: (() => void) | null = null;
  /** Entre l'appui et l'affichage : un second appui est ignoré (sinon l'app restait masquée). */
  private starting = false;

  constructor(private onSelect: (image: NativeImage) => void) {}

  isActive(): boolean {
    return this.overlays.length > 0;
  }

  async start(hideAppDuringCapture = true): Promise<void> {
    if (this.isActive() || this.starting) return;
    this.starting = true;
    try {
      await this.open(hideAppDuringCapture);
    } finally {
      this.starting = false;
    }
  }

  private async open(hideAppDuringCapture: boolean): Promise<void> {
    this.restoreWindows = await hideAppWindows(hideAppDuringCapture);

    // On fige TOUS les écrans avant d'ouvrir le moindre overlay, pour que
    // l'overlay lui-même n'apparaisse jamais dans la capture.
    try {
      for (const shot of await captureDisplays(screen.getAllDisplays())) {
        this.shots.set(String(shot.display.id), shot);
      }
    } catch (err) {
      // Capture impossible : on réaffiche l'app au lieu de la laisser masquée.
      this.shots.clear();
      this.restoreWindows?.();
      this.restoreWindows = null;
      throw err;
    }

    const cursor = screen.getCursorScreenPoint();
    const cursorDisplayId = screen.getDisplayNearestPoint(cursor).id;

    for (const { display } of this.shots.values()) {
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
      loadRenderer(win, `region/${display.id}`);
      win.once('ready-to-show', () => {
        win.show();
        if (display.id === cursorDisplayId) win.focus();
      });
      this.overlays.push(win);
    }
  }

  /**
   * Image gelée d'un écran, demandée par l'overlay au chargement. On renvoie
   * un data URL JPEG (bien plus léger/rapide à encoder et transférer que le
   * PNG plein écran) : ce n'est qu'un fond d'affichage — le rognage final se
   * fait sur l'image NATIVE lossless (`select`), donc aucune perte de qualité.
   */
  shot(displayId: string): RegionShot | null {
    const entry = this.shots.get(displayId);
    if (!entry) return null;
    const { width, height } = entry.image.getSize();
    return {
      dataUrl: `data:image/jpeg;base64,${entry.image.toJPEG(90).toString('base64')}`,
      width,
      height,
      scale: width / entry.display.bounds.width
    };
  }

  /** Sélection terminée : rogne dans l'image gelée (coordonnées physiques). */
  select(displayId: string, rect: RegionRect): void {
    const entry = this.shots.get(displayId);
    if (!entry) return;
    const { width: imgW, height: imgH } = entry.image.getSize();
    const scale = imgW / entry.display.bounds.width;
    const x = clamp(Math.round(rect.x * scale), 0, imgW - 1);
    const y = clamp(Math.round(rect.y * scale), 0, imgH - 1);
    const w = clamp(Math.round(rect.width * scale), 1, imgW - x);
    const h = clamp(Math.round(rect.height * scale), 1, imgH - y);
    const cropped = entry.image.crop({ x, y, width: w, height: h });
    this.finish();
    this.onSelect(cropped);
  }

  cancel(): void {
    this.finish();
  }

  private finish(): void {
    for (const win of this.overlays) {
      if (!win.isDestroyed()) win.destroy();
    }
    this.overlays = [];
    this.shots.clear();
    this.restoreWindows?.();
    this.restoreWindows = null;
  }
}
