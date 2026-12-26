import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import {
  locate,
  movePiece,
  pieceLength,
  removePiece,
  splitAt,
  startOf,
  totalLength,
  trimPiece,
  wholePiece,
  type MontageProgress,
  type MontageSource,
  type Piece
} from '../../../../common/montage';
import { formatTime } from '../../../../common/time';
import { Aide, ui } from '../../encre/ui';
import { Icon } from '../../host/Icon';
import { useI18n } from '../../i18n';
import { currentMontage, dropMontage, keepMontage, openMontage, saveMontage, savingMontage } from './montage-draft';
import { Recordings } from './Recordings';

/**
 * Montage d'un enregistrement : une frise de morceaux qu'on coupe, enlève,
 * raccourcit, déplace, et où l'on ajoute d'autres enregistrements. « Enregistrer »
 * fabrique un nouveau fichier ; les originaux ne bougent jamais. Changer d'outil
 * ne perd rien : le montage est gardé (montage-draft.ts) et revient avec Captures.
 */
export function MontageView({
  name,
  onClose,
  backLabel
}: {
  name: string;
  onClose(): void;
  /** Texte du bouton retour : là où on revient en fermant. */
  backLabel: string;
}): ReactNode {
  const { t } = useI18n();
  const [draft] = useState(() => openMontage(name));
  const [sources, setSources] = useState<MontageSource[]>(draft.sources);
  const [pieces, setPieces] = useState<Piece[]>(draft.pieces);
  const [past, setPast] = useState<Piece[][]>(draft.past);
  const [selected, setSelected] = useState<string | null>(draft.selected);
  const [time, setTime] = useState(draft.time);
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState<'open' | 'export' | null>(draft.pieces.length === 0 ? 'open' : null);
  const [progress, setProgress] = useState<MontageProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gif, setGif] = useState(draft.gif);
  const [sound, setSound] = useState(draft.sound);
  const [adding, setAdding] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const track = useRef<HTMLDivElement>(null);
  // Lecture : la boucle d'images lit toujours les derniers morceaux.
  const live = useRef({ pieces, time });
  live.current = { pieces, time };

  const total = totalLength(pieces);
  const current = pieces.find((p) => p.id === selected) ?? null;
  const sourceOf = (piece: Piece): MontageSource | undefined => sources.find((s) => s.id === piece.source);

  useEffect(() => window.api.montage.onProgress(setProgress), []);
  useEffect(() => keepMontage({ name, sources, pieces, past, selected, time, gif, sound }));
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      // Parti avant la fin de l'ouverture : rien à garder.
      window.setTimeout(() => {
        const kept = currentMontage();
        if (!mounted.current && kept?.name === name && kept.pieces.length === 0) dropMontage();
      }, 0);
    };
  }, [name]);

  const add = useCallback(
    async (file: string): Promise<void> => {
      setBusy('open');
      setError(null);
      try {
        const source = await window.api.montage.open(file);
        setSources((s) => [...s, source]);
        const piece = wholePiece(source);
        setPieces((p) => {
          if (p.length > 0) setPast((h) => [...h, p]);
          return [...p, piece];
        });
        setSelected(piece.id);
      } catch {
        setError('montage.error.open');
      } finally {
        setBusy(null);
        setProgress(null);
      }
    },
    []
  );
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    if (draft.pieces.length === 0) void add(name);
  }, [add, name, draft]);

  /** Montre l'image du montage à l'instant `at`. */
  const show = useCallback(
    (list: Piece[], at: number): void => {
      const here = locate(list, at);
      const el = video.current;
      if (!here || !el) return;
      const url = `mo-media://montage/${list[here.index].source}`;
      if (el.src !== url) el.src = url;
      if (Math.abs(el.currentTime - here.at) > 0.03) el.currentTime = here.at;
    },
    []
  );

  const seek = (at: number, list = pieces): void => {
    const next = Math.min(Math.max(0, at), Math.max(0, totalLength(list) - 0.01));
    setTime(next);
    show(list, next);
  };

  /** Change les morceaux, avec retour en arrière possible. */
  const change = (next: Piece[], at = time): void => {
    if (next === pieces) return;
    setPast((h) => [...h.slice(-99), pieces]);
    setPieces(next);
    setPlaying(false);
    seek(at, next);
  };
  const undo = (): void => {
    const last = past.at(-1);
    if (!last) return;
    setPast(past.slice(0, -1));
    setPieces(last);
    setPlaying(false);
    seek(Math.min(time, totalLength(last)), last);
  };

  // Première image dès que l'enregistrement est prêt.
  useEffect(() => {
    if (pieces.length > 0 && !playing) show(pieces, live.current.time);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pieces.length > 0]);

  // Lecture : chaque morceau à la suite, en sautant ce qui est enlevé.
  useEffect(() => {
    const el = video.current;
    if (!playing || !el) return;
    let frame = 0;
    let index = locate(live.current.pieces, live.current.time)?.index ?? 0;
    show(live.current.pieces, live.current.time);
    void el.play().catch(() => setPlaying(false));
    const tick = (): void => {
      const list = live.current.pieces;
      const piece = list[index];
      if (!piece) return;
      if (!el.seeking && (el.currentTime >= piece.end - 0.01 || el.ended)) {
        index += 1;
        if (index >= list.length) {
          setPlaying(false);
          setTime(totalLength(list));
          return;
        }
        const at = startOf(list, index);
        setTime(at);
        show(list, at);
        void el.play().catch(() => undefined);
      } else if (!el.seeking) {
        setTime(startOf(list, index) + Math.max(0, el.currentTime - piece.start));
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      el.pause();
    };
  }, [playing, show]);

  const play = (): void => {
    if (!playing && time >= total - 0.05) seek(0);
    setPlaying(!playing);
  };

  const split = (): void => {
    const next = splitAt(pieces, time);
    if (!next) return;
    const here = locate(next, time)!;
    setSelected(next[here.index].id);
    change(next);
  };
  const remove = (): void => {
    if (!current || pieces.length < 2) return;
    const index = pieces.indexOf(current);
    const next = removePiece(pieces, current.id);
    setSelected(next[Math.min(index, next.length - 1)].id);
    change(next, startOf(next, Math.min(index, next.length - 1)));
  };
  const move = (by: -1 | 1): void => {
    if (!current) return;
    const next = movePiece(pieces, current.id, by);
    change(next, startOf(next, next.indexOf(current)));
  };

  /** Attend le fichier : la vue se ferme une fois le montage enregistré. */
  const follow = async (job: Promise<string>): Promise<void> => {
    setPlaying(false);
    setBusy('export');
    setError(null);
    try {
      await job;
      if (mounted.current) onClose();
    } catch {
      setError('montage.error.export');
    } finally {
      setBusy(null);
      setProgress(null);
    }
  };
  const save = (): void => {
    const job = saveMontage({ name, sources, pieces, past, selected, time, gif, sound });
    // Dit même si on est passé à un autre outil entre-temps.
    job.then(
      (file) => ui.toast(t('montage.saved', { name: file })),
      () => mounted.current || ui.toast(t('montage.error.export'), { erreur: true })
    );
    void follow(job);
  };
  // Revenu ici pendant l'enregistrement : on attend la fin avec la barre.
  useEffect(() => {
    const job = savingMontage(name);
    if (job) void follow(job);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name]);

  // Clavier : espace, C (couper), Suppr, flèches, Ctrl + Z.
  const keys = useRef<(e: KeyboardEvent) => void>(() => undefined);
  keys.current = (e) => {
    // Une question ou un menu ouvert par-dessus garde le clavier pour lui.
    if (busy || adding || document.body.classList.contains('overlay-ouvert') || /^(INPUT|SELECT|TEXTAREA)$/.test((e.target as HTMLElement).tagName)) return;
    if (e.ctrlKey && e.key.toLowerCase() === 'z') undo();
    else if (e.ctrlKey || e.altKey) return;
    else if (e.key === ' ') play();
    else if (e.key.toLowerCase() === 'c') split();
    else if (e.key === 'Delete' || e.key === 'Backspace') remove();
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      setPlaying(false);
      seek(time + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 1 : 0.1));
    } else return;
    e.preventDefault();
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => keys.current(e);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const leave = async (): Promise<void> => {
    if (past.length > 0 && !(await ui.confirmer(t('montage.leave.text'), { titre: t('montage.leave'), ok: t('montage.leave.ok'), danger: true }))) return;
    dropMontage();
    onClose();
  };

  /** Instant sous la souris, sur la frise. */
  const timeAt = (clientX: number): number => {
    const box = track.current?.getBoundingClientRect();
    return box && box.width > 0 ? ((clientX - box.left) / box.width) * total : 0;
  };
  const scrub = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (e.button !== 0) return;
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    setPlaying(false);
    const go = (x: number): void => {
      const at = Math.min(Math.max(0, timeAt(x)), total);
      seek(at);
      const here = locate(pieces, at);
      if (here) setSelected(pieces[here.index].id);
    };
    go(e.clientX);
    const onMove = (m: PointerEvent): void => go(m.clientX);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('lostpointercapture', () => el.removeEventListener('pointermove', onMove), { once: true });
  };

  /** Tire le début ou la fin du morceau choisi. */
  const trim = (e: ReactPointerEvent<HTMLSpanElement>, piece: Piece, edge: 'start' | 'end'): void => {
    if (e.button !== 0) return;
    e.stopPropagation();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    setPlaying(false);
    const from = e.clientX;
    const width = track.current?.getBoundingClientRect().width ?? 1;
    const perPixel = total / width;
    const duration = sourceOf(piece)?.duration ?? piece.end;
    const before = pieces;
    let next = pieces;
    const onMove = (m: PointerEvent): void => {
      next = trimPiece(before, piece.id, edge, piece[edge] + (m.clientX - from) * perPixel, duration);
      setPieces(next);
      const index = next.findIndex((p) => p.id === piece.id);
      const at = startOf(next, index) + (edge === 'end' ? pieceLength(next[index]) - 0.01 : 0);
      setTime(at);
      show(next, at);
    };
    el.addEventListener('pointermove', onMove);
    el.addEventListener(
      'lostpointercapture',
      () => {
        el.removeEventListener('pointermove', onMove);
        if (next !== before) setPast((h) => [...h.slice(-99), before]);
      },
      { once: true }
    );
  };

  const hasSound = pieces.some((p) => sourceOf(p)?.sound);
  const canSplit = splitAt(pieces, time) !== null;
  const index = current ? pieces.indexOf(current) : -1;

  return (
    <div className="panel mo-montage">
      <div className="page-h">
        <button type="button" className="btn gh sm" disabled={busy === 'export'} onClick={() => void leave()}>
          <Icon name="back" size={16} />
          {backLabel}
        </button>
        <h1 className="page-t">
          {t('montage.title')} <Aide titre={t('montage.title')} texte={t('montage.help')} exemple={t('montage.keys')} />
        </h1>
        <button type="button" className="btn" disabled={busy !== null} onClick={() => { setPlaying(false); setAdding(true); }}>
          <Icon name="plus" size={16} />
          {t('montage.add')}
        </button>
        <button type="button" className="btn pri" disabled={busy !== null || pieces.length === 0} onClick={save}>
          <Icon name="download" size={16} />
          {t('montage.save')}
        </button>
      </div>

      <div className="carte mo-montage-image">
        <video ref={video} muted={!sound || gif} preload="auto" onClick={play} />
        {busy && (
          <div className="mo-montage-attente" role="status">
            <div className="mo-prog">
              <i
                style={{ width: progress?.percent != null ? `${progress.percent}%` : undefined }}
                className={progress?.percent == null ? 'attente' : undefined}
              />
            </div>
            <span>
              {t(`montage.step.${progress?.step ?? (busy === 'export' ? 'export' : 'prepare')}`)}
              {progress?.percent != null ? ` · ${progress.percent} %` : ''}
            </span>
          </div>
        )}
      </div>
      {error && <p className="dan" role="alert">{t(error)}</p>}

      {pieces.length > 0 && (
        <>
          <div className="ligne mo-montage-outils">
            <button type="button" className="btn ico" aria-label={t(playing ? 'montage.pause' : 'montage.play')} title={t(playing ? 'montage.pause' : 'montage.play')} disabled={busy !== null} onClick={play}>
              <Icon name={playing ? 'pause' : 'play'} />
            </button>
            <span className="mono mo-montage-temps">
              {formatTime(time)} / {formatTime(total)}
            </span>
            <button type="button" className="btn sm" disabled={busy !== null || !canSplit} onClick={split}>
              <Icon name="cut" size={16} />
              {t('montage.split')}
            </button>
            <button type="button" className="btn sm" disabled={busy !== null || !current || pieces.length < 2} onClick={remove}>
              <Icon name="trash" size={16} />
              {t('montage.remove')}
            </button>
            <button type="button" className="btn sm ico" aria-label={t('montage.left')} title={t('montage.left')} disabled={busy !== null || index <= 0} onClick={() => move(-1)}>
              <Icon name="chevl" size={16} />
            </button>
            <button type="button" className="btn sm ico" aria-label={t('montage.right')} title={t('montage.right')} disabled={busy !== null || index < 0 || index === pieces.length - 1} onClick={() => move(1)}>
              <Icon name="chev" size={16} />
            </button>
            <button type="button" className="btn sm gh" disabled={busy !== null || past.length === 0} onClick={undo}>
              <Icon name="undo" size={16} />
              {t('montage.undo')}
            </button>
            <span className="esp" />
            {hasSound && !gif && (
              <button type="button" className={`chip${sound ? ' on' : ''}`} aria-pressed={sound} onClick={() => setSound(!sound)}>
                <Icon name={sound ? 'speaker' : 'speakeroff'} size={16} />
                {t('montage.sound')}
              </button>
            )}
            <div className="seg" role="group" aria-label={t('settings.capture.recordFormat')}>
              {[false, true].map((g) => (
                <button key={String(g)} type="button" className={gif === g ? 'on' : ''} aria-pressed={gif === g} onClick={() => setGif(g)}>
                  {t(g ? 'settings.capture.recordFormat.gif' : 'settings.capture.recordFormat.video')}
                </button>
              ))}
            </div>
          </div>

          <div className="mo-frise" ref={track} onPointerDown={scrub}>
            {pieces.map((piece, i) => (
              <div
                key={piece.id}
                className={`mo-morceau${piece.id === selected ? ' on' : ''}`}
                style={{ flexGrow: pieceLength(piece) }}
                title={sourceOf(piece)?.name}
              >
                <b>{i + 1}</b>
                <small className="mono">{formatTime(pieceLength(piece))}</small>
                {piece.id === selected && (
                  <>
                    <span className="mo-poignee deb" title={t('montage.start')} onPointerDown={(e) => trim(e, piece, 'start')} />
                    <span className="mo-poignee fin" title={t('montage.end')} onPointerDown={(e) => trim(e, piece, 'end')} />
                  </>
                )}
              </div>
            ))}
            <span className="mo-tete" style={{ left: `${total > 0 ? (Math.min(time, total) / total) * 100 : 0}%` }} />
          </div>
        </>
      )}
      {adding && (
        <Recordings
          pick
          onClose={() => setAdding(false)}
          onMontage={(file) => {
            setAdding(false);
            void add(file);
          }}
        />
      )}
    </div>
  );
}
