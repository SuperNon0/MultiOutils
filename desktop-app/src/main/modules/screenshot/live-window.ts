/**
 * Fenêtres des autres logiciels, pour l'épingle « en direct » (live-pin.ts) :
 * trouver la fenêtre sous une zone, savoir si elle est réduite ou fermée, et
 * la ranger au bord de l'écran sans la réduire. Fonctions Win32 appelées par
 * FFI (koffi), chargées à la première utilisation ; hors Windows ou sans le
 * module natif, tout se dit indisponible sans rien casser.
 */

type Hwnd = number | bigint;

/** Rectangle en pixels réels de l'écran. */
export interface PxRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface WinRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface Api {
  GetTopWindow(h: Hwnd): Hwnd;
  GetWindow(h: Hwnd, cmd: number): Hwnd;
  IsWindow(h: Hwnd): boolean;
  IsWindowVisible(h: Hwnd): boolean;
  IsIconic(h: Hwnd): boolean;
  IsZoomed(h: Hwnd): boolean;
  GetWindowRect(h: Hwnd, out: WinRect): boolean;
  GetWindowLongPtrW(h: Hwnd, index: number): number | bigint;
  GetWindowThreadProcessId(h: Hwnd, pid: number[]): number;
  ShowWindow(h: Hwnd, cmd: number): boolean;
  SetWindowPos(h: Hwnd, after: Hwnd, x: number, y: number, cx: number, cy: number, flags: number): boolean;
  SetForegroundWindow(h: Hwnd): boolean;
  frameBounds: ((h: Hwnd, attr: number, out: WinRect, size: number) => number) | null;
  cloaked: ((h: Hwnd, attr: number, out: number[], size: number) => number) | null;
}

const GW_HWNDNEXT = 2;
const GWL_EXSTYLE = -20;
const WS_EX_TRANSPARENT = 0x20;
const WS_EX_TOOLWINDOW = 0x80;
const DWMWA_EXTENDED_FRAME_BOUNDS = 9;
const DWMWA_CLOAKED = 14;
const SW_MAXIMIZE = 3;
const SW_RESTORE = 9;
const SWP_NOSIZE = 0x1;
const SWP_NOACTIVATE = 0x10;
const HWND_TOPMOST = -1;
const HWND_NOTOPMOST = -2;

let api: Api | null = null;
let ready: Promise<boolean> | null = null;

async function load(): Promise<boolean> {
  if (process.platform !== 'win32') return false;
  try {
    const mod = (await import('koffi')) as unknown as { default?: unknown };
    const koffi = (mod.default ?? mod) as {
      load(name: string): { func(prototype: string): unknown };
      struct(name: string, def: Record<string, string>): unknown;
    };
    // Nom propre à ce fichier : koffi refuse deux structures du même nom.
    koffi.struct('MO_LIVE_RECT', { left: 'int32', top: 'int32', right: 'int32', bottom: 'int32' });
    const user32 = koffi.load('user32.dll');
    const f = <T>(sig: string): T => user32.func(sig) as T;
    let frameBounds: Api['frameBounds'] = null;
    let cloaked: Api['cloaked'] = null;
    try {
      const dwm = koffi.load('dwmapi.dll');
      frameBounds = dwm.func(
        'int32 __stdcall DwmGetWindowAttribute(intptr hwnd, uint32 attr, _Out_ MO_LIVE_RECT *value, uint32 size)'
      ) as Api['frameBounds'];
      cloaked = dwm.func(
        'int32 __stdcall DwmGetWindowAttribute(intptr hwnd, uint32 attr, _Out_ uint32 *value, uint32 size)'
      ) as Api['cloaked'];
    } catch {
      // sans DWM : on se contente du rectangle de la fenêtre
    }
    api = {
      GetTopWindow: f('intptr __stdcall GetTopWindow(intptr hwnd)'),
      GetWindow: f('intptr __stdcall GetWindow(intptr hwnd, uint32 cmd)'),
      IsWindow: f('bool __stdcall IsWindow(intptr hwnd)'),
      IsWindowVisible: f('bool __stdcall IsWindowVisible(intptr hwnd)'),
      IsIconic: f('bool __stdcall IsIconic(intptr hwnd)'),
      IsZoomed: f('bool __stdcall IsZoomed(intptr hwnd)'),
      GetWindowRect: f('bool __stdcall GetWindowRect(intptr hwnd, _Out_ MO_LIVE_RECT *rect)'),
      GetWindowLongPtrW: f('intptr __stdcall GetWindowLongPtrW(intptr hwnd, int index)'),
      GetWindowThreadProcessId: f('uint32 __stdcall GetWindowThreadProcessId(intptr hwnd, _Out_ uint32 *pid)'),
      ShowWindow: f('bool __stdcall ShowWindow(intptr hwnd, int cmd)'),
      SetWindowPos: f('bool __stdcall SetWindowPos(intptr hwnd, intptr after, int x, int y, int cx, int cy, uint32 flags)'),
      SetForegroundWindow: f('bool __stdcall SetForegroundWindow(intptr hwnd)'),
      frameBounds,
      cloaked
    };
    return true;
  } catch {
    api = null;
    return false;
  }
}

/** Prépare les fonctions (une seule fois). true si elles sont utilisables. */
export function ensureLiveWindow(): Promise<boolean> {
  if (!ready) ready = load();
  return ready;
}

const isNull = (h: Hwnd): boolean => h === 0 || h === 0n;
const toRect = (r: WinRect): PxRect => ({ x: r.left, y: r.top, width: r.right - r.left, height: r.bottom - r.top });

function windowRect(a: Api, hwnd: Hwnd): PxRect | null {
  const r = { left: 0, top: 0, right: 0, bottom: 0 };
  return a.GetWindowRect(hwnd, r) ? toRect(r) : null;
}

/** Rectangle visible (sans les bords invisibles de Windows 10 et 11). */
function frameRect(a: Api, hwnd: Hwnd): PxRect | null {
  if (a.frameBounds) {
    const r = { left: 0, top: 0, right: 0, bottom: 0 };
    if (a.frameBounds(hwnd, DWMWA_EXTENDED_FRAME_BOUNDS, r, 16) === 0) return toRect(r);
  }
  return windowRect(a, hwnd);
}

function contains(r: PxRect, x: number, y: number): boolean {
  return x >= r.x && y >= r.y && x < r.x + r.width && y < r.y + r.height;
}

/** Une fenêtre trouvée sous la zone. */
export interface FoundWindow {
  /** Numéro de la fenêtre (le « HWND »), tel que l'écrit desktopCapturer. */
  id: string;
  hwnd: Hwnd;
  /** Rectangle visible et rectangle complet, en pixels réels. */
  frame: PxRect;
  outer: PxRect;
}

/**
 * La première fenêtre d'un autre logiciel sous le point (pixels réels), de la
 * plus haute à la plus basse. Les fenêtres de MultiOutils, cachées, réduites,
 * transparentes au clic ou sur un autre bureau virtuel sont sautées.
 */
export function windowAt(x: number, y: number): FoundWindow | null {
  const a = api;
  if (!a) return null;
  let hwnd = a.GetTopWindow(0);
  for (let guard = 0; !isNull(hwnd) && guard < 2000; guard++) {
    const next = a.GetWindow(hwnd, GW_HWNDNEXT);
    if (a.IsWindowVisible(hwnd) && !a.IsIconic(hwnd)) {
      const pid = [0];
      a.GetWindowThreadProcessId(hwnd, pid);
      const ex = Number(a.GetWindowLongPtrW(hwnd, GWL_EXSTYLE));
      const flag = [0];
      const hidden = a.cloaked ? a.cloaked(hwnd, DWMWA_CLOAKED, flag, 4) === 0 && flag[0] !== 0 : false;
      if (pid[0] !== process.pid && !(ex & WS_EX_TRANSPARENT) && !(ex & WS_EX_TOOLWINDOW) && !hidden) {
        const frame = frameRect(a, hwnd);
        const outer = windowRect(a, hwnd);
        if (frame && outer && contains(frame, x, y)) {
          return { id: String(hwnd), hwnd, frame, outer };
        }
      }
    }
    hwnd = next;
  }
  return null;
}

export type WindowState = 'live' | 'minimized' | 'closed';

export function windowState(hwnd: Hwnd): WindowState {
  const a = api;
  if (!a || !a.IsWindow(hwnd)) return 'closed';
  return a.IsIconic(hwnd) ? 'minimized' : 'live';
}

/** Où était la fenêtre avant d'être rangée au bord de l'écran. */
export interface ParkedWindow {
  x: number;
  y: number;
  maximized: boolean;
}

/**
 * Range la fenêtre au bord de l'écran : elle sort presque toute de l'écran,
 * seule une fine bande reste visible, au-dessus des autres fenêtres. Chrome,
 * Edge et la plupart des logiciels continuent alors de se dessiner (une fenêtre
 * réduite ou entièrement cachée, elle, ne bouge plus).
 * `place` : rectangle (pixels réels) de la fenêtre à sa taille normale → sa
 * nouvelle position. Rend où elle était, ou null en cas d'échec.
 */
export function parkWindow(hwnd: Hwnd, place: (rect: PxRect) => { x: number; y: number }): ParkedWindow | null {
  const a = api;
  if (!a || !a.IsWindow(hwnd)) return null;
  const maximized = a.IsZoomed(hwnd);
  // Une fenêtre réduite ou agrandie revient d'abord à sa taille normale.
  if (maximized || a.IsIconic(hwnd)) a.ShowWindow(hwnd, SW_RESTORE);
  const rect = windowRect(a, hwnd);
  if (!rect) return null;
  const to = place(rect);
  const ok = a.SetWindowPos(hwnd, HWND_TOPMOST, Math.round(to.x), Math.round(to.y), 0, 0, SWP_NOSIZE | SWP_NOACTIVATE);
  return ok ? { x: rect.x, y: rect.y, maximized } : null;
}

/** Remet la fenêtre là où elle était, devant les autres. */
export function unparkWindow(hwnd: Hwnd, parked: ParkedWindow): void {
  const a = api;
  if (!a || !a.IsWindow(hwnd)) return;
  a.SetWindowPos(hwnd, HWND_NOTOPMOST, parked.x, parked.y, 0, 0, SWP_NOSIZE | SWP_NOACTIVATE);
  if (parked.maximized) a.ShowWindow(hwnd, SW_MAXIMIZE);
  a.SetForegroundWindow(hwnd);
}

/** Fait revenir une fenêtre réduite, sans la déplacer. */
export function restoreWindow(hwnd: Hwnd): void {
  const a = api;
  if (!a || !a.IsWindow(hwnd)) return;
  a.ShowWindow(hwnd, SW_RESTORE);
}
