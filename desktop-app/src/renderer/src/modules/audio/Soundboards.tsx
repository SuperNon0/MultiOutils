import { useState, type ReactNode } from 'react';
import type { AudioClip, AudioSnapshot } from '@multioutils/shared';
import { Feuille } from '../../host/Feuille';
import { Icon } from '../../host/Icon';
import { useI18n } from '../../i18n';
import type { SendAudio } from './AudioPanel';
import { VolumeSlider } from './VolumeSlider';

function NameField({ label, value, max = 60, allowEmpty = false, change }: {
  label: string; value: string; max?: number; allowEmpty?: boolean; change(value: string): void;
}): ReactNode {
  const [draft, setDraft] = useState(value);
  return (
    <label className="audio-field">
      <span className="lbl-mono">{label}</span>
      <input className="input sm" type="text" maxLength={max} value={draft} onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          const next = draft.trim() || (allowEmpty ? '' : value);
          setDraft(next);
          if (next !== value) change(next);
        }}
        onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }} />
    </label>
  );
}

function ClipIcon({ clip }: { clip: AudioClip }): ReactNode {
  return clip.icon ? <span className="audio-emoji" aria-hidden="true">{clip.icon}</span> : <Icon name="play" size={24} />;
}

export function Soundboards({ state, send, importClips }: {
  state: AudioSnapshot;
  send: SendAudio;
  importClips(bank: string): Promise<void>;
}): ReactNode {
  const { t } = useI18n();
  const [bankId, setBank] = useState<string | null>(null);
  const [clipId, setClip] = useState<string | null>(null);
  const [newBank, setNewBank] = useState(false);
  const [name, setName] = useState('');
  const [dragging, setDragging] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [remove, setRemove] = useState(false);
  const bank = state.banks.find((item) => item.id === bankId);
  const clip = bank?.clips.find((item) => item.id === clipId);
  function move(source: string, before: string | null): void {
    if (source !== before) void send({ action: 'clip-move', target: source, before });
  }

  return (
    <div className="audio-stack">
      <div className="ligne audio-buttons">
        {state.banks.map((item) => (
          <button type="button" key={item.id} className={`btn sm${bankId === item.id ? ' pri' : ''}`}
            onClick={() => { setBank(item.id); setClip(null); }} aria-pressed={bankId === item.id}>
            <Icon name="folder" size={15} />{item.name}
          </button>
        ))}
        <button type="button" className="btn sm" onClick={() => setNewBank(!newBank)}>
          <Icon name="plus" size={15} />{t('audio.newBank')}
        </button>
        <button type="button" className="btn sm dn" disabled={!state.playing} onClick={() => void send({ action: 'stop' })}>
          <Icon name="x" size={15} />{t('audio.stop')}
        </button>
      </div>
      {newBank && <form className="ligne audio-buttons" onSubmit={(event) => {
        event.preventDefault();
        if (!name.trim()) return;
        void send({ action: 'bank-add', name });
        setName(''); setNewBank(false);
      }}>
        <input className="input sm" maxLength={60} value={name} onChange={(event) => setName(event.target.value)}
          aria-label={t('audio.bankName')} placeholder={t('audio.bankName')} autoFocus required />
        <button type="submit" className="btn sm pri">{t('audio.create')}</button>
      </form>}
      {!bank && <div className="vide"><Icon name="layers" /><p>{t(state.banks.length ? 'audio.chooseBank' : 'audio.noBanks')}</p></div>}
      {bank && <>
        <div className="ligne audio-split audio-buttons">
          <NameField key={bank.id} value={bank.name} label={t('audio.bankName')}
            change={(value) => { if (value) void send({ action: 'bank-rename', target: bank.id, name: value }); }} />
          <button type="button" className="btn sm pri" onClick={() => void importClips(bank.id)}>
            <Icon name="upload" size={15} />{t('audio.import')}
          </button>
        </div>
        <div className={`audio-layout${clip ? ' audio-with-details' : ''}`}>
          <div>
            {bank.clips.length === 0 && <div className="vide"><Icon name="play" /><p>{t('audio.noClips')}</p></div>}
            <div className="audio-clip-grid">
              {bank.clips.map((item, index) => (
                <button type="button" key={item.id} className={`carte audio-clip${item.id === clipId ? ' on' : ''}${item.id === dropTarget ? ' over' : ''}`}
                  aria-expanded={item.id === clipId} draggable onClick={() => setClip(item.id)}
                  onDragStart={(event) => {
                    event.dataTransfer.effectAllowed = 'move';
                    event.dataTransfer.setData('text/plain', item.id);
                    setDragging(item.id);
                  }}
                  onDragEnd={() => { setDragging(null); setDropTarget(null); }}
                  onDragOver={(event) => {
                    if (!dragging || dragging === item.id) return;
                    event.preventDefault();
                    event.dataTransfer.dropEffect = 'move';
                    setDropTarget(item.id);
                  }}
                  onDragLeave={() => setDropTarget((old) => old === item.id ? null : old)}
                  onDrop={(event) => {
                    if (!dragging) return;
                    event.preventDefault();
                    const box = event.currentTarget.getBoundingClientRect();
                    const before = event.clientX > box.left + box.width / 2 ? bank.clips[index + 1]?.id ?? null : item.id;
                    move(dragging, before);
                    setDragging(null); setDropTarget(null);
                  }}
                  onKeyDown={(event) => {
                    if (!event.altKey || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
                    event.preventDefault();
                    if (event.key === 'ArrowLeft' && index > 0) move(item.id, bank.clips[index - 1].id);
                    if (event.key === 'ArrowRight' && index < bank.clips.length - 1) move(item.id, bank.clips[index + 2]?.id ?? null);
                  }}>
                  <ClipIcon clip={item} />
                  <b>{item.name}</b>
                  {item.id === state.playing && <small className="muted">{t('audio.active')}</small>}
                </button>
              ))}
            </div>
          </div>
          {clip && <aside className="carte audio-details" aria-label={t('audio.editClip')}>
            <div className="ligne audio-split">
              <span className="ligne"><ClipIcon clip={clip} /> <b>{clip.name}</b></span>
              <button type="button" className="btn xs gh ico" aria-label={t('common.close')} onClick={() => setClip(null)}>
                <Icon name="x" size={15} />
              </button>
            </div>
            <NameField key={clip.id} label={t('audio.clipName')} value={clip.name}
              change={(value) => { if (value) void send({ action: 'clip-edit', target: clip.id, name: value }); }} />
            <NameField key={clip.id + '-icon'} label={t('audio.clipIcon')} value={clip.icon ?? ''} max={16} allowEmpty
              change={(icon) => void send({ action: 'clip-edit', target: clip.id, icon })} />
            <VolumeSlider key={clip.id + '-volume'} value={clip.volume} label={t('audio.volume')}
              onChange={(value) => void send({ action: 'clip-edit', target: clip.id, value })} />
            <div className="ligne audio-buttons">
              <button type="button" className="btn sm pri" onClick={() => void send({ action: 'play', target: clip.id })}>
                <Icon name="play" size={15} />{t('audio.play')}
              </button>
              <button type="button" className="btn sm dn" onClick={() => setRemove(true)}>
                <Icon name="trash" size={15} />{t('audio.deleteClip')}
              </button>
            </div>
          </aside>}
        </div>
      </>}
      {remove && clip && <Feuille titre={t('audio.deleteClip')} onClose={() => setRemove(false)}>
        <p>{clip.name}</p>
        <button type="button" className="btn dn" onClick={() => {
          void send({ action: 'clip-remove', target: clip.id });
          setRemove(false); setClip(null);
        }}>{t('audio.deleteClip')}</button>
      </Feuille>}
    </div>
  );
}
