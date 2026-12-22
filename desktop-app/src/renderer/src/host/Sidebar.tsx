import type { ReactNode } from 'react';
import { ui } from '../encre/ui';
import { useI18n } from '../i18n';
import { Icon } from './Icon';
import type { ToolModule } from './types';
import { SitesNav } from './sites/SitesNav';
import type { SitesHook } from './sites/useSites';

interface Props {
  modules: ToolModule[];
  active: string;
  version: string;
  onSelect(id: string): void;
  sites: SitesHook;
  /** Site affiché à droite (null : un outil ou les Paramètres). */
  siteOuvert: number | null;
  /** Site ouvert à droite du premier (deux sites côte à côte). */
  siteACote: number | null;
  onOuvrirSite(id: number, chemin?: string): void;
  onOuvrirSiteACote(id: number, chemin?: string): void;
  /** Bas de barre : Paramètres (du site ouvert, sinon du logiciel), Aide, Se déconnecter. */
  onParametres(): void;
  onAide(): void;
  onSortie(): void;
}

/**
 * Symbole de l'appli (le même que resources/icon.svg) : quatre tuiles, trois
 * au trait et une pleine. Dessiné en currentColor sur le fond de la marque.
 */
export function Symbole(): ReactNode {
  return (
    <svg className="mo-marque-sym" viewBox="0 0 24 24" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round">
        <rect x="4.15" y="4.15" width="6.2" height="6.2" rx="1.5" />
        <rect x="4.15" y="13.65" width="6.2" height="6.2" rx="1.5" />
        <rect x="13.65" y="13.65" width="6.2" height="6.2" rx="1.5" />
      </g>
      <rect x="12.7" y="3.2" width="8.1" height="8.1" rx="2.3" fill="currentColor" />
    </svg>
  );
}

/** Nom de l'appli : marque + « Multi*Outils* » (wm du kit). */
export function Brand(): ReactNode {
  return (
    <span className="brand">
      <span className="marque" aria-hidden="true">
        <Symbole />
      </span>
      <span className="wm">
        Multi<b>Outils</b>
      </span>
    </span>
  );
}

/**
 * La seule barre de gauche (M3 du cahier) : outils, Mes sites (menus du site
 * ouvert dépliés sous son nom), puis le bas de barre commun du hub — compte,
 * Paramètres, Aide, Se déconnecter, dans cet ordre — au même dessin que les sites.
 */
export function Sidebar({
  modules,
  active,
  version,
  onSelect,
  sites,
  siteOuvert,
  siteACote,
  onOuvrirSite,
  onOuvrirSiteACote,
  onParametres,
  onAide,
  onSortie
}: Props): ReactNode {
  const { t } = useI18n();
  const moi = sites.etat.moi;
  return (
    <aside className="side" aria-label={t('sidebar.tools')}>
      <div className="ligne">
        <Brand />
        <span className="ver" title={t('settings.about.version', { v: version })}>
          {version}
        </span>
      </div>

      <button type="button" className="side-search" onClick={() => ui.palette.open()}>
        <Icon name="search" />
        {t('palette.button')}
        <span className="kbd">Ctrl K</span>
      </button>

      <div className="side-lbl">{t('sidebar.tools')}</div>
      <nav className="side-listes" aria-label={t('sidebar.tools')}>
        {modules.map((module) => (
          <button
            key={module.id}
            type="button"
            className={`side-it${active === module.id ? ' on' : ''}`}
            aria-current={active === module.id ? 'page' : undefined}
            onClick={() => onSelect(module.id)}
          >
            <Icon name={module.icon} size={20} />
            <span className="nom">{t(module.name)}</span>
          </button>
        ))}
      </nav>

      <SitesNav
        etat={sites.etat}
        logos={sites.logos}
        ouvert={siteOuvert}
        aCote={siteACote}
        onOuvrir={onOuvrirSite}
        onOuvrirACote={onOuvrirSiteACote}
      />

      <div className="side-foot" data-commun-pied>
        {moi && (moi.nom || moi.email) && (
          <div className="side-compte">
            <span className="av" aria-hidden="true">
              {(moi.nom || moi.email).trim().charAt(0).toUpperCase()}
            </span>
            <span title={moi.email || moi.nom}>{moi.nom || moi.email}</span>
          </div>
        )}
        <button
          type="button"
          className={`side-it${active === 'settings' ? ' on' : ''}`}
          aria-current={active === 'settings' ? 'page' : undefined}
          onClick={onParametres}
        >
          <Icon name="gear" size={20} />
          <span className="nom">{t('pied.parametres')}</span>
        </button>
        <button type="button" className="side-it" onClick={onAide}>
          <Icon name="help" size={20} />
          <span className="nom">{t('pied.aide')}</span>
        </button>
        <button type="button" className="side-it" onClick={onSortie}>
          <Icon name="logout" size={20} />
          <span className="nom">{t('pied.sortie')}</span>
        </button>
      </div>
    </aside>
  );
}
