import { describe, expect, it } from 'vitest';
import { applicationId, guid, policyDeviceId } from './core-audio';
import { readAudioCommand, readAudioControl } from './control';
import { moveClip } from './library';
import { audioSignature, collectTracks } from './tracks';
import { AudioWatch } from './watch';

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

  it('merges the sessions of one application', () => {
    const base = { id: 'app:1', name: 'chrome', volume: 40, muted: true, peak: 0.1, output: 'a' };
    const [track] = collectTracks([base, { ...base, volume: 70, muted: false, peak: 0.5, output: 'b' }]);
    expect(track).toMatchObject({ volume: 70, muted: false, peak: 0.5, outputs: ['a', 'b'] });
  });

  it('ignores the instant level but not the playing state', () => {
    const track = {
      id: 'app:1', name: 'A', volume: 50, muted: false, peak: 0.2, active: true, outputs: [],
      group: null, pinned: false, locked: false, assigned: null, pending: false
    };
    const state = {
      status: 'ready' as const, tracks: [track], inputs: [], outputs: [], microphone: null,
      preferredMicrophone: null, master: null, groups: [], banks: [], playing: null, playbackError: false,
      routes: [], canRoute: true, silence: 8
    };
    expect(audioSignature({ ...state, tracks: [{ ...track, peak: 0.9 }] })).toBe(audioSignature(state));
    expect(audioSignature({ ...state, tracks: [{ ...track, active: false }] })).not.toBe(audioSignature(state));
    expect(audioSignature({ ...state, playing: 'clip' })).not.toBe(audioSignature(state));
  });

  it('answers waiting clients only when something changes', async () => {
    let volume = 10;
    const watch = new AudioWatch<{ revision: number; volume: number }>(
      async () => ({ volume }), (value) => String(value.volume), { interval: 5, linger: 50, maxWait: 1000 }
    );
    const first = await watch.wait(-1);
    let answered = false;
    const next = watch.wait(first.revision).then((value) => { answered = true; return value; });
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(answered).toBe(false);
    volume = 20;
    expect((await next).volume).toBe(20);
    watch.dispose();
  });

  it('reads output commands from the Deck and the app', () => {
    expect(readAudioControl({ action: 'route', target: 'visible', route: 1 })).toEqual({ action: 'route', target: 'visible', route: 1 });
    expect(readAudioControl({ action: 'route', target: 'visible', route: 2 })).toBeNull();
    expect(readAudioControl({ action: 'track-output', target: 'system', output: null })).toBeNull();
    expect(readAudioCommand({ action: 'track-output', target: 'system', output: null })).toEqual({ action: 'track-output', target: 'system', output: null });
    expect(readAudioCommand({ action: 'route-set', route: 0, name: 'Casque', device: 7 })).toBeNull();
    expect(readAudioCommand({ action: 'silence', value: 15 })).toEqual({ action: 'silence', value: 15 });
  });

  it('builds the device id expected by AudioPolicyConfig', () => {
    expect(policyDeviceId('{0.0.0.00000000}.{abc}'))
      .toBe('\\\\?\\SWD#MMDEVAPI#{0.0.0.00000000}.{abc}#{e6327cad-dcec-4949-ae8a-991e976a79d2}');
  });

  it('passes Microsoft GUIDs in the ABI byte order', () => {
    expect(guid('bcde0395-e52f-467c-8e3d-c4579291692e').toString('hex')).toBe('9503debc2fe57c468e3dc4579291692e');
  });

  it('keeps the same track identity across Squirrel updates', () => {
    expect(applicationId('C:\\Discord\\app-1.0.1\\Discord.exe'))
      .toBe(applicationId('C:\\Discord\\app-1.0.2\\Discord.exe'));
  });
});
