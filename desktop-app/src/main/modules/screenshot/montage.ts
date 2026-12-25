import { app, net, shell } from 'electron';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  safePieces,
  totalLength,
  type MontageExport,
  type MontageProgress,
  type MontageSource,
  type Piece,
  type Recording
} from '../../../common/montage';
import { ensureFfmpeg, readDuration, run, serveRange } from '../../ffmpeg';
import { montageArgs, readSize } from './montage-args';

const KINDS = /\.(mp4|webm|gif)$/i;
interface Opened extends MontageSource {
  /** Copie de travail : durée connue et lecture fluide (l'original ne bouge pas). */
  file: string;
}

/** Temps déjà écrit, dans la progression de FFmpeg (« time=00:00:03.20 »). */
function readTime(line: string): number | null {
  const match = /time=(\d+):(\d{2}):(\d{2}(?:\.\d+)?)/.exec(line);
  return match ? Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) : null;
}

/** Liste des enregistrements et montage (couper, enlever, déplacer, assembler). */
export class Montage {
  private readonly opened = new Map<string, Opened>();
  /** Change à chaque fermeture : une ouverture pas encore finie ne laisse pas sa copie. */
  private round = 0;
  /** Montages en train de s'écrire : leurs copies de travail attendent la fin. */
  private exporting = 0;
  private readonly late: string[] = [];
  private readonly work = path.join(app.getPath('temp'), 'multioutils-montage');

  constructor(
    private readonly folder: () => string,
    private readonly report: (progress: MontageProgress) => void
  ) {
    // Restes d'une session précédente.
    fs.rm(this.work, { recursive: true, force: true }, () => undefined);
  }

  list(): Recording[] {
    let names: string[] = [];
    try {
      names = fs.readdirSync(this.folder());
    } catch {
      return []; // aucun enregistrement encore
    }
    return names
      .filter((name) => KINDS.test(name))
      .flatMap((name) => {
        try {
          const info = fs.statSync(path.join(this.folder(), name));
          return [{ name, gif: /\.gif$/i.test(name), sizeBytes: info.size, at: info.mtimeMs }];
        } catch {
          return [];
        }
      })
      .sort((a, b) => b.at - a.at);
  }

  /** Fichier d'un enregistrement, seulement dans son dossier. */
  file(name: string): string | null {
    if (path.basename(name) !== name || !KINDS.test(name)) return null;
    const file = path.join(this.folder(), name);
    return fs.existsSync(file) ? file : null;
  }

  /** Lecture dans la fenêtre : mo-media://recording/<nom> ou mo-media://montage/<id>. */
  async serve(host: string, id: string, range: string | null): Promise<Response> {
    const file = host === 'montage' ? this.opened.get(id)?.file : this.file(id);
    if (!file) return new Response(null, { status: 404 });
    const type = { '.gif': 'image/gif', '.webm': 'video/webm' }[path.extname(file).toLowerCase()] ?? 'video/mp4';
    return serveRange(file, range, type).catch(() => new Response(null, { status: 404 }));
  }

  private ffmpeg(): Promise<string> {
    return ensureFfmpeg(path.join(app.getPath('userData'), 'audio-video', 'outils'), (url) => net.fetch(url), (percent) =>
      this.report({ step: 'tools', percent })
    );
  }

  /** Prépare un enregistrement : sa durée n'est pas écrite dans le fichier d'origine. */
  async open(name: string): Promise<MontageSource> {
    const original = this.file(name);
    if (!original) throw new Error('gone');
    const round = this.round;
    const ffmpeg = await this.ffmpeg();
    this.report({ step: 'prepare', percent: null });
    await fs.promises.mkdir(this.work, { recursive: true });
    const id = randomUUID();
    const gif = /\.gif$/i.test(name);
    const file = path.join(this.work, id + (gif ? '.mp4' : path.extname(name).toLowerCase()));
    const args = gif
      ? ['-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12']
      : ['-c', 'copy'];
    const made = await run(ffmpeg, ['-hide_banner', '-nostdin', '-y', '-fflags', '+genpts', '-i', original, ...args, file]);
    const probe = made.code === 0 ? await run(ffmpeg, ['-hide_banner', '-nostdin', '-i', file]) : made;
    const duration = readDuration(probe.err);
    const size = readSize(probe.err);
    if (made.code !== 0 || !duration || !size || round !== this.round) {
      await fs.promises.rm(file, { force: true });
      throw new Error(round === this.round ? 'unreadable' : 'closed');
    }
    const source: Opened = { id, name, duration, ...size, sound: /Audio:/.test(probe.err), file };
    this.opened.set(id, source);
    return { id, name, duration, ...size, sound: source.sound };
  }

  /** Assemble les morceaux dans un nouveau fichier du dossier « Enregistrements ». */
  async export(request: MontageExport): Promise<string> {
    const pieces = safePieces(request?.pieces, this.opened);
    if (pieces.length === 0) throw new Error('empty');
    const format = request.format === 'gif' ? 'gif' : 'video';
    // Tout est lu maintenant : le montage peut être fermé pendant la conversion.
    const sources = new Map(this.opened);
    this.exporting++;
    try {
      return await this.write(pieces, sources, format, request.sound !== false);
    } finally {
      this.exporting--;
      if (this.exporting === 0) for (const file of this.late.splice(0)) fs.rm(file, { force: true }, () => undefined);
    }
  }

  private async write(pieces: Piece[], sources: Map<string, Opened>, format: MontageExport['format'], sound: boolean): Promise<string> {
    const ffmpeg = await this.ffmpeg();
    this.report({ step: 'export', percent: 0 });
    const total = totalLength(pieces);
    const part = path.join(this.work, `${randomUUID()}.part`);
    const args = montageArgs(pieces, sources, { format, sound }, part);
    const result = await run(ffmpeg, args, (line) => {
      const time = readTime(line);
      if (time !== null) this.report({ step: 'export', percent: Math.min(99, Math.round((time / total) * 100)) });
    });
    try {
      if (result.code !== 0 || !fs.existsSync(part)) throw new Error('export');
      const base = path.parse(sources.get(pieces[0].source)!.name).name.replace(/ - montage( \d+)?$/, '');
      const ext = format === 'gif' ? '.gif' : '.mp4';
      let name = `${base} - montage${ext}`;
      for (let n = 2; fs.existsSync(path.join(this.folder(), name)); n++) name = `${base} - montage ${n}${ext}`;
      const target = path.join(this.folder(), name);
      await fs.promises.copyFile(part, target).catch(async (error: unknown) => {
        // disque plein : pas de fichier à moitié écrit dans la liste
        await fs.promises.rm(target, { force: true }).catch(() => undefined);
        throw error;
      });
      return name;
    } finally {
      await fs.promises.rm(part, { force: true });
    }
  }

  /** Montage fermé : les copies de travail ne servent plus. */
  close(): void {
    this.round++;
    for (const { file } of this.opened.values()) {
      if (this.exporting > 0) this.late.push(file);
      else fs.rm(file, { force: true }, () => undefined);
    }
    this.opened.clear();
  }

  async act(name: string, action: 'open' | 'reveal' | 'trash'): Promise<void> {
    const file = this.file(name);
    if (!file) return;
    if (action === 'open') await shell.openPath(file);
    else if (action === 'reveal') shell.showItemInFolder(file);
    else await shell.trashItem(file); // corbeille de Windows : récupérable
  }
}
