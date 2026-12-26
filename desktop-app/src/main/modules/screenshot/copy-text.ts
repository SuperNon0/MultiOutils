import { clipboard, type NativeImage } from 'electron';
import type { MainHostContext } from '../../module-registry';
import { readText } from '../../ocr';

/**
 * « Copier le texte d'une zone » : lit le texte de la zone tracée et le met dans
 * le presse-papiers. L'image n'est écrite nulle part.
 */
export async function copyText(ctx: MainHostContext, image: NativeImage, scale = 1): Promise<void> {
  const { t } = ctx.i18n;
  // Le premier usage télécharge le modèle de langue : on le dit si ça dure.
  const slow = setTimeout(() => ctx.notify(t('copyText.reading')), 2500);
  try {
    // l'image est agrandie et nettoyée avant la lecture (voir ocr-image.ts)
    const text = await readText(image, ctx.settings.get().ocrLang, scale);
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
