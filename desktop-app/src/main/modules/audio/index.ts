import { ipcMain } from 'electron';
import type { MainToolModule } from '../../module-registry';
import { readAudioCommand, readAudioControl } from './control';
import { Mixer } from './mixer';
import { AudioTrackOptions } from './track-options';

function revisionOf(value: unknown): number {
  const number = Number(value ?? -1);
  return Number.isSafeInteger(number) ? number : -1;
}

/** Mixeur par application : volume et sourdine de chaque appli Windows, depuis l'appli et le Stream Deck. */
export function createAudioMainModule(): MainToolModule {
  let mixer: Mixer | undefined;
  return {
    id: 'audio',
    activate(ctx) {
      const audio = new Mixer(new AudioTrackOptions(ctx.db));
      mixer = audio;
      ipcMain.handle('audio:wait', (_event, since: unknown) => audio.wait(revisionOf(since)));
      ipcMain.handle('audio:execute', (_event, raw: unknown) => {
        const command = readAudioCommand(raw);
        if (!command) throw new Error('audio-command');
        return audio.execute(command);
      });
      ctx.registerLocalRoute('GET', /^\/audio\/state$/,
        (url) => audio.wait(revisionOf(url.searchParams.get('since'))), { nativeOnly: true });
      ctx.registerLocalRoute('POST', /^\/audio\/control$/, (_url, raw) => {
        const command = readAudioControl(raw);
        if (!command) throw new Error('audio-command');
        return audio.execute(command);
      }, { nativeOnly: true });
    },
    deactivate() {
      mixer?.dispose();
    }
  };
}
