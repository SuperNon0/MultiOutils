import { app, type NativeImage } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type { OcrLang } from '../common/types';
import {
  cropPart,
  missedParts,
  prepareForOcr,
  textFromParagraphs,
  toPgm,
  type OcrLine,
  type OcrParagraph,
  type OcrWord
} from './ocr-image';

/** Le lecteur reste prêt un moment : la lecture suivante est immédiate. */
const KEEP_MS = 2 * 60_000;

/**
 * Réglages de Tesseract pour du texte d'écran :
 * - lecture ligne par ligne (une colonne de tailles variées) au lieu d'un seul
 *   bloc : les menus, tableaux et fenêtres ne sont plus mélangés ;
 * - résolution donnée (l'image est déjà agrandie), pas devinée ;
 * - espaces entre colonnes gardés.
 */
const PAGE = '4';
const PART = '6';
const PARAMS = { user_defined_dpi: '300', preserve_interword_spaces: '1' };

interface TessWord {
  text: string;
  confidence: number;
  bbox: { x0: number; y0: number; x1: number; y1: number };
}
interface TessResult {
  text: string;
  words?: TessWord[];
  lines?: { words: TessWord[] }[];
  paragraphs?: { lines: { words: TessWord[] }[] }[];
}
interface TessWorker {
  recognize(image: string | Buffer): Promise<{ data: TessResult }>;
  setParameters(params: Record<string, string>): Promise<unknown>;
  terminate(): Promise<unknown> | void;
}

interface Reader {
  lang: OcrLang;
  worker: TessWorker;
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
  const worker = (await Promise.race([
    createWorker(lang, 1, { cachePath, errorHandler: (error: unknown) => fail(asError(error)) }),
    failed
  ])) as unknown as TessWorker;
  await worker.setParameters({ ...PARAMS, tessedit_pageseg_mode: PAGE });
  return { lang, worker };
}

function close(): void {
  clearTimeout(idle);
  void current?.reader.then((r) => r.worker.terminate(), () => undefined);
  current = null;
}

const words = (list: TessWord[] | undefined): OcrWord[] =>
  (list ?? []).map((w) => ({ text: w.text, confidence: w.confidence, bbox: w.bbox }));

/** Une image d'écran : préparée, lue, puis les morceaux oubliés (boutons colorés) relus à part. */
async function readImage(worker: TessWorker, image: NativeImage, scale: number): Promise<string> {
  const { width, height } = image.getSize();
  const { image: gray, zoom } = prepareForOcr(image.toBitmap(), width, height, { scale, order: 'bgra' });
  const page = (await worker.recognize(toPgm(gray))).data;
  const paragraphs: OcrParagraph[] = (page.paragraphs ?? []).map((p) => ({
    lines: p.lines.map((l) => ({ words: words(l.words) }))
  }));
  const parts = missedParts(
    gray,
    words(page.words).filter((w) => w.text.trim()).map((w) => w.bbox),
    zoom
  );
  const extra: OcrLine[] = [];
  if (parts.length) {
    await worker.setParameters({ tessedit_pageseg_mode: PART });
    try {
      for (const box of parts) {
        const crop = cropPart(gray, box, zoom);
        const part = (await worker.recognize(toPgm(crop.image))).data;
        for (const line of part.lines ?? []) {
          extra.push({
            words: words(line.words).map((w) => ({
              ...w,
              bbox: {
                x0: w.bbox.x0 + crop.x,
                x1: w.bbox.x1 + crop.x,
                y0: w.bbox.y0 + crop.y,
                y1: w.bbox.y1 + crop.y
              }
            }))
          });
        }
      }
    } finally {
      await worker.setParameters({ tessedit_pageseg_mode: PAGE });
    }
  }
  return textFromParagraphs(paragraphs, extra);
}

/**
 * Lecture du texte d'une image (Tesseract), sur ce PC. Le modèle de langue est
 * téléchargé à la première utilisation puis gardé : hors ligne ensuite.
 *
 * `scale` : points de l'image par point d'écran (1 à 100 %, 1,5 à 150 %…).
 * Un chemin de fichier que l'image ne sait pas ouvrir est lu tel quel.
 */
export function readText(image: NativeImage | string, lang: OcrLang, scale = 1): Promise<string> {
  const job = queue.then(async () => {
    clearTimeout(idle);
    if (current?.lang !== lang) {
      close();
      current = { lang, reader: open(lang) };
    }
    try {
      const { worker } = await current!.reader;
      const text =
        typeof image === 'string'
          ? (await worker.recognize(image)).data.text
          : await readImage(worker, image, scale);
      idle = setTimeout(close, KEEP_MS);
      return text.trim();
    } catch (error) {
      close(); // la prochaine lecture repart d'un lecteur neuf
      throw asError(error);
    }
  });
  queue = job.catch(() => undefined);
  return job;
}
