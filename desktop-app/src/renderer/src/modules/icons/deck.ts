/**
 * Vers le logiciel Stream Deck : le pack de toutes les icônes, et le glisser
 * d'une icône sur une touche.
 */
import type { DragEvent } from 'react';
import type { IconDesign, IconFolder } from '../../../../common/icons';
import { designSvg, ensureArts, refsOf, svgToPng } from './art';

/** Deux fois la taille d'une touche : net aussi sur les Stream Deck XL et +. */
const SIZE = 288;

const base64 = (dataUrl: string): string => dataUrl.slice(dataUrl.indexOf(',') + 1);
const pngOf = async (d: IconDesign, off = false): Promise<string> => base64(await svgToPng(designSvg(d, SIZE, off), SIZE));

/** Change dès qu'une icône ou un dossier change : le pack est alors à mettre à jour. */
export async function deckSignature(designs: IconDesign[], folders: IconFolder[]): Promise<string> {
  const text = JSON.stringify([
    designs.map((d) => [d.id, d.name, d.folder, d.updatedAt]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
    folders.map((f) => [f.id, f.name])
  ]);
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

type PackItem = { id: string; name: string; tags: string[]; png: string };

/** Toutes les icônes du pack : chacune, et sa version éteinte si elle en a une. */
export async function deckItems(designs: IconDesign[], folders: IconFolder[], offLabel: string): Promise<PackItem[]> {
  await ensureArts(designs.flatMap(refsOf));
  const items: PackItem[] = [];
  for (const d of designs) {
    const folder = folders.find((f) => f.id === d.folder)?.name;
    // Stream Deck cherche dans les mots-clés : le dossier et le nom du symbole
    const tags = [...(folder ? [folder] : []), ...(d.symbol?.lib === 'emoji' ? [] : (d.symbol?.name ?? '').split(/[-/.]/).filter((w) => w.length > 2))];
    for (const off of d.off ? [false, true] : [false]) {
      try {
        items.push({ id: off ? `${d.id}-off` : d.id, name: off ? `${d.name} (${offLabel})` : d.name, tags: off ? [...tags, offLabel] : tags, png: await pngOf(d, off) });
      } catch {
        // symbole introuvable ou image illisible : icône sautée
      }
    }
  }
  return items;
}

/** Image d'aperçu du pack : les premières icônes, côte à côte. */
export async function deckPreview(items: PackItem[]): Promise<string> {
  const c = document.createElement('canvas');
  c.width = 1920;
  c.height = 960;
  const g = c.getContext('2d');
  if (!g) return '';
  g.fillStyle = '#16181c';
  g.fillRect(0, 0, c.width, c.height);
  const shown = items.slice(0, 18);
  const cols = Math.min(6, shown.length);
  const rows = Math.ceil(shown.length / 6);
  const step = 290;
  const x0 = (c.width - cols * step + 50) / 2;
  const y0 = (c.height - rows * step + 50) / 2;
  for (const [i, it] of shown.entries()) {
    const img = new Image();
    img.src = `data:image/png;base64,${it.png}`;
    await img.decode();
    g.drawImage(img, x0 + (i % 6) * step, y0 + Math.floor(i / 6) * step, 240, 240);
  }
  return base64(c.toDataURL('image/png'));
}

/* ───────── glisser ───────── */

let ready: { key: string; files: Promise<Array<{ name: string; png: string }>> } | null = null;
let held = false;
/** Au-delà, les images ne se préparent qu'au vrai départ : un simple clic resterait bloqué. */
const EARLY_MAX = 12;
const release = (): void => {
  held = false;
};
window.addEventListener('pointerup', release, true);

const keyOf = (list: IconDesign[]): string => list.map((d) => `${d.id}@${d.updatedAt}`).join();

/** À poser sur l'élément d'une icône : on la glisse sur une touche, ou dans un dossier. */
export function dragIcon(list: () => IconDesign[], off: () => boolean = () => false): {
  draggable: true;
  onPointerDown(): void;
  onDragStart(e: DragEvent): void;
} {
  const prepare = (): NonNullable<typeof ready> => {
    const designs = list();
    const key = `${keyOf(designs)}${off() ? '-off' : ''}`;
    if (ready?.key === key && designs.length > 0) return ready;
    const files = ensureArts(designs.flatMap(refsOf)).then(() =>
      Promise.all(designs.map(async (d) => ({ name: d.name, png: await pngOf(d, off()) })))
    );
    files.catch(() => undefined);
    return (ready = { key, files });
  };
  return {
    draggable: true,
    // l'image se prépare dès l'appui : elle est prête quand la souris part
    onPointerDown: () => {
      held = true;
      ready = null;
      if (list().length <= EARLY_MAX) prepare();
    },
    onDragStart: (e) => {
      e.preventDefault();
      void prepare().files.then(
        // bouton déjà relâché : ne rien déposer au hasard sous la souris
        (files) => held && window.api.icons.startDrag(files),
        () => undefined
      );
    }
  };
}
