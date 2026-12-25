/**
 * Touches du clavier vues par Windows : `code` du navigateur (place de la
 * touche, pas la lettre) → code matériel. Les jeux lisent ce code matériel ;
 * la lettre dépend du clavier et Windows la retrouve lui-même.
 */
import type { AutoclickKey } from './types';

export interface NativeKey {
  /** Code matériel (jeu 1 du PC). */
  scan: number;
  /** Touche « étendue » (flèches, Inser, Suppr, Ctrl droit…). */
  extended: boolean;
  /** Code virtuel Windows ; 0 = à demander à Windows (lettres, ponctuation). */
  vk: number;
}

const k = (scan: number, vk = 0, extended = false): NativeKey => ({ scan, vk, extended });

const KEYS: Record<string, NativeKey> = {
  Backspace: k(0x0e, 0x08), Tab: k(0x0f, 0x09), Enter: k(0x1c, 0x0d), Space: k(0x39, 0x20),
  CapsLock: k(0x3a, 0x14), Pause: k(0x45, 0x13), ScrollLock: k(0x46, 0x91), NumLock: k(0x45, 0x90, true),
  Minus: k(0x0c), Equal: k(0x0d), BracketLeft: k(0x1a), BracketRight: k(0x1b), Backslash: k(0x2b), IntlBackslash: k(0x56),
  Semicolon: k(0x27), Quote: k(0x28), Backquote: k(0x29), Comma: k(0x33), Period: k(0x34), Slash: k(0x35),
  ArrowUp: k(0x48, 0x26, true), ArrowDown: k(0x50, 0x28, true), ArrowLeft: k(0x4b, 0x25, true), ArrowRight: k(0x4d, 0x27, true),
  Insert: k(0x52, 0x2d, true), Delete: k(0x53, 0x2e, true), Home: k(0x47, 0x24, true), End: k(0x4f, 0x23, true),
  PageUp: k(0x49, 0x21, true), PageDown: k(0x51, 0x22, true),
  NumpadMultiply: k(0x37, 0x6a), NumpadAdd: k(0x4e, 0x6b), NumpadSubtract: k(0x4a, 0x6d), NumpadDecimal: k(0x53, 0x6e),
  NumpadDivide: k(0x35, 0x6f, true), NumpadEnter: k(0x1c, 0x0d, true),
  Numpad7: k(0x47, 0x67), Numpad8: k(0x48, 0x68), Numpad9: k(0x49, 0x69), Numpad4: k(0x4b, 0x64), Numpad5: k(0x4c, 0x65),
  Numpad6: k(0x4d, 0x66), Numpad1: k(0x4f, 0x61), Numpad2: k(0x50, 0x62), Numpad3: k(0x51, 0x63), Numpad0: k(0x52, 0x60),
  F11: k(0x57, 0x7a), F12: k(0x58, 0x7b)
};
// rangées de lettres et de chiffres, dans l'ordre du clavier
['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'].forEach((row, i) => {
  [...row].forEach((c, j) => (KEYS[`Key${c}`] = k([0x10, 0x1e, 0x2c][i] + j)));
});
for (let d = 1; d <= 10; d++) KEYS[`Digit${d % 10}`] = k(0x01 + d);
for (let f = 1; f <= 10; f++) KEYS[`F${f}`] = k(0x3a + f, 0x6f + f);
for (let f = 13; f <= 24; f++) KEYS[`F${f}`] = k(f === 24 ? 0x76 : 0x64 + (f - 13), 0x6f + f);

export const MODIFIERS = {
  ctrl: k(0x1d, 0xa2),
  alt: k(0x38, 0xa4),
  shift: k(0x2a, 0xa0)
} as const;

export const nativeKey = (code: string): NativeKey | null => (Object.hasOwn(KEYS, code) ? KEYS[code] : null);

/** Touches à enfoncer dans l'ordre (modificateurs d'abord), ou null si la touche n'est pas connue. */
export function keyChord(key: AutoclickKey | null | undefined): NativeKey[] | null {
  if (!key || typeof key.code !== 'string') return null;
  const main = nativeKey(key.code);
  if (!main) return null;
  return [...(key.ctrl ? [MODIFIERS.ctrl] : []), ...(key.alt ? [MODIFIERS.alt] : []), ...(key.shift ? [MODIFIERS.shift] : []), main];
}

/** Codes virtuels surveillés pendant l'enregistrement des gestes. */
export const WATCHED_KEYS: number[] = [
  0x08, 0x09, 0x0d, 0x13, 0x14, 0x1b, 0x20,
  ...Array.from({ length: 8 }, (_, i) => 0x21 + i), // page, fin, début, flèches
  0x2c, 0x2d, 0x2e,
  ...Array.from({ length: 10 }, (_, i) => 0x30 + i),
  ...Array.from({ length: 26 }, (_, i) => 0x41 + i),
  0x5b, 0x5c, 0x5d,
  ...Array.from({ length: 16 }, (_, i) => 0x60 + i), // pavé numérique
  ...Array.from({ length: 24 }, (_, i) => 0x70 + i), // F1 à F24
  0x90, 0x91,
  0xa0, 0xa1, 0xa2, 0xa3, 0xa4, 0xa5, // Maj, Ctrl, Alt, gauche et droite
  ...Array.from({ length: 7 }, (_, i) => 0xba + i),
  ...Array.from({ length: 5 }, (_, i) => 0xdb + i),
  0xe2
];

/** Codes virtuels « étendus » : le code matériel seul ne suffit pas à les reconnaître. */
const EXTENDED = new Set([0x21, 0x22, 0x23, 0x24, 0x25, 0x26, 0x27, 0x28, 0x2c, 0x2d, 0x2e, 0x5b, 0x5c, 0x5d, 0x6f, 0x90, 0xa3, 0xa5]);
export const isExtended = (vk: number): boolean => EXTENDED.has(vk);
