import { afterEach, describe, expect, it } from 'vitest';
import type { Capture } from '@multioutils/shared';
import type { EditorDoc } from './model';
import { draftOf, dropDraft, keepDraft, lastDraft } from './drafts';

const capture = (id: string): Capture => ({ id }) as Capture;
const doc = (n: number): EditorDoc => ({ objects: Array(n).fill({}) }) as unknown as EditorDoc;

afterEach(() => ['a', 'b'].forEach(dropDraft));

describe('annotations non enregistrées', () => {
  it('garde celles de chaque capture et retrouve la dernière', () => {
    keepDraft(capture('a'), doc(1));
    keepDraft(capture('b'), doc(2));
    keepDraft(capture('a'), doc(3));
    expect(draftOf('a')?.objects).toHaveLength(3);
    expect(lastDraft()?.id).toBe('a');
    dropDraft('a');
    expect(draftOf('a')).toBeNull();
    expect(lastDraft()?.id).toBe('b');
  });
});
