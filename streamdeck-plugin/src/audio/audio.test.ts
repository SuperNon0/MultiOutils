import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { AudioSnapshot, AudioTrack } from '../../../packages/shared/src/audio';
import { AUDIO_PROFILE, audioSlots, type Page } from './layout';
import { buildAudioProfile } from './profile';
import { AUDIO_DARK, designMarkup, renderAudioSlot } from './render';
import manifest from '../../com.supernon0.multioutils.sdPlugin/manifest.json';

const track = (i: number): AudioTrack => ({
  id: 'app' + i, name: 'App ' + i, peak: 0.5, volume: i * 10, active: true,
  muted: false, outputs: [], group: null, pinned: false, locked: false, assigned: null, pending: false
});

const snapshot = (): AudioSnapshot => ({
  revision: 1, routes: [], canRoute: true, silence: 8, icons: 0, status: 'ready', banks: [], groups: [], inputs: [], outputs: [], master: null,
  microphone: null, preferredMicrophone: null, playing: null, playbackError: false,
  tracks: [1, 2, 3, 4, 5].map(track)
});

describe('Son sur un Stream Deck de 15 touches', () => {
  it('paginates four tracks, keeps muted tracks, and clamps the last page', () => {
    const state = snapshot();
    const page: Page = { mode: 'mix', number: 0, step: 5 };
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
    // une appli silencieuse reste à sa place
    state.tracks[4].active = false;
    expect(audioSlots(state, page)[1].title).toBe('App 5');
    // une appli qui ne joue que dans un micro virtuel n'est pas au mixeur
    state.tracks[4].heard = false;
    expect(audioSlots(state, page)[1].title).toBe('App 1');
    expect(page.number).toBe(0);
  });

  it('lists every heard app, pinned first, then by name, Windows sounds last', () => {
    const state = snapshot();
    state.tracks = [
      { ...track(1), id: 'system', name: 'Windows', active: false },
      { ...track(2), name: 'Spotify', active: false },
      { ...track(3), name: 'Voicemod', heard: false },
      { ...track(4), name: 'discord', pinned: true },
      { ...track(5), name: 'Chrome' }
    ];
    const slots = audioSlots(state, { mode: 'mix', number: 0, step: 5 });
    expect([1, 2, 3, 4].map((i) => slots[i].title)).toEqual(['discord', 'Chrome', 'Spotify', 'Windows']);
    expect(slots[5].nav).toBeUndefined();
  });

  it('preserves the bank order and reserves the last key for Stop on each page', () => {
    const state = snapshot();
    state.banks = [{
      id: 'bank', name: 'Studio',
      clips: Array.from({ length: 12 }, (_, i) => ({ id: String(i), name: 'Clip ' + i, volume: 100 }))
    }];
    const page: Page = { mode: 'soundboards', bank: 'bank', number: 0, step: 5 };
    const first = audioSlots(state, page);
    expect(first[13].command).toEqual({ action: 'play', target: '10' });
    expect(first[14].command).toEqual({ action: 'stop' });
    page.number = 1;
    const next = audioSlots(state, page);
    expect(next[1].command).toEqual({ action: 'play', target: '11' });
    expect(next[14].command).toEqual({ action: 'stop' });
    expect(next[10].nav).toBe('previous');
  });

  it('offers Output 1, Output 2 and All tracks after a long press', () => {
    const state = snapshot();
    state.outputs = [{ id: 'a', name: 'Casque', volume: 50, muted: false }];
    state.routes = [
      { name: 'Casque principal', device: 'a', connected: true },
      { name: 'Casque USB', device: 'b', connected: false }
    ];
    const page: Page = { mode: 'mix', number: 0, step: 5, routing: state.tracks[0] };
    let slots = audioSlots(state, page);
    expect(slots[0]).toMatchObject({ title: 'Annuler', backTo: 'mix' });
    expect(slots[1]).toMatchObject({ title: 'Casque principal', command: { action: 'route', target: 'app1', route: 0 }, closeRouting: true });
    expect(slots[2]).toMatchObject({ disabled: true });
    expect(slots[2].command).toBeUndefined();
    expect(slots[14]).toMatchObject({ toggleAll: true });
    page.routeAll = true;
    slots = audioSlots(state, page);
    expect(slots[1].command).toEqual({ action: 'route', target: 'visible', route: 0 });
    state.canRoute = false;
    expect(audioSlots(state, page)[1].command).toEqual({ action: 'windows-mixer' });
  });

  it('draws a navigation icon from the workshop on the whole key', () => {
    const decode = (data: string): string => decodeURIComponent(data.split(',')[1]);
    const key = decode(renderAudioSlot({ title: 'Retour', nav: 'back' }, AUDIO_DARK, undefined, '<circle r="9"/>'));
    expect(key).toContain('<circle r="9"/>');
    expect(key).not.toContain('Retour');
    expect(decode(renderAudioSlot({ title: 'Retour', nav: 'back' }, AUDIO_DARK))).toContain('↩');
  });

  it('offers one Stream Deck action per sound page', () => {
    const visible = manifest.Actions.filter((a) => a.UUID.includes('.audio-') && !('VisibleInActionsList' in a && a.VisibleInActionsList === false));
    expect(visible.map((a) => a.Name)).toEqual(['Son : mixeur', 'Son : soundboards', 'Son : volume général']);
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

  it('place une icône de l’atelier sur une touche de son', () => {
    const decode = (data: string): string => decodeURIComponent(data.split(',')[1]);
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144"><rect width="144" height="144" fill="#141b28"/></svg>';
    const markup = designMarkup('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
    expect(markup).toBe('<rect width="144" height="144" fill="#141b28"/>');
    const key = decode(renderAudioSlot({ title: 'Trompette', icon: '▶' }, AUDIO_DARK, undefined, markup));
    expect(key).toContain('translate(40 10)');
    expect(key).not.toContain('▶');
    const big = svg.replace(/144/g, '288');
    expect(designMarkup('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(big))).toContain('scale(0.5)');
    expect(designMarkup('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<rect', '<script>x</script><rect')))).toBeNull();
    expect(designMarkup('data:image/png;base64,AAAA')).toBeNull();
  });
});
