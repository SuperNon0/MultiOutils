import { describe, expect, it, vi } from 'vitest';

vi.mock('@elgato/streamdeck', () => ({
  default: { actions: { registerAction: vi.fn() }, ui: { current: null } },
  action: () => (c: unknown) => c,
  SingletonAction: class {}
}));

import { batteryView, defaultName } from './actions';
import { batteryImage, cleanHex, inkFor, levelColor, shownLevel } from './render';

const snap = {
  state: 'connected' as const,
  devices: [
    { id: 'h', name: 'PRO X Wireless', type: 'headset' as const, level: 42, charging: true, at: 1 },
    { id: 'm', name: 'G502 LIGHTSPEED', type: 'mouse' as const, level: null, charging: false, at: null }
  ]
};
const decode = (img: string): string => decodeURIComponent(img.replace(/^data:image\/svg\+xml;charset=utf8,/, ''));

describe('battery key', () => {
  it('goes from red to green with the level', () => {
    expect(levelColor(0)).toMatch(/^#e/);
    const [r, g] = [parseInt(levelColor(100).slice(1, 3), 16), parseInt(levelColor(100).slice(3, 5), 16)];
    expect(g).toBeGreaterThan(r);
    expect(levelColor(50)).toMatch(/^#[0-9a-f]{6}$/);
  });
  it('animates the gauge up to full while charging', () => {
    expect(shownLevel(40, false, 3)).toBe(40);
    expect(shownLevel(40, true, 0)).toBe(40);
    expect(shownLevel(40, true, 4)).toBe(100);
    expect(shownLevel(40, true, 2)).toBe(70);
  });
  it('picks a readable ink on any background', () => {
    expect(inkFor('#ffffff')).toBe('#16181c');
    expect(inkFor('#16181c')).toBe('#f4f1ea');
    expect(cleanHex('#ABC')).toBe('#aabbcc');
    expect(cleanHex('red')).toBe('#16181c');
  });
  it('builds the view from the settings', () => {
    expect(batteryView(snap, {}, 0).kind).toBe('none');
    expect(batteryView(null, { deviceId: 'h' }, 0).kind).toBe('app');
    expect(batteryView({ ...snap, state: 'absent' }, { deviceId: 'h' }, 0).kind).toBe('app');
    expect(batteryView(snap, { deviceId: 'm' }, 0)).toEqual({ kind: 'off', background: '#16181c', name: 'Souris' });
    expect(batteryView(snap, { deviceId: 'h', fond: '#3b2f63', nom: 'Casque PC', animation: false }, 3)).toEqual({
      kind: 'level', background: '#3b2f63', name: 'Casque PC', level: 42, charging: true, showPercent: true, frame: 0
    });
    expect(defaultName({ type: 'other', name: 'G733' })).toBe('G733');
    expect(batteryView(snap, { deviceId: 'h', texte: '#E8C547', contour: 'rouge' }, 0)).toMatchObject({ ink: '#e8c547', outline: '#16181c' });
    expect(batteryView(snap, { deviceId: 'h' }, 0)).not.toHaveProperty('ink');
  });
  it('draws the battery with the bolt, the percentage and the chosen background', () => {
    const img = decode(batteryImage(batteryView(snap, { deviceId: 'h', fond: '#ffffff' }, 0)));
    expect(img).toContain('fill="#ffffff"');
    expect(img).toContain('42 %');
    expect(img).toContain('Casque');
    expect(img).toContain('<path d="M76');
    const colored = decode(batteryImage(batteryView(snap, { deviceId: 'h', texte: '#e8c547', contour: '#a99bff' }, 0)));
    expect(colored).toContain('stroke="#a99bff"');
    expect(colored).toMatch(/fill="#e8c547"[^>]*>42 %/);
    const off = decode(batteryImage(batteryView(snap, { deviceId: 'm' }, 0)));
    expect(off).toContain('Éteint');
    const esc = decode(batteryImage(batteryView(snap, { deviceId: 'h', nom: '<b>' }, 0)));
    expect(esc).not.toContain('<b>');
  });
});
