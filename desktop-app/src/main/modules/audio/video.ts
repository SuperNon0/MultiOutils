import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { Readable } from 'node:stream';
import { access, copyFile, mkdir, mkdtemp, readdir, rename, rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { VideoProgress, VideoSound } from '../../../common/audio';

/**
 * Son d'une vidéo (lien YouTube et autres sites, ou fichier du PC) :
 * yt-dlp récupère la vidéo, FFmpeg en tire un MP3 puis découpe le passage
 * choisi. Les deux outils (libres) sont téléchargés depuis leurs pages
 * officielles au premier usage, dans le dossier de MultiOutils.
 */

export const YTDLP_URL = 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe';
/** Deno : moteur JavaScript que yt-dlp demande désormais pour YouTube. */
export const DENO_URL = 'https://github.com/denoland/deno/releases/latest/download/deno-x86_64-pc-windows-msvc.zip';
export const FFMPEG_URL = 'https://github.com/yt-dlp/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-win64-gpl.zip';
/** Nombre de barres de la forme d'onde. */
export const PEAKS = 4000;
/** Une vidéo de plus de 3 h n'est pas une source de sons pour une soundboard. */
export const MAX_SECONDS = 3 * 3600;
export const VIDEO_EXTENSIONS = ['mp4', 'mkv', 'webm', 'mov', 'avi', 'flv', 'wmv', 'm4v', 'mp3', 'm4a', 'wav', 'ogg', 'opus', 'flac', 'aac'];

type Fetcher = (url: string) => Promise<Response>;
type Report = (progress: VideoProgress) => void;

/** Lien web acceptable (http/https, pas d'option déguisée). */
export function videoLink(raw: string): string | null {
  const text = raw.trim();
  if (!text || text.length > 2000 || /\s/.test(text)) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : 'https://' + text);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (!url.hostname.includes('.')) return null;
    return url.href;
  } catch {
    return null;
  }
}

/** Pourcentage dans une ligne de progression de yt-dlp (« [download]  42.3% … »). */
export function readPercent(line: string): number | null {
  const match = /(\d{1,3}(?:\.\d+)?)%/.exec(line);
  if (!match) return null;
  const value = Number(match[1]);
  return value >= 0 && value <= 100 ? value : null;
}

/** Durée dans la sortie de FFmpeg (« Duration: 00:03:12.45 »). */
export function readDuration(text: string): number | null {
  const match = /Duration:\s*(\d+):(\d{2}):(\d{2}(?:\.\d+)?)/.exec(text);
  return match ? Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) : null;
}

/** Pics de la forme d'onde (0 à 1) à partir d'échantillons 16 bits mono. */
export function peaksOf(samples: Int16Array, count = PEAKS): number[] {
  const peaks = new Array<number>(count).fill(0);
  if (!samples.length) return peaks;
  const size = samples.length / count;
  for (let index = 0; index < count; index++) {
    let max = 0;
    const end = Math.min(samples.length, Math.floor((index + 1) * size));
    for (let at = Math.floor(index * size); at < end; at++) {
      const value = Math.abs(samples[at]);
      if (value > max) max = value;
    }
    peaks[index] = max / 32768;
  }
  const top = Math.max(...peaks, 0.01);
  return peaks.map((value) => Math.round((value / top) * 1000) / 1000);
}

/** Début/fin d'un passage, ramenés dans la durée (au moins 0,1 s). */
export function clampRange(start: number, end: number, duration: number): { start: number; end: number } | null {
  if (![start, end, duration].every(Number.isFinite)) return null;
  const from = Math.max(0, Math.min(start, duration));
  const to = Math.max(0, Math.min(end, duration));
  return to - from >= 0.1 ? { start: Math.round(from * 1000) / 1000, end: Math.round(to * 1000) / 1000 } : null;
}

/** Nom de fichier Windows sûr. */
export function safeFileName(name: string, fallback = 'son'): string {
  return name.replace(/[<>:"/\\|?*\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').replace(/[. ]+$/, '').trim().slice(0, 100) || fallback;
}

/** Fichier MP3 servi par morceaux (requêtes Range), pour pouvoir avancer dans la lecture. */
export async function serveRange(file: string, range: string | null): Promise<Response> {
  const { size } = await stat(file);
  const headers: Record<string, string> = { 'Content-Type': 'audio/mpeg', 'Accept-Ranges': 'bytes' };
  const match = range ? /^bytes=(\d*)-(\d*)$/.exec(range.trim()) : null;
  if (!match || (!match[1] && !match[2])) {
    return new Response(Readable.toWeb(createReadStream(file)) as ReadableStream, { headers: { ...headers, 'Content-Length': String(size) } });
  }
  let start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  let end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  if (start >= size || start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  start = Math.max(0, start); end = Math.max(start, end);
  return new Response(Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream, {
    status: 206,
    headers: { ...headers, 'Content-Length': String(end - start + 1), 'Content-Range': `bytes ${start}-${end}/${size}` }
  });
}

interface Run { code: number | null; out: string; err: string }

function run(file: string, args: string[], onLine?: (line: string) => void, binary = false): Promise<Run & { data?: Buffer }> {
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, { windowsHide: true });
    let out = '';
    let err = '';
    const chunks: Buffer[] = [];
    const lines = (chunk: Buffer, keep: (text: string) => void): void => {
      const text = chunk.toString();
      keep(text);
      if (onLine) for (const line of text.split(/[\r\n]+/)) if (line.trim()) onLine(line);
    };
    child.stdout.on('data', (chunk: Buffer) => {
      if (binary) chunks.push(chunk);
      else lines(chunk, (text) => { out += text; });
    });
    child.stderr.on('data', (chunk: Buffer) => lines(chunk, (text) => { err = (err + text).slice(-20_000); }));
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, out, err, data: binary ? Buffer.concat(chunks) : undefined }));
  });
}

const exists = (file: string): Promise<boolean> => access(file).then(() => true, () => false);

export class VideoSounds {
  private tools: Promise<void> | null = null;
  /** Sons récupérés en attente de découpe : id → fichier MP3. */
  private readonly files = new Map<string, { file: string; title: string; source: string | null; duration: number }>();

  constructor(private readonly directory: string, private readonly fetcher: Fetcher) {}

  private get bin(): string { return path.join(this.directory, 'outils'); }
  get ytdlp(): string { return path.join(this.bin, 'yt-dlp.exe'); }
  get ffmpeg(): string { return path.join(this.bin, 'ffmpeg.exe'); }
  private get work(): string { return path.join(this.directory, 'en-cours'); }

  /** Fichier MP3 d'un son récupéré (écoute dans l'éditeur). */
  filePath(id: string): string | undefined {
    return /^[0-9a-f-]{36}$/i.test(id) ? this.files.get(id)?.file : undefined;
  }

  private async download(url: string, target: string, report?: Report): Promise<void> {
    const response = await this.fetcher(url);
    if (!response.ok || !response.body) throw new Error('video-tools');
    const total = Number(response.headers.get('content-length') ?? 0);
    const part = target + '.part';
    const output = createWriteStream(part);
    const reader = response.body.getReader();
    let received = 0;
    let shown = -1;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        received += value.length;
        if (!output.write(value)) await new Promise<void>((resolve) => output.once('drain', () => resolve()));
        const percent = total ? Math.floor((received / total) * 100) : null;
        if (report && percent !== null && percent !== shown) { shown = percent; report({ step: 'tools', percent }); }
      }
      await new Promise<void>((resolve, reject) => output.end((error?: Error | null) => error ? reject(error) : resolve()));
    } catch (error) {
      output.destroy();
      await rm(part, { force: true }).catch(() => undefined);
      throw error;
    }
    await rename(part, target);
  }

  /** Déplace un fichier, même vers un autre disque. */
  private async move(from: string, to: string): Promise<void> {
    await rename(from, to).catch(async () => {
      await copyFile(from, to);
      await rm(from, { force: true });
    });
  }

  /** Décompresse un .zip (tar.exe est inclus dans Windows 10 et 11) et renvoie le dossier. */
  private async unzip(url: string, report: Report): Promise<{ folder: string; done(): Promise<void> }> {
    const folder = await mkdtemp(path.join(os.tmpdir(), 'multioutils-outil-'));
    const done = (): Promise<void> => rm(folder, { recursive: true, force: true }).catch(() => undefined);
    try {
      const zip = path.join(folder, 'outil.zip');
      await this.download(url, zip, report);
      const unzip = await run('tar.exe', ['-xf', zip, '-C', folder]);
      if (unzip.code !== 0) throw new Error('video-tools');
      return { folder, done };
    } catch (error) {
      await done();
      throw error;
    }
  }

  get deno(): string { return path.join(this.bin, 'deno.exe'); }

  /** yt-dlp et FFmpeg présents (téléchargés une fois, ~100 Mo pour FFmpeg). */
  ensureTools(report: Report): Promise<void> {
    if (process.platform !== 'win32') return Promise.reject(new Error('audio-unsupported'));
    this.tools ??= (async () => {
      await mkdir(this.bin, { recursive: true });
      if (!(await exists(this.ytdlp))) {
        report({ step: 'tools', percent: null });
        await this.download(YTDLP_URL, this.ytdlp, report);
      }
      if (!(await exists(this.ffmpeg))) {
        report({ step: 'tools', percent: null });
        const zip = await this.unzip(FFMPEG_URL, report);
        try {
          const inner = (await readdir(zip.folder, { withFileTypes: true })).find((item) => item.isDirectory());
          if (!inner) throw new Error('video-tools');
          for (const name of ['ffmpeg.exe', 'ffprobe.exe']) {
            await this.move(path.join(zip.folder, inner.name, 'bin', name), path.join(this.bin, name));
          }
        } finally {
          await zip.done();
        }
      }
      if (!(await exists(this.deno))) {
        // Facultatif : sans Deno, yt-dlp marche encore pour la plupart des sites.
        report({ step: 'tools', percent: null });
        try {
          const zip = await this.unzip(DENO_URL, report);
          try { await this.move(path.join(zip.folder, 'deno.exe'), this.deno); } finally { await zip.done(); }
        } catch (error) {
          console.warn('[audio] Deno', error);
        }
      }
    })().catch((error) => {
      this.tools = null;
      throw error;
    });
    return this.tools;
  }

  /** Moteur JavaScript pour YouTube, s'il a pu être installé. */
  private async runtime(): Promise<string[]> {
    return await exists(this.deno) ? ['--js-runtimes', 'deno:' + this.deno] : [];
  }

  /** Met yt-dlp à jour (YouTube change souvent, une vieille version finit par échouer). */
  async updateTool(): Promise<boolean> {
    if (!(await exists(this.ytdlp))) return false;
    const result = await run(this.ytdlp, ['-U']);
    return result.code === 0;
  }

  /** Son d'un lien : MP3 prêt à découper. */
  async fromLink(link: string, report: Report): Promise<VideoSound> {
    const url = videoLink(link);
    if (!url) throw new Error('video-link');
    await this.ensureTools(report);
    await mkdir(this.work, { recursive: true });
    const id = randomUUID();
    const attempt = async (): Promise<Run> => run(this.ytdlp, [
      '--no-playlist', '--no-warnings', '--newline', '--progress', '--no-simulate',
      '-f', 'bestaudio/best', '-x', '--audio-format', 'mp3', '--audio-quality', '0',
      // Pas de direct ; durée inconnue acceptée (contrôlée après coup).
      '--match-filter', `!is_live & duration <=? ${MAX_SECONDS}`,
      '--ffmpeg-location', this.bin,
      ...(await this.runtime()),
      '-o', path.join(this.work, id + '.%(ext)s'),
      '--print', 'after_move:%(title)s',
      '--', url
    ], (line) => {
      if (line.includes('[ExtractAudio]')) report({ step: 'convert', percent: null });
      else if (line.startsWith('[download]')) {
        const percent = readPercent(line);
        if (percent !== null) report({ step: 'download', percent });
      }
    });
    report({ step: 'download', percent: 0 });
    let result = await attempt();
    const file = path.join(this.work, id + '.mp3');
    if (!(await exists(file))) {
      // yt-dlp trop ancien pour le site : mise à jour puis nouvel essai.
      if (result.code !== 0 && await this.updateTool()) result = await attempt();
      if (!(await exists(file))) throw new Error(/does not pass filter/i.test(result.err + result.out) ? 'video-long' : 'video-download');
    }
    const title = result.out.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).pop() ?? 'Son';
    return this.describe(id, file, title, url);
  }

  /** Son d'un fichier vidéo ou audio du PC. */
  async fromFile(source: string, report: Report): Promise<VideoSound> {
    const extension = path.extname(source).slice(1).toLowerCase();
    if (!VIDEO_EXTENSIONS.includes(extension)) throw new Error('audio-format');
    const info = await stat(source);
    if (!info.isFile() || info.size > 4 * 1024 ** 3) throw new Error('audio-size');
    await this.ensureTools(report);
    await mkdir(this.work, { recursive: true });
    report({ step: 'convert', percent: null });
    const id = randomUUID();
    const file = path.join(this.work, id + '.mp3');
    const result = await run(this.ffmpeg, ['-hide_banner', '-nostdin', '-y', '-i', source, '-vn', '-c:a', 'libmp3lame', '-q:a', '2', file]);
    if (result.code !== 0 || !(await exists(file))) throw new Error('audio-format');
    return this.describe(id, file, path.parse(source).name, null);
  }

  private async describe(id: string, file: string, title: string, source: string | null): Promise<VideoSound> {
    const probe = await run(this.ffmpeg, ['-hide_banner', '-nostdin', '-i', file, '-ac', '1', '-ar', '2000', '-f', 's16le', '-'], undefined, true);
    const duration = readDuration(probe.err);
    if (!duration) throw new Error('audio-format');
    if (duration > MAX_SECONDS) {
      await rm(file, { force: true });
      throw new Error('video-long');
    }
    const data = probe.data ?? Buffer.alloc(0);
    const samples = new Int16Array(data.buffer, data.byteOffset, Math.floor(data.length / 2));
    this.files.set(id, { file, title, source, duration });
    return { id, title: title.slice(0, 120), duration, peaks: peaksOf(samples), source };
  }

  /** Découpe le passage choisi en MP3 (fichier temporaire à supprimer après usage). */
  async cut(id: string, start: number, end: number, fade: boolean): Promise<string> {
    const item = this.files.get(id);
    if (!item) throw new Error('video-gone');
    const target = path.join(this.work, randomUUID() + '.mp3');
    const length = end - start;
    const filters = fade && length > 0.4
      ? ['-af', `afade=t=in:st=0:d=0.03,afade=t=out:st=${Math.max(0, length - 0.08).toFixed(3)}:d=0.08`] : [];
    const result = await run(this.ffmpeg, [
      '-hide_banner', '-nostdin', '-y', '-ss', start.toFixed(3), '-i', item.file, '-t', length.toFixed(3),
      ...filters, '-c:a', 'libmp3lame', '-q:a', '2', target
    ]);
    if (result.code !== 0 || !(await exists(target))) throw new Error('audio-format');
    return target;
  }

  /** Vidéo complète en MP4 (lien seulement). */
  async videoFile(id: string, target: string, report: Report): Promise<void> {
    const item = this.files.get(id);
    if (!item?.source) throw new Error('video-gone');
    await this.ensureTools(report);
    const folder = await mkdtemp(path.join(os.tmpdir(), 'multioutils-video-'));
    try {
      report({ step: 'download', percent: 0 });
      const result = await run(this.ytdlp, [
        '--no-playlist', '--no-warnings', '--newline', '--progress',
        '-f', 'bv*[ext=mp4]+ba[ext=m4a]/b[ext=mp4]/bv*+ba/b', '--merge-output-format', 'mp4',
        '--ffmpeg-location', this.bin, ...(await this.runtime()), '-o', path.join(folder, 'video.%(ext)s'), '--', item.source
      ], (line) => {
        const percent = line.startsWith('[download]') ? readPercent(line) : null;
        if (percent !== null) report({ step: 'download', percent });
        if (line.includes('[Merger]')) report({ step: 'convert', percent: null });
      });
      const file = (await readdir(folder)).find((name) => name.startsWith('video.') && name.endsWith('.mp4'));
      if (result.code !== 0 || !file) throw new Error('video-download');
      await rm(target, { force: true });
      await rename(path.join(folder, file), target).catch(async () => {
        // Autre disque : copie par FFmpeg (sans réencodage).
        const copy = await run(this.ffmpeg, ['-hide_banner', '-nostdin', '-y', '-i', path.join(folder, file), '-c', 'copy', target]);
        if (copy.code !== 0) throw new Error('video-download');
      });
    } finally {
      await rm(folder, { recursive: true, force: true }).catch(() => undefined);
    }
  }

  title(id: string): string { return this.files.get(id)?.title ?? 'Son'; }
  duration(id: string): number { return this.files.get(id)?.duration ?? 0; }

  /** Oublie un son récupéré (fenêtre fermée). */
  async forget(id: string): Promise<void> {
    const item = this.files.get(id);
    this.files.delete(id);
    if (item) await rm(item.file, { force: true }).catch(() => undefined);
  }

  /** Au démarrage : restes d'une session précédente. */
  async clean(): Promise<void> {
    await rm(this.work, { recursive: true, force: true }).catch(() => undefined);
  }
}
