/**
 * Batteries du casque et de la souris Logitech (lues dans G HUB) :
 *  - pop-up « à charger » / « chargé » (famille « Batteries » de
 *    Réglages → Notifications, seuil choisi là aussi) ;
 *  - GET /batteries pour la touche Stream Deck « Batterie » ;
 *  - liste dans Réglages → Notifications.
 */
import { ipcMain } from 'electron';
import WebSocket from 'ws';
import { GhubBatteries, type GhubSnapshot } from '@multioutils/shared/src/ghub';
import type { WsLike } from '@multioutils/shared/src/ha/socket';
import { batteryAlerts, type BatteryAlert, type BatteryMemory } from '../common/batteries';
import type { MainHostContext } from './module-registry';

export interface Batteries {
  stop(): void;
}

export function setupBatteries(ctx: MainHostContext): Batteries {
  const memory = new Map<string, BatteryMemory>();
  let last: GhubSnapshot = { state: 'off', devices: [] };

  const prevenir = (a: BatteryAlert): void => {
    const { t } = ctx.i18n;
    const tag = `batterie-${a.id}`;
    if (a.type === 'full') {
      ctx.notify(t('batteries.full', { nom: a.name }), t('batteries.fullSub'), { kind: 'batteries', icon: 'batterie', tag });
      return;
    }
    const critical = a.type === 'critical';
    ctx.notify(t(critical ? 'batteries.critical' : 'batteries.low', { nom: a.name, n: a.level }), t('batteries.lowSub'), {
      kind: 'batteries',
      icon: 'batterie',
      color: 'corail',
      important: critical,
      duration: critical ? 0 : undefined,
      tag
    });
  };

  const ghub = new GhubBatteries({
    open: (url) => new WebSocket(url, 'json', { origin: 'file://', handshakeTimeout: 4000 }) as unknown as WsLike,
    onChange: (snap) => {
      last = snap;
      ctx.broadcast('batteries:changed', snap);
      try {
        const n = ctx.settings.get().notifications;
        batteryAlerts(memory, snap.devices, { threshold: n.batteryThreshold, full: n.batteryFull }).forEach(prevenir);
      } catch {
        // une alerte ratée ne doit jamais casser la lecture
      }
    }
  });

  const wanted = (): boolean => ctx.settings.get().notifications.kinds.batteries;
  let used = false;
  const sync = (): void => {
    if (wanted() || used) ghub.start();
    else ghub.stop();
  };
  /** La touche Stream Deck ou les réglages en ont besoin : on lit G HUB. */
  const use = (): GhubSnapshot => {
    if (!used) {
      used = true;
      ghub.start();
    }
    return last;
  };

  ipcMain.handle('batteries:get', () => use());
  ipcMain.handle('batteries:refresh', () => {
    use();
    ghub.refresh();
    return last;
  });
  ctx.registerLocalRoute('GET', /^\/batteries$/, (url) => {
    const snap = use();
    if (url.searchParams.get('relire') === '1') ghub.refresh();
    return snap;
  });
  ctx.events.on('settings-changed', sync);
  sync();

  return {
    stop: () => {
      ctx.events.off('settings-changed', sync);
      ghub.stop();
    }
  };
}
