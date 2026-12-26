import { app, BrowserWindow, desktopCapturer, ipcMain, screen, shell } from 'electron';
import type { Display, Rectangle } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { buildCaptureName } from '@multioutils/shared';
import type {
  RecordConfig,
  RecordFormat,
  RecordMissing,
  RecordOptions,
  RecordState,
  RegionRect
} from '../../../common/types';
import type { MainHostContext } from '../../module-registry';
import { loadRenderer, preloadPath } from '../../windows';
import { watchClicks } from './click-watch';
import { physicalSize } from './utils';

const BAR_WIDTH = 300;
/** Avec les choix avant de commencer (vidéo : son du PC, micro, clics). */
const READY_WIDTH = { gif: 380, video: 590 };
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
  /** Créée au vrai départ : absente pendant les choix. */
  recorder: BrowserWindow | null;
  bar: BrowserWindow | null;
  frame: BrowserWindow[];
  restore(): void;
  file: string;
  out: fs.WriteStream | null;
  timer: NodeJS.Timeout | null;
  cancelled: boolean;
  stopClicks: (() => void) | null;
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
  /** Logiciel quitté pendant une vidéo : il se ferme une fois le fichier écrit. */
  private quitAfter = false;

  constructor(private ctx: MainHostContext) {
    app.on('before-quit', (event) => {
      const s = this.session;
      if (!s) return;
      if (!s.state.startedAt) {
        this.cancel();
        return;
      }
      event.preventDefault();
      this.quitAfter = true;
      this.stop();
    });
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
    ipcMain.on('record:started', (event, missing: RecordMissing[]) => {
      if (this.fromRecorder(event.sender)) this.started(missing);
    });
    ipcMain.on('record:options', (_event, options: RecordOptions) => this.setOptions(options));
    ipcMain.on('record:begin', () => this.begin());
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
      maxSeconds: limits.maxSeconds,
      options: { ...this.ctx.settings.get().recordOptions }
    };

    const settings = this.ctx.settings.get();
    const dir = path.join(settings.storageDir, RECORDINGS_FOLDER);
    fs.mkdirSync(dir, { recursive: true });
    const base = buildCaptureName(settings.filenameTemplate, { date: new Date() });

    const session: Session = {
      display,
      config,
      state: {
        format,
        startedAt: 0,
        maxSeconds: limits.maxSeconds,
        ready: settings.recordAsk,
        options: config.options,
        saving: false
      },
      recorder: null,
      bar: null,
      frame: [],
      restore: target.restore,
      file: path.join(dir, base),
      out: null,
      timer: null,
      cancelled: false,
      stopClicks: null
    };
    this.session = session;
    const area = this.area(session);
    if (settings.recordAsk) {
      session.frame = this.openFrame(area);
      session.bar = this.openBar(area, READY_WIDTH[format]);
      return;
    }
    this.launch(session);
  }

  /** Choix faits (« Commencer », ou second appui sur le raccourci). */
  private begin(): void {
    const s = this.session;
    if (!s || !s.state.ready) return;
    s.state.ready = false;
    this.ctx.broadcast('record:state', s.state);
    this.launch(s);
  }

  private setOptions(options: RecordOptions): void {
    const s = this.session;
    if (!s || !s.state.ready) return;
    const next = { system: options.system === true, mic: options.mic === true, clicks: options.clicks === true };
    s.config.options = next;
    s.state.options = next;
    this.ctx.settings.set({ recordOptions: next });
    this.ctx.broadcast('record:state', s.state);
  }

  /** Ouvre la fenêtre cachée qui filme. */
  private launch(session: Session): void {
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
    session.recorder = recorder;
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
  private started(missing: RecordMissing[]): void {
    const s = this.session;
    if (!s || s.state.startedAt) return;
    s.state.startedAt = Date.now();
    if (s.timer) clearTimeout(s.timer);
    s.out = fs.createWriteStream(`${s.file}.part`);
    // Disque plein ou retiré : une erreur non écoutée arrêterait tout le logiciel.
    s.out.on('error', (err) => {
      if (this.session === s) this.fail(s, err.message);
    });
    const area = this.area(s);
    if (s.frame.length === 0) s.frame = this.openFrame(area);
    if (s.bar && !s.bar.isDestroyed()) s.bar.setBounds(this.barBounds(area, BAR_WIDTH));
    else s.bar = this.openBar(area, BAR_WIDTH);
    if (s.config.options.clicks) {
      void watchClicks((click) => {
        if (s.recorder && !s.recorder.isDestroyed()) {
          s.recorder.webContents.send('record:click', {
            x: click.x - area.x,
            y: click.y - area.y,
            button: click.button
          });
        }
      }).then((stop) => {
        if (!stop) this.warn(['clicks']);
        else if (this.session === s && !s.state.saving) s.stopClicks = stop;
        else stop();
      });
    }
    if (missing.length > 0) this.warn(missing);
    s.timer = setTimeout(() => this.stop(), s.config.maxSeconds * 1000 + 500);
    this.ctx.events.emit('tray-tooltip', this.ctx.i18n.t('record.running'));
    this.ctx.events.emit('tray-refresh');
    this.ctx.broadcast('record:state', s.state);
  }

  /** Micro absent, son refusé… : on enregistre quand même, et on le dit. */
  private warn(missing: RecordMissing[]): void {
    const { t } = this.ctx.i18n;
    for (const what of missing) this.ctx.notify(t(`record.missing.${what}`), t('record.missing.sub'));
  }

  /** La zone, en points sur le bureau entier. */
  private area(s: Session): Rectangle {
    return {
      x: s.display.bounds.x + s.config.rect.x,
      y: s.display.bounds.y + s.config.rect.y,
      width: s.config.rect.width,
      height: s.config.rect.height
    };
  }

  stop(): void {
    const s = this.session;
    if (!s || s.state.saving) return;
    if (s.state.ready) {
      this.begin();
      return;
    }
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
    s.stopClicks?.();
    this.ctx.broadcast('record:state', s.state);
    if (s.recorder && !s.recorder.isDestroyed()) s.recorder.webContents.send('record:stop');
  }

  cancel(): void {
    const s = this.session;
    if (!s) return;
    s.cancelled = true;
    if (s.recorder && !s.recorder.isDestroyed()) s.recorder.webContents.send('record:stop');
    this.cleanup(s);
    this.discard(s);
    this.quitting();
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
      if (this.quitting()) return;
    } catch (err) {
      fs.rmSync(part, { force: true });
      if (this.quitting()) return;
      const msg = err instanceof Error ? err.message : String(err);
      this.ctx.notify(this.ctx.i18n.t('record.error', { msg }), undefined, { error: true });
      return;
    }
    // La galerie montre aussi les enregistrements : elle se met à jour.
    this.ctx.broadcast('library:changed');
    const { t } = this.ctx.i18n;
    this.ctx.notify(t('record.saved.title'), path.basename(target), {
      onClick: () => shell.showItemInFolder(target),
      actions: [
        { title: t('record.saved.open'), run: () => void shell.openPath(target) },
        {
          title: t('record.saved.montage'),
          run: () =>
            this.ctx.showMainWindow({
              view: 'tool',
              toolId: 'screenshot',
              captureId: path.basename(target),
              action: 'montage'
            })
        }
      ]
    });
  }

  /** Reprend la fermeture demandée pendant la vidéo (pas de notification : elle resterait seule). */
  private quitting(): boolean {
    if (this.quitAfter) app.quit();
    return this.quitAfter;
  }

  private fail(s: Session, message: string): void {
    if (s.cancelled) return;
    s.cancelled = true;
    this.cleanup(s);
    this.discard(s);
    if (this.quitting()) return;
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
    s.stopClicks?.();
    if (s.recorder && !s.recorder.isDestroyed()) {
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
    return s && s.recorder && !s.recorder.isDestroyed() && s.recorder.webContents === sender ? s : null;
  }

  /**
   * Trait fin autour de la zone (dehors : jamais dans l'image).
   * Windows et Linux : une seule fenêtre découpée en cadre (setShape). Quatre
   * petites fenêtres ne marchent pas sous Windows : il leur impose une taille
   * minimale (environ 40 px d'épaisseur), des coins arrondis et une ombre.
   * macOS ne sait pas découper une fenêtre : là, quatre traits suffisent.
   */
  private openFrame(r: Rectangle): BrowserWindow[] {
    const outer: Rectangle = {
      x: r.x - BORDER,
      y: r.y - BORDER,
      width: r.width + BORDER * 2,
      height: r.height + BORDER * 2
    };
    // Côtés, relatifs au coin haut gauche du cadre.
    const sides: Rectangle[] = [
      { x: 0, y: 0, width: outer.width, height: BORDER },
      { x: 0, y: outer.height - BORDER, width: outer.width, height: BORDER },
      { x: 0, y: BORDER, width: BORDER, height: r.height },
      { x: outer.width - BORDER, y: BORDER, width: BORDER, height: r.height }
    ];
    if (process.platform !== 'darwin') {
      const w = this.frameWindow(outer);
      w.setShape(sides);
      w.showInactive();
      return [w];
    }
    return sides.map((b) => {
      const w = this.frameWindow({ ...b, x: outer.x + b.x, y: outer.y + b.y });
      w.showInactive();
      return w;
    });
  }

  private frameWindow(b: Rectangle): BrowserWindow {
    const w = new BrowserWindow({
      ...b,
      frame: false,
      show: false,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      focusable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      hasShadow: false,
      thickFrame: false,
      roundedCorners: false,
      enableLargerThanScreen: true,
      backgroundColor: '#e5484d'
    });
    w.setAlwaysOnTop(true, 'screen-saver');
    w.setIgnoreMouseEvents(true);
    w.setBounds(b);
    return w;
  }

  /** Sous la zone (au-dessus s'il n'y a pas la place). */
  private barBounds(r: Rectangle, wanted: number): Rectangle {
    const area = screen.getDisplayMatching(r).workArea;
    const width = Math.min(wanted, area.width);
    let y = r.y + r.height + BORDER + 8;
    if (y + BAR_HEIGHT > area.y + area.height) y = r.y - BORDER - 8 - BAR_HEIGHT;
    if (y < area.y) y = r.y + r.height - BAR_HEIGHT - 8; // dans la zone, mais exclue de l'image
    const x = Math.min(Math.max(Math.round(r.x + (r.width - width) / 2), area.x), area.x + area.width - width);
    return { x, y: Math.round(y), width, height: BAR_HEIGHT };
  }

  /** Barre des choix, puis « temps + Arrêter ». */
  private openBar(r: Rectangle, width: number): BrowserWindow {
    const bar = new BrowserWindow({
      ...this.barBounds(r, width),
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
