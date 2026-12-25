import { useEffect, useState, type ReactNode } from 'react';
import type { IconLibraryPublic } from '../../../../common/api';
import { Aide, ui } from '../../encre/ui';
import { Feuille } from '../../host/Feuille';
import { Icon } from '../../host/Icon';
import { useI18n } from '../../i18n';
import { deckItems, deckPreview, deckSignature } from './deck';

/** Où en est le pack par rapport à l'atelier. */
export type DeckState = 'never' | 'old' | 'ok';

export function useDeckState(state: IconLibraryPublic | null): { status: DeckState | null; refresh(): void } {
  const [status, setStatus] = useState<DeckState | null>(null);
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (!state) return;
    let live = true;
    void Promise.all([window.api.icons.deckPack(), deckSignature(state.designs, state.folders)]).then(([sent, now]) => {
      if (live) setStatus(!sent ? 'never' : sent === now ? 'ok' : 'old');
    });
    return () => {
      live = false;
    };
  }, [state, turn]);
  return { status, refresh: () => setTurn((n) => n + 1) };
}

/** « Mettre dans Stream Deck » : installe toutes les icônes dans sa bibliothèque. */
export function DeckSheet({ state, status, onClose, onDone }: { state: IconLibraryPublic; status: DeckState | null; onClose(): void; onDone(): void }): ReactNode {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const total = state.designs.length;

  const install = async (): Promise<void> => {
    setBusy(true);
    try {
      const items = await deckItems(state.designs, state.folders, t('icons.pack.off'));
      const signature = await deckSignature(state.designs, state.folders);
      const res = await window.api.icons.installDeckPack(items, await deckPreview(items), signature);
      if (res.ok) {
        ui.toast(t('icons.pack.sent'));
        onDone();
      } else ui.toast(t(`icons.pack.error.${res.error ?? 'echec'}`));
    } catch {
      ui.toast(t('icons.pack.error.echec'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Feuille titre={t('icons.pack.title')} className="ic-pack" onClose={onClose}>
      <p className="ic-pack-state">
        <Icon name={status === 'ok' ? 'check' : 'layers'} size={18} />
        <span>
          {!total
            ? t('icons.pack.error.vide')
            : t(status === 'ok' ? 'icons.pack.stateOk' : status === 'old' ? 'icons.pack.stateOld' : 'icons.pack.stateNever', { n: total })}
        </span>
        <Aide titre={t('icons.pack.title')} texte={t('icons.pack.help')} />
      </p>
      <h3 className="lbl-mono">{t('icons.pack.where')}</h3>
      <ol className="ic-pack-steps">
        {[1, 2, 3].map((n) => (
          <li key={n}>{t(`icons.pack.step${n}`)}</li>
        ))}
      </ol>
      <p className="muted petit">{t('icons.pack.dragTip')}</p>
      <div className="ligne ic-pack-foot">
        <button type="button" className="btn pri" disabled={busy || !total} onClick={() => void install()}>
          <Icon name="download" size={16} /> {t(busy ? 'icons.pack.busy' : status === 'never' ? 'icons.pack.install' : 'icons.pack.update')}
        </button>
      </div>
    </Feuille>
  );
}
