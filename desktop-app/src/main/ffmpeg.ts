import { spawn } from 'node:child_process';
import { createReadStream, createWriteStream } from 'node:fs';
import { access, copyFile, mkdir, mkdtemp, readdir, rename, rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';

/**
 * FFmpeg (libre), partagé par les sons de vidéos et le montage des
 * enregistrements : téléchargé depuis sa page officielle au premier usage, dans
 * le dossier de MultiOutils, avec les petites fonctions qui servent autour.
 */

export const FFMPEG_URL = 'https://github.com/yt-dlp/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-win64-gpl.zip';

export type Fetcher = (url: string) => Promise<Response>;
/** Avancement d'un téléchargement, en pour cent (null : inconnu). */
export type ToolReport = (percent: number | null) => void;

/** Durée dans la sortie de FFmpeg (« Duration: 00:03:12.45 »). */
export function readDuration(text: string): number | null {
  const match = /Duration:\s*(\d+):(\d{2}):(\d{2}(?:\.\d+)?)/.exec(text);
  return match ? Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) : null;
}

/** Fichier son ou vidéo servi par morceaux (requêtes Range), pour pouvoir avancer dans la lecture. */
export async function serveRange(file: string, range: string | null, type = 'audio/mpeg'): Promise<Response> {
  const { size } = await stat(file);
  const headers: Record<string, string> = { 'Content-Type': type, 'Accept-Ranges': 'bytes' };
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

export interface Run { code: number | null; out: string; err: string }

export function run(file: string, args: string[], onLine?: (line: string) => void, binary = false): Promise<Run & { data?: Buffer }> {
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

export const exists = (file: string): Promise<boolean> => access(file).then(() => true, () => false);


export async function download(fetcher: Fetcher, url: string, target: string, report?: ToolReport): Promise<void> {
  const response = await fetcher(url);
  if (!response.ok || !response.body) throw new Error('video-tools');
  const total = Number(response.headers.get('content-length') ?? 0);
  const part = target + '.part';
  let received = 0;
  let shown = -1;
  const count = new Transform({
    transform(chunk: Buffer, _encoding, next) {
      received += chunk.length;
      const percent = total ? Math.floor((received / total) * 100) : null;
      if (report && percent !== null && percent !== shown) { shown = percent; report(percent); }
      next(null, chunk);
    }
  });
  try {
    // pipeline : disque plein ou réseau coupé donnent une erreur claire, jamais un plantage.
    await pipeline(Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0]), count, createWriteStream(part));
  } catch (error) {
    await rm(part, { force: true }).catch(() => undefined);
    throw error;
  }
  await rename(part, target);
}

/** Déplace un fichier, même vers un autre disque. */
export async function move(from: string, to: string): Promise<void> {
  await rename(from, to).catch(async () => {
    await copyFile(from, to);
    await rm(from, { force: true });
  });
}

/** Décompresse un .zip (tar.exe est inclus dans Windows 10 et 11) et renvoie le dossier. */
export async function unzip(fetcher: Fetcher, url: string, report: ToolReport): Promise<{ folder: string; done(): Promise<void> }> {
  const folder = await mkdtemp(path.join(os.tmpdir(), 'multioutils-outil-'));
  const done = (): Promise<void> => rm(folder, { recursive: true, force: true }).catch(() => undefined);
  try {
    const zip = path.join(folder, 'outil.zip');
    await download(fetcher, url, zip, report);
    const unzip = await run('tar.exe', ['-xf', zip, '-C', folder]);
    if (unzip.code !== 0) throw new Error('video-tools');
    return { folder, done };
  } catch (error) {
    await done();
    throw error;
  }
}

const installing = new Map<string, Promise<string>>();

/** Chemin de FFmpeg dans `bin`, téléchargé une fois s'il manque (environ 100 Mo). */
export function ensureFfmpeg(bin: string, fetcher: Fetcher, report: ToolReport): Promise<string> {
  // Ailleurs que sous Windows (essais) : celui du système.
  if (process.platform !== 'win32') return Promise.resolve('ffmpeg');
  const target = path.join(bin, 'ffmpeg.exe');
  let job = installing.get(bin);
  if (!job) {
    job = (async () => {
      if (await exists(target)) return target;
      await mkdir(bin, { recursive: true });
      report(null);
      const zip = await unzip(fetcher, FFMPEG_URL, report);
      try {
        const inner = (await readdir(zip.folder, { withFileTypes: true })).find((item) => item.isDirectory());
        if (!inner) throw new Error('video-tools');
        for (const name of ['ffprobe.exe', 'ffmpeg.exe']) {
          await move(path.join(zip.folder, inner.name, 'bin', name), path.join(bin, name));
        }
      } finally {
        await zip.done();
      }
      return target;
    })().finally(() => installing.delete(bin));
    installing.set(bin, job);
  }
  return job;
}
