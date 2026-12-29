import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({ app: { getPath: () => os.tmpdir() } }));
import { watchDirs } from './files';

const dossiers: string[] = [];
const dossier = (): string => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mo-watch-'));
  dossiers.push(d);
  return d;
};
afterEach(() => {
  for (const d of dossiers.splice(0)) fs.rmSync(d, { recursive: true, force: true });
});

describe('surveillance des dossiers du bureau', () => {
  it('prévient une seule fois pour plusieurs changements rapprochés', async () => {
    const d = dossier();
    const change = vi.fn();
    const stop = watchDirs([d], change, { delay: 40 });
    await new Promise((r) => setTimeout(r, 60));
    for (let i = 0; i < 5; i++) fs.writeFileSync(path.join(d, `${i}.txt`), 'x');
    await vi.waitFor(() => expect(change).toHaveBeenCalledWith(d));
    await new Promise((r) => setTimeout(r, 100));
    expect(change).toHaveBeenCalledTimes(1);
    stop();
  });

  it('signale un dossier injoignable, et se tait une fois arrêtée', async () => {
    const absent = path.join(os.tmpdir(), 'mo-absent', 'x');
    const lost = vi.fn();
    watchDirs([absent], vi.fn(), { onLost: lost });
    await vi.waitFor(() => expect(lost).toHaveBeenCalledWith(absent));
    lost.mockClear();
    watchDirs([absent], vi.fn(), { onLost: lost })();
    await new Promise((r) => setTimeout(r, 50));
    expect(lost).not.toHaveBeenCalled();
  });
});
