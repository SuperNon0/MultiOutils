import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { AudioCommand, AudioDevice, AudioSnapshot, AudioTrack } from '@multioutils/shared';
import { Icon } from '../../host/Icon';
import { useI18n } from '../../i18n';
import { Soundboards } from './Soundboards';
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
} {
  const [state, setState] = useState<AudioSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const queue = useRef(Promise.resolve());

  useEffect(() => {
    let active = true;
    let since = -1;
    let running = false;
    const listen = async (): Promise<void> => {
      if (running) return;
      running = true;
      while (active && !document.hidden) {
        try {
          const next = await window.api.audio.wait(since);
          if (!active) break;
          since = next.revision;
          setState(newest(next));
        } catch {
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
    importClips: (bank) => submit(() => window.api.audio.importClips(bank))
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
          <select className="select sm" value={track.assigned ?? ''} disabled={track.locked} aria-label={t('audio.changeOutput')}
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
        <select className="select sm" value={track.group ?? ''}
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

function MixerView({ state, send }: { state: AudioSnapshot; send: SendAudio }): ReactNode {
  const { t } = useI18n();
  const [group, setGroup] = useState('all');
  const [showSilent, setShowSilent] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [groupName, setGroupName] = useState('');
  const cards = useRef<HTMLDivElement>(null);
  const master = state.outputs.find((item) => item.id === state.master);
  const tracks = state.tracks.filter((track) => (showSilent || track.active || track.pinned || track.muted)
    && (group === 'all' || (track.group ?? '') === group));
  const index = tracks.findIndex((item) => item.id === selected);
  const current = tracks[index];
  const groups = [{ id: 'all', name: t('audio.allTracks') }, ...state.groups, { id: '', name: t('audio.ungrouped') }];
  const close = (): void => {
    setSelected(null);
    [...(cards.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])]
      .find((button) => button.dataset.track === current?.id)?.focus();
  };

  return (
    <div className="audio-stack">
      {master && <DeviceLevel device={master} send={send} title={t('audio.master')} target="master" />}
      <div className="ligne audio-buttons">
        {groups.map((item) => (
          <button type="button" key={item.id} className={`btn sm${item.id === group ? ' pri' : ''}`}
            aria-pressed={item.id === group} onClick={() => { setGroup(item.id); setSelected(null); }}>
            {item.name}
          </button>
        ))}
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
        <input className="input sm" maxLength={60} value={groupName} onChange={(event) => setGroupName(event.target.value)}
          aria-label={t('audio.groupName')} placeholder={t('audio.groupName')} autoFocus required />
        <button type="submit" className="btn sm pri">{t('audio.create')}</button>
      </form>}
      <div className={`audio-layout${current ? ' audio-with-details' : ''}`}>
        <div className="audio-stack">
          <div className="audio-track-grid" ref={cards}>
            {tracks.map((track) => (
              <button key={track.id} type="button" className={`carte audio-track${track.id === selected ? ' on' : ''}`}
                data-track={track.id} aria-expanded={track.id === selected}
                aria-controls={track.id === selected ? 'audio-track-details' : undefined}
                onClick={() => setSelected(track.id === selected ? null : track.id)}>
                <span className="ligne audio-split">
                  <TrackIcon track={track} />
                  <span className="ligne">
                    {track.active && !track.muted && <span className="audio-active" role="img" aria-label={t('audio.active')} />}
                    <Icon name={track.locked ? 'lock' : 'chevronRight'} size={15} />
                  </span>
                </span>
                <b>{track.name}</b>
                <small className="muted">
                  {track.muted ? t('audio.muted') : state.groups.find((item) => item.id === track.group)?.name ?? t('audio.ungrouped')}
                </small>
                <span className="ligne">
                  <span className="audio-track-meter" aria-hidden="true"><i style={{ width: track.volume + '%' }} /></span>
                  <span className="mono">{track.volume} %</span>
                </span>
              </button>
            ))}
          </div>
          {!tracks.length && <div className="vide"><Icon name="signal" /><p>{t('audio.emptyTracks')}</p></div>}
          <label className="ligne audio-silent">
            <input type="checkbox" className="sw" checked={showSilent} onChange={(event) => setShowSilent(event.target.checked)} />
            {t('audio.showSilent')}
          </label>
          <label className="ligne audio-silent">
            {t('audio.silenceDelay')}
            <select className="select sm" value={state.silence}
              onChange={(event) => void send({ action: 'silence', value: Number(event.target.value) })}>
              {[3, 5, 8, 15, 30, 60].map((value) => <option key={value} value={value}>{value} s</option>)}
            </select>
          </label>
        </div>
        {current && <TrackDetails track={current} state={state} close={close} previous={tracks[index - 1] ? () => setSelected(tracks[index - 1].id) : undefined}
          next={tracks[index + 1] ? () => setSelected(tracks[index + 1].id) : undefined}
          send={async (command) => {
            await send(command);
            if (command.action === 'track-group' && group !== 'all') setGroup(command.group ?? '');
          }}
        />}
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
        <select className="select sm" value={state.preferredMicrophone ?? ''}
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
          <input className="input sm" maxLength={30} defaultValue={route.name} key={route.name}
            aria-label={t('audio.routeName', { n: index + 1 })}
            onBlur={(event) => {
              if (event.target.value.trim() && event.target.value !== route.name) {
                void send({ action: 'route-set', route: index, name: event.target.value });
              }
            }} />
          <select className="select sm" value={route.device ?? ''} aria-label={t('audio.routeDevice', { n: index + 1 })}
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
  const { state, error, send, importClips } = useAudio();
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
      {state && (view === 'soundboards' ? <Soundboards state={state} send={send} importClips={importClips} />
        : state.status !== 'ready' ? <div className="vide"><Icon name="signal" /><p>{t(state.status === 'unsupported' ? 'audio.windowsOnly' : 'audio.error')}</p></div>
        : view === 'mix' ? <MixerView state={state} send={send} />
        : view === 'outputs' ? <OutputsView state={state} send={send} /> : <MicrophoneView state={state} send={send} />)}
    </div>
  );
}
