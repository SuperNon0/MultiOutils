import { describe, expect, it, vi } from 'vitest';
import { GhubBatteries, parseBatteryState, parseDeviceList, type GhubSnapshot } from './ghub';
import type { WsLike } from './ha/socket';

class FakeWs implements WsLike {
  readyState = 0;
  sent: Array<{ verb: string; path: string }> = [];
  onopen: ((ev: unknown) => void) | null = null;
  onclose: ((ev: unknown) => void) | null = null;
  onerror: ((ev: unknown) => void) | null = null;
  onmessage: ((ev: { data: unknown }) => void) | null = null;
  send(data: string): void {
    this.sent.push(JSON.parse(data));
  }
  close(): void {
    this.readyState = 3;
  }
  open(): void {
    this.readyState = 1;
    this.onopen?.({});
  }
  msg(m: unknown): void {
    this.onmessage?.({ data: JSON.stringify(m) });
  }
}

const LIST = {
  path: '/devices/list',
  result: { code: 'SUCCESS' },
  payload: {
    deviceInfos: [
      { id: 'dev00000001', extendedDisplayName: 'PRO X Wireless Gaming Headset', deviceType: 'HEADSET', capabilities: { hasBatteryStatus: true } },
      { id: 'dev00000002', extendedDisplayName: 'G502 LIGHTSPEED', deviceType: 'MOUSE', capabilities: { hasBatteryStatus: true } },
      { id: 'dev00000003', extendedDisplayName: 'G915', deviceType: 'KEYBOARD', capabilities: { hasBatteryStatus: false } }
    ]
  }
};

describe('G HUB', () => {
  it('reads the devices that have a battery', () => {
    expect(parseDeviceList(LIST.payload)).toEqual([
      { id: 'dev00000001', name: 'PRO X Wireless Gaming Headset', type: 'headset' },
      { id: 'dev00000002', name: 'G502 LIGHTSPEED', type: 'mouse' }
    ]);
    expect(parseDeviceList(null)).toEqual([]);
    expect(parseDeviceList({ deviceInfos: [{ id: '../x' }] })).toEqual([]);
  });

  it('reads a battery state', () => {
    expect(parseBatteryState({ deviceId: 'dev1', percentage: 57.4, charging: false, mileage: 12 })).toEqual({ id: 'dev1', level: 57, charging: false });
    expect(parseBatteryState({ deviceId: 'dev1', percentage: 140, charging: true })).toEqual({ id: 'dev1', level: 100, charging: true });
    expect(parseBatteryState({ deviceId: 'dev1' })).toBeNull();
  });

  it('subscribes, lists, follows changes and reconnects', () => {
    vi.useFakeTimers();
    const sockets: FakeWs[] = [];
    const seen: GhubSnapshot[] = [];
    const g = new GhubBatteries({
      open: () => {
        const ws = new FakeWs();
        sockets.push(ws);
        return ws;
      },
      onChange: (s) => seen.push(s),
      now: () => 1000
    });
    g.start();
    const ws = sockets[0]!;
    ws.open();
    expect(ws.sent.map((m) => `${m.verb} ${m.path}`)).toEqual([
      'SUBSCRIBE /devices/state/changed',
      'SUBSCRIBE /battery/state/changed',
      'GET /devices/list'
    ]);
    ws.msg(LIST);
    expect(ws.sent.slice(-2).map((m) => m.path)).toEqual(['/battery/dev00000001/state', '/battery/dev00000002/state']);
    ws.msg({ path: '/battery/dev00000001/state', result: { code: 'SUCCESS' }, payload: { deviceId: 'dev00000001', percentage: 64, charging: false } });
    ws.msg({ path: '/battery/state/changed', payload: { deviceId: 'dev00000002', percentage: 12, charging: true } });
    expect(g.snapshot()).toEqual({
      state: 'connected',
      devices: [
        { id: 'dev00000001', name: 'PRO X Wireless Gaming Headset', type: 'headset', level: 64, charging: false, at: 1000 },
        { id: 'dev00000002', name: 'G502 LIGHTSPEED', type: 'mouse', level: 12, charging: true, at: 1000 }
      ]
    });
    // casque éteint : niveau inconnu
    ws.msg({ path: '/battery/dev00000001/state', result: { code: 'NO_SUCH_PATH' } });
    expect(g.snapshot().devices[0]!.level).toBeNull();
    // G HUB fermé : « absent », puis nouvelle tentative
    ws.readyState = 3;
    ws.onclose?.({});
    expect(g.snapshot().state).toBe('absent');
    vi.advanceTimersByTime(5000);
    expect(sockets).toHaveLength(2);
    g.stop();
    expect(g.snapshot().state).toBe('off');
    expect(seen.length).toBeGreaterThan(3);
    vi.useRealTimers();
  });
});

describe('G HUB over a real socket', () => {
  it('talks to a fake G HUB with the « json » sub-protocol', async () => {
    const { WebSocketServer, default: WebSocket } = await import('ws');
    let origin = '';
    let protocol = '';
    const wss = new WebSocketServer({ port: 0, handleProtocols: (p) => (p.has('json') ? 'json' : false) });
    wss.on('connection', (sock, req) => {
      origin = String(req.headers.origin);
      protocol = sock.protocol;
      sock.on('message', (raw) => {
        const m = JSON.parse(String(raw)) as { verb: string; path: string };
        if (m.path === '/devices/list') sock.send(JSON.stringify(LIST));
        if (m.path === '/battery/dev00000002/state') sock.send(JSON.stringify({ path: m.path, result: { code: 'SUCCESS' }, payload: { deviceId: 'dev00000002', percentage: 81, charging: false } }));
      });
    });
    await new Promise((r) => wss.once('listening', r));
    const port = (wss.address() as { port: number }).port;
    const done = new Promise<GhubSnapshot>((resolve) => {
      const g = new GhubBatteries({
        url: `ws://127.0.0.1:${port}`,
        open: (url) => new WebSocket(url, 'json', { origin: 'file://' }) as unknown as WsLike,
        onChange: (s) => {
          if (s.devices.find((d) => d.id === 'dev00000002')?.level === 81) {
            g.stop();
            resolve(s);
          }
        }
      });
      g.start();
    });
    const s = await done;
    wss.close();
    expect(origin).toBe('file://');
    expect(protocol).toBe('json');
    expect(s.devices.map((d) => d.name)).toEqual(['PRO X Wireless Gaming Headset', 'G502 LIGHTSPEED']);
  });
});
