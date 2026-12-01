import { app, BrowserWindow, dialog, ipcMain, net } from 'electron';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { MainToolModule } from '../../module-registry';
import { readAudioCommand, readAudioControl } from './control';
import { AUDIO_EXTENSIONS, AudioLibrary } from './library';
import { Mixer } from './mixer';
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
      registerMedia(async (id) => {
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
