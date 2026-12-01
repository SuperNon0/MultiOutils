import type { AudioSnapshot } from '@multioutils/shared';
import type { NativeTrack } from './core-audio';

/** Réunit les sessions d'une même application (plusieurs onglets, plusieurs sorties…). */
export function collectTracks(sessions: NativeTrack[]): Array<NativeTrack & { outputs: string[] }> {
  const tracks = new Map<string, NativeTrack & { outputs: string[] }>();
  for (const session of sessions) {
    const entry = tracks.get(session.id);
    if (entry) {
      entry.peak = Math.max(entry.peak, session.peak);
      entry.volume = Math.max(entry.volume, session.volume);
      entry.muted &&= session.muted;
      if (!entry.outputs.includes(session.output)) entry.outputs.push(session.output);
    } else {
      tracks.set(session.id, { ...session, outputs: [session.output] });
    }
  }
  return [...tracks.values()];
}

/**
 * Empreinte de ce qui se voit à l'écran et sur le Deck. Le niveau instantané
 * (peak) en est exclu : il bouge en permanence, seul le passage actif/silencieux compte.
 */
export function audioSignature(state: Omit<AudioSnapshot, 'revision'>): string {
  return JSON.stringify([
    state.status, state.master, state.outputs,
    state.tracks.map(({ peak: _peak, ...track }) => track)
  ]);
}
