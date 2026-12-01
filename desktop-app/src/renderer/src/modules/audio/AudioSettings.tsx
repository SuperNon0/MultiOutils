import { useEffect, useState, type ReactNode } from 'react';
import { RegLigne, RegSec } from '../../host/reglages';
import { useI18n } from '../../i18n';
import { useAudio } from './AudioPanel';

/** « CABLE Output (VB-Audio Virtual Cable) » → « CABLE Output » : seule la première partie se renomme. */
export const shortDeviceName = (name: string): string => name.replace(/\s*\([^()]*\)\s*$/, '') || name;

/** Réglages du module Son : nom du micro virtuel (VB-Cable). */
export function AudioSettings(): ReactNode {
  const { t } = useI18n();
  const { state, error, send } = useAudio();
  const current = state?.call.microphone ? shortDeviceName(state.call.microphone) : '';
  const [draft, setDraft] = useState(current);
  const [saved, setSaved] = useState(false);
  useEffect(() => setDraft(current), [current]);
  if (!state) return null;

  const save = async (): Promise<void> => {
    const next = draft.trim();
    if (!next || next === current) return setDraft(current);
    await send({ action: 'cable-rename', name: next });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2500);
  };

  return (
    <RegSec>
      <RegLigne titre={t('audio.cableNameTitle')} sous={state.call.installed ? t('audio.cableNameHint') : t('audio.cableNameMissing')}>
        {state.call.installed && (
          <form className="ligne" onSubmit={(event) => { event.preventDefault(); void save(); }}>
            <input className="input sm" maxLength={60} value={draft} aria-label={t('audio.cableNameTitle')}
              onChange={(event) => setDraft(event.target.value)} />
            <button type="submit" className="btn sm pri" disabled={!draft.trim() || draft.trim() === current}>
              {t('audio.cableNameSave')}
            </button>
          </form>
        )}
      </RegLigne>
      {error === 'audio.cableRenameFailed' && <p className="muted petit" role="alert">{t(error)}</p>}
      {saved && !error && <p className="muted petit" role="status">{t('audio.cableNameDone')}</p>}
    </RegSec>
  );
}
