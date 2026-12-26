import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import type { PinLive, PinLiveState } from '../../../common/types';
import { useI18n } from '../i18n';
import { placeLive, type LivePlace } from './pin-align';

/**
 * Capture épinglée (pin.ts) : l'image remplit la fenêtre. Glisser : déplacer ;
 * molette : taille ; Ctrl + molette : transparence ; double-clic ou Échap :
 * fermer ; clic droit : menu (copier, garder dans la galerie, taille réelle…).
 */
export function PinWindow(): ReactNode {
  const { t } = useI18n();
  const [src, setSrc] = useState<string | null>(null);
  const [live, setLive] = useState<PinLive | null>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    void window.api.pin.image().then((img) => {
      setSrc(img?.dataUrl ?? null);
      setLive(img?.live ?? null);
    });
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') window.api.pin.close();
    };
    const onWheel = (e: WheelEvent): void => {
      e.preventDefault();
      const steps = e.deltaY < 0 ? 1 : -1;
      if (e.ctrlKey) window.api.pin.opacity(steps);
      else window.api.pin.zoom(steps, e.clientX / window.innerWidth, e.clientY / window.innerHeight);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('wheel', onWheel);
    };
  }, []);

  const down = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.screenX, y: e.screenY };
  };
  const move = (e: ReactPointerEvent<HTMLDivElement>): void => {
    const d = drag.current;
    if (!d) return;
    const dx = e.screenX - d.x;
    const dy = e.screenY - d.y;
    if (dx === 0 && dy === 0) return;
    drag.current = { x: e.screenX, y: e.screenY };
    window.api.pin.move(dx, dy);
  };
  const up = (): void => {
    drag.current = null;
  };

  return (
    <div
      className="pin-root"
      title={t(live ? 'pin.live.hint' : 'pin.hint')}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onDoubleClick={() => window.api.pin.close()}
      onContextMenu={(e) => {
        e.preventDefault();
        window.api.pin.menu();
      }}
    >
      {src && live ? (
        <LiveView live={live} still={src} />
      ) : (
        src && <img className="pin-img" src={src} alt="" draggable={false} />
      )}
    </div>
  );
}

/**
 * Épingle en direct : la fenêtre (ou l'écran) est filmée, et la vidéo est
 * décalée et agrandie pour ne laisser voir que la zone. L'image figée reste
 * affichée tant que la première image filmée n'est pas arrivée.
 */
function LiveView({ live, still }: { live: PinLive; still: string }): ReactNode {
  const { t } = useI18n();
  const video = useRef<HTMLVideoElement>(null);
  const [place, setPlace] = useState<LivePlace | null>(null);
  const [frame, setFrame] = useState({ width: 0, height: 0 });
  const [view, setView] = useState({ width: window.innerWidth, height: window.innerHeight });
  const [state, setState] = useState<PinLiveState | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let disposed = false;
    const el = video.current;
    const onResize = (): void => setView({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', onResize);
    void window.api.pin.liveState().then((s) => !disposed && s && setState(s));
    const off = window.api.pin.onLiveState(setState);

    void (async () => {
      try {
        const constraints = {
          audio: false,
          video: {
            // Contraintes propres à Chromium pour filmer une source choisie par l'app.
            mandatory: {
              chromeMediaSource: 'desktop',
              chromeMediaSourceId: live.sourceId,
              maxWidth: 8192,
              maxHeight: 8192,
              maxFrameRate: 30
            }
          }
        } as unknown as MediaStreamConstraints;
        stream = await navigator.mediaDevices.getUserMedia(constraints);
        if (disposed || !el) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }
        const track = stream.getVideoTracks()[0];
        track?.addEventListener('ended', () => setState({ state: 'closed', parked: false }));
        el.srcObject = stream;
        el.addEventListener('resize', () => {
          // une fenêtre réduite peut donner une image minuscule : on garde la dernière taille
          if (el.videoWidth >= 32 && el.videoHeight >= 32) setFrame({ width: el.videoWidth, height: el.videoHeight });
        });
        await el.play();
        await firstFrame(el);
        if (disposed) return;
        setFrame({ width: el.videoWidth, height: el.videoHeight });
        setPlace(await placeLive(el, live, still));
      } catch {
        if (!disposed) setFailed(true);
      }
    })();

    return () => {
      disposed = true;
      off();
      window.removeEventListener('resize', onResize);
      for (const track of stream?.getTracks() ?? []) track.stop();
    };
  }, [live, still]);

  // Pixels de la vidéo → pixels de l'épingle.
  const k = place ? view.width / (live.region.width * place.scale) : 1;
  const style = place
    ? {
        left: `${-place.x * k}px`,
        top: `${-place.y * k}px`,
        width: `${frame.width * k}px`,
        height: `${frame.height * k}px`
      }
    : undefined;
  const status = failed ? 'failed' : state?.state === 'closed' ? 'closed' : state?.state === 'minimized' ? 'minimized' : null;

  return (
    <>
      {!place && <img className="pin-img" src={still} alt="" draggable={false} />}
      <video ref={video} className={place ? 'pin-live' : 'pin-live waiting'} style={style} muted playsInline />
      {status && (
        <div className="pin-band" onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
          <span>{t(`pin.live.${status}`)}</span>
          {status === 'minimized' && !state?.parked && (
            <button type="button" className="btn sm" onClick={() => window.api.pin.park()}>
              {t('pin.live.parkButton')}
            </button>
          )}
        </div>
      )}
    </>
  );
}

/** Attend la première image de la vidéo (au plus 3 secondes). */
function firstFrame(el: HTMLVideoElement): Promise<void> {
  return new Promise((resolve) => {
    const done = (): void => resolve();
    const timer = setTimeout(done, 3000);
    const withCallback = el as HTMLVideoElement & {
      requestVideoFrameCallback?: (cb: () => void) => number;
    };
    if (withCallback.requestVideoFrameCallback) {
      withCallback.requestVideoFrameCallback(() => {
        clearTimeout(timer);
        done();
      });
    } else if (el.readyState >= 2) {
      clearTimeout(timer);
      done();
    } else {
      el.addEventListener('loadeddata', () => {
        clearTimeout(timer);
        done();
      }, { once: true });
    }
  });
}
