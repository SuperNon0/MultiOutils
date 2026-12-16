import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { VideoProgress, VideoSound } from '../../../../common/audio';
import { Feuille } from '../../host/Feuille';
import { Icon } from '../../host/Icon';
import { useI18n } from '../../i18n';
import { formatTime, parseTime } from '../../../../common/time';

const errorKey = (exception: unknown): string => {
  const text = String(exception);
  for (const code of ['video-link', 'video-long', 'video-tools', 'video-download', 'video-gone', 'audio-format', 'audio-size', 'audio-unsupported']) {
    if (text.includes(code)) return 'audio.err.' + code;
  }
  return 'audio.err.video-download';
};

function TimeField({ label, value, min, max, change }: {
  label: string; value: number; min: number; max: number; change(value: number): void;
}): ReactNode {
  const [draft, setDraft] = useState(formatTime(value));
  useEffect(() => setDraft(formatTime(value)), [value]);
  const commit = (): void => {
    const next = parseTime(draft);
    if (next === null) setDraft(formatTime(value));
    else change(Math.min(max, Math.max(min, next)));
  };
  return (
    <label className="audio-field vs-time">
      <span className="lbl-mono">{label}</span>
      <span className="vs-time-row">
        <button type="button" className="btn xs gh ico" aria-label="−0,1 s" onClick={() => change(Math.max(min, value - 0.1))}>
          <Icon name="minus" size={14} />
        </button>
        <input className="input mo-compact mono" value={draft} inputMode="decimal" onChange={(event) => setDraft(event.target.value)}
          onBlur={commit} onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }} />
        <button type="button" className="btn xs gh ico" aria-label="+0,1 s" onClick={() => change(Math.min(max, value + 0.1))}>
          <Icon name="plus" size={14} />
        </button>
      </span>
    </label>
  );
}

/** Forme d'onde avec le passage choisi : glisser pour choisir, poignées pour ajuster. */
function Waveform({ sound, start, end, view, playhead, select }: {
  sound: VideoSound;
  start: number; end: number;
  view: { from: number; to: number };
  playhead: number | null;
  select(start: number, end: number): void;
}): ReactNode {
  const { t } = useI18n();
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ mode: 'start' | 'end' | 'new'; anchor: number } | null>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setWidth(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = canvas.current;
    if (!element || !width) return;
    const ratio = window.devicePixelRatio || 1;
    const height = element.clientHeight;
    element.width = Math.round(width * ratio);
    element.height = Math.round(height * ratio);
    const context = element.getContext('2d');
    if (!context) return;
    context.scale(ratio, ratio);
    const style = getComputedStyle(element);
    const accent = style.getPropertyValue('--accent').trim() || '#a594ff';
    const muted = style.getPropertyValue('--muted').trim() || '#888';
    const span = view.to - view.from || 1;
    const toX = (time: number): number => ((time - view.from) / span) * width;
    context.clearRect(0, 0, width, height);
    context.fillStyle = accent;
    context.globalAlpha = 0.14;
    context.fillRect(toX(start), 0, toX(end) - toX(start), height);
    const bars = Math.max(1, Math.floor(width / 3));
    const per = sound.duration / sound.peaks.length;
    for (let bar = 0; bar < bars; bar++) {
      const from = view.from + (bar / bars) * span;
      const to = view.from + ((bar + 1) / bars) * span;
      let peak = 0;
      for (let index = Math.floor(from / per); index <= Math.min(sound.peaks.length - 1, Math.floor(to / per)); index++) {
        peak = Math.max(peak, sound.peaks[index] ?? 0);
      }
      const middle = (from + to) / 2;
      const inside = middle >= start && middle <= end;
      const size = Math.max(2, peak * (height - 12));
      context.globalAlpha = inside ? 1 : 0.45;
      context.fillStyle = inside ? accent : muted;
      context.beginPath();
      context.roundRect(bar * 3, (height - size) / 2, 2, size, 1);
      context.fill();
    }
    context.globalAlpha = 1;
    context.fillStyle = accent;
    for (const edge of [start, end]) {
      const x = toX(edge);
      if (x < -2 || x > width + 2) continue;
      context.fillRect(x - 1, 0, 2, height);
      context.beginPath();
      context.roundRect(x - 5, height / 2 - 14, 10, 28, 4);
      context.fill();
    }
    if (playhead !== null) {
      context.fillStyle = style.getPropertyValue('--text').trim() || '#fff';
      context.fillRect(toX(playhead) - 1, 0, 2, height);
    }
  }, [sound, start, end, view, playhead, width]);

  const timeAt = (clientX: number): number => {
    const box = canvas.current!.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - box.left) / box.width));
    return view.from + ratio * (view.to - view.from);
  };
  const near = (time: number, edge: number): boolean =>
    Math.abs(time - edge) / (view.to - view.from) * (canvas.current?.clientWidth ?? 1) < 10;

  return (
    <canvas ref={canvas} className="vs-wave" role="slider" tabIndex={0}
      aria-label={t('audio.videoRange')} aria-valuetext={`${formatTime(start)} → ${formatTime(end)}`}
      aria-valuemin={0} aria-valuemax={Math.round(sound.duration)} aria-valuenow={Math.round(start)}
      onPointerDown={(event) => {
        const time = timeAt(event.clientX);
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = near(time, start) ? { mode: 'start', anchor: end }
          : near(time, end) ? { mode: 'end', anchor: start } : { mode: 'new', anchor: time };
        if (drag.current.mode === 'new') select(time, time);
      }}
      onPointerMove={(event) => {
        const current = drag.current;
        const time = timeAt(event.clientX);
        if (!current) {
          event.currentTarget.style.cursor = near(time, start) || near(time, end) ? 'ew-resize' : 'crosshair';
          return;
        }
        select(Math.min(time, current.anchor), Math.max(time, current.anchor));
      }}
      onPointerUp={() => { drag.current = null; }}
      onKeyDown={(event) => {
        const step = event.shiftKey ? 1 : 0.1;
        if (event.key === 'ArrowLeft') { event.preventDefault(); select(Math.max(0, start - step), end); }
        if (event.key === 'ArrowRight') { event.preventDefault(); select(Math.min(end - 0.1, start + step), end); }
      }} />
  );
}

/**
 * Son d'une vidéo : lien YouTube (ou autre site) ou fichier du PC → MP3,
 * puis choix du passage à garder pour la soundboard.
 */
export function VideoSounds({ bank, onAdded, onClose }: {
  bank: { id: string; name: string };
  onAdded(): void;
  onClose(): void;
}): ReactNode {
  const { t } = useI18n();
  const [link, setLink] = useState('');
  const [sound, setSound] = useState<VideoSound | null>(null);
  const [progress, setProgress] = useState<VideoProgress | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(0);
  const [view, setView] = useState({ from: 0, to: 1 });
  const [name, setName] = useState('');
  const [fade, setFade] = useState(true);
  const [playhead, setPlayhead] = useState<number | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const timer = useRef<number>(0);
  const current = useRef<string | null>(null);
  const mounted = useRef(true);

  useEffect(() => window.api.audio.video.onProgress(setProgress), []);
  useEffect(() => { mounted.current = true; }, []);
  useEffect(() => () => {
    mounted.current = false;
    stop();
    if (current.current) void window.api.audio.video.forget(current.current);
  }, []);

  function stop(): void {
    window.cancelAnimationFrame(timer.current);
    audio.current?.pause();
    audio.current = null;
    setPlayhead(null);
  }

  function open(next: VideoSound): void {
    if (current.current) void window.api.audio.video.forget(current.current);
    current.current = next.id;
    setSound(next);
    setName(next.title.slice(0, 60));
    // Premier passage proposé : les 5 premières secondes.
    setStart(0); setEnd(Math.min(next.duration, 5));
    setView({ from: 0, to: next.duration });
    setDone(null);
  }

  async function load(operation: () => Promise<VideoSound | null>): Promise<void> {
    setBusy('load'); setError(null); setProgress(null);
    try {
      const next = await operation();
      // Fenêtre fermée pendant le téléchargement : on libère le fichier.
      if (next && !mounted.current) { void window.api.audio.video.forget(next.id); return; }
      if (next) open(next);
    } catch (exception) {
      setError(errorKey(exception));
    } finally {
      setBusy(null); setProgress(null);
    }
  }

  function play(): void {
    if (!sound) return;
    if (audio.current) { stop(); return; }
    const element = new Audio('mo-media://audio/' + encodeURIComponent('video:' + sound.id));
    audio.current = element;
    element.currentTime = start;
    const tick = (): void => {
      if (audio.current !== element) return;
      if (element.currentTime >= end || element.ended) { stop(); return; }
      setPlayhead(element.currentTime);
      timer.current = window.requestAnimationFrame(tick);
    };
    element.onerror = stop;
    void element.play().then(tick).catch(stop);
  }

  function select(nextStart: number, nextEnd: number): void {
    if (audio.current) stop();
    setStart(Math.round(nextStart * 100) / 100);
    setEnd(Math.round(nextEnd * 100) / 100);
    setDone(null);
  }

  function zoom(): void {
    if (!sound) return;
    const span = view.to - view.from;
    const zoomed = span < sound.duration;
    if (zoomed) { setView({ from: 0, to: sound.duration }); return; }
    const margin = Math.max(1, (end - start) * 0.5);
    setView({ from: Math.max(0, start - margin), to: Math.min(sound.duration, end + margin) });
  }

  async function action(kind: 'add' | 'mp3' | 'mp4'): Promise<void> {
    if (!sound) return;
    stop();
    setBusy(kind); setError(null); setDone(null);
    const cut = { id: sound.id, start, end, name, fade };
    try {
      if (kind === 'add') {
        await window.api.audio.video.add(bank.id, cut);
        onAdded();
        setDone('audio.videoAdded');
      } else if (kind === 'mp3') {
        if (await window.api.audio.video.saveMp3(cut)) setDone('audio.videoSaved');
      } else if (await window.api.audio.video.saveMp4(sound.id)) setDone('audio.videoSaved');
    } catch (exception) {
      setError(errorKey(exception));
    } finally {
      setBusy(null); setProgress(null);
    }
  }

  const progressText = progress
    ? t('audio.videoStep.' + progress.step) + (progress.percent !== null ? ` · ${Math.round(progress.percent)} %` : '')
    : t('audio.videoStep.start');
  const zoomed = sound ? view.to - view.from < sound.duration : false;

  return (
    <Feuille large titre={t('audio.videoTitle', { bank: bank.name })} onClose={onClose} className="sb-web vs">
      {!sound && <>
        <form className="sb-web-search vs-source" onSubmit={(event) => {
          event.preventDefault();
          if (link.trim()) void load(() => window.api.audio.video.fromLink(link));
        }}>
          <Icon name="film" size={16} />
          <input className="input" type="url" value={link} autoFocus disabled={busy !== null}
            aria-label={t('audio.videoLink')} placeholder={t('audio.videoPlaceholder')} onChange={(event) => setLink(event.target.value)} />
          <button type="submit" className="btn pri" disabled={busy !== null || !link.trim()}>
            <Icon name="download" size={15} />{t('audio.videoGet')}
          </button>
        </form>
        <div className="ligne vs-or">
          <span className="muted">{t('audio.videoOr')}</span>
          <button type="button" className="btn sm" disabled={busy !== null} onClick={() => void load(() => window.api.audio.video.fromFile())}>
            <Icon name="folder" size={15} />{t('audio.videoPick')}
          </button>
        </div>
        {busy === 'load' && <div className="vs-progress" role="status">
          <div className="vs-bar"><i style={{ width: progress?.percent != null ? progress.percent + '%' : undefined }}
            className={progress?.percent == null ? 'vs-bar-wait' : undefined} /></div>
          <small className="muted">{progressText}</small>
        </div>}
        {!busy && !error && <div className="vide"><Icon name="film" /><p>{t('audio.videoIntro')}</p></div>}
      </>}
      {error && <p className="sb-web-error" role="alert">{t(error)}</p>}
      {sound && <div className="vs-edit">
        <div className="ligne audio-split vs-head">
          <b className="vs-name" title={sound.title}>{sound.title}</b>
          <small className="mono muted">{formatTime(sound.duration)}</small>
        </div>
        <Waveform sound={sound} start={start} end={end} view={view} playhead={playhead} select={select} />
        <div className="ligne audio-split vs-scale mono muted">
          <small>{formatTime(view.from)}</small>
          <small>{t('audio.videoHint')}</small>
          <small>{formatTime(view.to)}</small>
        </div>
        <div className="vs-controls">
          <button type="button" className="btn pri vs-play" onClick={play} disabled={end - start < 0.1}>
            <Icon name={playhead !== null ? 'x' : 'play'} size={16} />{t(playhead !== null ? 'audio.stop' : 'audio.videoListen')}
          </button>
          <TimeField label={t('audio.videoStart')} value={start} min={0} max={Math.max(0, end - 0.1)} change={(value) => select(value, end)} />
          <TimeField label={t('audio.videoEnd')} value={end} min={start + 0.1} max={sound.duration} change={(value) => select(start, value)} />
          <span className="audio-field">
            <span className="lbl-mono">{t('audio.videoLength')}</span>
            <b className="mono vs-length">{formatTime(end - start)}</b>
          </span>
          <button type="button" className="btn sm gh" onClick={zoom}>
            <Icon name={zoomed ? 'zoomout' : 'zoomin'} size={15} />{t(zoomed ? 'audio.videoZoomOut' : 'audio.videoZoomIn')}
          </button>
        </div>
        <div className="vs-save">
          <label className="audio-field vs-clipname">
            <span className="lbl-mono">{t('audio.clipName')}</span>
            <input className="input mo-compact" maxLength={60} value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          <label className="ligne audio-silent">
            <input type="checkbox" className="sw" checked={fade} onChange={(event) => setFade(event.target.checked)} />
            {t('audio.videoFade')}
          </label>
        </div>
        {busy && busy !== 'add' && busy !== 'mp3' && <div className="vs-progress" role="status">
          <div className="vs-bar"><i style={{ width: progress?.percent != null ? progress.percent + '%' : undefined }}
            className={progress?.percent == null ? 'vs-bar-wait' : undefined} /></div>
          <small className="muted">{progressText}</small>
        </div>}
        {done && <p className="vs-done" role="status"><Icon name="check" size={15} />{t(done)}</p>}
        <div className="ligne audio-buttons vs-actions">
          <button type="button" className="btn pri" disabled={busy !== null || end - start < 0.1} onClick={() => void action('add')}>
            <Icon name={busy === 'add' ? 'spin' : 'plus'} size={15} className={busy === 'add' ? 'sb-spin' : undefined} />
            {t('audio.videoAdd', { bank: bank.name })}
          </button>
          <button type="button" className="btn" disabled={busy !== null || end - start < 0.1} onClick={() => void action('mp3')}>
            <Icon name="download" size={15} />{t('audio.videoSaveMp3')}
          </button>
          {sound.source && <button type="button" className="btn gh" disabled={busy !== null} onClick={() => void action('mp4')}>
            <Icon name="film" size={15} />{t('audio.videoSaveMp4')}
          </button>}
          <button type="button" className="btn gh" disabled={busy !== null} onClick={() => {
            stop();
            if (current.current) void window.api.audio.video.forget(current.current);
            current.current = null;
            setSound(null); setLink(''); setDone(null); setError(null);
          }}>
            <Icon name="undo" size={15} />{t('audio.videoOther')}
          </button>
        </div>
      </div>}
    </Feuille>
  );
}
