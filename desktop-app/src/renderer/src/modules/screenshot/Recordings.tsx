import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { Recording } from '../../../../common/montage';
import { Aide, ui } from '../../encre/ui';
import { Feuille } from '../../host/Feuille';
import { Icon } from '../../host/Icon';
import { useI18n } from '../../i18n';
import { formatBytes, formatDate } from '../../lib/format';

export const recordingUrl = (r: Pick<Recording, 'name'>): string => `mo-media://recording/${encodeURIComponent(r.name)}`;

/** Image d'un enregistrement : le GIF lui-même, ou une image de la vidéo. */
export function RecordingThumb({ recording }: { recording: Recording }): ReactNode {
  return recording.gif ? (
    <img src={recordingUrl(recording)} alt="" loading="lazy" />
  ) : (
    <video src={`${recordingUrl(recording)}#t=0.2`} preload="metadata" muted />
  );
}

/** « Mes enregistrements » : les GIF et vidéos de zones, du plus récent au plus ancien. */
export function Recordings({
  onClose,
  onMontage,
  pick
}: {
  onClose(): void;
  onMontage(name: string): void;
  /** Choisir un enregistrement à ajouter au montage : les autres actions sont cachées. */
  pick?: boolean;
}): ReactNode {
  const { t, lang } = useI18n();
  const [items, setItems] = useState<Recording[] | null>(null);
  const load = useCallback(() => void window.api.montage.list().then(setItems), []);
  useEffect(load, [load]);

  const menu = (anchor: HTMLElement, r: Recording): void =>
    ui.menu(
      anchor,
      [
        { icone: 'play', texte: t('record.saved.open'), action: () => void window.api.montage.act(r.name, 'open') },
        { icone: 'folderopen', texte: t('recordings.reveal'), action: () => void window.api.montage.act(r.name, 'reveal') },
        null,
        {
          icone: 'trash',
          texte: t('recordings.trash'),
          danger: true,
          action: () => void window.api.montage.act(r.name, 'trash').then(load).then(() => ui.toast(t('recordings.trashed')))
        }
      ],
      { titre: r.name }
    );

  return (
    <Feuille
      large
      titre={
        <>
          {t(pick ? 'montage.add' : 'recordings.title')}{' '}
          {!pick && <Aide titre={t('recordings.title')} texte={t('recordings.help')} />}
        </>
      }
      onClose={onClose}
    >
      {items?.length === 0 && (
        <div className="vide">
          <Icon name="film" />
          <b>{t('recordings.empty')}</b>
          <span>{t('recordings.empty.sub')}</span>
        </div>
      )}
      <div className="mo-rec-grille">
        {items?.map((r) => (
          <div key={r.name} className="mo-rec">
            <button type="button" className="mo-rec-img" title={t(pick ? 'montage.add' : 'montage.open')} onClick={() => onMontage(r.name)}>
              <RecordingThumb recording={r} />
            </button>
            <div className="mo-rec-pied">
              <span className="tx">
                <b title={r.name}>{r.name}</b>
                <small>
                  {formatDate(new Date(r.at).toISOString(), lang)} · {formatBytes(r.sizeBytes)}
                </small>
              </span>
              {!pick && (
                <button
                  type="button"
                  className="btn sm ico gh"
                  aria-haspopup="menu"
                  aria-label={t('common.more')}
                  title={t('common.more')}
                  onClick={(e) => menu(e.currentTarget, r)}
                >
                  <Icon name="dots" size={16} />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </Feuille>
  );
}
