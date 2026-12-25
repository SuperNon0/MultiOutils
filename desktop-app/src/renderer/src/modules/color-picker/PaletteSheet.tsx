import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { COLOR_NAME_MAX } from '../../../../common/colors';
import { extractPalette, PALETTE_SIDE } from '../../../../common/palette';
import { Aide, ui } from '../../encre/ui';
import { Feuille } from '../../host/Feuille';
import { Icon } from '../../host/Icon';
import { useI18n } from '../../i18n';
import { formatColor } from '../../lib/color';

/** Couleurs d'une image affichable, lues sur une petite copie. */
async function paletteOf(url: string): Promise<string[]> {
  const img = new Image();
  img.src = url;
  await img.decode();
  // un SVG sans taille a une largeur nulle
  const w = img.naturalWidth || PALETTE_SIDE;
  const h = img.naturalHeight || PALETTE_SIDE;
  const k = Math.min(1, PALETTE_SIDE / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * k));
  canvas.height = Math.max(1, Math.round(h * k));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return [];
  context.drawImage(img, 0, 0, canvas.width, canvas.height);
  return extractPalette(context.getImageData(0, 0, canvas.width, canvas.height).data);
}

/**
 * Feuille « Palette d'une image » : cinq à huit couleurs tirées d'une image ou
 * d'une capture, à copier ou à ranger dans « Mes couleurs ».
 */
export function PaletteSheet({ captureId, onClose }: { captureId?: string; onClose(): void }): ReactNode {
  const { t } = useI18n();
  const [image, setImage] = useState<{ name: string; url: string } | null>(null);
  const [colors, setColors] = useState<string[]>([]);
  const [format, setFormat] = useState<'hex' | 'rgb' | 'hsl'>('hex');
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const show = useCallback(
    async (name: string, url: string): Promise<void> => {
      try {
        setColors(await paletteOf(url));
        setImage({ name, url });
      } catch {
        ui.toastErr(t('colorpicker.paletteBad'));
      }
    },
    [t]
  );

  const fromFile = useCallback(
    (file: File | undefined | null): void => {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => void show(file.name, String(reader.result));
      reader.onerror = () => ui.toastErr(t('colorpicker.paletteBad'));
      reader.readAsDataURL(file);
    },
    [show, t]
  );

  const fromCapture = useCallback(
    async (id: string): Promise<void> => {
      const capture = await window.api.colorpicker.captureImage(id);
      if (capture) await show(capture.name, capture.dataUrl);
      else ui.toast(t('text.noCapture'));
    },
    [show, t]
  );

  useEffect(() => {
    void window.api.colorpicker.getFormat().then(setFormat);
    if (captureId) void fromCapture(captureId);
  }, [captureId, fromCapture]);

  // Ctrl + V : une image du presse-papiers
  useEffect(() => {
    const onPaste = (e: ClipboardEvent): void => {
      const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'));
      if (file) fromFile(file);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [fromFile]);

  const code = (hex: string): string => {
    const n = parseInt(hex.slice(1), 16);
    return formatColor((n >> 16) & 255, (n >> 8) & 255, n & 255, format);
  };

  const copy = async (list: string[]): Promise<void> => {
    await window.api.system.copyText(list.map(code).join('\n'));
    ui.toast(list.length > 1 ? t('colorpicker.folderCopied', { n: list.length }) : t('colorpicker.copied', { code: code(list[0]) }));
  };

  const save = async (): Promise<void> => {
    const base = (image?.name ?? '').replace(/\.[a-z0-9]{2,5}$/i, '').slice(0, COLOR_NAME_MAX);
    const name = await ui.demander(t('colorpicker.paletteSave'), { label: t('colorpicker.folderName'), valeur: base || t('colorpicker.palette'), ok: t('common.save') });
    if (name === null) return;
    const folder = await window.api.colorpicker.savePalette(name.trim() || base || t('colorpicker.palette'), colors);
    if (!folder) return;
    ui.toast(t('colorpicker.savedAs', { name: folder.name }));
    onClose();
  };

  return (
    <Feuille
      large
      titre={
        <>
          {t('colorpicker.palette')} <Aide titre={t('colorpicker.palette')} texte={t('colorpicker.paletteHelp')} />
        </>
      }
      onClose={onClose}
    >
      <div className="form">
        <div
          className={`cp-palette-img${over ? ' dessus' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setOver(false);
            fromFile(e.dataTransfer.files[0]);
          }}
        >
          {image ? <img src={image.url} alt={image.name} /> : <span className="muted">{t('colorpicker.paletteDrop')}</span>}
        </div>
        <div className="ligne">
          <button type="button" className="btn sm" onClick={() => input.current?.click()}>
            <Icon name="image" size={16} /> {t('colorpicker.paletteChoose')}
          </button>
          <button type="button" className="btn sm gh" onClick={() => void fromCapture('latest')}>
            <Icon name="camera" size={16} /> {t('colorpicker.paletteLatest')}
          </button>
          <input
            ref={input}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              fromFile(file);
            }}
          />
        </div>
        {image && colors.length === 0 && <p className="muted">{t('colorpicker.paletteNone')}</p>}
        {colors.length > 0 && (
          <>
            <div className="cp-palette-band">
              {colors.map((hex) => (
                <button key={hex} type="button" className="cp-swatch" title={t('colorpicker.copyTooltip')} onClick={() => void copy([hex])}>
                  <span className="cp-color" style={{ background: hex }} />
                  <span className="cp-code">{code(hex)}</span>
                </button>
              ))}
            </div>
            <div className="ligne">
              <button type="button" className="btn pri" onClick={() => void save()}>
                {t('colorpicker.paletteSave')}
              </button>
              <button type="button" className="btn gh" onClick={() => void copy(colors)}>
                <Icon name="copy" size={16} /> {t('colorpicker.paletteCopy')}
              </button>
            </div>
          </>
        )}
      </div>
    </Feuille>
  );
}
