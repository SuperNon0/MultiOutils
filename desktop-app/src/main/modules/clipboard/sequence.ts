/**
 * Numéro de version du presse-papiers Windows : il change à chaque copie. Le
 * lire est immédiat, alors que relire une grande image prend plusieurs
 * dizaines de millisecondes. Hors Windows (ou koffi absent) : null, et
 * l'appelant relit le contenu comme avant.
 */
let read: (() => number) | null = null;
let init: Promise<void> | null = null;

export function prepareClipboardSequence(): Promise<void> {
  init ??= (async () => {
    if (process.platform !== 'win32') return;
    try {
      const mod = (await import('koffi')) as unknown as { default?: unknown };
      const koffi = (mod.default ?? mod) as { load(name: string): { func(prototype: string): () => number } };
      read = koffi.load('user32.dll').func('uint32 __stdcall GetClipboardSequenceNumber()');
    } catch {
      read = null;
    }
  })();
  return init;
}

export function clipboardSequence(): number | null {
  try {
    // 0 : Windows refuse l'accès, le numéro ne veut rien dire
    return read?.() || null;
  } catch {
    return null;
  }
}

/** Contenu illisible (presse-papiers occupé) : relu ce nombre de fois, puis laissé. */
const MAX_TRIES = 5;

/** Décide s'il faut relire le presse-papiers. */
export class ClipboardGate {
  private seen: number | null = null;
  private trying: number | null = null;
  private tries = 0;

  shouldRead(sequence: number | null): boolean {
    return sequence === null || sequence !== this.seen;
  }

  /** `handled` : le contenu a été lu (enregistré, déjà connu ou ignoré exprès). */
  done(sequence: number | null, handled: boolean): void {
    if (sequence === null) return;
    if (sequence !== this.trying) {
      this.trying = sequence;
      this.tries = 0;
    }
    this.tries++;
    if (handled || this.tries >= MAX_TRIES) this.seen = sequence;
  }
}
