/**
 * La place du site ouvert, à droite de la barre (M4 et M6 du cahier). La vue
 * du site (WebContentsView) est posée par le processus principal exactement
 * sur cette zone ; ici on mesure la zone, on montre la dernière image du site
 * quand une feuille passe au-dessus, et l'écran « Ciné ne répond pas ».
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { EtatSites } from '../../../../common/passerelle';
import { useCouvert } from '../../encre/ui';
import { useI18n } from '../../i18n';
import { Icon } from '../Icon';
import { hubDe } from './useSites';

export function SiteScene({ etat, siteId }: { etat: EtatSites; siteId: number }): ReactNode {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const couvert = useCouvert();
  const [image, setImage] = useState<string | null>(null);
  const site = etat.tous.find((s) => s.id === siteId) ?? (siteId === 0 ? hubDe(etat) : null);
  const vue = etat.vues.find((v) => v.siteId === siteId);

  // La zone suit la fenêtre (taille, barre de gauche).
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const envoyer = (): void => {
      const r = el.getBoundingClientRect();
      window.api.sites.zone({ x: r.left, y: r.top, width: r.width, height: r.height });
    };
    envoyer();
    const ro = new ResizeObserver(envoyer);
    ro.observe(el);
    window.addEventListener('resize', envoyer);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', envoyer);
    };
  }, []);

  // Feuille, menu ou Ctrl K ouvert : la vue se cache, sa dernière image reste.
  useEffect(() => {
    let vivant = true;
    void window.api.sites.couvrir(couvert).then((img) => {
      if (vivant) setImage(couvert ? img : null);
    });
    return () => {
      vivant = false;
    };
  }, [couvert]);
  useEffect(() => () => void window.api.sites.couvrir(false), []);

  const panne = vue?.etat === 'erreur' || (site?.etat === 'panne' && vue?.etat === 'chargement');
  return (
    <div className="mo-scene" ref={ref}>
      {image && couvert && <img className="mo-scene-image" src={image} alt="" />}
      {panne && site ? (
        <div className="vide mo-scene-panne">
          <Icon name="alert" />
          <b>{t('sites.neRepondPas', { nom: site.nom })}</b>
          <span>{t('sites.neRepondPasSub')}</span>
          <button type="button" className="btn pri" onClick={() => window.api.sites.recharger(siteId)}>
            <Icon name="refresh" size={18} />
            {t('sites.reessayer')}
          </button>
        </div>
      ) : (
        !couvert &&
        site &&
        vue?.etat !== 'pret' &&
        vue?.etat !== 'brut' && (
          <div className="mo-scene-attente" aria-live="polite">
            {t('sites.chargement', { nom: site.nom })}
          </div>
        )
      )}
    </div>
  );
}
