import { describe, expect, it } from 'vitest';
import type { GhubDevice } from '@multioutils/shared/src/ghub';
import { batteryAlerts, type BatteryMemory } from './batteries';

const dev = (level: number | null, charging = false): GhubDevice => ({ id: 'd1', name: 'PRO X', type: 'headset', level, charging, at: 1 });
const rules = { threshold: 20, full: true };

describe('battery alerts', () => {
  it('warns once below the threshold, again at 5 %, then not until charged', () => {
    const m = new Map<string, BatteryMemory>();
    expect(batteryAlerts(m, [dev(50)], rules)).toEqual([]);
    expect(batteryAlerts(m, [dev(20)], rules)).toEqual([{ type: 'low', id: 'd1', name: 'PRO X', level: 20 }]);
    expect(batteryAlerts(m, [dev(15)], rules)).toEqual([]);
    expect(batteryAlerts(m, [dev(22)], rules)).toEqual([]); // petite remontée : pas de nouveau rappel
    expect(batteryAlerts(m, [dev(5)], rules)).toEqual([{ type: 'critical', id: 'd1', name: 'PRO X', level: 5 }]);
    expect(batteryAlerts(m, [dev(4)], rules)).toEqual([]);
    expect(batteryAlerts(m, [dev(null)], rules)).toEqual([]);
    expect(batteryAlerts(m, [dev(40, true)], rules)).toEqual([]);
    expect(batteryAlerts(m, [dev(100, true)], rules)).toEqual([{ type: 'full', id: 'd1', name: 'PRO X' }]);
    expect(batteryAlerts(m, [dev(100, true)], rules)).toEqual([]);
    expect(batteryAlerts(m, [dev(100)], rules)).toEqual([]);
    expect(batteryAlerts(m, [dev(18)], rules)).toEqual([{ type: 'low', id: 'd1', name: 'PRO X', level: 18 }]);
  });

  it('jumps straight to the urgent warning and respects « chargé » off', () => {
    const m = new Map<string, BatteryMemory>();
    expect(batteryAlerts(m, [dev(3)], rules).map((a) => a.type)).toEqual(['critical']);
    expect(batteryAlerts(m, [dev(100, true)], { threshold: 20, full: false })).toEqual([]);
  });
});
