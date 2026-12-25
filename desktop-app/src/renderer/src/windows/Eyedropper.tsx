import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { ColorShot } from '../../../common/types';
import { useInkColors } from '../encre/appearance';
import { useI18n } from '../i18n';
import { bgraToRgba, formatColor, toHex } from '../lib/color';

const LOUPE_SRC = 11;
const LOUPE_ZOOM = 12;
const LOUPE_SIZE = LOUPE_SRC * LOUPE_ZOOM;

/** Après les flèches, la souris ne reprend la main qu'au-delà de ce déplacement (main posée dessus). */
const MOUSE_WAKE = 4;

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1]
};

/**
 * Pipette plein écran (docs/00 §9.2) : écran gelé, loupe zoomée, couleur du
 * pixel visé en direct ; clic ou Entrée = copie du code. Les flèches déplacent
 * la loupe d'un pixel (Maj : dix). Maj + clic garde la couleur et continue.
 * Échap ferme.
 */
export function Eyedropper({ displayId }: { displayId: string }): ReactNode {
  const { t } = useI18n();
  const ink = useInkColors();
  const [shot, setShot] = useState<ColorShot | null>(null);
  const [format, setFormat] = useState<'hex' | 'rgb' | 'hsl'>('hex');
  /** Pixel visé, en points de l'image (pas de l'écran). */
  const [point, showPoint] = useState<{ x: number; y: number } | null>(null);
  /** Le même, à jour tout de suite : un clic pris juste après un déplacement vise le bon pixel. */
  const aimed = useRef<{ x: number; y: number } | null>(null);
  const setPoint = useCallback((p: { x: number; y: number } | null): void => {
    aimed.current = p;
    showPoint(p);
  }, []);
  /** Viser aux flèches : le curseur de la souris est caché, une croix marque le pixel. */
  const [byKeys, setByKeys] = useState(false);
  const [kept, setKept] = useState<string[]>([]);
  const mouse = useRef<{ x: number; y: number } | null>(null);
  const [rgb, setRgb] = useState<{ r: number; g: number; b: number } | null>(null);
  const imgRef = useRef<HTMLCanvasElement | null>(null);
  const loupeRef = useRef<HTMLCanvasElement | null>(null);
  const sampleCtx = useRef<CanvasRenderingContext2D | null>(null);

  useEffect(() => {
    void window.api.colorpicker.shot(displayId).then(setShot);
    void window.api.colorpicker.getFormat().then(setFormat);
    return window.api.colorpicker.onKept(setKept);
  }, [displayId]);

  // Écran figé à la résolution native : affiché, et lu point par point.
  useEffect(() => {
    const context = imgRef.current?.getContext('2d', { willReadFrequently: true });
    if (!shot || !context) return;
    context.putImageData(new ImageData(bgraToRgba(shot.pixels), shot.width, shot.height), 0, 0);
    window.api.overlay.painted();
    sampleCtx.current = context;
  }, [shot]);

  // loupe + couleur sous le curseur
  useEffect(() => {
    const canvas = loupeRef.current;
    const img = imgRef.current;
    const sampler = sampleCtx.current;
    if (!canvas || !img || !point || !shot) return;
    const { x: px, y: py } = point;

    if (sampler) {
      const [r, g, b] = sampler.getImageData(px, py, 1, 1).data;
      setRgb({ r, g, b });
    }

    const context = canvas.getContext('2d');
    if (!context) return;
    const half = (LOUPE_SRC - 1) / 2;
    context.imageSmoothingEnabled = false;
    context.fillStyle = ink.bg;
    context.fillRect(0, 0, LOUPE_SIZE, LOUPE_SIZE);
    context.drawImage(
      img,
      px - half,
      py - half,
      LOUPE_SRC,
      LOUPE_SRC,
      0,
      0,
      LOUPE_SIZE,
      LOUPE_SIZE
    );
    context.strokeStyle = ink.scrim;
    for (let i = 1; i < LOUPE_SRC; i++) {
      context.beginPath();
      context.moveTo(i * LOUPE_ZOOM + 0.5, 0);
      context.lineTo(i * LOUPE_ZOOM + 0.5, LOUPE_SIZE);
      context.stroke();
      context.beginPath();
      context.moveTo(0, i * LOUPE_ZOOM + 0.5);
      context.lineTo(LOUPE_SIZE, i * LOUPE_ZOOM + 0.5);
      context.stroke();
    }
    context.strokeStyle = ink.accent;
    context.strokeRect(half * LOUPE_ZOOM + 0.5, half * LOUPE_ZOOM + 0.5, LOUPE_ZOOM, LOUPE_ZOOM);
  }, [point, shot, ink]);

  /** Lit le pixel visé (et non l'état affiché, qui suit d'une image). */
  const take = useCallback(
    (keep: boolean): void => {
      const at = aimed.current;
      if (!at || !sampleCtx.current) return;
      const [r, g, b] = sampleCtx.current.getImageData(at.x, at.y, 1, 1).data;
      const payload = { r, g, b, hex: toHex(r, g, b), formatted: formatColor(r, g, b, format) };
      if (keep) window.api.colorpicker.keep(payload);
      else window.api.colorpicker.pick(payload);
    },
    [format]
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') window.api.colorpicker.cancel();
      else if (event.key === 'Enter') {
        event.preventDefault();
        if (!event.repeat) take(event.shiftKey);
      } else if (event.key === 'Backspace') window.api.colorpicker.unkeep();
      else if (ARROWS[event.key] && shot) {
        event.preventDefault();
        const [dx, dy] = ARROWS[event.key];
        const step = event.shiftKey ? 10 : 1;
        setByKeys(true);
        const from = aimed.current ?? { x: Math.round(shot.width / 2), y: Math.round(shot.height / 2) };
        setPoint({
          x: Math.min(shot.width - 1, Math.max(0, from.x + dx * step)),
          y: Math.min(shot.height - 1, Math.max(0, from.y + dy * step))
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shot, take, setPoint]);

  const onMove = (x: number, y: number): void => {
    if (!shot) return;
    if (byKeys && mouse.current && Math.hypot(x - mouse.current.x, y - mouse.current.y) < MOUSE_WAKE) return;
    mouse.current = { x, y };
    if (byKeys) setByKeys(false);
    setPoint({
      x: Math.min(shot.width - 1, Math.max(0, Math.round(x * shot.scale))),
      y: Math.min(shot.height - 1, Math.max(0, Math.round(y * shot.scale)))
    });
  };

  // Même point, en points d'écran : place la loupe et la croix.
  const cursor = point && shot ? { x: point.x / shot.scale, y: point.y / shot.scale } : null;
  /** Hauteur sous la loupe : code, puis couleurs gardées. */
  const under = kept.length ? 56 + Math.ceil(kept.length / 6) * 22 + 14 : 56;

  const infoPos = cursor
    ? {
        left:
          cursor.x + 24 + LOUPE_SIZE > window.innerWidth
            ? cursor.x - 24 - LOUPE_SIZE
            : cursor.x + 24,
        top:
          cursor.y + 24 + LOUPE_SIZE + under > window.innerHeight
            ? Math.max(0, cursor.y - 24 - LOUPE_SIZE - under)
            : cursor.y + 24
      }
    : null;

  return (
    <div
      className={`region-root eyedropper-root${byKeys ? ' par-touches' : ''}`}
      onPointerEnter={() => window.api.colorpicker.hover()}
      onPointerMove={(e) => onMove(e.clientX, e.clientY)}
      onPointerLeave={() => {
        // souris passée sur un autre écran : la loupe la suit là-bas
        if (!byKeys) setPoint(null);
      }}
      onPointerDown={(e) => {
        onMove(e.clientX, e.clientY);
        if (e.button === 0) take(e.shiftKey);
        else window.api.colorpicker.cancel();
      }}
    >
      {shot && (
        <canvas ref={imgRef} className="region-shot" width={shot.width} height={shot.height} aria-hidden="true" />
      )}

      {(!cursor || cursor.y > 130) && (
        <div className="region-hint eyedropper-hint">
          <svg className="i s18" aria-hidden="true"><use href="#i-eyedropper" /></svg>
          {t(kept.length ? 'colorpicker.hintKept' : 'colorpicker.hint')}
        </div>
      )}
      {cursor && byKeys && <span className="eyedropper-cross" style={{ left: cursor.x, top: cursor.y }} />}

      {infoPos && shot && (
        <div className="region-loupe" style={infoPos}>
          <canvas ref={loupeRef} width={LOUPE_SIZE} height={LOUPE_SIZE} />
          <div className="eyedropper-info">
            {rgb && (
              <>
                <span className="eyedropper-swatch" style={{ background: toHex(rgb.r, rgb.g, rgb.b) }} />
                <span className="mono">{formatColor(rgb.r, rgb.g, rgb.b, format)}</span>
              </>
            )}
          </div>
          {kept.length > 0 && (
            <div className="eyedropper-kept">
              {kept.map((hex) => (
                <span key={hex} style={{ background: hex }} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
