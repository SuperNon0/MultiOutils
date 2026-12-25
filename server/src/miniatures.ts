/**
 * Miniatures de la galerie et des clips image : une copie légère (WebP, 640 px
 * au plus) faite à la première demande, puis gardée dans data/miniatures/.
 *
 * Le dossier n'est qu'un cache : il se refait tout seul, il n'est pas dans les
 * sauvegardes de l'agent (passerelle.json), et l'image d'origine n'est jamais
 * touchée. Sans `sharp` (installation impossible sur cette machine) ou pour une
 * image illisible, le site sert l'image d'origine, comme avant.
 */
import fs from 'node:fs';
import path from 'node:path';
import { miniaturesDir } from './env.ts';

const LARGEUR = 640;
const HAUTEUR = 640;
/** En dessous, l'image d'origine est déjà légère. */
const DEJA_LEGERE = 40 * 1024;
/** Images préparées en même temps (le conteneur est petit). */
const EN_MEME_TEMPS = 2;

/** La petite partie de `sharp` utilisée ici : le paquet est facultatif. */
interface Image {
  rotate(): Image;
  resize(o: { width: number; height: number; fit: 'inside'; withoutEnlargement: boolean }): Image;
  webp(o: { quality: number }): Image;
  toFile(chemin: string): Promise<unknown>;
}
interface Sharp {
  (chemin: string): Image;
  concurrency(n: number): number;
  cache(actif: boolean): unknown;
}

let sharp: Promise<Sharp | null> | null = null;

function chargerSharp(): Promise<Sharp | null> {
  // Nom dans une variable : TypeScript compile même si le paquet n'est pas là.
  const nom = 'sharp';
  sharp ??= import(nom)
    .then((m: { default: Sharp }) => {
      m.default.concurrency(1);
      m.default.cache(false);
      return m.default;
    })
    .catch(() => {
      console.error('Miniatures : le composant « sharp » manque, les images entières sont affichées.');
      return null;
    });
  return sharp;
}

let occupees = 0;
const attente: Array<() => void> = [];

async function chacunSonTour<T>(travail: () => Promise<T>): Promise<T> {
  if (occupees >= EN_MEME_TEMPS) await new Promise<void>((suite) => attente.push(suite));
  else occupees += 1;
  try {
    return await travail();
  } finally {
    const suivant = attente.shift();
    if (suivant) suivant();
    else occupees -= 1;
  }
}

const cheminDe = (id: string): string => path.join(miniaturesDir, `${id}.webp`);
const enCours = new Map<string, Promise<string>>();
/** Images que sharp n'a pas su lire : on ne réessaie pas à chaque visite. */
const illisibles = new Set<string>();

/** Chemin de la miniature d'une image, ou de l'image elle-même à défaut. */
export function miniature(id: string, original: string): Promise<string> {
  if (illisibles.has(id)) return Promise.resolve(original);
  let p = enCours.get(id);
  if (!p) {
    p = preparer(id, original).finally(() => enCours.delete(id));
    enCours.set(id, p);
  }
  return p;
}

async function preparer(id: string, original: string): Promise<string> {
  const chemin = cheminDe(id);
  if (fs.existsSync(chemin)) return chemin;
  const taille = (await fs.promises.stat(original).catch(() => null))?.size ?? 0;
  if (taille < DEJA_LEGERE) return original;
  const outil = await chargerSharp();
  if (!outil) return original;
  return chacunSonTour(async () => {
    const provisoire = `${chemin}.${process.pid}.tmp`;
    try {
      await outil(original)
        .rotate()
        .resize({ width: LARGEUR, height: HAUTEUR, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 78 })
        .toFile(provisoire);
      await fs.promises.rename(provisoire, chemin);
      return chemin;
    } catch {
      illisibles.add(id);
      await fs.promises.rm(provisoire, { force: true }).catch(() => undefined);
      return original;
    }
  });
}

/** Avec l'image, sa miniature disparaît aussi. */
export function oublierMiniature(id: string): void {
  illisibles.delete(id);
  try {
    fs.rmSync(cheminDe(id), { force: true });
  } catch {
    // le cache se refait : rien de grave
  }
}
