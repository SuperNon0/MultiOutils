import type Database from 'better-sqlite3';

export interface TrackOptions { pinned?: boolean }

const KEY = 'audio.tracks';
const TRACK_ID = /^(system|(?:app|session):[a-f0-9]{32})$/;

/** Réglages mémorisés par application (pour l'instant : épinglée ou non). */
export class AudioTrackOptions {
  private data: Record<string, TrackOptions>;
  private readonly write: Database.Statement;

  constructor(db: Database.Database) {
    const saved = db.prepare('SELECT value FROM settings WHERE key = ?').get(KEY) as { value: string } | undefined;
    this.write = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
    let parsed: unknown = null;
    try { parsed = saved ? JSON.parse(saved.value) : null; } catch { parsed = null; }
    this.data = parsed && typeof parsed === 'object' ? parsed as Record<string, TrackOptions> : {};
  }

  get(id: string): TrackOptions {
    return this.data[id] ?? {};
  }

  setPinned(id: string, pinned: boolean): void {
    if (!TRACK_ID.test(id)) throw new Error('audio-track');
    const next = { ...this.data };
    if (pinned) next[id] = { ...next[id], pinned: true };
    else delete next[id];
    this.write.run(KEY, JSON.stringify(next));
    this.data = next;
  }
}
