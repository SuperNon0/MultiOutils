/**
 * « Une panne de site te prévient sur le PC » : les pop-ups MultiOutils
 * (famille « Sites » de Réglages → Notifications) quand un site de la
 * Passerelle tombe en panne ou revient. La règle est dans
 * common/alertes-sites.ts ; ici, seulement l'envoi.
 */
import { net } from 'electron';
import { apresEchec, apresLecture, memoireVide, type AlerteSite } from '../../common/alertes-sites';
import type { SiteLanceur } from '../../common/passerelle';
import type { MainHostContext } from '../module-registry';

export interface AlertesSites {
  lecture(sites: SiteLanceur[] | null): void;
}

export function creerAlertesSites(ctx: MainHostContext): AlertesSites {
  let memoire = memoireVide();
  const t = (cle: string, vars?: Record<string, string | number>): string => ctx.i18n.t(cle, vars);
  const ouvrir = (siteId: number) => (): void => ctx.showMainWindow({ view: 'site', siteId });

  const prevenir = (a: AlerteSite): void => {
    switch (a.type) {
      case 'panne':
        ctx.notify(t('alertesSites.panne', { nom: a.nom }), t('alertesSites.panneSub'), {
          kind: 'sites',
          icon: 'alert',
          color: 'corail',
          important: true,
          duration: 0, // reste jusqu'à ce qu'on la ferme, ou que le site revienne
          tag: `site-${a.id}`,
          onClick: ouvrir(a.id),
          actions: [{ title: t('alertesSites.ouvrir'), run: ouvrir(a.id) }]
        });
        return;
      case 'retour':
        ctx.notify(t('alertesSites.retour', { nom: a.nom }), undefined, {
          kind: 'sites',
          icon: 'check',
          tag: `site-${a.id}`,
          onClick: ouvrir(a.id)
        });
        return;
      case 'hub-panne':
        ctx.notify(t('alertesSites.hubPanne'), t('alertesSites.hubPanneSub'), {
          kind: 'sites',
          icon: 'alert',
          color: 'corail',
          important: true,
          duration: 0,
          tag: 'site-hub'
        });
        return;
      case 'hub-retour':
        ctx.notify(t('alertesSites.hubRetour'), undefined, { kind: 'sites', icon: 'check', tag: 'site-hub' });
        return;
    }
  };

  return {
    lecture(sites) {
      try {
        const r = sites ? apresLecture(memoire, sites) : apresEchec(memoire, net.isOnline());
        memoire = r.memoire;
        r.alertes.forEach(prevenir);
      } catch {
        // une alerte ratée ne doit jamais casser la liste des sites
      }
    }
  };
}
