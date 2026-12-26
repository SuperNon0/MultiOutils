import { useEffect, useState, type ReactNode } from 'react';
import type { ScrollState } from '../../../common/types';
import { Icon } from '../host/Icon';
import { useI18n } from '../i18n';

/** Petite barre pendant la capture d'une page qui défile : « ne touche à rien », Arrêter. */
export function ScrollBar(): ReactNode {
  const { t } = useI18n();
  const [state, setState] = useState<ScrollState | null>(null);

  useEffect(() => {
    document.body.classList.add('transparent-bg');
    void window.api.scroll.state().then(setState);
    const off = window.api.scroll.onState(setState);
    return () => {
      off();
      document.body.classList.remove('transparent-bg');
    };
  }, []);

  const stopping = state?.stopping ?? false;
  return (
    <div className="mo-record-bar verre-barre" role="status" aria-label={t('scroll.bar')}>
      <span className={`mo-record-dot${stopping ? ' saving' : ''}`} aria-hidden="true" />
      <span className="mo-scroll-text">
        {stopping ? (
          t('scroll.bar.stopping')
        ) : (
          <>
            <b>{t('scroll.bar.wait')}</b>, {t('scroll.bar.why')}
          </>
        )}
      </span>
      {state && <span className="mo-scroll-views">{t('scroll.bar.views', { n: state.views })}</span>}
      <button
        type="button"
        className="btn gh sm"
        disabled={stopping}
        title={t('scroll.bar.stop.hint')}
        onClick={() => window.api.scroll.stop()}
      >
        <Icon name="check" size={16} />
        {t('scroll.bar.stop')}
      </button>
    </div>
  );
}
