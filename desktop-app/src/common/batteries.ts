/**
 * Quand prévenir qu'un casque ou une souris Logitech doit être chargé.
 * Règle pure (testée) ; l'envoi des pop-ups est dans main/batteries.ts.
 *
 *  - niveau au seuil choisi ou en dessous, sans charger : « à charger » ;
 *  - 5 % ou moins : un second rappel, plus pressant ;
 *  - en charge et arrivé à 100 % : « chargé » (si le réglage le demande) ;
 *  - un rappel ne revient qu'après une charge (ou 5 points au-dessus du seuil).
 */
import type { GhubDevice } from '@multioutils/shared/src/ghub';

export const BATTERY_THRESHOLDS = [5, 10, 15, 20, 25, 30, 40, 50] as const;
export const BATTERY_CRITICAL = 5;

export interface BatteryMemory {
  low: boolean;
  critical: boolean;
  full: boolean;
}

export type BatteryAlert =
  | { type: 'low'; id: string; name: string; level: number }
  | { type: 'critical'; id: string; name: string; level: number }
  | { type: 'full'; id: string; name: string };

export interface BatteryRules {
  threshold: number;
  full: boolean;
}

export function batteryAlerts(
  memory: Map<string, BatteryMemory>,
  devices: GhubDevice[],
  rules: BatteryRules
): BatteryAlert[] {
  const alerts: BatteryAlert[] = [];
  for (const d of devices) {
    if (d.level === null) continue;
    const m = memory.get(d.id) ?? { low: false, critical: false, full: false };
    if (d.charging) {
      m.low = false;
      m.critical = false;
      if (d.level >= 100 && !m.full) {
        m.full = true;
        if (rules.full) alerts.push({ type: 'full', id: d.id, name: d.name });
      }
    } else {
      m.full = false;
      if (d.level > rules.threshold + 5) m.low = false;
      if (d.level > BATTERY_CRITICAL + 3) m.critical = false;
      if (d.level <= BATTERY_CRITICAL && !m.critical) {
        m.critical = true;
        m.low = true;
        alerts.push({ type: 'critical', id: d.id, name: d.name, level: d.level });
      } else if (d.level <= rules.threshold && !m.low) {
        m.low = true;
        alerts.push({ type: 'low', id: d.id, name: d.name, level: d.level });
      }
    }
    memory.set(d.id, m);
  }
  return alerts;
}
