/**
 * « Mes sites » dans la barre de gauche (M3 du cahier) : logo et couleur de
 * chaque site, ses menus dépliés sous son nom quand il est ouvert, et les
 * pastilles (point rouge : le site ne répond plus ; flèche rose : nouvelle
 * version). La liste vient du hub, rien ne s'ajoute à la main.
 */
import type { MouseEvent, ReactNode } from 'react';
import type { EtatSites, SiteLanceur } from '../../../../common/passerelle';
import { ui, type MenuItem } from '../../encre/ui';
import { useI18n } from '../../i18n';
import { Icon } from '../Icon';
import { hubDe, nomSite } from './useSites';

export function LogoSite({ site, logo }: { site: SiteLanceur; logo?: string }): ReactNode {
  return (
    <span className="mo-site-logo" data-couleur={site.couleur} aria-hidden="true">
      {logo ? <img src={logo} alt="" /> : (site.nom.trim().charAt(0) || '?').toUpperCase()}
    </span>
  );
}

interface Props {
  etat: EtatSites;
  logos: Record<number, string>;
  /** Site affiché (null : un outil ou les Paramètres). */
  ouvert: number | null;
  /** Site ouvert à droite du premier (deux sites côte à côte). */
  aCote: number | null;
  onOuvrir(id: number, chemin?: string): void;
  onOuvrirACote(id: number, chemin?: string): void;
}

export function SitesNav({ etat, logos, ouvert, aCote, onOuvrir, onOuvrirACote }: Props): ReactNode {
  const { t } = useI18n();
  // Ctrl + clic : à côté du site affiché ; sinon il prend la place
  const ouvrirSelon = (e: MouseEvent, id: number, chemin?: string): void => {
    if ((e.ctrlKey || e.metaKey) && ouvert !== null && id !== ouvert && id !== aCote) onOuvrirACote(id, chemin);
    else onOuvrir(id, chemin);
  };
  const menuSite = (e: MouseEvent, s: SiteLanceur): void => {
    e.preventDefault();
    const nom = nomSite(s, t('sites.hub'));
    const affiche = s.id === ouvert || s.id === aCote;
    const items: Array<MenuItem | null> = [
      { icone: 'external', texte: t('sites.ouvrirSite', { nom }), action: () => onOuvrir(s.id) },
      ouvert !== null && !affiche
        ? { icone: 'cote', texte: t('sites.ouvrirACote'), touche: 'Ctrl clic', action: () => onOuvrirACote(s.id) }
        : null,
      aCote !== null && affiche ? { icone: 'echanger', texte: t('sites.echanger'), action: () => window.api.sites.echanger() } : null,
      aCote !== null && affiche
        ? { icone: 'close', texte: t('sites.fermerCote', { nom }), action: () => window.api.sites.fermerCote(s.id) }
        : null
    ];
    ui.menu(
      { x: e.clientX, y: e.clientY },
      items.filter((it): it is MenuItem => it !== null)
    );
  };
  const hub = hubDe(etat);
  const liste = etat.sites;
  return (
    <>
      <div className="side-lbl">
        {t('sites.title')}
        {etat.horsLigne && <span className="mo-hors-ligne">{t('sites.horsLigne')}</span>}
      </div>
      <nav className="side-listes mo-sites" aria-label={t('sites.title')}>
        {etat.connexion && (
          <button type="button" className="side-it mo-connexion" onClick={() => onOuvrir(hub.id)}>
            <Icon name="lock" size={20} />
            <span className="nom">{liste.length ? t('sites.seReconnecter') : t('sites.seConnecter')}</span>
          </button>
        )}
        {!liste.length && !etat.connexion && (
          <div className="vide-l">{etat.horsLigne ? t('sites.horsLigne') : t('sites.aucun')}</div>
        )}
        {liste.map((s) => {
          const pages = etat.pages[s.id];
          const estOuvert = ouvert === s.id || (aCote !== null && aCote === s.id);
          const menus = estOuvert ? (pages?.menus ?? []) : [];
          const actif = pages?.actif ?? '';
          const vue = etat.vues.find((v) => v.siteId === s.id);
          const panne = s.etat === 'panne' || vue?.etat === 'erreur';
          return (
            <div key={s.id} className={`mo-site${estOuvert ? ' ouvert' : ''}`}>
              <button
                type="button"
                className={`side-it${estOuvert && !menus.length ? ' on' : ''}`}
                aria-current={estOuvert ? 'page' : undefined}
                aria-expanded={menus.length ? estOuvert : undefined}
                onClick={(e) => ouvrirSelon(e, s.id)}
                onContextMenu={(e) => menuSite(e, s)}
                onMouseEnter={() => !vue && window.api.sites.precharger(s.id, '/')}
              >
                <LogoSite site={s} logo={logos[s.id]} />
                <span className="nom">{nomSite(s, t('sites.hub'))}</span>
                {s.nouvelle_version && (
                  <span
                    className="mo-pastille-maj"
                    title={t('sites.majDispo', { v: s.nouvelle_version })}
                    aria-label={t('sites.majDispo', { v: s.nouvelle_version })}
                  >
                    <Icon name="upload" size={12} />
                  </span>
                )}
                {panne && <span className="mo-point-panne" title={t('sites.panne')} aria-label={t('sites.panne')} />}
              </button>
              {menus.length > 0 && (
                <div className="mo-site-menus">
                  {menus.map((m, i) => {
                    const groupe = m.groupe && m.groupe !== menus[i - 1]?.groupe ? m.groupe : '';
                    const on = m.adresse === actif;
                    return (
                      <div key={`${m.adresse}|${i}`}>
                        {groupe && <div className="mo-site-groupe">{groupe}</div>}
                        <button
                          type="button"
                          className={`side-it${on ? ' on' : ''}`}
                          aria-current={on ? 'page' : undefined}
                          onClick={() => onOuvrir(s.id, m.adresse)}
                          onMouseEnter={() => !on && window.api.sites.precharger(s.id, m.adresse)}
                        >
                          <Icon name={m.icone || 'dot'} size={18} />
                          <span className="nom">{m.nom}</span>
                        </button>
                      </div>
                    );
                  })}
                  {pages?.parametres && (
                    <div>
                      <button
                        type="button"
                        className={`side-it${actif === pages.parametres ? ' on' : ''}`}
                        aria-current={actif === pages.parametres ? 'page' : undefined}
                        onClick={() => onOuvrir(s.id, pages.parametres)}
                        onMouseEnter={() => window.api.sites.precharger(s.id, pages.parametres)}
                      >
                        <Icon name="gear" size={18} />
                        <span className="nom">{t('sites.parametresDe', { nom: nomSite(s, t('sites.hub')) })}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </nav>
    </>
  );
}
