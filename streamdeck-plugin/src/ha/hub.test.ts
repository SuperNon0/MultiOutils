import { afterEach, describe, expect, it } from 'vitest';
import http from 'node:http';
import { WebSocketServer } from 'ws';
import { HaHub } from './hub';

// Pas d'app MultiOutils dans les tests : le port 41320 ne répond pas, le hub
// passe donc en connexion directe.
const servers: Array<() => void> = [];
afterEach(() => servers.splice(0).forEach((c) => c()));

async function fakeHa(): Promise<{ url: string; calls: Array<Record<string, unknown>> }> {
  const server = http.createServer();
  const wss = new WebSocketServer({ server, path: '/api/websocket' });
  const calls: Array<Record<string, unknown>> = [];
  wss.on('connection', (ws) => {
    ws.send(JSON.stringify({ type: 'auth_required' }));
    ws.on('message', (raw) => {
      const msg = JSON.parse(String(raw));
      if (msg.type === 'auth') return ws.send(JSON.stringify({ type: 'auth_ok' }));
      calls.push(msg);
      const result = msg.type === 'get_states' ? [{ entity_id: 'light.a', state: 'on', attributes: { friendly_name: 'Lampe' } }] : null;
      ws.send(JSON.stringify({ id: msg.id, type: 'result', success: true, result }));
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  servers.push(() => {
    for (const c of wss.clients) c.terminate();
    wss.close();
    server.close();
  });
  return { url: `http://127.0.0.1:${(server.address() as { port: number }).port}`, calls };
}

describe('HaHub en connexion directe', () => {
  it('suit une entité et appelle un service sans l’app', async () => {
    const ha = await fakeHa();
    const hub = new HaHub();
    hub.setDirect({ url: ha.url, token: 'x' });
    const seen: Array<string[] | null> = [];
    hub.onChange((ids) => seen.push(ids));
    hub.watch('light.a');
    const t = Date.now();
    while (hub.get('light.a')?.state !== 'on') {
      if (Date.now() - t > 8000) throw new Error('pas d’état');
      await new Promise((r) => setTimeout(r, 50));
    }
    expect(hub.status.mode).toBe('direct');
    await hub.call('light', 'turn_off', undefined, { entity_id: 'light.a' });
    expect(ha.calls.find((c) => c.type === 'call_service')).toMatchObject({ domain: 'light', service: 'turn_off' });
    const cat = await hub.catalog();
    expect(cat.entities[0]).toMatchObject({ id: 'light.a', name: 'Lampe' });
  }, 15000);
});

describe('HaHub par l’app MultiOutils', () => {
  it('une seule demande pour toute une page, puis attend sans redemander l’état', async () => {
    const seen: string[] = [];
    let version = 5;
    const pending: Array<() => void> = [];
    const server = http.createServer((req, res) => {
      const url = new URL(req.url ?? '/', 'http://x');
      seen.push(url.pathname + (url.pathname === '/ha/wait' ? `?${url.searchParams.get('since')}` : ''));
      res.setHeader('Content-Type', 'application/json');
      if (url.pathname === '/ha/status') return void res.end(JSON.stringify({ configured: true, state: 'connected' }));
      const reply = (): void => {
        const ids = (url.searchParams.get('ids') ?? '').split(',').filter(Boolean);
        res.end(JSON.stringify({ configured: true, state: 'connected', version, states: Object.fromEntries(ids.map((id) => [id, { entity_id: id, state: String(version), attributes: {}, last_updated: String(version) }])) }));
      };
      if (Number(url.searchParams.get('since')) === version) pending.push(reply);
      else reply();
    });
    await new Promise<void>((r) => server.listen(41320, '127.0.0.1', r));
    servers.push(() => { server.closeAllConnections(); server.close(); });
    const until = async (ok: () => boolean): Promise<void> => {
      const t = Date.now();
      while (!ok()) {
        if (Date.now() - t > 4000) throw new Error(`rien : ${seen.join(' ')}`);
        await new Promise((r) => setTimeout(r, 10));
      }
    };
    const hub = new HaHub();
    hub.watch('light.a');
    await until(() => hub.get('light.a')?.state === '5' && pending.length > 0);

    // page suivante du Deck : dix nouvelles entités d'un coup
    seen.length = 0;
    pending.length = 0;
    for (let i = 0; i < 10; i++) hub.watch(`sensor.s${i}`);
    await until(() => hub.get('sensor.s9')?.state === '5' && pending.length > 0);
    expect(seen).toEqual(['/ha/wait?-1', '/ha/wait?5']);

    // un changement arrive : pas de nouvelle demande d'état
    seen.length = 0;
    version = 6;
    pending.splice(0).forEach((reply) => reply());
    await until(() => hub.get('light.a')?.state === '6' && pending.length > 0);
    expect(seen).toEqual(['/ha/wait?6']);
  }, 10000);
});
