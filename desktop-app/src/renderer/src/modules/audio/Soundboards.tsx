import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { AudioSnapshot } from '@multioutils/shared';
import { ClipIcon, ClipIconPicker, useIconLibrary } from './ClipIcons';
import { Feuille } from '../../host/Feuille';
import { Icon } from '../../host/Icon';
import { Aide } from '../../encre/ui';
import { useI18n } from '../../i18n';
import type { SendAudio } from './AudioPanel';
import { VolumeSlider } from './VolumeSlider';
import { WebSounds } from './WebSounds';
import { VideoSounds } from './VideoSounds';
import type { WebSound } from '../../../../common/audio';

function NameField({ label, value, max = 60, allowEmpty = false, change }: {
  label: string; value: string; max?: number; allowEmpty?: boolean; change(value: string): void;
}): ReactNode {
  const [draft, setDraft] = useState(value);
  return (
    <label className="audio-field">
      <span className="lbl-mono">{label}</span>
      <input className="input mo-compact" type="text" maxLength={max} value={draft} onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          const next = draft.trim() || (allowEmpty ? '' : value);
          setDraft(next);
          if (next !== value) change(next);
        }}
        onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }} />
    </label>
  );
}

/** Micro virtuel (VB-Cable) : faire entendre la voix et les sons dans Discord, Teams, OBS… */
function CallCard({ state, send }: { state: AudioSnapshot; send: SendAudio }): ReactNode {
  const { t } = useI18n();
  const { call } = state;
  if (!call.installed) {
    return (
      <section className="carte audio-call">
        <div className="audio-call-head">
          <span className="audio-call-ico" aria-hidden="true"><Icon name="mic" size={20} /></span>
          <div>
            <b>{t('audio.callTitle')}</b>
            <p className="muted">{t('audio.callIntro')}</p>
          </div>
        </div>
        <div className="ligne audio-buttons">
          <button type="button" className="btn sm pri" disabled={call.installing}
            onClick={() => void send({ action: 'cable-install' })}>
            <Icon name="download" size={15} />{t(call.installing ? 'audio.cableInstalling' : 'audio.cableInstall')}
          </button>
          <small className="muted">{t('audio.cableNote')}</small>
        </div>
        {call.error && !call.installing && <div className="ligne audio-buttons" role="alert">
          <small className="muted">{t('audio.cableError.' + call.error)}</small>
          {call.error !== 'restart' && call.error !== 'refused' &&
            <button type="button" className="btn sm gh" onClick={() => void send({ action: 'cable-page' })}>
              <Icon name="external" size={15} />{t('audio.cablePage')}
            </button>}
        </div>}
      </section>
    );
  }
  const status = !call.enabled ? 'off' : call.working ? 'on' : 'error';
  return (
    <section className="carte audio-call">
      <div className="audio-call-head">
        <span className={`audio-call-ico ${status}`} aria-hidden="true"><Icon name="mic" size={20} /></span>
        <div>
          <b className="ligne audio-call-title">{t('audio.callTitle')}
            <Aide titre={t('audio.callHelpTitle')} texte={t('audio.callHelp', { name: call.microphone ?? 'CABLE Output' })} />
          </b>
          <p className="muted">{t('audio.callUse', { name: call.microphone ?? 'CABLE Output' })}</p>
        </div>
        <span className={`audio-pill ${status}`} role="status">{t('audio.callStatus.' + status)}</span>
      </div>
      <div className="ligne audio-buttons">
        <label className="ligne">
          <input type="checkbox" className="sw" checked={call.enabled}
            onChange={(event) => void send({ action: 'call', value: event.target.checked })} />
          {t('audio.callSwitch')}
        </label>
        <button type="button" className="btn sm gh" onClick={() => void send({ action: 'sound-settings' })}>
          <Icon name="edit" size={15} />{t('audio.cableRename')}
        </button>
      </div>
      {status === 'error' && <small className="muted">{t('audio.callError')}</small>}
    </section>
  );
}

export function Soundboards({ state, send, importClips, addWeb }: {
  state: AudioSnapshot;
  send: SendAudio;
  importClips(bank: string): Promise<void>;
  addWeb(bank: string, sound: WebSound): Promise<boolean>;
}): ReactNode {
  const { t } = useI18n();
  const [bankId, setBank] = useState<string | null>(null);
  const [clipId, setClip] = useState<string | null>(null);
  const [newBank, setNewBank] = useState(false);
  const [name, setName] = useState('');
  const [dragging, setDragging] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [remove, setRemove] = useState(false);
  const [iconFor, setIconFor] = useState<string | null>(null);
  const [web, setWeb] = useState(false);
  const [video, setVideo] = useState(false);
  /** Outil à ouvrir dès que la banque demandée existe (« Chercher en ligne » sans banque). */
  const [pending, setPending] = useState<'web' | 'video' | null>(null);
  const created = useRef<number | null>(null);
  const library = useIconLibrary();
  const bank = state.banks.find((item) => item.id === bankId);

  // Une banque est toujours ouverte quand il y en a une : sinon les boutons
  // « Chercher en ligne » et « Depuis une vidéo » restent cachés.
  useEffect(() => {
    const banks = state.banks;
    if (created.current !== null && banks.length > created.current) {
      created.current = null;
      setBank(banks[banks.length - 1].id);
      setClip(null);
      return;
    }
    if (!bank && banks.length) { setBank(banks[0].id); setClip(null); }
  }, [state.banks, bank]);

  useEffect(() => {
    if (!bank || !pending) return;
    if (pending === 'web') setWeb(true); else setVideo(true);
    setPending(null);
  }, [bank, pending]);

  function addBank(value: string): void {
    created.current = state.banks.length;
    void send({ action: 'bank-add', name: value });
  }

  function openTool(tool: 'web' | 'video'): void {
    if (bank) { if (tool === 'web') setWeb(true); else setVideo(true); return; }
    setPending(tool);
    addBank(t('audio.defaultBank'));
  }
  const clip = bank?.clips.find((item) => item.id === clipId);
  function move(source: string, before: string | null): void {
    if (source !== before) void send({ action: 'clip-move', target: source, before });
  }

  const tones = ['lavande', 'menthe', 'corail', 'or', 'ambre'];

  return (
    <div className="audio-stack">
      <CallCard state={state} send={send} />
      <div className="sb">
        <nav className="sb-banks carte" aria-label={t('audio.soundboards')}>
          <span className="lbl-mono">{t('audio.soundboards')}</span>
          {state.banks.map((item, index) => (
            <button type="button" key={item.id} className={`sb-bank${bankId === item.id ? ' on' : ''}`}
              onClick={() => { setBank(item.id); setClip(null); }} aria-pressed={bankId === item.id}>
              <span className={`sb-bank-dot ${tones[index % tones.length]}`} aria-hidden="true" />
              <span>{item.name}</span>
              <small className="mono">{item.clips.length}</small>
            </button>
          ))}
          {newBank ? <form className="sb-new" onSubmit={(event) => {
            event.preventDefault();
            if (!name.trim()) return;
            addBank(name);
            setName(''); setNewBank(false);
          }}>
            <input className="input mo-compact" maxLength={60} value={name} onChange={(event) => setName(event.target.value)}
              aria-label={t('audio.bankName')} placeholder={t('audio.bankName')} autoFocus required
              onKeyDown={(event) => { if (event.key === 'Escape') setNewBank(false); }} />
            <button type="submit" className="btn sm pri">{t('audio.create')}</button>
          </form> : (
            <button type="button" className="sb-bank sb-add" onClick={() => setNewBank(true)}>
              <Icon name="plus" size={15} /><span>{t('audio.newBank')}</span>
            </button>
          )}
        </nav>
        <div className="sb-main">
          {!bank && <div className="vide"><Icon name="layers" /><p>{t(state.banks.length ? 'audio.chooseBank' : 'audio.noBanks')}</p>
            <div className="ligne audio-buttons">
              <button type="button" className="btn sm" onClick={() => openTool('web')}>
                <Icon name="search" size={15} />{t('audio.webOpen')}
              </button>
              <button type="button" className="btn sm" onClick={() => openTool('video')}>
                <Icon name="film" size={15} />{t('audio.videoOpen')}
              </button>
            </div>
          </div>}
          {bank && <>
            <div className="sb-head">
              <NameField key={bank.id} value={bank.name} label={t('audio.bankName')}
                change={(value) => { if (value) void send({ action: 'bank-rename', target: bank.id, name: value }); }} />
              <label className="audio-field">
                <span className="lbl-mono">{t('audio.bankOutput')}</span>
                <select className="select mo-compact" value={bank.output ?? ''}
                  onChange={(event) => void send({ action: 'bank-output', target: bank.id, output: event.target.value || null })}>
                  <option value="">{t('audio.windowsDefault')}</option>
                  {bank.output && !state.outputs.some((item) => item.id === bank.output) &&
                    <option value={bank.output}>{t('audio.unplugged')}</option>}
                  {state.outputs.filter((item) => !/VB-Audio Virtual Cable/i.test(item.name))
                    .map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </label>
              <div className="ligne audio-buttons sb-actions">
                <button type="button" className="btn sm" onClick={() => void importClips(bank.id)}>
                  <Icon name="upload" size={15} />{t('audio.import')}
                </button>
                <button type="button" className="btn sm" onClick={() => setWeb(true)}>
                  <Icon name="search" size={15} />{t('audio.webOpen')}
                </button>
                <button type="button" className="btn sm" onClick={() => setVideo(true)}>
                  <Icon name="film" size={15} />{t('audio.videoOpen')}
                </button>
                <button type="button" className="btn sm dn" disabled={!state.playing} onClick={() => void send({ action: 'stop' })}>
                  <Icon name="x" size={15} />{t('audio.stop')}
                </button>
              </div>
            </div>
            <div className={`audio-layout${clip ? ' audio-with-details' : ''}`}>
              <div>
                {bank.clips.length === 0 && <div className="vide"><Icon name="play" /><p>{t('audio.noClips')}</p></div>}
                <div className="sb-grid">
                  {bank.clips.map((item, index) => (
                    <div key={item.id} className={`sb-tile ${tones[index % tones.length]}${item.id === clipId ? ' on' : ''}${item.id === dropTarget ? ' over' : ''}${item.id === state.playing ? ' joue' : ''}`}
                      draggable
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
                      }}>
                      <button type="button" className="sb-play" aria-label={t('audio.play') + ' · ' + item.name}
                        onClick={() => void send(item.id === state.playing ? { action: 'stop' } : { action: 'play', target: item.id })}
                        onKeyDown={(event) => {
                          if (!event.altKey || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
                          event.preventDefault();
                          if (event.key === 'ArrowLeft' && index > 0) move(item.id, bank.clips[index - 1].id);
                          if (event.key === 'ArrowRight' && index < bank.clips.length - 1) move(item.id, bank.clips[index + 2]?.id ?? null);
                        }}>
                        <span className="sb-ico"><ClipIcon clip={item} library={library} size={40} /></span>
                        <b>{item.name}</b>
                        {item.id === state.playing && <span className="sb-eq" aria-hidden="true"><i /><i /><i /><i /></span>}
                      </button>
                      <button type="button" className="sb-edit" aria-label={t('audio.editClip') + ' · ' + item.name}
                        aria-expanded={item.id === clipId} onClick={() => setClip(item.id === clipId ? null : item.id)}>
                        <Icon name="edit" size={14} />
                      </button>
                    </div>
                  ))}
                </div>
                <label className="ligne audio-silent sb-overlap">
                  <input type="checkbox" className="sw" checked={state.overlap}
                    onChange={(event) => void send({ action: 'overlap', value: event.target.checked })} />
                  {t('audio.overlap')}
                </label>
              </div>
              {clip && <aside className="carte audio-details" aria-label={t('audio.editClip')}>
                <div className="ligne audio-split">
                  <span className="ligne"><ClipIcon clip={clip} library={library} /> <b>{clip.name}</b></span>
                  <button type="button" className="btn xs gh ico" aria-label={t('common.close')} onClick={() => setClip(null)}>
                    <Icon name="x" size={15} />
                  </button>
                </div>
                <NameField key={clip.id} label={t('audio.clipName')} value={clip.name}
                  change={(value) => { if (value) void send({ action: 'clip-edit', target: clip.id, name: value }); }} />
                <div className="audio-field">
                  <span className="lbl-mono">{t('audio.clipIcon')}</span>
                  <button type="button" className="btn sm audio-icon-btn" disabled={!library} onClick={() => setIconFor(clip.id)}>
                    <ClipIcon clip={clip} library={library} size={24} />{t('audio.iconChoose')}
                  </button>
                </div>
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
        </div>
      </div>
      {video && bank && <VideoSounds bank={bank} onClose={() => setVideo(false)} onAdded={() => undefined} />}
      {web && bank && <WebSounds bank={bank} onClose={() => setWeb(false)} onAdd={(sound) => addWeb(bank.id, sound)} />}
      {iconFor && clip && library && <ClipIconPicker clip={clip} library={library} send={send} onClose={() => setIconFor(null)} />}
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
