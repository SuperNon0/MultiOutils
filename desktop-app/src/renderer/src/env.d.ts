/** Imports « texte brut » de Vite (sprites SVG du design « encre »). */
declare module '*.svg?raw' {
  const content: string;
  export default content;
}

/** gifenc (encodeur GIF, MIT) : livré sans types. Seulement ce qu'utilise Recorder.tsx. */
declare module 'gifenc' {
  export type Palette = number[][];
  export function quantize(rgba: Uint8Array | Uint8ClampedArray, maxColors: number): Palette;
  export function applyPalette(rgba: Uint8Array | Uint8ClampedArray, palette: Palette): Uint8Array;
  export interface Encoder {
    writeFrame(
      index: Uint8Array,
      width: number,
      height: number,
      opts?: { palette?: Palette; delay?: number; repeat?: number }
    ): void;
    finish(): void;
    bytes(): Uint8Array;
  }
  export function GIFEncoder(opts?: { auto?: boolean }): Encoder;
}
