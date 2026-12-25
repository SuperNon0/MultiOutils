import type { MontageSource, Piece } from '../../../../common/montage';

/**
 * Montage en cours, gardé quand on passe à un autre outil (la vue est alors
 * démontée) : on le retrouve en rouvrant Captures. Mémoire seulement ; les
 * copies de travail, elles, restent ouvertes côté principal jusqu'à `dropMontage`.
 */
export interface MontageDraft {
  name: string;
  sources: MontageSource[];
  pieces: Piece[];
  /** États précédents (« Annuler ») : vide = rien à perdre. */
  past: Piece[][];
  selected: string | null;
  time: number;
  gif: boolean;
  sound: boolean;
}

let draft: MontageDraft | null = null;
/** Enregistrement du fichier en cours, même si on change d'outil entre-temps. */
let saving: { name: string; job: Promise<string> } | null = null;
const empty = (name: string): MontageDraft => ({
  name,
  sources: [],
  pieces: [],
  past: [],
  selected: null,
  time: 0,
  gif: /\.gif$/i.test(name),
  sound: true
});

/** Ouvre un montage : celui qu'on avait laissé, ou un nouveau. */
export function openMontage(name: string): MontageDraft {
  if (draft?.name !== name) draft = empty(name);
  return draft;
}

/** Garde l'état affiché (sans effet si ce montage vient d'être fermé). */
export function keepMontage(state: MontageDraft): void {
  if (draft?.name === state.name) draft = state;
}

export function currentMontage(): MontageDraft | null {
  return draft;
}

/** Montage terminé ou abandonné. */
export function dropMontage(): void {
  if (!draft) return;
  draft = null;
  window.api.montage.close();
}

/** Fabrique le fichier ; le montage se ferme tout seul une fois réussi. */
export function saveMontage(state: MontageDraft): Promise<string> {
  const { name, pieces, gif, sound } = state;
  const job = window.api.montage.export({ pieces, format: gif ? 'gif' : 'video', sound }).then((file) => {
    if (draft?.name === name) dropMontage();
    return file;
  });
  const mine = { name, job };
  saving = mine;
  const done = (): void => {
    if (saving === mine) saving = null;
  };
  job.then(done, done);
  return job;
}

export function savingMontage(name: string): Promise<string> | null {
  return saving?.name === name ? saving.job : null;
}
