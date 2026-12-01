import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { AudioCommand, AudioDevice, AudioSnapshot, AudioTrack } from '@multioutils/shared';
import { Icon } from '../../host/Icon';
import { useI18n } from '../../i18n';
import { VolumeSlider } from './VolumeSlider';
import './audio.css';

export type SendAudio = (command: AudioCommand) => Promise<void>;

/** Garde l'état le plus récent quand une réponse arrive en retard. */
const newest = (next: AudioSnapshot) => (previous: AudioSnapshot | null): AudioSnapshot =>
  previous && previous.revision > next.revision ? previous : next;

/** Attend les changements du son (pas de relecture en boucle) tant que la page est visible. */
function useAudio(): { state: AudioSnapshot | null; error: string | null; send: SendAudio } {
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
          setError(null);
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

  const send: SendAudio = (command) => {
    const run = async (): Promise<void> => {
      try {
        setError(null);
        setState(newest(await window.api.audio.execute(command)));
      } catch {
        setError('audio.error');
      }
    };
    queue.current = queue.current.then(run);
    return queue.current;
  };

  return { state, error, send };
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
      <VolumeSlider key={track.id} label={t('audio.volume')} value={track.volume}
        onChange={(value) => void send({ action: 'volume', target: track.id, value })} />
      <div className="ligne audio-buttons">
        <button type="button" className="btn sm" onClick={() => void send({ action: 'mute', target: track.id })}>
          {t(track.muted ? 'audio.unmute' : 'audio.mute')}
        </button>
        <button type="button" className="btn sm" aria-pressed={track.pinned}
          onClick={() => void send({ action: 'pin', target: track.id, value: !track.pinned })}>
          <Icon name="pin" size={15} />{t(track.pinned ? 'audio.unpin' : 'audio.pin')}
        </button>
      </div>
      <small className="muted">{t('audio.pinHint')}</small>
      <div className="audio-field">
        <b className="lbl-mono">{t('audio.output')}</b>
        <span>{names.join(' · ') || t('audio.deviceMissing')}</span>
      </div>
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
  const [showSilent, setShowSilent] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const cards = useRef<HTMLDivElement>(null);
  const master = state.outputs.find((item) => item.id === state.master);
  const tracks = state.tracks.filter((track) => showSilent || track.active || track.pinned || track.muted);
  const index = tracks.findIndex((item) => item.id === selected);
  const current = tracks[index];
  const close = (): void => {
    setSelected(null);
    [...(cards.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])]
      .find((button) => button.dataset.track === current?.id)?.focus();
  };

  return (
    <div className="audio-stack">
      {master && <DeviceLevel device={master} send={send} title={t('audio.master')} target="master" />}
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
                    <Icon name={track.pinned ? 'pin' : 'chevronRight'} size={15} />
                  </span>
                </span>
                <b>{track.name}</b>
                <small className="muted">
                  {t(track.muted ? 'audio.muted' : track.active ? 'audio.active' : 'audio.silent')}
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
        </div>
        {current && <TrackDetails track={current} state={state} close={close} send={send}
          previous={tracks[index - 1] ? () => setSelected(tracks[index - 1].id) : undefined}
          next={tracks[index + 1] ? () => setSelected(tracks[index + 1].id) : undefined}
        />}
      </div>
    </div>
  );
}

export function AudioPanel(): ReactNode {
  const { t } = useI18n();
  const { state, error, send } = useAudio();
  return (
    <div className="panel audio-panel">
      <div className="page-h">
        <h1 className="page-t">{t('audio.title')}</h1>
      </div>
      {error && <p className="bandeau-c" role="status">{t(error)}</p>}
      {state && (state.status !== 'ready'
        ? <div className="vide"><Icon name="signal" /><p>{t(state.status === 'unsupported' ? 'audio.windowsOnly' : 'audio.error')}</p></div>
        : <MixerView state={state} send={send} />)}
    </div>
  );
}
