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
      return { recognize, terminate: vi.fn() };
    });
    const { readText } = await import('./ocr');
    expect(await Promise.all([readText('a.png', 'fra'), readText('b.png', 'fra')])).toEqual(['Bonjour', 'Bonjour']);
    expect(createWorker).toHaveBeenCalledTimes(1);
    expect(recognize).toHaveBeenCalledTimes(2);
  });

  it('une autre langue ferme le premier lecteur', async () => {
    const terminate = vi.fn();
    createWorker.mockResolvedValue({ recognize: async () => ({ data: { text: 'x' } }), terminate });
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
    createWorker.mockResolvedValue({ recognize: async () => ({ data: { text: 'ok' } }), terminate: vi.fn() });
    expect(await readText('a.png', 'fra')).toBe('ok');
  });
});
