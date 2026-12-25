import { BrowserWindow, ipcMain } from 'electron';
import type { EngineMessage } from '../../../common/audio';
import { loadRenderer, preloadPath } from '../../windows';

type Call = Extract<EngineMessage, { type: 'call' }>;
type Play = Extract<EngineMessage, { type: 'play' }>;

/**
 * Moteur audio dans une fenêtre cachée (Chromium sait jouer sur une sortie
 * précise et capter le micro) : lecture des sons et, en mode appel, envoi de la
 * voix et des sons dans le micro virtuel.
 */
export class SoundPlayer {
  private window: BrowserWindow | null = null;
  private ready = false;
  private sequence = 0;
  private timeout: ReturnType<typeof setTimeout> | undefined;
  private readonly active = new Map<number, string>();
  private call: Call = { type: 'call', mic: null, cable: null };
  failed = false;
  /** null : appel désactivé ; true/false : la voix part bien dans le micro virtuel. */
  callOk: boolean | null = null;

  /** Dernier son lancé encore en lecture. */
  get playing(): string | null {
    return [...this.active.values()].at(-1) ?? null;
  }

  register(): void {
    ipcMain.on('audio:player-ready', (event) => {
      if (event.sender !== this.window?.webContents) return;
      this.ready = true;
      clearTimeout(this.timeout);
      // Le mode appel d'abord, puis le son demandé pendant le chargement.
      this.post(this.call);
    });
    ipcMain.on('audio:player-finished', (event, request: unknown, failed: unknown) => {
      if (event.sender !== this.window?.webContents || typeof request !== 'number') return;
      if (!this.active.delete(request)) return;
      if (failed === true) this.failed = true;
    });
    ipcMain.on('audio:call-status', (event, ok: unknown) => {
      if (event.sender !== this.window?.webContents || this.call.cable === null) return;
      this.callOk = ok === true;
    });
  }

  play(message: Omit<Play, 'type' | 'request'>): void {
    const play: Play = { type: 'play', request: ++this.sequence, ...message };
    if (!message.overlap) this.active.clear();
    this.active.set(play.request, play.clip);
    this.failed = false;
    this.ensure();
    this.post(play);
  }

  stop(): void {
    this.failed = false;
    this.active.clear();
    this.post({ type: 'stop' });
  }

  /** Active ou coupe l'envoi de la voix dans le micro virtuel. */
  setCall(mic: string | null, cable: string | null): void {
    if (this.call.mic === mic && this.call.cable === cable) {
      // Rien de changé, mais la fenêtre peut avoir été fermée faute de réponse
      // (PC encore occupé au démarrage) : sans elle, la voix ne partirait plus.
      if (cable !== null) this.ensure();
      return;
    }
    this.call = { type: 'call', mic, cable };
    this.callOk = cable === null ? null : false;
    if (cable !== null) this.ensure();
    this.post(this.call);
  }

  dispose(): void {
    clearTimeout(this.timeout);
    this.window?.destroy();
  }

  private ensure(): void {
    if (this.window && !this.window.isDestroyed()) return;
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
      this.active.clear();
      clearTimeout(this.timeout);
    });
    window.webContents.on('render-process-gone', () => {
      this.failed = this.active.size > 0;
      if (this.call.cable) this.callOk = false;
      if (!window.isDestroyed()) window.destroy();
      // Le mode appel doit survivre à un plantage de la fenêtre de lecture.
      if (this.call.cable) setTimeout(() => this.ensure(), 1000);
    });
    this.timeout = setTimeout(() => {
      if (this.window !== window || this.ready) return;
      this.failed = this.active.size > 0;
      window.destroy();
    }, 8000);
    loadRenderer(window, 'audio-player');
  }

  private pending: EngineMessage[] = [];

  private post(message: EngineMessage): void {
    if (this.ready && this.window && !this.window.isDestroyed()) {
      this.window.webContents.send('audio:engine', message);
      for (const queued of this.pending.splice(0)) this.window.webContents.send('audio:engine', queued);
    } else if (message.type === 'play') {
      // Sons superposés : tous partent une fois la fenêtre prête, sinon seul le dernier compte.
      this.pending = message.overlap ? [...this.pending, message] : [message];
    } else if (message.type === 'stop') {
      this.pending = [];
    }
  }
}
