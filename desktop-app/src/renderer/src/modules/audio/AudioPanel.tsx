import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { AudioCommand, AudioDevice, AudioSnapshot, AudioTrack } from '@multioutils/shared';
import { Icon } from '../../host/Icon';
import { useI18n } from '../../i18n';
import { Soundboards } from './Soundboards';
import type { WebSound } from '../../../../common/audio';
import { VolumeSlider } from './VolumeSlider';
import './audio.css';

type View = 'mix' | 'microphone' | 'outputs' | 'soundboards';
export type SendAudio = (command: AudioCommand) => Promise<void>;

/** Garde l'état le plus récent quand une réponse arrive en retard. */
const newest = (next: AudioSnapshot) => (previous: AudioSnapshot | null): AudioSnapshot =>
  previous && previous.revision > next.revision ? previous : next;

/** Attend les changements du son (pas de relecture en boucle) tant que la page est visible. */
function useAudio(): {
  state: AudioSnapshot | null;
  error: string | null;
  send: SendAudio;
  importClips: (bank: string) => Promise<void>;
  addWeb: (bank: string, sound: WebSound) => Promise<boolean>;
} {
  const [state, setState] = useState<AudioSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const queue = useRef(Promise.resolve());

  useEffect(() => {
    let active = true;
    let since = -1;
    let running = false;
    let lost = false;
    const listen = async (): Promise<void> => {
      if (running) return;
      running = true;
      while (active && !document.hidden) {
        try {
          const next = await window.api.audio.wait(since);
          if (!active) break;
          since = next.revision;
          setState(newest(next));
          // lecture revenue : le message d'erreur s'en va tout seul
          if (lost) setError((e) => (e === 'audio.error' ? null : e));
          lost = false;
        } catch {
          lost = true;
          if (active) setError('audio.error');
          await new Promise((resolve) => window.setTimeout(resolve, 2000));
        }
      }
      running = false;
    };
    const onVisible = (): void => { if (!document.hidden) void listen(); };
    document.addEventListener('visibilitychange', onVisible);
    void listen();
    return () => { active = false; document.removeEventListener('visibilitychange', onVisible); };
  }, []);

  function submit(operation: () => Promise<AudioSnapshot>): Promise<void> {
    const run = async (): Promise<void> => {
      try {
        setError(null);
        setState(newest(await operation()));
      } catch (exception) {
        const message = String(exception);
        setError(message.includes('audio-locked') ? 'audio.locked'
          : message.includes('audio-size') ? 'audio.fileSize'
          : message.includes('audio-format') ? 'audio.fileFormat'
          : message.includes('audio-route') ? 'audio.routeFailed' : 'audio.error');
      }
    };
    queue.current = queue.current.then(run);
    return queue.current;
  }

  return {
    state, error,
    send: (command) => submit(() => window.api.audio.execute(command)),
    importClips: (bank) => submit(() => window.api.audio.importClips(bank)),
    addWeb: async (bank, sound) => {
      try {
        setState(newest(await window.api.audio.addWeb(bank, sound)));
        return true;
      } catch {
        return false;
      }
    }
  };
}

function DeviceLevel({ device, target, title, subtitle = device.name, send }: {
  device: AudioDevice; target: string; title: string; subtitle?: string; send: SendAudio;
}): ReactNode {
  const { t } = useI18n();
  return (
    <section className="carte audio-device">
      <div className="ligne audio-split">
        <div>
          <b>{title}</b>
          {subtitle && <div className="muted">{subtitle}</div>}
        </div>
        <button type="button" className={`btn sm${device.muted ? ' dn' : ''}`}
          onClick={() => void send({ action: 'mute', target })}>
          {t(device.muted ? 'audio.unmute' : 'audio.mute')}
        </button>
      </div>
      <VolumeSlider key={device.id} label={t('audio.volume')} value={device.volume}
        onChange={(value) => void send({ action: 'volume', target, value })} />
    </section>
  );
}

function TrackIcon({ track }: { track: AudioTrack }): ReactNode {
  return track.icon ? <img className="audio-app-icon" src={track.icon} alt="" />
    : <Icon name="signal" size={20} />;
}

function TrackDetails({ track, state, send, close, previous, next }: {
  track: AudioTrack; state: AudioSnapshot; send: SendAudio; close(): void;
  previous?: () => void; next?: () => void;
}): ReactNode {
  const { t } = useI18n();
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus({ preventScroll: true }); }, [track.id]);
  const names = track.outputs.map((id) => state.outputs.find((output) => output.id === id)?.name).filter(Boolean);
  return (
    <aside className="carte audio-details" id="audio-track-details" aria-labelledby="audio-track-title"
      onKeyDown={(event) => { if (event.key === 'Escape') close(); }}>
      <div className="ligne audio-split">
        <div className="ligne audio-track-heading">
          <TrackIcon track={track} />
          <div>
            <h2 className="sec-t" id="audio-track-title" tabIndex={-1} ref={title}>{track.name}</h2>
            <small className="muted">{t(track.muted ? 'audio.muted' : track.active ? 'audio.active' : 'audio.silent')}</small>
          </div>
        </div>
        <button type="button" className="btn xs gh ico" onClick={close} aria-label={t('common.close')}>
          <Icon name="x" size={15} />
        </button>
      </div>
      <VolumeSlider key={track.id} label={t('audio.volume')} value={track.volume} disabled={track.locked}
        onChange={(value) => void send({ action: 'volume', target: track.id, value })} />
      <div className="ligne audio-buttons">
        <button type="button" className="btn sm" disabled={track.locked}
          onClick={() => void send({ action: 'mute', target: track.id })}>
          {t(track.muted ? 'audio.unmute' : 'audio.mute')}
        </button>
        <button type="button" className="btn sm" onClick={() => void send({ action: 'lock', target: track.id, value: !track.locked })}>
          <Icon name="lock" size={15} />{t(track.locked ? 'audio.unlock' : 'audio.lock')}
        </button>
      </div>
      {track.locked && <small className="muted">{t('audio.locked')}</small>}
      <div className="audio-field">
        <b className="lbl-mono">{t('audio.output')}</b>
        <span>{names.join(' · ') || t('audio.deviceMissing')}</span>
        {track.pending && <small className="muted">{t('audio.outputPending')}</small>}
        {state.canRoute ? (
          <select className="select mo-compact" value={track.assigned ?? ''} disabled={track.locked} aria-label={t('audio.changeOutput')}
            onChange={(event) => void send({ action: 'track-output', target: track.id, output: event.target.value || null })}>
            <option value="">{t('audio.followWindows')}</option>
            {track.assigned && !state.outputs.some((item) => item.id === track.assigned) &&
              <option value={track.assigned}>{t('audio.deviceMissing')}</option>}
            {state.outputs.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        ) : (
          <button type="button" className="btn sm" disabled={track.locked}
            onClick={() => void send({ action: 'windows-mixer' })}>
            <Icon name="plug" size={15} />{t('audio.changeOutputWindows')}
          </button>
        )}
      </div>
      <label className="audio-field">
        <span className="lbl-mono">{t('audio.group')}</span>
        <select className="select mo-compact" value={track.group ?? ''}
          onChange={(event) => void send({ action: 'track-group', target: track.id, group: event.target.value || null })}>
          <option value="">{t('audio.ungrouped')}</option>
          {state.groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
        </select>
      </label>
      <button type="button" className="btn sm" onClick={() => void send({ action: 'pin', target: track.id, value: !track.pinned })}>
        <Icon name="pin" size={15} />{t(track.pinned ? 'audio.unpin' : 'audio.pin')}
      </button>
      <div className="ligne audio-split audio-nav">
        <button type="button" className="btn sm ico" aria-label={t('audio.previousTrack')} onClick={previous} disabled={!previous}>
          <Icon name="back" size={16} />
        </button>
        <button type="button" className="btn sm ico" aria-label={t('audio.nextTrack')} onClick={next} disabled={!next}>
          <Icon name="next" size={16} />
        </button>
      </div>
    </aside>
  );
}

/** Niveau sonore en direct (barre verticale) tant que le mixeur est affiché. */
function useLevels(): Record<string, number> {
  const [levels, setLevels] = useState<Record<string, number>>({});
  useEffect(() => {
    let active = true;
    let timer = 0;
    const tick = async (): Promise<void> => {
      if (!document.hidden) {
        const next = await window.api.audio.levels().catch(() => null);
        if (active && next) setLevels(next);
      }
      if (active) timer = window.setTimeout(() => void tick(), 120);
    };
    void tick();
    return () => { active = false; window.clearTimeout(timer); };
  }, []);
  return levels;
}

/** Fader vertical : le réglage n'est envoyé qu'au relâchement. */
function Fader({ value, label, disabled, onChange }: {
  value: number; label: string; disabled?: boolean; onChange(value: number): void;
}): ReactNode {
  const [draft, setDraft] = useState<number | null>(null);
  useEffect(() => { setDraft(null); }, [value]);
  const shown = draft ?? value;
  return (
    <input type="range" className="audio-fader" min={0} max={100} value={shown} aria-label={label} disabled={disabled}
      style={{ '--v': shown + '%' } as CSSProperties}
      onChange={(event) => setDraft(Number(event.target.value))}
      onPointerUp={(event) => { if (draft !== null) onChange(Number(event.currentTarget.value)); }}
      onKeyUp={(event) => {
        if (draft !== null && ['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'Home', 'End', 'PageUp', 'PageDown'].includes(event.key)) {
          onChange(Number(event.currentTarget.value));
        }
      }}
      onPointerCancel={() => setDraft(null)} />
  );
}

/** Une tranche de console, façon Wave Link : logo, nom, fader + vumètre, volume, muet. */
function Strip({ name, sub, icon, volume, muted, level, locked, active, selected, kind, onVolume, onMute, onOpen }: {
  name: string; sub: string; icon: ReactNode; volume: number; muted: boolean; level: number;
  locked?: boolean; active?: boolean; selected?: boolean; kind?: 'master' | 'mic';
  onVolume(value: number): void; onMute(): void; onOpen?: () => void;
}): ReactNode {
  const { t } = useI18n();
  const head = (
    <>
      <span className="audio-strip-ico">{icon}{active && !muted && <i className="audio-active" />}</span>
      <b>{name}</b>
      <small>{sub}</small>
    </>
  );
  return (
    <div className={`audio-strip${kind ? ' ' + kind : ''}${selected ? ' on' : ''}${muted ? ' muet' : ''}`}>
      {onOpen ? (
        <button type="button" className="audio-strip-head" onClick={onOpen} aria-expanded={selected}>{head}</button>
      ) : <div className="audio-strip-head">{head}</div>}
      <div className="audio-strip-body">
        <span className="audio-meter" aria-hidden="true"><i style={{ height: Math.round(Math.sqrt(muted ? 0 : level) * 100) + '%' }} /></span>
        <Fader value={volume} label={t('audio.volume') + ' · ' + name} disabled={locked} onChange={onVolume} />
      </div>
      <span className="audio-strip-value mono">{volume}</span>
      <button type="button" className={`audio-mute${muted ? ' on' : ''}`} disabled={locked} onClick={onMute}
        aria-pressed={muted} aria-label={t(muted ? 'audio.unmute' : 'audio.mute') + ' · ' + name}>
        <Icon name={locked ? 'lock' : muted ? 'speakeroff' : 'speaker'} size={16} />
      </button>
    </div>
  );
}

function MixerView({ state, send }: { state: AudioSnapshot; send: SendAudio }): ReactNode {
  const { t } = useI18n();
  const levels = useLevels();
  const [group, setGroup] = useState('all');
  const [showSilent, setShowSilent] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [groupName, setGroupName] = useState('');
  const master = state.outputs.find((item) => item.id === state.master);
  const mic = state.inputs.find((item) => item.id === state.microphone);
  const tracks = state.tracks.filter((track) => (showSilent || track.active || track.pinned || track.muted)
    && (group === 'all' || (track.group ?? '') === group));
  const index = tracks.findIndex((item) => item.id === selected);
  const current = tracks[index];
  const groups = [{ id: 'all', name: t('audio.allTracks') }, ...state.groups, { id: '', name: t('audio.ungrouped') }];
  const masterLevel = Math.max(0, ...state.tracks.filter((item) => !item.muted).map((item) => levels[item.id] ?? 0));

  return (
    <div className="audio-stack">
      <div className="ligne audio-split audio-buttons">
        <nav className="seg audio-groups" aria-label={t('audio.group')}>
          {groups.map((item) => (
            <button type="button" key={item.id} className={item.id === group ? 'on' : undefined}
              aria-pressed={item.id === group} onClick={() => { setGroup(item.id); setSelected(null); }}>
              {item.name}
            </button>
          ))}
        </nav>
        <button type="button" className="btn sm gh" onClick={() => setCreatingGroup(!creatingGroup)}>
          <Icon name="plus" size={15} />{t('audio.newGroup')}
        </button>
      </div>
      {creatingGroup && <form className="ligne audio-buttons" onSubmit={(event) => {
        event.preventDefault();
        if (!groupName.trim()) return;
        void send({ action: 'group-add', name: groupName });
        setGroupName(''); setCreatingGroup(false);
      }}>
        <input className="input mo-compact" maxLength={60} value={groupName} onChange={(event) => setGroupName(event.target.value)}
          aria-label={t('audio.groupName')} placeholder={t('audio.groupName')} autoFocus required />
        <button type="submit" className="btn sm pri">{t('audio.create')}</button>
      </form>}
      <div className={`audio-layout${current ? ' audio-with-details' : ''}`}>
        <div className="audio-console">
          {(master || mic) && <div className="audio-fixed">
            {master && <Strip kind="master" name={t('audio.masterShort')} sub={master.name} icon={<Icon name="monitor" size={20} />}
              volume={master.volume} muted={master.muted} level={masterLevel}
              onVolume={(value) => void send({ action: 'volume', target: 'master', value })}
              onMute={() => void send({ action: 'mute', target: 'master' })} />}
            {mic && <Strip kind="mic" name={t('audio.mic')} sub={mic.name} icon={<Icon name="mic" size={20} />}
              volume={mic.volume} muted={mic.muted} level={levels.mic ?? 0}
              onVolume={(value) => void send({ action: 'volume', target: 'mic', value })}
              onMute={() => void send({ action: 'mute', target: 'mic' })} />}
          </div>}
          <div className="audio-strips">
            {tracks.map((track) => (
              <Strip key={track.id} name={track.name} icon={<TrackIcon track={track} />}
                sub={track.muted ? t('audio.muted') : state.groups.find((item) => item.id === track.group)?.name ?? t('audio.ungrouped')}
                volume={track.volume} muted={track.muted} level={levels[track.id] ?? 0} locked={track.locked}
                active={track.active} selected={track.id === selected}
                onOpen={() => setSelected(track.id === selected ? null : track.id)}
                onVolume={(value) => void send({ action: 'volume', target: track.id, value })}
                onMute={() => void send({ action: 'mute', target: track.id })} />
            ))}
            {!tracks.length && <div className="vide audio-strips-vide"><Icon name="signal" /><p>{t('audio.emptyTracks')}</p></div>}
          </div>
        </div>
        {current && <TrackDetails track={current} state={state} close={() => setSelected(null)}
          previous={tracks[index - 1] ? () => setSelected(tracks[index - 1].id) : undefined}
          next={tracks[index + 1] ? () => setSelected(tracks[index + 1].id) : undefined}
          send={async (command) => {
            await send(command);
            if (command.action === 'track-group' && group !== 'all') setGroup(command.group ?? '');
          }}
        />}
      </div>
      <div className="ligne audio-buttons audio-options">
        <label className="ligne audio-silent">
          <input type="checkbox" className="sw" checked={showSilent} onChange={(event) => setShowSilent(event.target.checked)} />
          {t('audio.showSilent')}
        </label>
        <label className="ligne audio-silent">
          {t('audio.silenceDelay')}
          <select className="select mo-compact" value={state.silence}
            onChange={(event) => void send({ action: 'silence', value: Number(event.target.value) })}>
            {[3, 5, 8, 15, 30, 60].map((value) => <option key={value} value={value}>{value} s</option>)}
          </select>
        </label>
      </div>
    </div>
  );
}

function MicrophoneView({ state, send }: { state: AudioSnapshot; send: SendAudio }): ReactNode {
  const { t } = useI18n();
  const input = state.inputs.find((item) => item.id === state.microphone);
  const master = state.outputs.find((item) => item.id === state.master);
  return (
    <div className="audio-stack">
      <label className="audio-field">
        <span className="lbl-mono">{t('audio.input')}</span>
        <select className="select mo-compact" value={state.preferredMicrophone ?? ''}
          onChange={(event) => void send({ action: 'microphone', target: event.target.value || null })}>
          <option value="">{t('audio.windowsDefault')}</option>
          {state.preferredMicrophone && !input && <option value={state.preferredMicrophone}>{t('audio.deviceMissing')}</option>}
          {state.inputs.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      {input ? <DeviceLevel device={input} send={send} title={t('audio.mic')} target="mic" />
        : <p className="muted">{t('audio.deviceMissing')}</p>}
      {master && <DeviceLevel device={master} send={send} title={t('audio.master')} target="master" />}
    </div>
  );
}

/** Sortie 1 et Sortie 2 : les deux choix proposés sur le Deck après un appui long sur une application. */
function RouteSlots({ state, send }: { state: AudioSnapshot; send: SendAudio }): ReactNode {
  const { t } = useI18n();
  return (
    <section className="carte audio-device">
      <div>
        <b>{t('audio.routesTitle')}</b>
        <div className="muted">{t(state.canRoute ? 'audio.routesHint' : 'audio.routesUnavailable')}</div>
      </div>
      {state.routes.map((route, index) => (
        <div className="audio-route" key={index}>
          <input className="input mo-compact" maxLength={30} defaultValue={route.name} key={route.name}
            aria-label={t('audio.routeName', { n: index + 1 })}
            onBlur={(event) => {
              if (event.target.value.trim() && event.target.value !== route.name) {
                void send({ action: 'route-set', route: index, name: event.target.value });
              }
            }} />
          <select className="select mo-compact" value={route.device ?? ''} aria-label={t('audio.routeDevice', { n: index + 1 })}
            onChange={(event) => void send({ action: 'route-set', route: index, device: event.target.value || null })}>
            <option value="">{t('audio.routeNone')}</option>
            {route.device && !route.connected && <option value={route.device}>{t('audio.unplugged')}</option>}
            {state.outputs.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          {route.device && !route.connected && <small className="muted">{t('audio.unplugged')}</small>}
        </div>
      ))}
    </section>
  );
}

function OutputsView({ state, send }: { state: AudioSnapshot; send: SendAudio }): ReactNode {
  const { t } = useI18n();
  if (!state.outputs.length) return <div className="vide"><Icon name="plug" /><p>{t('audio.deviceMissing')}</p></div>;
  return (
    <div className="audio-stack">
      <RouteSlots state={state} send={send} />
      {state.outputs.map((device) => (
        <DeviceLevel key={device.id} device={device} target={'output:' + device.id} title={device.name}
          subtitle={device.id === state.master ? t('audio.windowsDefault') : ''} send={send} />
      ))}
    </div>
  );
}

export function AudioPanel(): ReactNode {
  const { t } = useI18n();
  const [view, setView] = useState<View>('mix');
  const { state, error, send, importClips, addWeb } = useAudio();
  const tabs: View[] = ['mix', 'microphone', 'outputs', 'soundboards'];
  return (
    <div className="panel audio-panel">
      <div className="page-h">
        <h1 className="page-t">{t('audio.title')}</h1>
        <nav className="seg" aria-label={t('audio.title')}>
          {tabs.map((tab) => (
            <button type="button" className={view === tab ? 'on' : undefined} key={tab}
              aria-pressed={view === tab} onClick={() => setView(tab)}>{t('audio.' + tab)}</button>
          ))}
        </nav>
      </div>
      {(error || state?.playbackError) && <p className="bandeau-c" role="status">{t(error ?? 'audio.playbackError')}</p>}
      {state && (view === 'soundboards' ? <Soundboards state={state} send={send} importClips={importClips} addWeb={addWeb} />
        : state.status !== 'ready' ? <div className="vide"><Icon name="signal" /><p>{t(state.status === 'unsupported' ? 'audio.windowsOnly' : 'audio.error')}</p></div>
        : view === 'mix' ? <MixerView state={state} send={send} />
        : view === 'outputs' ? <OutputsView state={state} send={send} /> : <MicrophoneView state={state} send={send} />)}
    </div>
  );
}
