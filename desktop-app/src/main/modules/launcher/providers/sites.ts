/**
 * Fournisseur « Sites » (cahier du lanceur, M8) : taper « ciné » ouvre Ciné
 * dans la fenêtre de MultiOutils, « ciné listes » ouvre cette page.
 * On ne cherche que les noms des sites et de leurs pages, jamais leur contenu.
 */
import { chercherSites, type EtatSites } from '../../../../common/passerelle';
import type { LauncherOutcome } from '../../../../common/launcher';
import type { Provider, ProviderItem, ProviderQuery } from '../core/engine';
import type { LauncherEnv } from './env';

interface Cible {
  siteId: number;
  chemin?: string;
}

export function createSitesProvider(env: LauncherEnv, etat: () => EtatSites | null): Provider {
  return {
    id: 'sites',
    global: true,
    query({ parsed }: ProviderQuery): ProviderItem[] {
      const e = etat();
      if (!e || !parsed.search) return [];
      return chercherSites(e.sites, e.pages, parsed.search)
        .slice(0, 8)
        .map((t) => ({
          title: t.page ? `${t.site.nom} · ${t.page.nom}` : t.site.nom,
          subtitle: t.page
            ? env.t('launcher.sites.page', { site: t.site.nom })
            : env.t('launcher.sites.site'),
          icon: { kind: 'sprite', name: t.page ? 'arrow' : 'compass' },
          // sur 100 → à la hauteur d'un programme bien trouvé
          score: t.score * 2,
          priority: t.score >= 98 ? 20 : 3,
          recordKey: `site:${t.site.id}:${t.page?.adresse ?? ''}`,
          data: { siteId: t.site.id, chemin: t.page?.adresse } satisfies Cible
        }));
    },
    execute(item): LauncherOutcome {
      const c = item.data as Cible;
      env.hideLauncher();
      env.showMainWindow({ view: 'site', siteId: c.siteId, chemin: c.chemin });
      return { kind: 'hide' };
    }
  };
}
