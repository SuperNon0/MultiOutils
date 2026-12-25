import { screen } from 'electron';

export interface Click {
  /** Position en points, comme les écrans d'Electron. */
  x: number;
  y: number;
  button: 'left' | 'right' | 'middle';
}

/** Codes Windows des boutons de la souris (GetAsyncKeyState). */
const KEYS: Array<[number, Click['button']]> = [
  [0x01, 'left'],
  [0x02, 'right'],
  [0x04, 'middle']
];
const EVERY_MS = 12;

type KeyStateFn = (key: number) => number;
let keyState: KeyStateFn | null | undefined;

async function load(): Promise<KeyStateFn | null> {
  if (keyState !== undefined) return keyState;
  keyState = null;
  if (process.platform !== 'win32') return null;
  try {
    const mod = (await import('koffi')) as unknown as { default?: unknown };
    const koffi = (mod.default ?? mod) as { load(name: string): { func(prototype: string): unknown } };
    keyState = koffi.load('user32.dll').func('int16 __stdcall GetAsyncKeyState(int32 vKey)') as KeyStateFn;
  } catch (err) {
    console.warn('[capture] clics de la souris illisibles', err);
  }
  return keyState;
}

/**
 * Prévient à chaque clic de souris, où qu'il soit. Rien n'est intercepté ni
 * noté : on lit seulement l'état des boutons, le temps d'un enregistrement.
 * Rend la fonction d'arrêt, ou null si c'est impossible (hors Windows).
 */
export async function watchClicks(onClick: (click: Click) => void): Promise<(() => void) | null> {
  const read = await load();
  if (!read) return null;
  const down = new Map<number, boolean>(KEYS.map(([key]) => [key, true])); // déjà enfoncé : pas un clic
  const timer = setInterval(() => {
    for (const [key, button] of KEYS) {
      const now = (read(key) & 0x8000) !== 0;
      if (now && !down.get(key)) onClick({ ...screen.getCursorScreenPoint(), button });
      down.set(key, now);
    }
  }, EVERY_MS);
  return () => clearInterval(timer);
}
