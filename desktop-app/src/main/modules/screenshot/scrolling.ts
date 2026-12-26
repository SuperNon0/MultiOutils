import { globalShortcut, nativeImage, screen } from 'electron';
import type { Display, NativeImage } from 'electron';
import type { RegionRect } from '../../../common/types';
import type { MainHostContext } from '../../module-registry';
import { ensureScrollInput, moveCursor, wheel } from './scroll-input';
import { ScrollOverlay } from './scroll-overlay';
import { Stitcher, type Frame } from './stitch';
import { captureDisplay, clamp, delay } from './utils';

/** Temps laissé à la page pour finir de défiler (défilement doux des navigateurs). */
const SETTLE_MS = 320;
const MAX_STEPS = 80;
const MAX_HEIGHT = 30000;
const STOP_KEY = 'Escape';

export interface ScrollTarget {
  display: Display;
  /** Zone, en points, depuis le coin de l'écran. */
  rect: RegionRect;
  /** Réaffiche les fenêtres de MultiOutils masquées pendant la capture. */
  restore(): void;
}

/**
 * Capture d'une page qui défile : la souris est posée au milieu de la zone,
 * la molette fait descendre la page pas à pas, chaque vue est recollée sous la
 * précédente (stitch.ts). S'arrête seule en bas de la page ; Échap arrête plus
 * tôt en gardant ce qui est déjà pris.
 */
export class ScrollCapture {
  private running = false;
  private stopRequested = false;
  /** Trait autour de la zone + barre « ne touche à rien », pendant toute la capture. */
  private overlay = new ScrollOverlay(() => this.stop());

  constructor(
    private ctx: MainHostContext,
    private onDone: (image: NativeImage) => void
  ) {}

  get active(): boolean {
    return this.running;
  }

  stop(): void {
    if (!this.running) return;
    this.stopRequested = true;
    this.overlay.update({ stopping: true });
  }

  async run(target: ScrollTarget): Promise<void> {
    const { t } = this.ctx.i18n;
    if (this.running) {
      target.restore();
      return;
    }
    // Retenu avant la première attente : deux appuis rapides n'en lancent qu'une.
    this.running = true;
    if (!(await ensureScrollInput().catch(() => false))) {
      this.running = false;
      target.restore();
      this.ctx.notify(t('scroll.unavailable'), undefined, { error: true });
      return;
    }
    this.stopRequested = false;
    const cursorBefore = screen.getCursorScreenPoint();
    let stopKey = false;
    try {
      stopKey = globalShortcut.register(STOP_KEY, () => this.stop());
    } catch {
      stopKey = false;
    }
    this.ctx.events.emit('tray-tooltip', t('scroll.running'));

    try {
      const { display, rect } = target;
      this.overlay.open({
        x: display.bounds.x + rect.x,
        y: display.bounds.y + rect.y,
        width: rect.width,
        height: rect.height
      });
      // Souris au milieu de la zone : la molette va à la fenêtre qui est dessous.
      const center = {
        x: Math.round(display.bounds.x + rect.x + rect.width / 2),
        y: Math.round(display.bounds.y + rect.y + rect.height / 2)
      };
      const physical = toPhysical(center);
      moveCursor(physical.x, physical.y);
      await delay(80);

      const first = await this.grab(display, rect);
      const stitcher = new Stitcher(first);
      let notches = 2;
      let sameInARow = 0;
      let views = 1;
      for (let step = 0; step < MAX_STEPS && !this.stopRequested; step++) {
        wheel(notches);
        await delay(SETTLE_MS);
        if (this.stopRequested) break;
        const frame = await this.grab(display, rect);
        const res = stitcher.add(frame);
        if (res.kind === 'lost') break;
        if (res.kind === 'same') {
          // Une page qui charge la suite peut marquer un temps : un essai de plus.
          if (++sameInARow >= 2) break;
          await delay(400);
          continue;
        }
        sameInARow = 0;
        this.overlay.update({ views: ++views });
        // Ajuste le pas pour avancer d'environ la moitié de la zone à chaque fois.
        const perNotch = res.moved / notches;
        if (perNotch > 0) {
          notches = clamp(Math.round((first.height * 0.5) / perNotch), 1, 15);
        }
        if (stitcher.totalHeight >= MAX_HEIGHT) break;
      }

      const out = stitcher.result();
      const image = nativeImage.createFromBitmap(Buffer.from(out.data.buffer, out.data.byteOffset, out.data.byteLength), {
        width: out.width,
        height: out.height
      });
      this.finish(stopKey, cursorBefore, target);
      this.onDone(image);
    } catch (err) {
      this.finish(stopKey, cursorBefore, target);
      throw err;
    }
  }

  private finish(stopKey: boolean, cursor: Electron.Point, target: ScrollTarget): void {
    if (stopKey) globalShortcut.unregister(STOP_KEY);
    this.overlay.close();
    this.ctx.events.emit('tray-tooltip', null);
    const p = toPhysical(cursor);
    moveCursor(p.x, p.y);
    target.restore();
    this.running = false;
  }

  /** Vue actuelle de la zone, en pixels réels (BGRA). */
  private async grab(display: Display, rect: RegionRect): Promise<Frame> {
    const image = await captureDisplay(display);
    const { width: imgW, height: imgH } = image.getSize();
    const scale = imgW / display.bounds.width;
    const x = clamp(Math.round(rect.x * scale), 0, imgW - 1);
    const y = clamp(Math.round(rect.y * scale), 0, imgH - 1);
    const w = clamp(Math.round(rect.width * scale), 1, imgW - x);
    const h = clamp(Math.round(rect.height * scale), 1, imgH - y);
    const cropped = image.crop({ x, y, width: w, height: h });
    const size = cropped.getSize();
    return { data: cropped.toBitmap(), width: size.width, height: size.height };
  }
}

/** Point en points (DIP) → pixels réels de l'écran (SetCursorPos). */
function toPhysical(p: Electron.Point): Electron.Point {
  const fn = (screen as unknown as { dipToScreenPoint?: (p: Electron.Point) => Electron.Point })
    .dipToScreenPoint;
  return typeof fn === 'function' ? fn.call(screen, p) : p;
}
