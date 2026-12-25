import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { keyChord } from '../../../../common/autoclick-keys';
import type { AutoclickGesture, AutoclickKey, AutoclickProfile, AutoclickState } from '../../../../common/types';
import { Aide } from '../../encre/ui';
import { Icon } from '../../host/Icon';
import { useI18n } from '../../i18n';
import { accelFromEvent } from './accel';

/** Nom court d'une touche : « Ctrl + C ». */
export const keyName = (key: AutoclickKey | null | undefined): string =>
  key ? key.label.replace('Control', 'Ctrl').replaceAll('+', ' + ') : '';

/** Choix de la touche à répéter : on clique, puis on appuie dessus. */
export function KeyField({
  value,
  onChange
}: {
  value: AutoclickKey | null | undefined;
  onChange(key: AutoclickKey): void;
}): ReactNode {
  const { t } = useI18n();
  const [listening, setListening] = useState(false);
  const [unknown, setUnknown] = useState(false);

  useEffect(() => {
    if (!listening) return;
    // sinon Espace ou Entrée « cliquerait » le bouton
    (document.activeElement as HTMLElement | null)?.blur();
    const onKey = (e: KeyboardEvent): void => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') return setListening(false);
      const label = accelFromEvent(e);
      if (!label) return; // Ctrl, Alt ou Maj : on attend la suite
      const key: AutoclickKey = { code: e.code, label, ctrl: e.ctrlKey, alt: e.altKey, shift: e.shiftKey };
      const known = !e.metaKey && keyChord(key) !== null;
      setUnknown(!known);
      if (!known) return;
      onChange(key);
      setListening(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [listening, onChange]);

  return (
    <div className="ac-field">
      <span className="ac-field-label ac-label-aide">
        {t('autoclick.key')}
        <Aide texte={t('autoclick.key.help')} />
      </span>
      <div className="ac-repeat">
        {value && !listening && <span className="kbd ac-key">{keyName(value)}</span>}
        <button
          type="button"
          className={`btn sm${listening ? ' ac-capturing' : ''}`}
          onClick={() => {
            setUnknown(false);
            setListening((l) => !l);
          }}
        >
          {t(listening ? 'autoclick.key.press' : value ? 'autoclick.key.change' : 'autoclick.key.choose')}
        </button>
      </div>
      {unknown && <p className="muted petit">{t('autoclick.key.unknown')}</p>}
    </div>
  );
}

const GET_READY = 3;

function summarize(steps: AutoclickGesture[]): { clicks: number; keys: number; time: string } {
  const downs = steps.filter((s) => s.down);
  const clicks = downs.filter((s) => s.button).length;
  return {
    clicks,
    keys: downs.length - clicks,
    time: ((steps[steps.length - 1]?.at ?? 0) / 1000).toLocaleString(undefined, { maximumFractionDigits: 1 })
  };
}

export function useGestureSummary(steps: AutoclickGesture[] | undefined): string {
  const { t } = useI18n();
  return useMemo(() => (steps?.length ? t('autoclick.gestures.summary', summarize(steps)) : ''), [steps, t]);
}

/** Enregistrement des gestes : compte à rebours, enregistrement, résumé. */
export function GesturesField({
  profile,
  state,
  shortcut,
  onClear
}: {
  profile: AutoclickProfile;
  state: AutoclickState;
  shortcut: string;
  onClear(): void;
}): ReactNode {
  const { t } = useI18n();
  const [countdown, setCountdown] = useState<number | null>(null);
  const recording = state.recording?.profileId === profile.id;
  const summary = useGestureSummary(profile.gestures);

  useEffect(() => {
    if (countdown === null) return;
    const id = setTimeout(() => {
      if (countdown > 1) return setCountdown(countdown - 1);
      setCountdown(null);
      void window.api.autoclicker.record(profile.id);
    }, 1000);
    return () => clearTimeout(id);
  }, [countdown, profile.id]);
  // un autre profil choisi pendant le compte à rebours : on n'enregistre rien
  useEffect(() => setCountdown(null), [profile.id]);

  return (
    <div className="ac-field">
      <span className="ac-field-label ac-label-aide">
        {t('autoclick.gestures')}
        <Aide texte={t('autoclick.gestures.help')} />
      </span>
      <p className={`petit${recording ? ' ac-recording' : ' muted'}`} role="status">
        {recording ? t('autoclick.gestures.live', { n: state.recording?.count ?? 0 }) : summary || t('autoclick.gestures.empty')}
      </p>
      <div className="ac-repeat">
        {recording ? (
          <button type="button" className="btn sm dn" onClick={() => void window.api.autoclicker.stopRecord()}>
            <Icon name="check" size={16} />
            {t('autoclick.gestures.stop')}
          </button>
        ) : (
          <button
            type="button"
            className={`btn sm${countdown !== null ? ' ac-capturing' : ''}`}
            disabled={!state.available || state.runningProfileId !== null || (state.recording !== null && !recording)}
            onClick={() => setCountdown((c) => (c === null ? GET_READY : null))}
          >
            <Icon name={countdown !== null ? 'close' : 'rec'} size={16} />
            {countdown !== null
              ? t('autoclick.gestures.ready', { n: countdown })
              : t(summary ? 'autoclick.gestures.again' : 'autoclick.gestures.record')}
          </button>
        )}
        {summary && !recording && countdown === null && (
          <button type="button" className="btn gh sm" onClick={onClear}>
            <Icon name="trash" size={16} />
            {t('autoclick.gestures.clear')}
          </button>
        )}
      </div>
      <div className="bandeau-c ac-warn">
        <Icon name="alert" />
        <span>{t('autoclick.gestures.warn')}</span>
      </div>
      {(recording || countdown !== null) && (
        <p className="muted petit">
          {shortcut ? t('autoclick.gestures.stopWith', { key: shortcut.replace('Control', 'Ctrl') }) : t('autoclick.gestures.stopHere')}
        </p>
      )}
    </div>
  );
}
