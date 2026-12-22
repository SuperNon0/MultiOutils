import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { useI18n } from '../i18n';

/**
 * Capture épinglée (pin.ts) : l'image remplit la fenêtre. Glisser : déplacer ;
 * molette : taille ; Ctrl + molette : transparence ; double-clic ou Échap :
 * fermer ; clic droit : menu (copier, garder dans la galerie, taille réelle…).
 */
export function PinWindow(): ReactNode {
  const { t } = useI18n();
  const [src, setSrc] = useState<string | null>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    void window.api.pin.image().then((img) => setSrc(img?.dataUrl ?? null));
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
      title={t('pin.hint')}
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
      {src && <img className="pin-img" src={src} alt="" draggable={false} />}
    </div>
  );
}
