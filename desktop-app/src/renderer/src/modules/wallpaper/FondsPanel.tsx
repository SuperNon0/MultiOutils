import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AUCUN,
  FOND_COULEURS_MAX,
  FOND_COULEURS_MIN,
  FOND_FLUIDITES,
  FOND_STYLES,
  fondPourEcran,
  type Fond,
  type FondsEtat,
  type FondsReglages
} from '../../../../common/wallpaper';
import { Aide, ui } from '../../encre/ui';
import { Icon } from '../../host/Icon';
import { RegLigne, RegSec, RegSwitch } from '../../host/reglages';
import { useI18n } from '../../i18n';
import { EncreColorPicker } from '../desktop/EncreColorPicker';
// Styles du sélecteur de couleur Encre (encre-picker).
import '../desktop/desktop.css';
import { degradeFixe, FondEngine, grainTuile } from './engine';
import './fonds.css';

const nouvelId = (): string => `f_${Math.random().toString(36).slice(2, 10)}`;

/** Aperçu animé du fond choisi (un seul à la fois : WebGL est compté). */
function Apercu({ fond, fps }: { fond: Fond; fps: number }): ReactNode {
  const ref = useRef<HTMLCanvasElement>(null);
  const engine = useRef<FondEngine | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const e = new FondEngine(canvas, 480);
    engine.current = e;
    const taille = (): void => {
      const r = canvas.getBoundingClientRect();
      e.taille(Math.round(r.width * devicePixelRatio), Math.round(r.height * devicePixelRatio));
    };
    const obs = new ResizeObserver(taille);
    obs.observe(canvas);
    taille();
    // Fenêtre cachée (réduite, dans la barre des tâches) : l'aperçu s'arrête.
    const vis = (): void => (document.hidden ? e.arreter() : e.demarrer());
    document.addEventListener('visibilitychange', vis);
    return () => {
      obs.disconnect();
      document.removeEventListener('visibilitychange', vis);
      e.detruire();
      engine.current = null;
    };
  }, []);

  useEffect(() => {
    const e = engine.current;
    if (!e) return;
    e.regler(fond, 0, fps);
    if (!document.hidden) e.demarrer();
  }, [fond, fps]);

  return (
    <div className="fd-apercu" style={{ background: degradeFixe(fond) }}>
      <canvas ref={ref} className="fd-canvas" />
      {fond.grain && <div className="fd-grain" style={{ backgroundImage: `url(${grainTuile()})` }} />}
    </div>
  );
}

/** Curseur avec sa valeur. */
function Curseur({ id, value, min, max, step, texte, onChange }: {
  id: string;
  value: number;
  min: number;
  max: number;
  step: number;
  texte: string;
  onChange(v: number): void;
}): ReactNode {
  return (
    <span className="fd-curseur">
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="muted petit fd-val">{texte}</span>
    </span>
  );
}

export function FondsPanel(): ReactNode {
  const { t } = useI18n();
  const [r, setR] = useState<FondsReglages | null>(null);
  const [etat, setEtat] = useState<FondsEtat | null>(null);
  const [choisi, setChoisi] = useState<string | null>(null);
  const envoi = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dernier = useRef<FondsReglages | null>(null);

  useEffect(() => {
    void window.api.fonds.get().then((v) => {
      setR(v.reglages);
      setEtat(v.etat);
    });
    const a = window.api.fonds.onEtat(setEtat);
    const b = window.api.fonds.onReglages(setR);
    return () => {
      a();
      b();
      // Une modification encore en attente part avant de quitter la page.
      if (envoi.current && dernier.current) void window.api.fonds.set(dernier.current);
    };
  }, []);

  if (!r) return null;

  /** Enregistre (un peu plus tard pendant qu'on glisse un curseur). */
  const maj = (next: FondsReglages, tout_de_suite = false): void => {
    setR(next);
    dernier.current = next;
    if (envoi.current) clearTimeout(envoi.current);
    const go = (): void => {
      envoi.current = null;
      void window.api.fonds.set(next).then((saved) => {
        if (dernier.current === next) setR(saved);
      });
    };
    if (tout_de_suite) go();
    else envoi.current = setTimeout(go, 180);
  };

  const fond = r.fonds.find((f) => f.id === choisi) ?? r.fonds.find((f) => f.id === r.parDefaut) ?? r.fonds[0];
  const majFond = (patch: Partial<Fond>): void =>
    maj({ ...r, fonds: r.fonds.map((f) => (f.id === fond.id ? { ...f, ...patch } : f)) });

  const ajouter = (base?: Fond): void => {
    const f: Fond = base
      ? { ...base, id: nouvelId(), nom: t('fonds.copyName', { name: base.nom }), couleurs: [...base.couleurs] }
      : { ...fond, id: nouvelId(), nom: t('fonds.newName', { n: r.fonds.length + 1 }), couleurs: [...fond.couleurs] };
    maj({ ...r, fonds: [...r.fonds, f] }, true);
    setChoisi(f.id);
  };

  const supprimer = async (f: Fond): Promise<void> => {
    if (r.fonds.length <= 1) return;
    const ok = await ui.confirmer(t('fonds.delete.confirm', { name: f.nom }), { danger: true, ok: t('fonds.delete') });
    if (!ok) return;
    const fonds = r.fonds.filter((x) => x.id !== f.id);
    const ecrans = Object.fromEntries(Object.entries(r.ecrans).filter(([, v]) => v !== f.id));
    maj({ ...r, fonds, ecrans, parDefaut: r.parDefaut === f.id ? fonds[0].id : r.parDefaut }, true);
    setChoisi(null);
  };

  const prendreCouleurs = async (source: 'windows' | 'image'): Promise<void> => {
    try {
      const c = source === 'windows' ? await window.api.fonds.couleursWindows() : await window.api.fonds.couleursImage();
      if (c === null) return;
      if (c.length < FOND_COULEURS_MIN) {
        ui.toast(t('fonds.colors.none'), { erreur: true });
        return;
      }
      majFond({ couleurs: c.slice(0, FOND_COULEURS_MAX) });
      ui.toast(t('fonds.colors.taken'));
    } catch (err) {
      ui.toastErr(err);
    }
  };

  const nomStyle = (s: string): string => t(`fonds.style.${s}`);
  const allume = r.actif && etat?.possible;

  return (
    <div className="fd-page">
      <div className="page-h">
        <h1 className="page-t">
          {t('fonds.title')} <Aide titre={t('fonds.title')} texte={t('fonds.intro')} />
        </h1>
        <button
          className={`btn sm${r.actif ? '' : ' pri'}`}
          disabled={!etat?.possible}
          onClick={() => maj({ ...r, actif: !r.actif }, true)}
        >
          <Icon name={r.actif ? 'pause' : 'image'} size={16} />
          {t(r.actif ? 'fonds.turnOff' : 'fonds.turnOn')}
        </button>
      </div>

      {etat && !etat.possible && (
        <div className="fd-bandeau" role="status">
          <Icon name="alert" size={18} />
          {t('fonds.windowsOnly')}
        </div>
      )}
      {etat?.erreur && (
        <div className="fd-bandeau" role="status">
          <Icon name="alert" size={18} />
          {etat.erreur}
        </div>
      )}

      <div className="fd-haut">
        <div className="carte fd-carte-apercu">
          <Apercu fond={fond} fps={r.fluidite} />
          <div className="fd-apercu-pied">
            <b>{fond.nom}</b>
            <span className="muted petit">{nomStyle(fond.style)}</span>
          </div>
        </div>

        <div className="carte fd-ecrans">
          <h2 className="sec-t">
            {t('fonds.screens')} <Aide titre={t('fonds.screens')} texte={t('fonds.screens.help')} />
          </h2>
          {(etat?.ecrans ?? []).map((e, i) => {
            const val = r.ecrans[e.id] ?? '';
            const effectif = fondPourEcran(r, e.id);
            return (
              <div key={e.id} className="fd-ecran">
                <span
                  className="fd-ecran-vignette"
                  style={{ background: effectif ? degradeFixe(effectif) : undefined, aspectRatio: `${e.largeur} / ${e.hauteur}` }}
                />
                <span className="fd-ecran-tx">
                  <b>
                    {t('fonds.screen', { n: i + 1 })}
                    {e.principal ? ` · ${t('fonds.primary')}` : ''}
                  </b>
                  <span className="muted petit">
                    {e.largeur} × {e.hauteur}
                    {allume && e.pause ? ` · ${t(`fonds.pause.${e.pause}`)}` : ''}
                  </span>
                </span>
                <select
                  className="select mo-compact"
                  aria-label={t('fonds.screen', { n: i + 1 })}
                  value={val}
                  onChange={(ev) => {
                    const ecrans = { ...r.ecrans };
                    if (ev.target.value) ecrans[e.id] = ev.target.value;
                    else delete ecrans[e.id];
                    maj({ ...r, ecrans }, true);
                  }}
                >
                  <option value="">{t('fonds.screen.same')}</option>
                  {r.fonds.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.nom}
                    </option>
                  ))}
                  <option value={AUCUN}>{t('fonds.screen.none')}</option>
                </select>
              </div>
            );
          })}
        </div>
      </div>

      <div className="fd-titre-liste">
        <h2 className="sec-t">{t('fonds.mine')}</h2>
        <button className="btn sm" onClick={() => ajouter()}>
          <Icon name="plus" size={16} />
          {t('fonds.new')}
        </button>
      </div>
      <div className="fd-liste">
        {r.fonds.map((f) => (
          <div key={f.id} className={`fd-vignette${f.id === fond.id ? ' on' : ''}`}>
            <button type="button" className="fd-vignette-btn" onClick={() => setChoisi(f.id)} aria-pressed={f.id === fond.id}>
              <span className="fd-vignette-img" style={{ background: degradeFixe(f) }} />
              <span className="fd-vignette-tx">
                <b>{f.nom}</b>
                <span className="muted petit">
                  {nomStyle(f.style)}
                  {f.id === r.parDefaut ? ` · ${t('fonds.everywhere')}` : ''}
                </span>
              </span>
            </button>
            <button
              type="button"
              className="btn xs ico fd-vignette-plus"
              aria-label={t('fonds.more')}
              title={t('fonds.more')}
              onClick={(e) =>
                ui.menu(e.currentTarget, [
                  { icone: 'monitor', texte: t('fonds.setEverywhere'), action: () => maj({ ...r, parDefaut: f.id }, true) },
                  { icone: 'copy', texte: t('fonds.duplicate'), action: () => ajouter(f) },
                  null,
                  ...(r.fonds.length > 1 ? [{ icone: 'trash', texte: t('fonds.delete'), danger: true, action: () => void supprimer(f) }] : [])
                ])
              }
            >
              <Icon name="more" size={16} />
            </button>
          </div>
        ))}
      </div>

      <div className="fd-bas">
        <RegSec titre={t('fonds.edit', { name: fond.nom })}>
          <RegLigne titre={t('fonds.name')} htmlFor="fd-nom">
            <input id="fd-nom" className="input fd-champ" maxLength={40} value={fond.nom} onChange={(e) => majFond({ nom: e.target.value })} />
          </RegLigne>
          <RegLigne titre={t('fonds.style')} aide={<Aide titre={t('fonds.style')} texte={t('fonds.style.help')} />}>
            <div className="seg">
              {FOND_STYLES.map((s) => (
                <button key={s} className={fond.style === s ? 'on' : ''} onClick={() => majFond({ style: s })}>
                  {nomStyle(s)}
                </button>
              ))}
            </div>
          </RegLigne>
          <RegLigne titre={t('fonds.colors')} aide={<Aide titre={t('fonds.colors')} texte={t('fonds.colors.help')} />}>
            <span className="fd-couleurs">
              {fond.couleurs.map((c, i) => (
                <span key={i} className="fd-couleur">
                  <EncreColorPicker
                    value={c}
                    label={t('fonds.color', { n: i + 1 })}
                    onChange={(v) => majFond({ couleurs: fond.couleurs.map((x, j) => (j === i ? v.toUpperCase() : x)) })}
                  />
                  {fond.couleurs.length > FOND_COULEURS_MIN && (
                    <button
                      type="button"
                      className="btn xs ico"
                      aria-label={t('fonds.color.remove')}
                      title={t('fonds.color.remove')}
                      onClick={() => majFond({ couleurs: fond.couleurs.filter((_, j) => j !== i) })}
                    >
                      <Icon name="close" size={14} />
                    </button>
                  )}
                </span>
              ))}
              {fond.couleurs.length < FOND_COULEURS_MAX && (
                <button
                  type="button"
                  className="btn xs ico"
                  aria-label={t('fonds.color.add')}
                  title={t('fonds.color.add')}
                  onClick={() => majFond({ couleurs: [...fond.couleurs, fond.couleurs[fond.couleurs.length - 1]] })}
                >
                  <Icon name="plus" size={14} />
                </button>
              )}
            </span>
          </RegLigne>
          <RegLigne titre={t('fonds.colors.from')} aide={<Aide titre={t('fonds.colors.from')} texte={t('fonds.colors.from.help')} />}>
            <span className="fd-boutons">
              <button className="btn sm" onClick={() => void prendreCouleurs('windows')}>
                <Icon name="monitor" size={16} />
                {t('fonds.colors.windows')}
              </button>
              <button className="btn sm" onClick={() => void prendreCouleurs('image')}>
                <Icon name="image" size={16} />
                {t('fonds.colors.image')}
              </button>
            </span>
          </RegLigne>
          <RegLigne titre={t('fonds.speed')} aide={<Aide titre={t('fonds.speed')} texte={t('fonds.speed.help')} />} htmlFor="fd-vit">
            <Curseur
              id="fd-vit"
              value={fond.vitesse}
              min={0.25}
              max={2}
              step={0.25}
              texte={`× ${fond.vitesse.toLocaleString()}`}
              onChange={(vitesse) => majFond({ vitesse })}
            />
          </RegLigne>
          <RegLigne titre={t('fonds.light')} aide={<Aide titre={t('fonds.light')} texte={t('fonds.light.help')} />} htmlFor="fd-lum">
            <Curseur
              id="fd-lum"
              value={fond.luminosite}
              min={40}
              max={100}
              step={5}
              texte={`${fond.luminosite} %`}
              onChange={(luminosite) => majFond({ luminosite })}
            />
          </RegLigne>
          <RegSwitch
            titre={t('fonds.grain')}
            aide={<Aide titre={t('fonds.grain')} texte={t('fonds.grain.help')} />}
            checked={fond.grain}
            onChange={(grain) => majFond({ grain })}
          />
        </RegSec>

        <RegSec titre={t('fonds.perf')}>
          <RegLigne titre={t('fonds.fps')} aide={<Aide titre={t('fonds.fps')} texte={t('fonds.fps.help')} />}>
            <div className="seg">
              {FOND_FLUIDITES.map((n) => (
                <button key={n} className={r.fluidite === n ? 'on' : ''} onClick={() => maj({ ...r, fluidite: n }, true)}>
                  {t(`fonds.fps.${n}`)}
                </button>
              ))}
            </div>
          </RegLigne>
          <RegSwitch
            titre={t('fonds.pauseWindow')}
            sous={t('fonds.pauseWindow.sub')}
            aide={<Aide titre={t('fonds.pauseWindow')} texte={t('fonds.pauseWindow.help')} />}
            checked={r.pauseFenetre}
            onChange={(pauseFenetre) => maj({ ...r, pauseFenetre }, true)}
          />
          <RegSwitch
            titre={t('fonds.pauseBattery')}
            aide={<Aide titre={t('fonds.pauseBattery')} texte={t('fonds.pauseBattery.help')} />}
            checked={r.pauseBatterie}
            onChange={(pauseBatterie) => maj({ ...r, pauseBatterie }, true)}
          />
        </RegSec>
      </div>
    </div>
  );
}
