import { BrowserWindow, desktopCapturer, ipcMain, screen, shell } from 'electron';
import type { Display, Rectangle } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { buildCaptureName } from '@multioutils/shared';
import type { RecordConfig, RecordFormat, RecordState, RegionRect } from '../../../common/types';
import type { MainHostContext } from '../../module-registry';
import { loadRenderer, preloadPath } from '../../windows';
import { physicalSize } from './utils';

const BAR_WIDTH = 300;
const BAR_HEIGHT = 48;
const BORDER = 2;
/** GIF : peu d'images par seconde et une durée courte, sinon le fichier devient énorme. */
const GIF = { fps: 12, maxSeconds: 60 };
const VIDEO = { fps: 30, maxSeconds: 600 };
export const RECORDINGS_FOLDER = 'Enregistrements';
/** Sans nouvelles de la fenêtre qui enregistre pendant ce temps, on abandonne. */
const START_TIMEOUT_MS = 15_000;
const SAVE_TIMEOUT_MS = 120_000;

export interface RecordTarget {
  display: Display;
  rect: RegionRect;
  restore(): void;
}

interface Session {
  display: Display;
  config: RecordConfig;
  state: RecordState;
  recorder: BrowserWindow;
  bar: BrowserWindow | null;
  frame: BrowserWindow[];
  restore(): void;
  file: string;
  out: fs.WriteStream | null;
  timer: NodeJS.Timeout | null;
  cancelled: boolean;
}

/**
 * Enregistrement d'une zone en GIF ou en vidéo. Une fenêtre cachée reçoit
 * l'image de l'écran, la recadre et l'encode (Recorder.tsx) ; une petite
 * barre près de la zone montre le temps et le bouton « Arrêter ». Un cadre
 * fin entoure la zone, à l'extérieur : il n'apparaît jamais dans le fichier.
 */
export class RecordController {
  private session: Session | null = null;
  private starting = false;

  constructor(private ctx: MainHostContext) {
    ipcMain.handle('record:config', (event) =>
      this.fromRecorder(event.sender) ? this.session!.config : null
    );
    ipcMain.handle('record:state', () => this.session?.state ?? null);
    ipcMain.on('record:chunk', (event, chunk: Uint8Array) => {
      const s = this.fromRecorder(event.sender);
      if (s && s.out && !s.cancelled) s.out.write(Buffer.from(chunk));
    });
    ipcMain.on('record:done', (event, ext: string) => {
      const s = this.fromRecorder(event.sender);
      if (s) void this.complete(s, ext);
    });
    ipcMain.on('record:failed', (event, message: string) => {
      const s = this.fromRecorder(event.sender);
      if (s) this.fail(s, message);
    });
    ipcMain.on('record:started', (event) => {
      if (this.fromRecorder(event.sender)) this.started();
    });
    ipcMain.on('record:stop', () => this.stop());
    ipcMain.on('record:cancel', () => this.cancel());
  }

  get active(): boolean {
    return this.session !== null || this.starting;
  }

  async start(target: RecordTarget, format: RecordFormat): Promise<void> {
    if (this.active) {
      target.restore();
      return;
    }
    this.starting = true;
    try {
      await this.open(target, format);
    } catch (err) {
      target.restore();
      throw err;
    } finally {
      this.starting = false;
    }
  }

  private async open(target: RecordTarget, format: RecordFormat): Promise<void> {
    const { display } = target;
    const physical = physicalSize(display);
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: 0, height: 0 }
    });
    const index = screen.getAllDisplays().findIndex((d) => d.id === display.id);
    const source =
      sources.find((s) => s.display_id === String(display.id)) ?? sources[index] ?? sources[0];
    if (!source) throw new Error('no screen source available');

    // Dimensions paires : l'encodeur vidéo les exige.
    const rect = { ...target.rect };
    const limits = format === 'gif' ? GIF : VIDEO;
    const config: RecordConfig = {
      sourceId: source.id,
      format,
      displayWidth: display.bounds.width,
      displayHeight: display.bounds.height,
      physicalWidth: physical.width,
      physicalHeight: physical.height,
      rect,
      fps: limits.fps,
      maxSeconds: limits.maxSeconds
    };

    const settings = this.ctx.settings.get();
    const dir = path.join(settings.storageDir, RECORDINGS_FOLDER);
    fs.mkdirSync(dir, { recursive: true });
    const base = buildCaptureName(settings.filenameTemplate, { date: new Date() });

    const recorder = new BrowserWindow({
      show: false,
      width: 320,
      height: 200,
      skipTaskbar: true,
      webPreferences: {
        preload: preloadPath(),
        contextIsolation: true,
        nodeIntegration: false,
        backgroundThrottling: false
      }
    });
    const session: Session = {
      display,
      config,
      state: { format, startedAt: 0, maxSeconds: limits.maxSeconds, saving: false },
      recorder,
      bar: null,
      frame: [],
      restore: target.restore,
      file: path.join(dir, base),
      out: null,
      timer: null,
      cancelled: false
    };
    this.session = session;
    // Fenêtre fermée ou plantée sans fin propre, même pendant l'écriture : on
    // range tout, sinon plus aucun enregistrement ne pourrait démarrer.
    const lost = (): void => {
      if (this.session === session) this.fail(session, this.ctx.i18n.t('record.lost'));
    };
    recorder.on('closed', lost);
    recorder.webContents.on('render-process-gone', lost);
    session.timer = setTimeout(lost, START_TIMEOUT_MS);
    loadRenderer(recorder, 'recorder');
  }

  /** La fenêtre cachée a démarré : on montre le cadre et la barre. */
  private started(): void {
    const s = this.session;
    if (!s || s.state.startedAt) return;
    s.state.startedAt = Date.now();
    if (s.timer) clearTimeout(s.timer);
    s.out = fs.createWriteStream(`${s.file}.part`);
    // Disque plein ou retiré : une erreur non écoutée arrêterait tout le logiciel.
    s.out.on('error', (err) => {
      if (this.session === s) this.fail(s, err.message);
    });
    const abs: Rectangle = {
      x: s.display.bounds.x + s.config.rect.x,
      y: s.display.bounds.y + s.config.rect.y,
      width: s.config.rect.width,
      height: s.config.rect.height
    };
    s.frame = this.openFrame(abs);
    s.bar = this.openBar(abs);
    s.timer = setTimeout(() => this.stop(), s.config.maxSeconds * 1000 + 500);
    this.ctx.events.emit('tray-tooltip', this.ctx.i18n.t('record.running'));
    this.ctx.events.emit('tray-refresh');
    this.ctx.broadcast('record:state', s.state);
  }

  stop(): void {
    const s = this.session;
    if (!s || s.state.saving) return;
    // Pas encore démarré (deuxième appui rapide) : il n'y a rien à garder.
    if (!s.state.startedAt) {
      this.cancel();
      return;
    }
    s.state.saving = true;
    if (s.timer) clearTimeout(s.timer);
    s.timer = setTimeout(() => {
      if (this.session === s) this.fail(s, this.ctx.i18n.t('record.lost'));
    }, SAVE_TIMEOUT_MS);
    this.ctx.broadcast('record:state', s.state);
    if (!s.recorder.isDestroyed()) s.recorder.webContents.send('record:stop');
  }

  cancel(): void {
    const s = this.session;
    if (!s) return;
    s.cancelled = true;
    if (!s.recorder.isDestroyed()) s.recorder.webContents.send('record:stop');
    this.cleanup(s);
    this.discard(s);
  }

  private async complete(s: Session, ext: string): Promise<void> {
    if (s.cancelled) return;
    const safeExt = /^(gif|mp4|webm)$/.test(ext) ? ext : 'webm';
    const part = `${s.file}.part`;
    let target = `${s.file}.${safeExt}`;
    for (let i = 2; fs.existsSync(target); i++) target = `${s.file}_${i}.${safeExt}`;
    const out = s.out;
    this.cleanup(s);
    try {
      if (!out) throw new Error('nothing recorded');
      await new Promise<void>((resolve, reject) => {
        out.end(() => resolve());
        out.on('error', reject);
      });
      if (!fs.existsSync(part) || fs.statSync(part).size === 0) throw new Error('nothing recorded');
      fs.renameSync(part, target);
    } catch (err) {
      fs.rmSync(part, { force: true });
      const msg = err instanceof Error ? err.message : String(err);
      this.ctx.notify(this.ctx.i18n.t('record.error', { msg }), undefined, { error: true });
      return;
    }
    const { t } = this.ctx.i18n;
    this.ctx.notify(t('record.saved.title'), path.basename(target), {
      onClick: () => shell.showItemInFolder(target),
      actions: [{ title: t('record.saved.open'), run: () => void shell.openPath(target) }]
    });
  }

  private fail(s: Session, message: string): void {
    if (s.cancelled) return;
    s.cancelled = true;
    this.cleanup(s);
    this.discard(s);
    this.ctx.notify(this.ctx.i18n.t('record.error', { msg: message }), undefined, { error: true });
  }

  /** Efface le fichier provisoire, une fois refermé (Windows refuse avant). */
  private discard(s: Session): void {
    const out = s.out;
    if (!out) return;
    const remove = (): void => fs.rm(`${s.file}.part`, { force: true }, () => undefined);
    if (out.closed) {
      remove();
      return;
    }
    out.once('close', remove);
    out.destroy();
  }

  private cleanup(s: Session): void {
    if (s.timer) clearTimeout(s.timer);
    for (const w of [...s.frame, s.bar]) {
      if (w && !w.isDestroyed()) w.destroy();
    }
    s.frame = [];
    s.bar = null;
    if (!s.recorder.isDestroyed()) {
      // laisse la fenêtre finir d'envoyer ses derniers morceaux
      const rec = s.recorder;
      setTimeout(() => {
        if (!rec.isDestroyed()) rec.destroy();
      }, 200);
    }
    if (this.session === s) this.session = null;
    this.ctx.events.emit('tray-tooltip', null);
    this.ctx.events.emit('tray-refresh');
    this.ctx.broadcast('record:state', null);
    s.restore();
  }

  private fromRecorder(sender: Electron.WebContents): Session | null {
    const s = this.session;
    return s && !s.recorder.isDestroyed() && s.recorder.webContents === sender ? s : null;
  }

  /** Quatre traits fins autour de la zone (dehors : jamais dans l'image). */
  private openFrame(r: Rectangle): BrowserWindow[] {
    const sides: Rectangle[] = [
      { x: r.x - BORDER, y: r.y - BORDER, width: r.width + BORDER * 2, height: BORDER },
      { x: r.x - BORDER, y: r.y + r.height, width: r.width + BORDER * 2, height: BORDER },
      { x: r.x - BORDER, y: r.y, width: BORDER, height: r.height },
      { x: r.x + r.width, y: r.y, width: BORDER, height: r.height }
    ];
    return sides.map((b) => {
      const w = new BrowserWindow({
        ...b,
        frame: false,
        show: false,
        resizable: false,
        movable: false,
        focusable: false,
        skipTaskbar: true,
        alwaysOnTop: true,
        hasShadow: false,
        enableLargerThanScreen: true,
        backgroundColor: '#e5484d'
      });
      w.setAlwaysOnTop(true, 'screen-saver');
      w.setIgnoreMouseEvents(true);
      w.setBounds(b);
      w.showInactive();
      return w;
    });
  }

  /** Barre « temps + Arrêter » sous la zone (au-dessus s'il n'y a pas la place). */
  private openBar(r: Rectangle): BrowserWindow {
    const area = screen.getDisplayMatching(r).workArea;
    let y = r.y + r.height + BORDER + 8;
    if (y + BAR_HEIGHT > area.y + area.height) y = r.y - BORDER - 8 - BAR_HEIGHT;
    if (y < area.y) y = r.y + r.height - BAR_HEIGHT - 8; // dans la zone, mais exclue de l'image
    const x = Math.min(
      Math.max(Math.round(r.x + (r.width - BAR_WIDTH) / 2), area.x),
      area.x + area.width - BAR_WIDTH
    );
    const bar = new BrowserWindow({
      x,
      y,
      width: BAR_WIDTH,
      height: BAR_HEIGHT,
      frame: false,
      transparent: true,
      show: false,
      resizable: false,
      minimizable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      hasShadow: false,
      webPreferences: {
        preload: preloadPath(),
        contextIsolation: true,
        nodeIntegration: false
      }
    });
    bar.setAlwaysOnTop(true, 'screen-saver');
    // Windows 10 2004+ : la barre n'apparaît pas dans ce qui est enregistré.
    bar.setContentProtection(true);
    loadRenderer(bar, 'record-bar');
    bar.once('ready-to-show', () => bar.showInactive());
    return bar;
  }
}
