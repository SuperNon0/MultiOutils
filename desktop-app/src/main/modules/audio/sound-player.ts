import { BrowserWindow, ipcMain } from 'electron';
import type { ClipPlayback } from '../../../common/audio';
import { loadRenderer, preloadPath } from '../../windows';

export class SoundPlayer {
  private window: BrowserWindow | null = null;
  private ready = false;
  private current: ClipPlayback | null = null;
  private sequence = 0;
  private timeout: ReturnType<typeof setTimeout> | undefined;
  failed = false;

  get playing(): string | null {
    return this.current?.clip ?? null;
  }

  register(): void {
    ipcMain.on('audio:player-ready', (event) => {
      if (event.sender !== this.window?.webContents) return;
      this.ready = true;
      clearTimeout(this.timeout);
      this.send();
    });
    ipcMain.on('audio:player-finished', (event, request: unknown, failed: unknown) => {
      if (event.sender !== this.window?.webContents || request !== this.current?.request) return;
      this.failed = failed === true;
      this.current = null;
    });
  }

  play(clip: string, volume: number): void {
    this.current = { request: ++this.sequence, clip, volume };
    this.failed = false;
    if (!this.window || this.window.isDestroyed()) {
      this.ready = false;
      const window = new BrowserWindow({
        show: false,
        skipTaskbar: true,
        webPreferences: {
          preload: preloadPath(),
          nodeIntegration: false,
          contextIsolation: true,
          sandbox: true,
          backgroundThrottling: false,
          autoplayPolicy: 'no-user-gesture-required'
        }
      });
      this.window = window;
      window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
      window.webContents.on('will-navigate', (event) => event.preventDefault());
      window.on('closed', () => {
        if (this.window !== window) return;
        this.window = null;
        this.ready = false;
        this.current = null;
        clearTimeout(this.timeout);
      });
      window.webContents.on('render-process-gone', () => {
        this.failed = this.current !== null;
        if (!window.isDestroyed()) window.destroy();
      });
      this.timeout = setTimeout(() => {
        if (this.window !== window || this.ready) return;
        this.failed = this.current !== null;
        window.destroy();
      }, 8000);
      loadRenderer(window, 'audio-player');
    }
    this.send();
  }

  stop(): void {
    this.failed = false;
    this.current = null;
    this.send();
  }

  dispose(): void {
    clearTimeout(this.timeout);
    this.window?.destroy();
  }

  private send(): void {
    if (this.ready && this.window && !this.window.isDestroyed()) {
      this.window.webContents.send('audio:playback', this.current);
    }
  }
}
