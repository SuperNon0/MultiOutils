import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { AudioSnapshot, AudioTrack } from '../../../packages/shared/src/audio';
import { AUDIO_PROFILE, audioSlots, type Page } from './layout';
import { buildAudioProfile } from './profile';
import { AUDIO_DARK, renderAudioSlot } from './render';
import manifest from '../../com.supernon0.multioutils.sdPlugin/manifest.json';

const track = (i: number): AudioTrack => ({
  id: 'app' + i, name: 'App ' + i, peak: 0.5, volume: i * 10, active: true,
  muted: false, outputs: [], pinned: false
});

const snapshot = (): AudioSnapshot => ({
  revision: 1, status: 'ready', outputs: [], master: null,
  tracks: [1, 2, 3, 4, 5].map(track)
});

describe('Son sur un Stream Deck de 15 touches', () => {
  it('paginates four tracks, keeps muted tracks, and clamps the last page', () => {
    const state = snapshot();
    const page: Page = { number: 0, step: 5 };
    const first = audioSlots(state, page);
    expect(first[0].nav).toBe('back');
    expect(first[5].nav).toBe('next');
    expect(first[10].nav).toBeUndefined();
    expect(first[1].title).toBe('App 1');
    expect(first[6]).toMatchObject({ gauge: 'upper', volume: 10, command: { action: 'step', value: 5 } });
    expect(first[11]).toMatchObject({ gauge: 'lower', volume: 10, command: { action: 'step', value: -5 } });
    page.number = 1;
    expect(audioSlots(state, page)[1].title).toBe('App 5');
    expect(audioSlots(state, page)[10].nav).toBe('previous');
    state.tracks[4].active = false;
    state.tracks[4].muted = true;
    expect(audioSlots(state, page)[1].title).toBe('App 5');
    state.tracks[4].muted = false;
    expect(audioSlots(state, page)[1].title).toBe('App 1');
    expect(page.number).toBe(0);
  });

  it('keeps pinned silent apps and gives the master volume its own column', () => {
    const state = snapshot();
    state.tracks.forEach((item) => { item.active = false; });
    state.tracks[2].pinned = true;
    state.outputs = [{ id: 'out', name: 'Casque', volume: 60, muted: false }];
    state.master = 'out';
    const slots = audioSlots(state, { number: 0, step: 10, masterColumn: true });
    expect(slots[1]).toMatchObject({ title: 'Volume général', command: { action: 'mute', target: 'master' } });
    expect(slots[6]).toMatchObject({ gauge: 'upper', volume: 60, command: { action: 'step', target: 'master', value: 10 } });
    expect(slots[2].title).toBe('App 3');
    expect(slots[3].title).toBeUndefined();
    expect(slots[5].nav).toBeUndefined();
  });

  it('shows that MultiOutils is closed instead of empty keys', () => {
    expect(audioSlots(null, { number: 0, step: 5 })[2].title).toBe('MultiOutils fermé');
  });

  it('draws the percentage on the upper key and escapes names', () => {
    const decode = (data: string): string => decodeURIComponent(data.split(',')[1]);
    expect(decode(renderAudioSlot({ gauge: 'upper', volume: 78 }, AUDIO_DARK))).toContain('78 %');
    expect(decode(renderAudioSlot({ gauge: 'lower', volume: 78 }, AUDIO_DARK))).not.toContain('78 %');
    expect(decode(renderAudioSlot({ title: '<clip&' }, AUDIO_DARK))).toContain('&lt;clip&amp;');
  });

  it('packages the same profile that is registered in the manifest', () => {
    expect(manifest.Profiles.some((profile) => profile.Name === AUDIO_PROFILE && profile.DeviceType === 0)).toBe(true);
    const bytes = readFileSync(new URL('../../com.supernon0.multioutils.sdPlugin/' + AUDIO_PROFILE + '.streamDeckProfile', import.meta.url));
    expect(Buffer.from(buildAudioProfile()).equals(bytes)).toBe(true);
  });
});
