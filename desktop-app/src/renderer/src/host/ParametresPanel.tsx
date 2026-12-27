/**
 * Paramètres liés à la Passerelle :
 * - Identification (section commune) : connexion aux sites, agent du panel,
 *   d'où vient le style des fenêtres ;
 * - MultiOutils → Mes sites : cases pour choisir les sites de la barre,
 *   glisser pour les ranger (M7 du cahier).
 */
import { useState, type ReactNode } from 'react';
import type { EtatPanel, SiteLanceur } from '../../../common/passerelle';
import type { AppSettings } from '../../../common/types';
import { Aide, ui } from '../encre/ui';
import { useI18n } from '../i18n';
import { Icon } from './Icon';
import { RegLigne, RegSec } from './reglages';
import { LogoSite } from './sites/SitesNav';
import { hubDe, nomSite, useSites } from './sites/useSites';

export function IdentificationSection({
  panel,
  onOuvrirHub
}: {
  panel: EtatPanel | null;
  onOuvrirHub(chemin: string): void;
}): ReactNode {
  const { t } = useI18n();
  const { etat } = useSites();
  const connecte = !etat.connexion && !etat.cache;
  const agent = !panel ? '' : panel.agentLance ? 'lance' : panel.agentInstalle ? 'arrete' : 'absent';
  return (
    <>
      <RegSec titre={t('params.connexion')}>
        <RegLigne
          titre={connecte ? t('params.connecte') : t('params.pasConnecte')}
          sous={etat.hub.replace(/^https:\/\//, '')}
          aide={<Aide titre={t('params.connexion')} texte={t('params.connexion.aide')} />}
        >
          {!connecte && (
            <button type="button" className="btn pri sm" onClick={() => onOuvrirHub('/')}>
              <Icon name="lock" size={16} />
              {t('sites.seConnecter')}
            </button>
          )}
        </RegLigne>
      </RegSec>
      <RegSec titre={t('params.agent')}>
        <RegLigne
          titre={agent ? t(`params.agent.${agent}`) : '…'}
          aide={<Aide titre={t('params.agent')} texte={t('params.agent.aide')} />}
        >
          <span className={`statut ${agent === 'lance' ? 'ok' : ''}`}>
            <Icon name={agent === 'lance' ? 'check' : 'clock'} size={16} />
          </span>
        </RegLigne>
        {panel && (
          <RegLigne titre={t('params.agent.dossier')} sous={<code className="selectable">{panel.dossierLogiciel}</code>}>
            <button
              type="button"
              className="btn sm"
              onClick={() => {
                void navigator.clipboard.writeText(panel.dossierLogiciel);
                ui.toast(t('common.copied'));
              }}
            >
              <Icon name="copy" size={16} />
              {t('common.copy')}
            </button>
          </RegLigne>
        )}
      </RegSec>
      <RegSec titre={t('params.style')}>
        <RegLigne
          titre={panel?.commun === 'agent' ? t('params.style.agent') : t('params.style.secours')}
          aide={<Aide titre={t('params.style')} texte={t('params.style.aide')} />}
        />
      </RegSec>
    </>
  );
}

export function MesSitesSection({
  settings,
  update
}: {
  settings: AppSettings;
  update(patch: Partial<AppSettings>): Promise<AppSettings>;
}): ReactNode {
  const { t } = useI18n();
  const { etat, logos } = useSites();
  const choix = settings.mesSites ?? { masques: [], ordre: [] };
  const [tire, setTire] = useState<number | null>(null);
  // tous les sites, dans l'ordre choisi (les cachés à leur place)
  const rang = (s: SiteLanceur): number => {
    const i = choix.ordre.indexOf(s.id);
    return i < 0 ? choix.ordre.length + s.ordre : i;
  };
  const tous = etat.tous.length ? etat.tous : [hubDe(etat)];
  const liste = [...tous].sort((a, b) => rang(a) - rang(b) || a.ordre - b.ordre);

  const basculer = (id: number, montrer: boolean): void => {
    const masques = montrer ? choix.masques.filter((x) => x !== id) : [...new Set([...choix.masques, id])];
    void update({ mesSites: { ...choix, masques } });
  };
  const deposer = (cible: number): void => {
    if (tire === null || tire === cible) return;
    const ids = liste.map((s) => s.id).filter((x) => x !== tire);
    ids.splice(ids.indexOf(cible), 0, tire);
    setTire(null);
    void update({ mesSites: { ...choix, ordre: ids } });
  };

  if (!etat.tous.length) {
    return (
      <div className="vide">
        <Icon name="layers" />
        <span>{t('params.mesSites.vide')}</span>
      </div>
    );
  }
  return (
    <div className="liste-r mo-mes-sites">
      {liste.map((s) => (
        <div
          key={s.id}
          className={`li${tire === s.id ? ' mo-tire' : ''}`}
          draggable
          onDragStart={(e) => {
            setTire(s.id);
            e.dataTransfer.effectAllowed = 'move';
          }}
          onDragEnd={() => setTire(null)}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            deposer(s.id);
          }}
        >
          <span className="mo-site-poignee" title={t('params.mesSites.glisser')} aria-hidden="true">
            <Icon name="grip" size={18} />
          </span>
          <LogoSite site={s} logo={logos[s.id]} />
          <span className="tx">
            {nomSite(s, t('sites.hub'))}
            <small>{s.adresse.replace(/^https:\/\//, '').replace(/\/$/, '')}</small>
          </span>
          <input
            type="checkbox"
            className="sw"
            aria-label={nomSite(s, t('sites.hub'))}
            checked={!choix.masques.includes(s.id)}
            onChange={(e) => basculer(s.id, e.target.checked)}
          />
        </div>
      ))}
    </div>
  );
}
