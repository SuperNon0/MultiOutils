import { clipboard, type NativeImage } from 'electron';
import type { MainHostContext } from '../../module-registry';
import { readText } from '../../ocr';

/** En dessous, le texte d'écran est trop petit pour être bien lu : on agrandit. */
const MIN_HEIGHT = 1200;
const MAX_ZOOM = 3;

/**
 * « Copier le texte d'une zone » : lit le texte de la zone tracée et le met dans
 * le presse-papiers. L'image n'est écrite nulle part.
 */
export async function copyText(ctx: MainHostContext, image: NativeImage): Promise<void> {
  const { t } = ctx.i18n;
  // Le premier usage télécharge le modèle de langue : on le dit si ça dure.
  const slow = setTimeout(() => ctx.notify(t('copyText.reading')), 2500);
  try {
    const { width, height } = image.getSize();
    const zoom = Math.min(MAX_ZOOM, Math.max(1, Math.round(MIN_HEIGHT / Math.max(height, 1))));
    const big = zoom > 1 && width * zoom <= 8000 ? image.resize({ width: width * zoom, quality: 'best' }) : image;
    const text = await readText(big.toPNG(), ctx.settings.get().ocrLang);
    if (!text) {
      ctx.notify(t('copyText.none'), t('copyText.none.sub'));
      return;
    }
    clipboard.writeText(text);
    const line = text.replace(/\s+/g, ' ');
    ctx.notify(t('copyText.done'), line.length > 90 ? `${line.slice(0, 90)}…` : line);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    ctx.notify(t('copyText.error', { msg }), undefined, { error: true });
  } finally {
    clearTimeout(slow);
  }
}
