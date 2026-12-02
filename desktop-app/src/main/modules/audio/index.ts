import { app, BrowserWindow, dialog, ipcMain, net } from 'electron';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { MainToolModule } from '../../module-registry';
import { readAudioCommand, readAudioControl } from './control';
import { AUDIO_EXTENSIONS, AudioLibrary } from './library';
import { Mixer } from './mixer';
import { AI_SYSTEM, MyInstants, readAiQueries, soundFileUrl } from './myinstants';
import type { AiTextRequest } from '../ai';
import type { WebSearchResult, WebSound } from '../../../common/audio';
import { SoundPlayer } from './sound-player';

function revisionOf(value: unknown): number {
  const number = Number(value ?? -1);
  return Number.isSafeInteger(number) ? number : -1;
}

export function createAudioMainModule(registerMedia: (handler: (id: string) => Promise<Response>) => void): MainToolModule {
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
      registerMedia(async (id) => {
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
          operation: 'text', system: AI_SYSTEM, prompt: query,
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
