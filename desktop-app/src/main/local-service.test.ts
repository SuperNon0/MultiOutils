import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({ app: { getVersion: () => '0.0.0' } }));

import { LocalService } from './local-service';

/** Port libre du moment (le service refuse les hôtes d'un autre port). */
async function freePort(): Promise<number> {
  const probe = http.createServer();
  await new Promise<void>((resolve) => probe.listen(0, '127.0.0.1', resolve));
  const { port } = probe.address() as AddressInfo;
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

describe('service local du Stream Deck', () => {
  let service: LocalService;
  let port = 0;
  const run = vi.fn();

  /** Requête brute : `fetch` corrigerait les adresses bancales avant l'envoi. */
  const call = (path: string, method = 'GET', headers: Record<string, string> = {}): Promise<number> =>
    new Promise((resolve, reject) => {
      const req = http.request({ host: '127.0.0.1', port, path, method, headers }, (res) => {
        res.resume();
        resolve(res.statusCode ?? 0);
      });
      req.on('error', reject);
      req.end();
    });

  beforeEach(async () => {
    run.mockClear();
    port = await freePort();
    service = new LocalService();
    service.register('capture.region', run);
    service.registerRoute('GET', /^\/theme$/, () => ({ ok: true }));
    service.start(port);
    await vi.waitFor(async () => expect(await call('/ping')).toBe(200));
  });
  afterEach(() => service.stop());

  it('laisse passer le plugin (Node, sans origine)', async () => {
    expect(await call('/command/capture.region', 'POST')).toBe(200);
    expect(await call('/theme')).toBe(200);
    expect(run).toHaveBeenCalledOnce();
  });

  it('une adresse bancale donne une erreur, sans arrêter le logiciel', async () => {
    expect(await call('//')).toBe(400);
    expect(await call('/ping')).toBe(200);
  });

  it('le panneau du plugin (origine « null ») lit, mais ne commande rien', async () => {
    const headers = { Origin: 'null', 'Sec-Fetch-Site': 'cross-site' };
    expect(await call('/theme', 'GET', headers)).toBe(200);
    expect(await call('/command/capture.region', 'POST', headers)).toBe(403);
    expect(run).not.toHaveBeenCalled();
  });

  it('refuse les pages web, même quand elles ne donnent pas leur origine', async () => {
    expect(await call('/theme', 'GET', { Origin: 'https://exemple.fr' })).toBe(403);
    expect(await call('/theme', 'GET', { 'Sec-Fetch-Site': 'cross-site', 'Sec-Fetch-Mode': 'no-cors' })).toBe(403);
  });
});
