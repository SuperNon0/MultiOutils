import { desktopCapturer, screen } from 'electron';
import type { Rectangle } from 'electron';
import type { PxBox } from '../../../common/types';
import type { LiveTarget } from './pin';
import type { RegionSelection } from './region';
import { ensureLiveWindow, windowAt, type PxRect } from './live-window';
import { physicalSize } from './utils';

/** Largeur (en points) de la bande de la fenêtre rangée qui reste à l'écran. */
const PARK_STRIP = 8;

/** La zone tracée, en points, dans le repère de tous les écrans. */
export function regionBounds(sel: RegionSelection): Rectangle {
  return {
    x: Math.round(sel.display.bounds.x + sel.rect.x),
    y: Math.round(sel.display.bounds.y + sel.rect.y),
    width: Math.round(sel.rect.width),
    height: Math.round(sel.rect.height)
  };
}

/**
 * Que filmer pour une épingle en direct. Sous Windows : la fenêtre sous le
 * centre de la zone. Elle reste filmée quand une autre passe devant ou quand
 * elle bouge. Sinon (ou si aucune fenêtre n'est trouvée) : l'écran, qui ne
 * montre la zone que tant qu'elle reste visible.
 */
export async function resolveLive(sel: RegionSelection): Promise<LiveTarget> {
  const size = sel.image.getSize();
  if (process.platform === 'win32' && (await ensureLiveWindow())) {
    const px = screen.dipToScreenRect(null, regionBounds(sel));
    const region: PxBox = { x: px.x, y: px.y, width: size.width, height: size.height };
    const found = windowAt(px.x + px.width / 2, px.y + px.height / 2);
    if (found) {
      const sources = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 0, height: 0 } });
      const source = sources.find((s) => s.id.startsWith(`window:${found.id}:`));
      if (source) {
        return {
          live: { sourceId: source.id, mode: 'window', region, origins: [found.frame, found.outer] },
          hwnd: found.hwnd
        };
      }
    }
  }
  const display = sel.display;
  const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } });
  const index = screen.getAllDisplays().findIndex((d) => d.id === display.id);
  const source = sources.find((s) => s.display_id === String(display.id)) ?? sources[index] ?? sources[0];
  if (!source) throw new Error('no screen source available');
  const scale = size.width / sel.rect.width;
  const full = physicalSize(display);
  return {
    live: {
      sourceId: source.id,
      mode: 'screen',
      region: { x: Math.round(sel.rect.x * scale), y: Math.round(sel.rect.y * scale), width: size.width, height: size.height },
      origins: [{ x: 0, y: 0, width: full.width, height: full.height }]
    },
    hwnd: null
  };
}

/**
 * Où poser une épingle qui filme l'écran : à côté de la zone, pas dessus
 * (sinon elle se filmerait elle-même). null : au centre, comme d'habitude.
 */
export function besideRegion(sel: RegionSelection): Rectangle | null {
  const r = regionBounds(sel);
  const work = sel.display.workArea;
  const gap = 16;
  if (r.x + r.width + gap + r.width <= work.x + work.width) return { ...r, x: r.x + r.width + gap };
  if (r.x - gap - r.width >= work.x) return { ...r, x: r.x - gap - r.width };
  if (r.y + r.height + gap + r.height <= work.y + work.height) return { ...r, y: r.y + r.height + gap };
  if (r.y - gap - r.height >= work.y) return { ...r, y: r.y - gap - r.height };
  return null;
}

/**
 * Nouvelle position (pixels réels) d'une fenêtre rangée : presque toute hors
 * de l'écran, côté droit s'il n'y a pas d'écran à droite, sinon à gauche,
 * sinon en bas. Une bande de PARK_STRIP points reste visible.
 */
export function parkPlace(rect: PxRect): { x: number; y: number } {
  const dip = screen.screenToDipRect(null, rect);
  const display = screen.getDisplayMatching(dip);
  const others = screen.getAllDisplays().filter((o) => o.id !== display.id).map((o) => o.bounds);
  const b = display.bounds;
  const work = screen.dipToScreenRect(null, display.workArea);
  const strip = Math.round(PARK_STRIP * display.scaleFactor);
  const overlapsY = (o: Rectangle): boolean => o.y < b.y + b.height && o.y + o.height > b.y;
  const y = Math.min(Math.max(rect.y, work.y), work.y + work.height - Math.min(rect.height, Math.round(work.height / 2)));
  const nothingRight = !others.some((o) => overlapsY(o) && o.x >= b.x + b.width);
  if (nothingRight) return { x: work.x + work.width - strip, y };
  const nothingLeft = !others.some((o) => overlapsY(o) && o.x + o.width <= b.x);
  if (nothingLeft) return { x: work.x - rect.width + strip, y };
  return { x: rect.x, y: work.y + work.height - strip };
}
