import { BrowserWindow, desktopCapturer, screen } from 'electron';
import type { Display, NativeImage } from 'electron';

export const delay = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

/** Taille physique (px réels) d'un écran, mise à l'échelle DPI comprise. */
export function physicalSize(display: Display): { width: number; height: number } {
  return {
    width: Math.round(display.size.width * display.scaleFactor),
    height: Math.round(display.size.height * display.scaleFactor)
  };
}

/** Capture un écran donné à sa résolution native. */
export async function captureDisplay(display: Display): Promise<NativeImage> {
  return (await captureDisplays([display]))[0].image;
}

/**
 * Capture plusieurs écrans. Windows rend tous les écrans à chaque demande : une
 * seule demande sert donc pour tous ceux de même taille (avant, deux écrans
 * étaient photographiés deux fois chacun).
 */
export async function captureDisplays(
  displays: Display[]
): Promise<Array<{ display: Display; image: NativeImage }>> {
  const bySize = new Map<string, Promise<Electron.DesktopCapturerSource[]>>();
  const sourcesFor = (display: Display): Promise<Electron.DesktopCapturerSource[]> => {
    const thumbnailSize = physicalSize(display);
    const key = `${thumbnailSize.width}x${thumbnailSize.height}`;
    let sources = bySize.get(key);
    if (!sources) {
      sources = desktopCapturer.getSources({ types: ['screen'], thumbnailSize });
      bySize.set(key, sources);
    }
    return sources;
  };
  return Promise.all(
    displays.map(async (display) => ({ display, image: imageOf(display, await sourcesFor(display)) }))
  );
}

function imageOf(display: Display, sources: Electron.DesktopCapturerSource[]): NativeImage {
  const byId = sources.find((s) => s.display_id === String(display.id));
  if (byId) return byId.thumbnail;
  // Repli : certains environnements ne renseignent pas display_id — on
  // s'appuie alors sur l'ordre des écrans.
  const index = screen.getAllDisplays().findIndex((d) => d.id === display.id);
  const source = sources[index] ?? sources[0];
  if (!source) throw new Error('no screen source available');
  return source.thumbnail;
}

/**
 * Masque les fenêtres visibles de l'app avant une capture (pour ne pas se
 * capturer soi-même) et rend une fonction qui les réaffiche.
 * Si hide est faux, les fenêtres restent visibles et la restauration est neutre.
 */
export async function hideAppWindows(hide = true): Promise<() => void> {
  if (!hide) return () => {};
  const visible = BrowserWindow.getAllWindows().filter(
    (w) => !w.isDestroyed() && w.isVisible()
  );
  for (const win of visible) win.hide();
  // Laisse le compositeur retirer les fenêtres avant de figer l'écran. 140 ms
  // suffit en pratique tout en réduisant la latence ressentie au lancement.
  if (visible.length > 0) await delay(140);
  return () => {
    for (const win of visible) {
      if (!win.isDestroyed()) win.showInactive();
    }
  };
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
