import type Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';
import { copyFile, mkdir, stat, unlink } from 'node:fs/promises';
import path from 'node:path';
import { audioVolume, type AudioBank, type AudioClip, type AudioCommand, type AudioGroup } from '@multioutils/shared';

export const AUDIO_EXTENSIONS = ['wav', 'mp3', 'ogg', 'm4a', 'opus', 'flac'];
type Clip = AudioClip & { extension: string };
type Bank = Omit<AudioBank, 'clips' | 'output'> & { clips: Clip[]; output?: string | null };
export interface TrackOptions { group?: string | null; pinned?: boolean; locked?: boolean; output?: string | null }
export interface RouteOptions { name: string; device: string | null }

/** Identifiant d'une icône de l'atelier (même règle que le module Icônes). */
const DESIGN_ID = /^[a-z0-9_-]{3,60}$/i;

export const SILENCE_CHOICES = [3, 5, 8, 15, 30, 60];

interface Library {
  banks: Bank[];
  groups: AudioGroup[];
  tracks: Record<string, TrackOptions>;
  microphone: string | null;
  /** Ajoutés après le premier brouillon : absents des anciennes bibliothèques. */
  routes?: RouteOptions[];
  silence?: number;
  overlap?: boolean;
  call?: boolean;
}

const DEFAULT_ROUTES: RouteOptions[] = [{ name: 'Sortie 1', device: null }, { name: 'Sortie 2', device: null }];

const DEFAULT_GROUPS: AudioGroup[] = [
  { id: 'vocal', name: 'Vocal' }, { id: 'games', name: 'Jeux' }, { id: 'media', name: 'Médias' }
];
const LIBRARY_KEY = 'audio.library';

export function moveClip<T extends { id: string }>(clips: T[], id: string, before: string | null): T[] {
  const moving = clips.find((clip) => clip.id === id);
  if (!moving || id === before || (before !== null && !clips.some((clip) => clip.id === before))) return clips;
  const remaining = clips.filter((clip) => clip.id !== id);
  const index = before === null ? remaining.length : remaining.findIndex((clip) => clip.id === before);
  remaining.splice(index, 0, moving);
  return remaining;
}

function nameFor(raw: string, fallback: string): string {
  return raw.trim().slice(0, 60) || fallback;
}

export class AudioLibrary {
  private data: Library;
  private readonly write: Database.Statement;

  constructor(db: Database.Database, private readonly directory: string) {
    const saved = db.prepare('SELECT value FROM settings WHERE key = ?').get(LIBRARY_KEY) as { value: string } | undefined;
    this.write = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
    this.data = saved ? JSON.parse(saved.value) as Library : {
      banks: [], groups: DEFAULT_GROUPS, tracks: {}, microphone: null
    };
  }

  get microphone(): string | null { return this.data.microphone; }
  get routes(): RouteOptions[] { return this.data.routes ?? DEFAULT_ROUTES; }
  get silence(): number { return this.data.silence ?? 8; }
  get overlap(): boolean { return this.data.overlap ?? false; }
  get call(): boolean { return this.data.call ?? false; }
  bankOf(clip: string): AudioBank | undefined {
    return this.banks.find((bank) => bank.clips.some((item) => item.id === clip));
  }
  get groups(): AudioGroup[] { return this.data.groups; }

  get banks(): AudioBank[] {
    return this.data.banks.map((bank) => ({
      ...bank, output: bank.output ?? null, clips: bank.clips.map(({ id, name, volume, icon, design }) => ({ id, name, volume, icon, design }))
    }));
  }

  options(id: string): TrackOptions { return this.data.tracks[id] ?? {}; }
  clip(id: string): Clip | undefined { return this.data.banks.flatMap((bank) => bank.clips).find((clip) => clip.id === id); }

  clipPath(id: string): string | undefined {
    const clip = this.clip(id);
    return clip && /^[0-9a-f-]{36}$/i.test(clip.id) && AUDIO_EXTENSIONS.includes(clip.extension)
      ? path.join(this.directory, clip.id + '.' + clip.extension) : undefined;
  }

  private update(edit: (draft: Library) => void): void {
    const draft = structuredClone(this.data);
    edit(draft);
    this.write.run(LIBRARY_KEY, JSON.stringify(draft));
    this.data = draft;
  }

  edit(command: Exclude<AudioCommand, { action: 'play' | 'stop' | 'windows-mixer' | 'volume' | 'step' | 'mute' | 'route' | 'cable-install' | 'sound-settings' }>): void {
    const removed = command.action === 'clip-remove' ? this.clipPath(command.target) : undefined;
    this.update((draft) => {
      switch (command.action) {
        case 'microphone':
          draft.microphone = command.target;
          break;
        case 'overlap':
          draft.overlap = command.value;
          break;
        case 'call':
          draft.call = command.value;
          break;
        case 'bank-output': {
          const bank = draft.banks.find((item) => item.id === command.target);
          if (bank) bank.output = command.output;
          break;
        }
        case 'silence':
          if (SILENCE_CHOICES.includes(command.value)) draft.silence = command.value;
          break;
        case 'route-set': {
          const routes = draft.routes ??= structuredClone(DEFAULT_ROUTES);
          const route = routes[command.route];
          if (!route) return;
          if (typeof command.name === 'string') route.name = nameFor(command.name, route.name).slice(0, 30);
          if (command.device !== undefined) route.device = command.device;
          break;
        }
        case 'track-output':
          (draft.tracks[command.target] ??= {}).output = command.output;
          break;
        case 'group-add':
        case 'bank-add': {
          const name = nameFor(command.name, '');
          if (!name) return;
          const entry = { id: randomUUID(), name };
          if (command.action === 'group-add') draft.groups.push(entry);
          else draft.banks.push({ ...entry, clips: [] });
          break;
        }
        case 'group-rename': {
          const group = draft.groups.find((item) => item.id === command.target);
          if (group) group.name = nameFor(command.name, group.name);
          break;
        }
        case 'group-remove':
          // les pistes du groupe supprimé deviennent « sans groupe »
          draft.groups = draft.groups.filter((item) => item.id !== command.target);
          for (const options of Object.values(draft.tracks)) if (options.group === command.target) options.group = null;
          break;
        case 'bank-rename': {
          const bank = draft.banks.find((item) => item.id === command.target);
          if (bank) bank.name = nameFor(command.name, bank.name);
          break;
        }
        case 'pin':
        case 'lock':
        case 'track-group': {
          const options = draft.tracks[command.target] ??= {};
          if (command.action === 'pin') options.pinned = command.value;
          if (command.action === 'lock') options.locked = command.value;
          if (command.action === 'track-group') options.group = command.group;
          break;
        }
        case 'clip-move':
        case 'clip-remove':
        case 'clip-edit': {
          const bank = draft.banks.find((item) => item.clips.some((clip) => clip.id === command.target));
          if (!bank) return;
          if (command.action === 'clip-move') bank.clips = moveClip(bank.clips, command.target, command.before);
          if (command.action === 'clip-remove') bank.clips = bank.clips.filter((clip) => clip.id !== command.target);
          if (command.action === 'clip-edit') {
            const clip = bank.clips.find((item) => item.id === command.target)!;
            if (typeof command.name === 'string') clip.name = nameFor(command.name, clip.name);
            if (typeof command.value === 'number') clip.volume = audioVolume(command.value);
            if (typeof command.icon === 'string') clip.icon = nameFor(command.icon, '').slice(0, 16) || undefined;
            if (command.design === null) delete clip.design;
            else if (typeof command.design === 'string' && DESIGN_ID.test(command.design)) clip.design = command.design;
          }
          break;
        }
      }
    });
    if (removed) void unlink(removed).catch(() => undefined);
  }

  async import(bank: string, paths: string[]): Promise<void> {
    if (!this.data.banks.some((item) => item.id === bank)) return;
    await mkdir(this.directory, { recursive: true });
    const created: Array<{ clip: Clip; file: string }> = [];
    try {
      for (const source of paths) {
        const extension = path.extname(source).slice(1).toLowerCase();
        if (!AUDIO_EXTENSIONS.includes(extension)) throw new Error('audio-format');
        const info = await stat(source);
        if (!info.isFile() || info.size > 50 * 1024 * 1024) throw new Error('audio-size');
        const id = randomUUID();
        const file = path.join(this.directory, id + '.' + extension);
        await copyFile(source, file);
        created.push({ file, clip: { id, extension, name: nameFor(path.parse(source).name, 'Audio'), volume: 100 } });
      }
      this.update((draft) => {
        draft.banks.find((item) => item.id === bank)?.clips.push(...created.map((item) => item.clip));
      });
    } catch (error) {
      await Promise.allSettled(created.map(({ file }) => unlink(file)));
      throw error;
    }
  }
}
