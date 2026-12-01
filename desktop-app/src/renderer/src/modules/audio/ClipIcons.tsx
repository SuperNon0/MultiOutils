import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { AudioClip } from '@multioutils/shared';
import type { SendAudio } from './AudioPanel';
import { defaultDesign, newIconId, type IconDesign, type SymbolRef } from '../../../../common/icons';
import type { IconLibraryPublic } from '../../../../common/api';
import { Feuille } from '../../host/Feuille';
import { Icon } from '../../host/Icon';
import { useI18n } from '../../i18n';
import { designUrl, importImage, refsOf, requestArts, useArtVersion } from '../icons/art';
import { SymbolPicker } from '../icons/SymbolPicker';

/** Dossier de l'atelier où ranger les icônes créées depuis les sons. */
const SOUNDS_FOLDER = 'Sons';

/** Bibliothèque de l'atelier d'icônes, tenue à jour. */
export function useIconLibrary(): IconLibraryPublic | null {
  const [library, setLibrary] = useState<IconLibraryPublic | null>(null);
  useEffect(() => {
    void window.api.icons.state().then(setLibrary);
    return window.api.icons.onChanged(setLibrary);
  }, []);
  return library;
}

/** Une icône de l'atelier, dessinée (les symboles arrivent du main par lots). */
export function DesignImage({ design, size }: { design: IconDesign; size: number }): ReactNode {
  useArtVersion();
  useEffect(() => requestArts(refsOf(design)), [design]);
  return <img className="audio-design" src={designUrl(design, size * 2)} alt="" width={size} height={size} draggable={false} />;
}

export function ClipIcon({ clip, library, size = 30 }: { clip: AudioClip; library: IconLibraryPublic | null; size?: number }): ReactNode {
  const design = clip.design ? library?.designs.find((item) => item.id === clip.design) : undefined;
  if (design) return <DesignImage design={design} size={size} />;
  return clip.icon ? <span className="audio-emoji" aria-hidden="true">{clip.icon}</span> : <Icon name="play" size={26} />;
}

async function soundsFolder(library: IconLibraryPublic): Promise<string> {
  const found = library.folders.find((folder) => folder.name === SOUNDS_FOLDER);
  if (found) return found.id;
  const created = await window.api.icons.saveFolder({ id: newIconId(), name: SOUNDS_FOLDER, color: '#a99bff' });
  return created?.id ?? '';
}

/**
 * Choix de l'icône d'un son : un symbole ou un emoji (crée l'icône dans
 * l'atelier, dossier « Sons »), une image du PC, ou une icône déjà faite.
 */
export function ClipIconPicker({ clip, library, send, onClose }: {
  clip: AudioClip; library: IconLibraryPublic; send: SendAudio; onClose(): void;
}): ReactNode {
  const { t } = useI18n();
  const [symbols, setSymbols] = useState(false);
  const [error, setError] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const designs = library.designs;
  useArtVersion();
  useEffect(() => requestArts(designs.flatMap(refsOf)), [designs]);

  const link = (design: string | null): void => {
    void send({ action: 'clip-edit', target: clip.id, design });
    onClose();
  };

  /** Crée l'icône dans l'atelier puis la relie au son. */
  const create = async (partial: Partial<IconDesign>): Promise<void> => {
    const folder = await soundsFolder(library);
    const design = defaultDesign({ name: clip.name, folder: folder || null, ...partial });
    const saved = await window.api.icons.saveDesigns([design]);
    if (!saved.some((item) => item.id === design.id)) return setError(true);
    link(design.id);
  };

  const pickSymbol = (ref: SymbolRef): void => {
    void window.api.icons.pushRecent(`${ref.lib}:${ref.name}${ref.weight ? '@' + ref.weight : ''}`);
    // emoji : ses propres couleurs sur fond encre ; symbole : thème lavande
    void create(ref.lib === 'emoji'
      ? { symbol: ref, bg: '#141b28', fg: '#ffffff', scale: 0.7 }
      : { symbol: ref, bg: '#a99bff', fg: '#120d2e' });
  };

  if (symbols) {
    return <SymbolPicker current={null} recent={library.recent} initial="emoji" onPick={pickSymbol} onClose={() => setSymbols(false)} />;
  }

  const current = clip.design ? designs.find((item) => item.id === clip.design) : undefined;
  const inSounds = library.folders.find((folder) => folder.name === SOUNDS_FOLDER)?.id;
  const sorted = [...designs].sort((a, b) => Number(b.folder === inSounds) - Number(a.folder === inSounds) || b.updatedAt - a.updatedAt);

  return (
    <Feuille titre={t('audio.iconTitle', { name: clip.name })} onClose={onClose} large className="audio-icon-picker">
      <div className="ligne audio-buttons">
        <button type="button" className="btn sm pri" onClick={() => setSymbols(true)}>
          <Icon name="search" size={15} />{t('audio.iconSymbol')}
        </button>
        <button type="button" className="btn sm" onClick={() => file.current?.click()}>
          <Icon name="upload" size={15} />{t('audio.iconImage')}
        </button>
        {(current || clip.icon) && <button type="button" className="btn sm gh" onClick={() => {
          void send({ action: 'clip-edit', target: clip.id, design: null, icon: '' });
          onClose();
        }}>
          <Icon name="x" size={15} />{t('audio.iconRemove')}
        </button>}
        <input ref={file} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" hidden
          onChange={(event) => {
            const chosen = event.target.files?.[0];
            event.target.value = '';
            if (!chosen) return;
            void importImage(chosen)
              .then((image) => create({ symbol: null, image, imageKeep: true, bg: '#141b28', scale: 0.8 }))
              .catch(() => setError(true));
          }} />
      </div>
      {error && <p className="muted petit" role="alert">{t('audio.iconError')}</p>}
      <p className="lbl-mono">{t('audio.iconLibrary')}</p>
      {!designs.length && <p className="muted petit">{t('audio.iconEmpty')}</p>}
      <div className="audio-icon-grid">
        {sorted.map((design) => (
          <button key={design.id} type="button" className={`audio-icon-it${design.id === clip.design ? ' on' : ''}`}
            title={design.name} onClick={() => link(design.id)}>
            <DesignImage design={design} size={48} />
            <span>{design.name}</span>
          </button>
        ))}
      </div>
      <small className="muted">{t('audio.iconHint')}</small>
    </Feuille>
  );
}
