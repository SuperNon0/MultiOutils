import { app, BrowserWindow, dialog, ipcMain, net } from 'electron';
import { copyFile, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { MainToolModule } from '../../module-registry';
import { readAudioCommand, readAudioControl } from './control';
import { AUDIO_EXTENSIONS, AudioLibrary } from './library';
import { Mixer } from './mixer';
import { AI_SYSTEM, MyInstants, readAiQueries, soundFileUrl } from './myinstants';
import type { AiTextRequest } from '../ai';
import type { VideoCut, VideoProgress, WebSearchResult, WebSound } from '../../../common/audio';
import { serveRange } from '../../ffmpeg';
import { clampRange, safeFileName, VIDEO_EXTENSIONS, VideoSounds } from './video';
import { SoundPlayer } from './sound-player';

function revisionOf(value: unknown): number {
  const number = Number(value ?? -1);
  return Number.isSafeInteger(number) ? number : -1;
}

export function createAudioMainModule(registerMedia: (handler: (id: string, request: Request) => Promise<Response>) => void): MainToolModule {
  let player: SoundPlayer | undefined;
  let mixer: Mixer | undefined;
  return {
    id: 'audio',
    activate(ctx) {
      const library = new AudioLibrary(ctx.db, path.join(app.getPath('userData'), 'audio-clips'));
      const sound = new SoundPlayer();
      const audio = new Mixer(library, sound);
      player = sound;
      mixer = audio;
      sound.register();
      ctx.events.on('icons:changed', () => audio.iconsChanged());
      const web = new MyInstants((url, init) => net.fetch(url, init));
      const video = new VideoSounds(path.join(app.getPath('userData'), 'audio-video'), (url) => net.fetch(url));
      void video.clean();
      registerMedia(async (id, request) => {
        if (id.startsWith('video:')) {
          // L'éditeur saute au début du passage : il faut répondre aux demandes de plage (Range).
          const file = video.filePath(id.slice(6));
          return file ? serveRange(file, request.headers.get('range')).catch(() => new Response(null, { status: 404 }))
            : new Response(null, { status: 404 });
        }
        if (id.startsWith('web:')) {
          // Écoute d'un résultat Myinstants avant de l'ajouter (seulement les fichiers du site).
          const remote = soundFileUrl(id.slice(4));
          return remote ? net.fetch(remote).catch(() => new Response(null, { status: 404 })) : new Response(null, { status: 404 });
        }
        const file = library.clipPath(id);
        if (!file) return new Response(null, { status: 404 });
        return net.fetch(pathToFileURL(file).href).catch(() => new Response(null, { status: 404 }));
      });
      ipcMain.handle('audio:levels', () => audio.levels());
      ipcMain.handle('audio:wait', (_event, since: unknown) => audio.wait(revisionOf(since)));
      ipcMain.handle('audio:execute', (_event, raw: unknown) => {
        const command = readAudioCommand(raw);
        if (!command) throw new Error('audio-command');
        return audio.execute(command);
      });
      ipcMain.handle('audio:import', async (event, bank: unknown) => {
        if (typeof bank !== 'string' || !library.banks.some((item) => item.id === bank)) throw new Error('audio-bank');
        const parent = BrowserWindow.fromWebContents(event.sender);
        if (!parent) return audio.refresh();
        const selected = await dialog.showOpenDialog(parent, {
          title: ctx.i18n.t('audio.import'),
          properties: ['openFile', 'multiSelections'],
          filters: [{ name: 'Audio', extensions: AUDIO_EXTENSIONS }]
        });
        if (!selected.canceled) await library.import(bank, selected.filePaths);
        return audio.refresh();
      });
      /** Reformulation de la demande par l'IA configurée dans MultiOutils (8 s au plus). */
      const suggest = (query: string): Promise<string[]> => new Promise<string>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('timeout')), 8000);
        const request: AiTextRequest = {
          operation: 'text', usage: 'chercher un son', system: AI_SYSTEM, prompt: query,
          resolve: (text) => { clearTimeout(timer); resolve(text); },
          reject: (error) => { clearTimeout(timer); reject(error); }
        };
        ctx.events.emit('ai:text', request);
      }).then(readAiQueries);
      ipcMain.handle('audio:web-search', async (_event, query: unknown, ai: unknown, page: unknown): Promise<WebSearchResult> => {
        if (typeof query !== 'string' || !query.trim() || query.length > 120) throw new Error('sound-query');
        const pageNumber = typeof page === 'number' && Number.isSafeInteger(page) && page >= 1 && page <= 20 ? page : 1;
        let suggestions: string[] = [];
        let aiFailed = false;
        if (ai === true) {
          try { suggestions = await suggest(query.trim()); } catch { aiFailed = true; }
        }
        const sounds = await web.search(query.trim(), suggestions, pageNumber);
        return { sounds, suggestions, aiFailed };
      });
      ipcMain.handle('audio:web-resolve', (_event, link: unknown): Promise<WebSound> => {
        if (typeof link !== 'string' || link.length > 500) throw new Error('sound-link');
        return web.resolve(link);
      });
      ipcMain.handle('audio:web-add', async (_event, bank: unknown, raw: unknown) => {
        if (typeof bank !== 'string' || !library.banks.some((item) => item.id === bank)) throw new Error('audio-bank');
        const sound = raw as Partial<WebSound> | null;
        if (!sound || typeof sound.title !== 'string') throw new Error('sound-link');
        const target = typeof sound.file === 'string' && soundFileUrl(sound.file)
          ? { title: sound.title, file: sound.file }
          : await web.resolve(typeof sound.page === 'string' ? sound.page : '');
        const file = target.file!;
        const data = await web.download(file);
        const folder = await mkdtemp(path.join(os.tmpdir(), 'multioutils-son-'));
        try {
          const extension = path.extname(new URL(file).pathname).toLowerCase() || '.mp3';
          const temporary = path.join(folder, 'son' + extension);
          await writeFile(temporary, data);
          await library.import(bank, [temporary], [sound.title || target.title]);
        } finally {
          await rm(folder, { recursive: true, force: true });
        }
        return audio.refresh();
      });
      /* ---------- Son d'une vidéo (yt-dlp + FFmpeg) ---------- */
      const progress = (sender: Electron.WebContents) => (value: VideoProgress): void => {
        if (!sender.isDestroyed()) sender.send('audio:video-progress', value);
      };
      const readCut = (raw: unknown): VideoCut => {
        const cut = raw as Partial<VideoCut> | null;
        if (!cut || typeof cut.id !== 'string' || !video.filePath(cut.id)) throw new Error('video-gone');
        const range = clampRange(Number(cut.start), Number(cut.end), video.duration(cut.id));
        if (!range) throw new Error('video-range');
        const name = typeof cut.name === 'string' && cut.name.trim() ? cut.name.trim().slice(0, 60) : video.title(cut.id);
        return { id: cut.id, start: range.start, end: range.end, name, fade: cut.fade === true };
      };
      ipcMain.handle('audio:video-link', (event, link: unknown) => {
        if (typeof link !== 'string') throw new Error('video-link');
        return video.fromLink(link, progress(event.sender));
      });
      ipcMain.handle('audio:video-file', async (event) => {
        const parent = BrowserWindow.fromWebContents(event.sender);
        if (!parent) return null;
        const selected = await dialog.showOpenDialog(parent, {
          title: ctx.i18n.t('audio.videoPick'),
          properties: ['openFile'],
          filters: [{ name: 'Vidéo / audio', extensions: VIDEO_EXTENSIONS }]
        });
        if (selected.canceled || !selected.filePaths[0]) return null;
        return video.fromFile(selected.filePaths[0], progress(event.sender));
      });
      ipcMain.handle('audio:video-add', async (_event, bank: unknown, raw: unknown) => {
        if (typeof bank !== 'string' || !library.banks.some((item) => item.id === bank)) throw new Error('audio-bank');
        const cut = readCut(raw);
        const file = await video.cut(cut.id, cut.start, cut.end, cut.fade);
        try {
          await library.import(bank, [file], [cut.name]);
        } finally {
          await rm(file, { force: true }).catch(() => undefined);
        }
        return audio.refresh();
      });
      ipcMain.handle('audio:video-mp3', async (event, raw: unknown) => {
        const cut = readCut(raw);
        const parent = BrowserWindow.fromWebContents(event.sender);
        if (!parent) return false;
        const target = await dialog.showSaveDialog(parent, {
          title: ctx.i18n.t('audio.videoSaveMp3'),
          defaultPath: path.join(app.getPath('music'), safeFileName(cut.name) + '.mp3'),
          filters: [{ name: 'MP3', extensions: ['mp3'] }]
        });
        if (target.canceled || !target.filePath) return false;
        const file = await video.cut(cut.id, cut.start, cut.end, cut.fade);
        try {
          await copyFile(file, target.filePath);
        } finally {
          await rm(file, { force: true }).catch(() => undefined);
        }
        return true;
      });
      ipcMain.handle('audio:video-mp4', async (event, id: unknown) => {
        if (typeof id !== 'string' || !video.filePath(id)) throw new Error('video-gone');
        const parent = BrowserWindow.fromWebContents(event.sender);
        if (!parent) return false;
        const target = await dialog.showSaveDialog(parent, {
          title: ctx.i18n.t('audio.videoSaveMp4'),
          defaultPath: path.join(app.getPath('videos'), safeFileName(video.title(id), 'video') + '.mp4'),
          filters: [{ name: 'MP4', extensions: ['mp4'] }]
        });
        if (target.canceled || !target.filePath) return false;
        await video.videoFile(id, target.filePath, progress(event.sender));
        return true;
      });
      ipcMain.handle('audio:video-forget', (_event, id: unknown) => typeof id === 'string' ? video.forget(id) : undefined);
      ctx.registerLocalRoute('GET', /^\/audio\/state$/,
        (url) => audio.wait(revisionOf(url.searchParams.get('since'))), { nativeOnly: true });
      ctx.registerLocalRoute('GET', /^\/audio\/banks$/, () => library.banks.map(({ id, name }) => ({ id, name })));
      ctx.registerLocalRoute('POST', /^\/audio\/control$/, (_url, raw) => {
        const command = readAudioControl(raw);
        if (!command) throw new Error('audio-command');
        return audio.execute(command);
      }, { nativeOnly: true });
    },
    deactivate() {
      player?.dispose();
      mixer?.dispose();
    }
  };
}
