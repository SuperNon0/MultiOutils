import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type {
  AutoclickAction,
  AutoclickButton,
  AutoclickPoint,
  AutoclickProfile,
  AutoclickState,
  AutoclickStore
} from '../../../../common/types';
import { Icon } from '../../host/Icon';
import { useI18n } from '../../i18n';
import { accelFromEvent } from './accel';
import { GesturesField, KeyField, keyName, useGestureSummary } from './ActionEditors';

const EMPTY_STORE: AutoclickStore = { profiles: [], selectedId: null, shortcut: 'F6' };

/** Secondes laissées pour placer la souris avant d'enregistrer un endroit. */
const PICK_SECONDS = 3;
/** Même limite que le processus principal (sequence.ts). */
const MAX_POINTS = 50;

/** Liste des endroits à cliquer dans l'ordre : ajout avec compte à rebours,
 *  coordonnées modifiables, ordre changeable, suppression. */
function PointsEditor({
  points,
  nextIndex,
  onChange
}: {
  points: AutoclickPoint[];
  /** Pendant une série : endroit qui va être cliqué. */
  nextIndex: number | null;
  onChange(points: AutoclickPoint[]): void;
}): ReactNode {
  const { t } = useI18n();
  const [countdown, setCountdown] = useState<number | null>(null);
  // Dernière liste connue : le compte à rebours ajoute au bout de celle-ci.
  const latest = useRef(points);
  latest.current = points;
  const change = useRef(onChange);
  change.current = onChange;

  useEffect(() => {
    if (countdown === null) return;
    if (countdown > 0) {
      const id = setTimeout(() => setCountdown((c) => (c === null ? null : c - 1)), 1000);
      return () => clearTimeout(id);
    }
    let cancelled = false;
    void window.api.autoclicker.cursorPos().then((pos) => {
      if (cancelled) return;
      setCountdown(null);
      if (pos) change.current([...latest.current, pos].slice(0, MAX_POINTS));
    });
    return () => {
      cancelled = true;
    };
  }, [countdown]);

  const setAt = (i: number, patch: Partial<AutoclickPoint>): void =>
    onChange(points.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  const move = (i: number, by: -1 | 1): void => {
    const j = i + by;
    if (j < 0 || j >= points.length) return;
    const next = [...points];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const coord = (v: string): number => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? n : 0;
  };

  return (
    <div className="ac-points">
      {points.length === 0 && <p className="muted petit">{t('autoclick.points.empty')}</p>}
      {points.length > 0 && (
        <ol className="ac-point-list">
          <li className="ac-point ac-point-head" aria-hidden="true">
            <span />
            <span>X</span>
            <span>Y</span>
          </li>
          {points.map((p, i) => (
            <li key={i} className={`ac-point${nextIndex === i ? ' next' : ''}`}>
              <span className="ac-point-n">{i + 1}</span>
              <label className="ac-num ac-point-xy">
                <input
                  type="number"
                  value={p.x}
                  aria-label={t('autoclick.points.x', { n: i + 1 })}
                  onChange={(e) => setAt(i, { x: coord(e.target.value) })}
                />
              </label>
              <label className="ac-num ac-point-xy">
                <input
                  type="number"
                  value={p.y}
                  aria-label={t('autoclick.points.y', { n: i + 1 })}
                  onChange={(e) => setAt(i, { y: coord(e.target.value) })}
                />
              </label>
              <button
                type="button"
                className="btn gh sm ico"
                title={t('autoclick.points.up')}
                aria-label={t('autoclick.points.up')}
                disabled={i === 0}
                onClick={() => move(i, -1)}
              >
                <Icon name="chevu" size={16} />
              </button>
              <button
                type="button"
                className="btn gh sm ico"
                title={t('autoclick.points.down')}
                aria-label={t('autoclick.points.down')}
                disabled={i === points.length - 1}
                onClick={() => move(i, 1)}
              >
                <Icon name="chevd" size={16} />
              </button>
              <button
                type="button"
                className="btn gh sm ico"
                title={t('autoclick.points.remove')}
                aria-label={t('autoclick.points.remove')}
                onClick={() => onChange(points.filter((_, j) => j !== i))}
              >
                <Icon name="trash" size={16} />
              </button>
            </li>
          ))}
        </ol>
      )}
      <div className="ac-repeat">
        <button
          type="button"
          className={`btn sm${countdown !== null ? ' ac-capturing' : ''}`}
          disabled={countdown === null && points.length >= MAX_POINTS}
          onClick={() => setCountdown((c) => (c === null ? PICK_SECONDS : null))}
        >
          <Icon name={countdown !== null ? 'close' : 'plus'} size={16} />
          {countdown !== null
            ? t('autoclick.points.picking', { n: countdown })
            : t('autoclick.points.add')}
        </button>
      </div>
      <p className="muted petit ac-hint">{t('autoclick.points.hint', { n: PICK_SECONDS })}</p>
    </div>
  );
}

/** Grande souris interactive : on clique une zone (gauche / molette / droit)
 *  pour choisir le bouton à cliquer. La zone choisie s'allume. */
function MouseGraphic({
  value,
  running,
  onPick
}: {
  value: AutoclickButton;
  running: boolean;
  onPick(b: AutoclickButton): void;
}): ReactNode {
  const fill = (b: AutoclickButton): string =>
    value === b ? 'var(--accent)' : 'var(--card)';
  const text = (b: AutoclickButton): string =>
    value === b ? 'var(--ink)' : 'var(--muted)';
  return (
    <div className={`ac-mouse${running ? ' running' : ''}`}>
      <svg viewBox="0 0 200 300" width="280" height="420" role="group">
        {/* corps */}
        <path
          d="M100 10 C152 10 186 52 186 112 L186 196 C186 258 152 290 100 290 C48 290 14 258 14 196 L14 112 C14 52 48 10 100 10 Z"
          fill="none"
          stroke="var(--line2)"
          strokeWidth="4"
        />
        {/* bouton gauche */}
        <path
          className="ac-zone"
          d="M100 14 C52 14 18 54 18 112 L18 120 L96 120 L96 14 Z"
          fill={fill('left')}
          onClick={() => onPick('left')}
        />
        {/* bouton droit */}
        <path
          className="ac-zone"
          d="M100 14 C148 14 182 54 182 112 L182 120 L104 120 L104 14 Z"
          fill={fill('right')}
          onClick={() => onPick('right')}
        />
        {/* molette (au-dessus, cliquable séparément) */}
        <rect
          className="ac-zone"
          x="88"
          y="40"
          width="24"
          height="70"
          rx="12"
          fill={fill('middle')}
          stroke="var(--line2)"
          strokeWidth="2"
          onClick={() => onPick('middle')}
        />
        {/* libellés */}
        <text x="56" y="80" textAnchor="middle" fontSize="13" fill={text('left')}>
          G
        </text>
        <text x="144" y="80" textAnchor="middle" fontSize="13" fill={text('right')}>
          D
        </text>
      </svg>
    </div>
  );
}

/** Petit sélecteur segmenté. */
function Segmented<T extends string>({
  value,
  options,
  onChange
}: {
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange(v: T): void;
}): ReactNode {
  return (
    <div className="seg ac-seg">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          className={value === o.value ? 'on' : ''}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Panneau Autoclic : profils (liste + éditeur), grande souris interactive,
 *  bouton Démarrer / Arrêter avec compteur en direct, raccourci global. */
export function AutoclickerPanel(): ReactNode {
  const { t } = useI18n();
  const [store, setStore] = useState<AutoclickStore>(EMPTY_STORE);
  const [state, setState] = useState<AutoclickState>({
    runningProfileId: null,
    remaining: null,
    done: 0,
    pointIndex: null,
    recording: null,
    available: true
  });
  const [capturing, setCapturing] = useState(false);

  useEffect(() => {
    void window.api.autoclicker.getStore().then(setStore);
    void window.api.autoclicker.getState().then(setState);
    const offStore = window.api.autoclicker.onStore(setStore);
    const offState = window.api.autoclicker.onState(setState);
    return () => {
      offStore();
      offState();
    };
  }, []);

  useEffect(() => {
    if (!capturing) return;
    const onKey = (e: KeyboardEvent): void => {
      e.preventDefault();
      if (e.key === 'Escape') {
        setCapturing(false);
        return;
      }
      const accel = accelFromEvent(e);
      if (accel) {
        void window.api.autoclicker.setShortcut(accel).then(setStore);
        setCapturing(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [capturing]);

  const selected =
    store.profiles.find((p) => p.id === store.selectedId) ?? store.profiles[0] ?? null;
  const running = selected != null && state.runningProfileId === selected.id;

  const num = (v: string): number => {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  };

  const patchSelected = (patch: Partial<AutoclickProfile>): void => {
    if (!selected) return;
    setStore((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => (p.id === selected.id ? { ...p, ...patch } : p))
    }));
    void window.api.autoclicker.updateProfile(selected.id, patch);
  };

  const action: AutoclickAction = selected?.action ?? 'mouse';
  const gestureSummary = useGestureSummary(selected?.gestures);
  const patchRef = useRef(patchSelected);
  patchRef.current = patchSelected;
  const setKey = useCallback((key: AutoclickProfile['key']) => patchRef.current({ key }), []);

  const summary = (p: AutoclickProfile): string => {
    const ms = p.hours * 3600000 + p.minutes * 60000 + p.seconds * 1000 + p.milliseconds;
    const interval = ms >= 1000 ? `${(ms / 1000).toFixed(ms % 1000 ? 2 : 0)} s` : `${ms} ms`;
    const what =
      p.action === 'key'
        ? keyName(p.key) || t('autoclick.key.none')
        : t(p.action === 'gestures' ? 'autoclick.action.gestures' : `autoclick.btn.${p.button}`);
    const parts = [
      interval,
      what,
      p.repeat === 'infinite' ? '∞' : `×${p.repeatCount}`
    ];
    if (p.target === 'points' && (p.action ?? 'mouse') === 'mouse') parts.push(t('autoclick.points.count', { n: p.points?.length ?? 0 }));
    return parts.join(' · ');
  };

  return (
    <div className="panel ac-panel">
      <div className="page-h">
        <h1 className="page-t">{t('autoclick.title')}</h1>
      </div>
      {!state.available && (
        <div className="bandeau-c ac-warn">
          <Icon name="alert" />
          <span>{t('autoclick.unavailable')}</span>
        </div>
      )}

      <div className="ac-layout">
        {/* ── Colonne profils ─────────────────────────────────────────── */}
        <aside className="ac-profiles">
          <div className="ac-profiles-head">
            <span className="ac-profiles-title">{t('autoclick.profiles')}</span>
            <button
              type="button"
              className="btn sm ico"
              title={t('autoclick.newProfile')}
              aria-label={t('autoclick.newProfile')}
              onClick={() =>
                void window.api.autoclicker.createProfile().then((r) => setStore(r.store))
              }
            >
              <Icon name="plus" size={18} />
            </button>
          </div>
          <div className="ac-profile-list">
            {store.profiles.map((p) => {
              const isRunning = state.runningProfileId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`ac-profile-card${p.id === selected?.id ? ' active' : ''}`}
                  onClick={() => void window.api.autoclicker.setSelected(p.id).then(setStore)}
                >
                  <span className={`ac-dot${isRunning ? ' on' : ''}`} />
                  <span className="ac-profile-text">
                    <span className="ac-profile-name">{p.name}</span>
                    <span className="ac-profile-sub muted">{summary(p)}</span>
                  </span>
                  {isRunning && <span className="ac-badge">{t('autoclick.on')}</span>}
                </button>
              );
            })}
          </div>
        </aside>

        {/* ── Éditeur du profil sélectionné ───────────────────────────── */}
        {selected && (
          <section className="ac-editor">
            <div className="ac-editor-top">
              <input
                className="input ac-name ttl"
                value={selected.name}
                aria-label={t('autoclick.name')}
                onChange={(e) => patchSelected({ name: e.target.value })}
              />
              <div className="ac-editor-actions">
                <button
                  type="button"
                  className="btn sm ico"
                  title={t('autoclick.duplicate')}
                  aria-label={t('autoclick.duplicate')}
                  onClick={() =>
                    void window.api.autoclicker
                      .duplicateProfile(selected.id)
                      .then((r) => setStore(r.store))
                  }
                >
                  <Icon name="copy" size={18} />
                </button>
                <button
                  type="button"
                  className="btn dn sm ico ac-del"
                  title={t('autoclick.delete')}
                  aria-label={t('autoclick.delete')}
                  disabled={store.profiles.length <= 1}
                  onClick={() =>
                    void window.api.autoclicker.deleteProfile(selected.id).then(setStore)
                  }
                >
                  <Icon name="trash" size={18} />
                </button>
              </div>
            </div>

            <div className="ac-stage">
              {/* Souris interactive : choix du bouton */}
              <div className="ac-stage-left">
                {action === 'mouse' ? (
                  <>
                    <MouseGraphic
                      value={selected.button}
                      running={running}
                      onPick={(b) => patchSelected({ button: b })}
                    />
                    <div className="ac-stage-caption muted">
                      {t('autoclick.pickButton')} · <strong>{t(`autoclick.btn.${selected.button}`)}</strong>
                    </div>
                  </>
                ) : (
                  <>
                    <div className={`ac-big${running ? ' running' : ''}`}>
                      {action === 'key' && selected.key ? (
                        <span className="ac-keycap">{keyName(selected.key)}</span>
                      ) : (
                        <Icon name={action === 'key' ? 'keyboard' : 'cursor'} size={72} />
                      )}
                    </div>
                    <div className="ac-stage-caption muted">
                      {action === 'key'
                        ? t(selected.key ? 'autoclick.pickKeyCaption' : 'autoclick.key.none')
                        : gestureSummary || t('autoclick.gestures.empty')}
                    </div>
                  </>
                )}
                <button
                  type="button"
                  className={`btn ${running ? 'dn plein' : 'pri'} ac-toggle`}
                  disabled={
                    !state.available ||
                    state.recording !== null ||
                    (!running && ((action === 'key' && !selected.key) || (action === 'gestures' && !selected.gestures?.length)))
                  }
                  onClick={() => void window.api.autoclicker.toggle(selected.id)}
                >
                  <Icon name={running ? 'close' : 'cursor'} />
                  {running ? t('autoclick.stop') : t('autoclick.start')}
                  {store.shortcut && <span className="kbd ac-kbd">{store.shortcut}</span>}
                </button>
                {running && (
                  <div className="ac-live">
                    {t(`autoclick.done.${action}`, { n: state.done })}
                    {state.remaining !== null &&
                      ` · ${t('autoclick.liveRemaining', { n: state.remaining })}`}
                  </div>
                )}
                {running && action !== 'mouse' && state.done === 0 && (
                  <div className="muted petit ac-stage-caption">{t('autoclick.startsSoon')}</div>
                )}
                {running && selected.stopOnMove && (
                  <div className="muted petit">{t('autoclick.moveToStop')}</div>
                )}
              </div>

              {/* Paramètres */}
              <div className="ac-params">
                <div className="ac-field">
                  <span className="ac-field-label">{t('autoclick.action')}</span>
                  <Segmented
                    value={action}
                    // une touche sert surtout en jeu, où la souris bouge : on ne s'arrête pas pour ça
                    onChange={(v) => patchSelected({ action: v, stopOnMove: v !== 'key' })}
                    options={(['mouse', 'key', 'gestures'] as const).map((v) => ({
                      value: v,
                      label: t(`autoclick.action.${v}`)
                    }))}
                  />
                </div>

                {action === 'key' && <KeyField value={selected.key} onChange={setKey} />}
                {action === 'gestures' && (
                  <GesturesField
                    profile={selected}
                    state={state}
                    shortcut={store.shortcut}
                    onClear={() => patchSelected({ gestures: [] })}
                  />
                )}
                {action === 'mouse' && (
                  <>
                    <div className="ac-field">
                      <span className="ac-field-label">{t('autoclick.target')}</span>
                      <Segmented
                        value={selected.target ?? 'cursor'}
                        onChange={(v) => patchSelected({ target: v })}
                        options={[
                          { value: 'cursor', label: t('autoclick.target.cursor') },
                          { value: 'points', label: t('autoclick.target.points') }
                        ]}
                      />
                      {selected.target === 'points' && (
                        <PointsEditor
                          points={selected.points ?? []}
                          nextIndex={running ? state.pointIndex : null}
                          onChange={(points) => patchSelected({ points })}
                        />
                      )}
                    </div>

                    <div className="ac-field">
                      <span className="ac-field-label">{t('autoclick.clickType')}</span>
                      <Segmented
                        value={selected.clickType}
                        onChange={(v) => patchSelected({ clickType: v })}
                        options={[
                          { value: 'single', label: t('autoclick.click.single') },
                          { value: 'double', label: t('autoclick.click.double') }
                        ]}
                      />
                    </div>
                  </>
                )}

                <div className="ac-field">
                  <span className="ac-field-label">
                    {t(
                      action !== 'mouse'
                        ? `autoclick.interval.${action}`
                        : selected.target === 'points'
                          ? 'autoclick.intervalPoints'
                          : 'autoclick.interval'
                    )}
                  </span>
                  <div className="ac-interval">
                    {(['hours', 'minutes', 'seconds', 'milliseconds'] as const).map((k) => (
                      <label key={k} className="ac-num">
                        <input
                          type="number"
                          min={0}
                          value={selected[k]}
                          onChange={(e) => patchSelected({ [k]: num(e.target.value) })}
                        />
                        <span className="muted">{t(`autoclick.unit.${k}`)}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="ac-field">
                  <span className="ac-field-label">{t('autoclick.repeat')}</span>
                  <div className="ac-repeat">
                    <Segmented
                      value={selected.repeat}
                      onChange={(v) => patchSelected({ repeat: v })}
                      options={[
                        { value: 'infinite', label: t('autoclick.repeat.infinite') },
                        { value: 'count', label: t('autoclick.repeat.count') }
                      ]}
                    />
                    {selected.repeat === 'count' && (
                      <label className="ac-num">
                        <input
                          type="number"
                          min={1}
                          value={selected.repeatCount}
                          onChange={(e) =>
                            patchSelected({ repeatCount: Math.max(1, num(e.target.value)) })
                          }
                        />
                        <span className="muted">
                          {t(
                            action === 'key'
                              ? 'autoclick.unit.presses'
                              : action === 'gestures' || selected.target === 'points'
                                ? 'autoclick.unit.rounds'
                                : 'autoclick.unit.clicks'
                          )}
                        </span>
                      </label>
                    )}
                  </div>
                </div>

                <div className="ac-field">
                  <span className="ac-field-label">{t('autoclick.startDelay')}</span>
                  <label className="ac-num">
                    <input
                      type="number"
                      min={0}
                      value={selected.startDelayMs}
                      onChange={(e) => patchSelected({ startDelayMs: num(e.target.value) })}
                    />
                    <span className="muted">{t('autoclick.unit.milliseconds')}</span>
                  </label>
                </div>

                <div className="ac-field">
                  <span className="ac-field-label">{t('autoclick.safety')}</span>
                  <label className="ligne">
                    <input
                      type="checkbox"
                      className="sw"
                      checked={selected.stopOnMove === true}
                      onChange={(e) => patchSelected({ stopOnMove: e.target.checked })}
                    />
                    {t('autoclick.stopOnMove')}
                  </label>
                </div>

                <div className="ac-field">
                  <span className="ac-field-label">{t('autoclick.shortcut')}</span>
                  <div className="ac-repeat">
                    <button
                      type="button"
                      className={`btn sm ac-shortcut${capturing ? ' ac-capturing' : ''}`}
                      onClick={() => setCapturing((c) => !c)}
                    >
                      {capturing
                        ? t('autoclick.press')
                        : store.shortcut || t('autoclick.noShortcut')}
                    </button>
                    {store.shortcut && !capturing && (
                      <button
                        type="button"
                        className="btn gh sm ico"
                        title={t('autoclick.clearShortcut')}
                        onClick={() => void window.api.autoclicker.setShortcut('').then(setStore)}
                      >
                        <Icon name="close" size={18} />
                      </button>
                    )}
                  </div>
                </div>

                <p className="muted petit ac-hint">{t('autoclick.streamdeckHint')}</p>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
