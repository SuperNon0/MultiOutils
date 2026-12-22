/**
 * Molette de la souris envoyée par MultiOutils (capture « page qui défile ») :
 * `user32!SetCursorPos` place la souris sur la zone, `mouse_event` fait
 * tourner la molette. Chargé à la première utilisation ; hors Windows ou sans
 * le module natif, la fonction se dit indisponible sans rien casser.
 */

type SetCursorPosFn = (x: number, y: number) => boolean;
type MouseEventFn = (flags: number, dx: number, dy: number, data: number, extra: number) => void;

const MOUSEEVENTF_WHEEL = 0x0800;
const WHEEL_DELTA = 120;

let setCursorPos: SetCursorPosFn | null = null;
let mouseEvent: MouseEventFn | null = null;
let ready: Promise<boolean> | null = null;

async function load(): Promise<boolean> {
  if (process.platform !== 'win32') return false;
  try {
    const mod = (await import('koffi')) as unknown as { default?: unknown };
    const koffi = (mod.default ?? mod) as {
      load(name: string): { func(prototype: string): unknown };
    };
    const user32 = koffi.load('user32.dll');
    setCursorPos = user32.func('bool __stdcall SetCursorPos(int X, int Y)') as SetCursorPosFn;
    mouseEvent = user32.func(
      'void __stdcall mouse_event(uint32 dwFlags, int32 dx, int32 dy, int32 dwData, size_t dwExtraInfo)'
    ) as MouseEventFn;
    return true;
  } catch {
    setCursorPos = null;
    mouseEvent = null;
    return false;
  }
}

/** Prépare la molette (une seule fois). true si elle est utilisable. */
export function ensureScrollInput(): Promise<boolean> {
  if (!ready) ready = load();
  return ready;
}

/** Place la souris (coordonnées de l'écran en pixels réels). */
export function moveCursor(x: number, y: number): void {
  setCursorPos?.(Math.round(x), Math.round(y));
}

/** Fait descendre (`notches` > 0) ou monter la page sous la souris. */
export function wheel(notches: number): void {
  mouseEvent?.(MOUSEEVENTF_WHEEL, 0, 0, -Math.round(notches) * WHEEL_DELTA, 0);
}
