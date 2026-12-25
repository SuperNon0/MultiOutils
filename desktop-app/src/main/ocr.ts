import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type { OcrLang } from '../common/types';

/** Le lecteur reste prêt un moment : la lecture suivante est immédiate. */
const KEEP_MS = 2 * 60_000;

interface Reader {
  lang: OcrLang;
  recognize(image: string | Buffer): Promise<string>;
  terminate(): void;
}

let current: { lang: OcrLang; reader: Promise<Reader> } | null = null;
let idle: ReturnType<typeof setTimeout> | undefined;
/** Une lecture à la fois : changer de langue ne coupe pas celle en cours. */
let queue: Promise<unknown> = Promise.resolve();

const asError = (e: unknown): Error => (e instanceof Error ? e : new Error(String(e)));

async function open(lang: OcrLang): Promise<Reader> {
  const cachePath = path.join(app.getPath('userData'), 'ocr-cache');
  // sans ce dossier, Tesseract ne garde pas le modèle et le retélécharge à chaque fois
  await fs.promises.mkdir(cachePath, { recursive: true });
  // import paresseux : Tesseract n'est chargé qu'au premier usage
  const { createWorker } = await import('tesseract.js');
  // Un téléchargement raté n'est signalé que là : createWorker, lui, attendrait sans fin.
  let fail!: (error: Error) => void;
  const failed = new Promise<never>((_, reject) => (fail = reject));
  failed.catch(() => undefined);
  const worker = await Promise.race([
    createWorker(lang, 1, { cachePath, errorHandler: (error: unknown) => fail(asError(error)) }),
    failed
  ]);
  return {
    lang,
    recognize: async (image) => (await worker.recognize(image)).data.text.trim(),
    terminate: () => void worker.terminate()
  };
}

function close(): void {
  clearTimeout(idle);
  void current?.reader.then((r) => r.terminate(), () => undefined);
  current = null;
}

/**
 * Lecture du texte d'une image (Tesseract), sur ce PC. Le modèle de langue est
 * téléchargé à la première utilisation puis gardé : hors ligne ensuite.
 */
export function readText(image: string | Buffer, lang: OcrLang): Promise<string> {
  const job = queue.then(async () => {
    clearTimeout(idle);
    if (current?.lang !== lang) {
      close();
      current = { lang, reader: open(lang) };
    }
    try {
      const text = await (await current!.reader).recognize(image);
      idle = setTimeout(close, KEEP_MS);
      return text;
    } catch (error) {
      close(); // la prochaine lecture repart d'un lecteur neuf
      throw asError(error);
    }
  });
  queue = job.catch(() => undefined);
  return job;
}
