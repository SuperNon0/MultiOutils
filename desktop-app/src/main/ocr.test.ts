import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mo-ocr-'));
const createWorker = vi.fn();
vi.mock('electron', () => ({ app: { getPath: () => dir } }));
vi.mock('tesseract.js', () => ({ createWorker }));

type Options = { cachePath: string; errorHandler(e: unknown): void };

describe('lecture du texte (OCR)', () => {
  beforeEach(() => {
    vi.resetModules();
    createWorker.mockReset();
  });

  it('garde le lecteur entre deux lectures, dans un dossier de modèles qui existe', async () => {
    const recognize = vi.fn(async () => ({ data: { text: ' Bonjour \n' } }));
    createWorker.mockImplementation(async (_l: string, _o: number, options: Options) => {
      expect(fs.existsSync(options.cachePath)).toBe(true);
      return { recognize, setParameters: vi.fn(async () => ({})), terminate: vi.fn() };
    });
    const { readText } = await import('./ocr');
    expect(await Promise.all([readText('a.png', 'fra'), readText('b.png', 'fra')])).toEqual(['Bonjour', 'Bonjour']);
    expect(createWorker).toHaveBeenCalledTimes(1);
    expect(recognize).toHaveBeenCalledTimes(2);
  });

  it('une autre langue ferme le premier lecteur', async () => {
    const terminate = vi.fn();
    createWorker.mockResolvedValue({ recognize: async () => ({ data: { text: 'x' } }), setParameters: async () => ({}), terminate });
    const { readText } = await import('./ocr');
    await readText('a.png', 'fra');
    await readText('a.png', 'eng');
    expect(createWorker).toHaveBeenCalledTimes(2);
    expect(terminate).toHaveBeenCalledTimes(1);
  });

  it('hors ligne au premier usage : une erreur, pas une attente sans fin, puis on peut réessayer', async () => {
    createWorker.mockImplementationOnce((_l: string, _o: number, options: Options) => {
      options.errorHandler('TypeError: fetch failed');
      return new Promise(() => undefined);
    });
    const { readText } = await import('./ocr');
    await expect(readText('a.png', 'fra')).rejects.toThrow('fetch failed');
    createWorker.mockResolvedValue({ recognize: async () => ({ data: { text: 'ok' } }), setParameters: async () => ({}), terminate: vi.fn() });
    expect(await readText('a.png', 'fra')).toBe('ok');
  });

  it('règle Tesseract pour du texte d\'écran : ligne par ligne, résolution donnée', async () => {
    const setParameters = vi.fn(async () => ({}));
    createWorker.mockResolvedValue({ recognize: async () => ({ data: { text: 'x' } }), setParameters, terminate: vi.fn() });
    const { readText } = await import('./ocr');
    await readText('a.png', 'fra');
    expect(setParameters).toHaveBeenCalledWith(
      expect.objectContaining({ tessedit_pageseg_mode: '4', user_defined_dpi: '300', preserve_interword_spaces: '1' })
    );
  });

  it('une capture : lue préparée (PGM agrandi), les icônes écartées', async () => {
    const word = (text: string, confidence: number, x0: number) => ({ text, confidence, bbox: { x0, y0: 0, x1: x0 + 10, y1: 10 } });
    const recognize = vi.fn(async (_img: Buffer) => ({
      data: {
        text: '',
        words: [],
        paragraphs: [{ lines: [{ words: [word('@', 90, 0), word('Copier', 96, 20), word('Ctrl+C', 92, 80)] }] }]
      }
    }));
    createWorker.mockResolvedValue({ recognize, setParameters: vi.fn(async () => ({})), terminate: vi.fn() });
    const { readText } = await import('./ocr');
    const pixels = Buffer.alloc(20 * 10 * 4, 255);
    const image = { getSize: () => ({ width: 20, height: 10 }), toBitmap: () => pixels };
    expect(await readText(image as never, 'fra')).toBe('Copier Ctrl+C');
    const sent = recognize.mock.calls[0][0];
    expect(sent.subarray(0, 12).toString('ascii')).toBe('P5\n60 30\n255');
  });
});
