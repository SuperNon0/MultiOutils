import { describe, expect, it } from 'vitest';
import { applicationId, guid } from './core-audio';
import { readAudioCommand, readAudioControl } from './control';
import { moveClip } from './library';

describe('Commandes audio', () => {
  it('rejects malformed values and keeps library edits out of the Deck endpoint', () => {
    expect(readAudioControl({ action: 'step', value: Infinity, target: 'master' })).toBeNull();
    expect(readAudioControl({ action: 'clip-remove', target: 'clip' })).toBeNull();
    expect(readAudioCommand({ action: 'lock', target: 'system', value: 'false' })).toBeNull();
    expect(readAudioControl({ action: 'step', value: -5, target: 'master' })).toEqual({
      action: 'step', value: -5, target: 'master'
    });
  });

  it('reorders clips before another clip or at the end without mutating the library input', () => {
    const clips = ['a', 'b', 'c'].map((id) => ({ id }));
    expect(moveClip(clips, 'a', null).map((clip) => clip.id)).toEqual(['b', 'c', 'a']);
    expect(moveClip(clips, 'c', 'a').map((clip) => clip.id)).toEqual(['c', 'a', 'b']);
    expect(moveClip(clips, 'a', 'other')).toBe(clips);
    expect(clips.map((clip) => clip.id)).toEqual(['a', 'b', 'c']);
  });

  it('passes Microsoft GUIDs in the ABI byte order', () => {
    expect(guid('bcde0395-e52f-467c-8e3d-c4579291692e').toString('hex')).toBe('9503debc2fe57c468e3dc4579291692e');
  });

  it('keeps the same track identity across Squirrel updates', () => {
    expect(applicationId('C:\\Discord\\app-1.0.1\\Discord.exe'))
      .toBe(applicationId('C:\\Discord\\app-1.0.2\\Discord.exe'));
  });
});
