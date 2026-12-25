import { app } from 'electron';
import path from 'node:path';
import type { OcrLang } from '../common/types';

/**
 * Lecture du texte d'une image (Tesseract), sur ce PC. Le modèle de langue est
 * téléchargé à la première utilisation puis gardé : hors ligne ensuite.
 */
export async function readText(image: string | Buffer, lang: OcrLang): Promise<string> {
  // import paresseux : Tesseract n'est chargé qu'au premier usage
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker(lang, 1, {
    cachePath: path.join(app.getPath('userData'), 'ocr-cache')
  });
  try {
    const { data } = await worker.recognize(image);
    return data.text.trim();
  } finally {
    await worker.terminate();
  }
}
