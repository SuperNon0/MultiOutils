import { useEffect, useState, type ReactNode } from 'react';
import type { RecordOptions, RecordState } from '../../../common/types';
import { Icon } from '../host/Icon';
import { useI18n } from '../i18n';

/** Petite barre pendant l'enregistrement d'une zone : temps écoulé, Arrêter, Annuler. */
export function RecordBar(): ReactNode {
  const { t } = useI18n();
  const [state, setState] = useState<RecordState | null>(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    document.body.classList.add('transparent-bg');
    void window.api.record.state().then(setState);
    const off = window.api.record.onState(setState);
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => {
      off();
      window.clearInterval(timer);
      document.body.classList.remove('transparent-bg');
    };
  }, []);

  if (state?.ready) return <ReadyBar state={state} />;

  const elapsed = state?.startedAt ? Math.max(0, Math.floor((now - state.startedAt) / 1000)) : 0;
  const left = state ? state.maxSeconds - elapsed : 0;
  const saving = state?.saving ?? false;

  return (
    <div className="mo-record-bar verre-barre" role="toolbar" aria-label={t('record.bar')}>
      <span className={`mo-record-dot${saving ? ' saving' : ''}`} aria-hidden="true" />
      <span className="mo-record-time mono">{saving ? t('record.saving') : clock(elapsed)}</span>
      {!saving && state && left <= 10 && <span className="mo-record-left">{t('record.left', { s: left })}</span>}
      <span className="mo-record-format">{state?.format === 'video' ? t('record.video') : 'GIF'}</span>
      <button type="button" className="btn pri sm" disabled={saving} onClick={() => window.api.record.stop()}>
        <Icon name="check" size={16} />
        {t('record.stop')}
      </button>
      <button
        type="button"
        className="btn gh sm ico"
        disabled={saving}
        title={t('record.cancel')}
        aria-label={t('record.cancel')}
        onClick={() => window.api.record.cancel()}
      >
        <Icon name="close" size={16} />
      </button>
    </div>
  );
}

/** Avant de commencer : ce qu'on ajoute à l'image. */
function ReadyBar({ state }: { state: RecordState }): ReactNode {
  const { t } = useI18n();
  const choices: Array<{ id: keyof RecordOptions; icon: string }> = [
    ...(state.format === 'video'
      ? ([{ id: 'system', icon: 'speaker' }, { id: 'mic', icon: 'mic' }] as const)
      : []),
    { id: 'clicks', icon: 'mouse' }
  ];
  return (
    <div className="mo-record-bar verre-barre" role="toolbar" aria-label={t('record.bar')}>
      {choices.map(({ id, icon }) => (
        <button
          key={id}
          type="button"
          className={`chip${state.options[id] ? ' on' : ''}`}
          aria-pressed={state.options[id]}
          title={t(`record.option.${id}.hint`)}
          onClick={() => window.api.record.options({ ...state.options, [id]: !state.options[id] })}
        >
          <Icon name={icon} size={16} />
          {t(`record.option.${id}`)}
        </button>
      ))}
      <span className="mo-record-format" />
      <button type="button" className="btn pri sm" autoFocus onClick={() => window.api.record.begin()}>
        <Icon name="play" size={16} />
        {t('record.begin')}
      </button>
      <button
        type="button"
        className="btn gh sm ico"
        title={t('record.cancel')}
        aria-label={t('record.cancel')}
        onClick={() => window.api.record.cancel()}
      >
        <Icon name="close" size={16} />
      </button>
    </div>
  );
}

function clock(s: number): string {
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}
