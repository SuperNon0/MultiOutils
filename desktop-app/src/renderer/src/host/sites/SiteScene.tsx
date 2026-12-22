/**
 * La place des sites ouverts, à droite de la barre (M4 et M6 du cahier). La
 * vue de chaque site (WebContentsView) est posée par le processus principal
 * exactement sur sa zone ; ici on mesure les zones, on montre la dernière image
 * d'un site quand une feuille passe au-dessus ou pendant un changement de page,
 * et l'écran « Ciné ne répond pas ».
 *
 * Deux sites peuvent être côte à côte : chacun a sa colonne, avec une petite
 * barre (nom, Échanger, Fermer) et une poignée au milieu pour régler la part
 * de chacun.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { EtatSites, TransitionSite } from '../../../../common/passerelle';
import { useCouvert } from '../../encre/ui';
import { useI18n } from '../../i18n';
import { Icon } from '../Icon';
import { hubDe, nomSite } from './useSites';

const CLE_PART = 'mo-sites-part';
const PART_MIN = 0.25;

function partGardee(): number {
  const n = Number(localStorage.getItem(CLE_PART));
  return Number.isFinite(n) && n >= PART_MIN && n <= 1 - PART_MIN ? n : 0.5;
}

export function SiteScene({ etat, siteId }: { etat: EtatSites; siteId: number }): ReactNode {
  const { t } = useI18n();
  const couvertFeuille = useCouvert();
  const [glisse, setGlisse] = useState(false);
  const couvert = couvertFeuille || glisse;
  const [images, setImages] = useState<Record<number, string>>({});
  const [transitions, setTransitions] = useState<Record<number, string>>({});
  const [part, setPart] = useState(partGardee);
  const cadre = useRef<HTMLDivElement>(null);

  const aCote = etat.actif === siteId && etat.aCote !== null && etat.aCote !== siteId ? etat.aCote : null;
  const affiches = aCote !== null ? [siteId, aCote] : [siteId];

  // Feuille, menu, Ctrl K ou poignée tenue : les vues se cachent, leur dernière image reste.
  useEffect(() => {
    let vivant = true;
    void window.api.sites.couvrir(couvert).then((imgs) => {
      if (vivant) setImages(couvert ? imgs : {});
    });
    return () => {
      vivant = false;
    };
  }, [couvert]);
  useEffect(() => () => void window.api.sites.couvrir(false), []);

  // Changement de page : l'ancienne page reste affichée jusqu'à ce que la nouvelle soit là.
  useEffect(
    () =>
      window.api.sites.onTransition(({ siteId: id, image }: TransitionSite) =>
        setTransitions((avant) => {
          const apres = { ...avant };
          if (image) apres[id] = image;
          else delete apres[id];
          return apres;
        })
      ),
    []
  );

  // Poignée du milieu : les vues sont cachées pendant le geste (elles prendraient la souris).
  const tenir = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const el = cadre.current;
    if (!el) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setGlisse(true);
    const r = el.getBoundingClientRect();
    let derniere = partGardee();
    const bouger = (ev: PointerEvent): void => {
      derniere = Math.min(1 - PART_MIN, Math.max(PART_MIN, (ev.clientX - r.left) / r.width));
      setPart(derniere);
    };
    const lacher = (): void => {
      window.removeEventListener('pointermove', bouger);
      window.removeEventListener('pointerup', lacher);
      window.removeEventListener('pointercancel', lacher);
      localStorage.setItem(CLE_PART, String(derniere));
      setGlisse(false);
    };
    window.addEventListener('pointermove', bouger);
    window.addEventListener('pointerup', lacher);
    window.addEventListener('pointercancel', lacher);
  }, []);
  const clavier = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    const pas = e.key === 'ArrowLeft' ? -0.05 : e.key === 'ArrowRight' ? 0.05 : 0;
    if (!pas) return;
    e.preventDefault();
    const n = Math.min(1 - PART_MIN, Math.max(PART_MIN, part + pas));
    setPart(n);
    localStorage.setItem(CLE_PART, String(n));
  };

  return (
    <div className={`mo-scenes${aCote !== null ? ' cote' : ''}`} ref={cadre}>
      {affiches.map((id, i) => (
        <Volet
          key={id}
          etat={etat}
          siteId={id}
          cote={aCote !== null}
          gauche={i === 0}
          largeur={aCote !== null ? (i === 0 ? part : 1 - part) : 1}
          couvert={couvert}
          image={couvert ? images[id] : transitions[id]}
          t={t}
        />
      ))}
      {aCote !== null && (
        <div
          className="mo-scenes-poignee"
          role="separator"
          aria-orientation="vertical"
          aria-label={t('sites.regler')}
          aria-valuenow={Math.round(part * 100)}
          aria-valuemin={PART_MIN * 100}
          aria-valuemax={(1 - PART_MIN) * 100}
          tabIndex={0}
          style={{ left: `${part * 100}%` }}
          onPointerDown={tenir}
          onKeyDown={clavier}
          onDoubleClick={() => {
            setPart(0.5);
            localStorage.setItem(CLE_PART, '0.5');
          }}
        />
      )}
    </div>
  );
}

function Volet({
  etat,
  siteId,
  cote,
  gauche,
  largeur,
  couvert,
  image,
  t
}: {
  etat: EtatSites;
  siteId: number;
  cote: boolean;
  gauche: boolean;
  largeur: number;
  couvert: boolean;
  image: string | undefined;
  t: ReturnType<typeof useI18n>['t'];
}): ReactNode {
  const ref = useRef<HTMLDivElement>(null);
  const site = etat.tous.find((s) => s.id === siteId) ?? (siteId === 0 ? hubDe(etat) : null);
  const vue = etat.vues.find((v) => v.siteId === siteId);

  // La zone de la vue suit la fenêtre (taille, barre de gauche, poignée).
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const envoyer = (): void => {
      const r = el.getBoundingClientRect();
      window.api.sites.zone(siteId, { x: r.left, y: r.top, width: r.width, height: r.height });
    };
    envoyer();
    const ro = new ResizeObserver(envoyer);
    ro.observe(el);
    window.addEventListener('resize', envoyer);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', envoyer);
      window.api.sites.zone(siteId, null);
    };
  }, [siteId]);

  const panne = vue?.etat === 'erreur' || (site?.etat === 'panne' && vue?.etat === 'chargement');
  const nom = site ? nomSite(site, t('sites.hub')) : '';
  return (
    <div className="mo-volet" style={{ flexBasis: `${largeur * 100}%` }}>
      {cote && (
        <div className="mo-volet-barre">
          <span className="nom" title={vue?.titre ?? nom}>
            {nom}
          </span>
          <button
            type="button"
            className="btn ico"
            title={t('sites.echanger')}
            aria-label={t('sites.echanger')}
            onClick={() => window.api.sites.echanger()}
          >
            <Icon name="echanger" size={16} />
          </button>
          <button
            type="button"
            className="btn ico"
            title={t('sites.fermerCote', { nom })}
            aria-label={t('sites.fermerCote', { nom })}
            onClick={() => window.api.sites.fermerCote(siteId)}
          >
            <Icon name="close" size={16} />
          </button>
        </div>
      )}
      <div className={`mo-scene${gauche ? '' : ' droite'}`} ref={ref}>
        {image && <img className="mo-scene-image" src={image} alt="" />}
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
          !image &&
          site &&
          vue?.etat !== 'pret' &&
          vue?.etat !== 'brut' && (
            <div className="mo-scene-attente" aria-live="polite">
              {t('sites.chargement', { nom: site.nom })}
            </div>
          )
        )}
      </div>
    </div>
  );
}
