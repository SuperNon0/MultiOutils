import type { Capture } from '@multioutils/shared';
import type { EditorDoc } from './model';

/**
 * Annotations pas encore enregistrées, gardées quand on passe à un autre outil
 * (l'éditeur est alors démonté). Elles reviennent en rouvrant Captures, ou en
 * modifiant de nouveau la même image. Mémoire seulement : rien sur le disque.
 */
const drafts = new Map<string, { capture: Capture; doc: EditorDoc }>();

export function keepDraft(capture: Capture, doc: EditorDoc): void {
  drafts.delete(capture.id); // la plus récente en dernier
  drafts.set(capture.id, { capture, doc });
}

export function dropDraft(id: string): void {
  drafts.delete(id);
}

export function draftOf(id: string): EditorDoc | null {
  return drafts.get(id)?.doc ?? null;
}

/** Capture en cours de modification quand on a quitté l'outil. */
export function lastDraft(): Capture | null {
  return [...drafts.values()].at(-1)?.capture ?? null;
}
