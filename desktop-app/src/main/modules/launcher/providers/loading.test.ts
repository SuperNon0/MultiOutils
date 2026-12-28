import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

const fetched = vi.hoisted(() => vi.fn());
vi.mock('electron', () => ({ net: { fetch: fetched } }));

import { RatesStore } from '../rates';
import { BookmarkIndex } from './bookmarks';
import { HomeAssistantClient } from './homeassistant';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('sources du lanceur qui peuvent être lentes', () => {
  it('taux de change : répond « indisponible » avant que le lanceur n’abandonne', async () => {
    vi.useFakeTimers();
    fetched.mockReturnValue(new Promise(() => undefined));
    const store = new RatesStore(null, () => undefined);
    const answer = store.get();
    await vi.advanceTimersByTimeAsync(3600);
    expect(await answer).toBeNull();
  });

  it('Home Assistant éteint : une seule attente, pas une par lettre tapée', async () => {
    const call = vi.fn(async () => Promise.reject(new Error('éteint')));
    vi.stubGlobal('fetch', call);
    const ha = new HomeAssistantClient(() => 'http://ha.local:8123', () => 'jeton');
    await Promise.allSettled([ha.states(), ha.states()]);
    await expect(ha.states()).rejects.toThrow('éteint');
    expect(call).toHaveBeenCalledTimes(1);
    ha.invalidate();
    await expect(ha.states()).rejects.toThrow('éteint');
    expect(call).toHaveBeenCalledTimes(2);
  });

  it('Home Assistant connecté en direct : aucun téléchargement', async () => {
    const call = vi.fn(async () => new Response(JSON.stringify([{ entity_id: 'light.a', state: 'off' }])));
    vi.stubGlobal('fetch', call);
    let live: Array<{ entity_id: string; state: string }> | null = [{ entity_id: 'light.a', state: 'on' }];
    const ha = new HomeAssistantClient(() => 'http://ha.local:8123', () => 'jeton', () => live);
    expect((await ha.states())[0].state).toBe('on');
    expect(call).not.toHaveBeenCalled();
    live = null; // connexion coupée : on redemande à HA
    expect((await ha.states())[0].state).toBe('off');
    expect(call).toHaveBeenCalledTimes(1);
  });

  it('favoris : relit seulement un fichier modifié', async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mo-favoris-'));
    const file = path.join(root, 'Chrome', 'Default', 'Bookmarks');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const write = (...names: string[]): void =>
      fs.writeFileSync(
        file,
        JSON.stringify({ roots: { bar: { type: 'folder', name: 'Barre', children: names.map((n) => ({ type: 'url', name: n, url: `https://${n}.fr/` })) } } })
      );
    write('un');
    const index = new BookmarkIndex(path.join(root, 'tmp'), [{ name: 'Chrome', dir: path.join(root, 'Chrome') }], path.join(root, 'absent'));
    await index.ensureFresh();
    expect(index.items.map((b) => b.title)).toEqual(['un']);
    const read = vi.spyOn(fs.promises, 'readFile');
    await index.load();
    expect(read).not.toHaveBeenCalled();
    write('un', 'deux');
    await index.load();
    expect(index.items.map((b) => b.title)).toEqual(['un', 'deux']);
    read.mockRestore();
  });
});
