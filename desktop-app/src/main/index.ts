import { app, nativeTheme, net, protocol } from 'electron';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { I18n } from './i18n';
import { applyPendingRestore, registerBackups } from './backups';
import { applySettings, registerHostIpc } from './ipc';
import { LocalService } from './local-service';
import type { MainHostContext } from './module-registry';
import { MainModuleRegistry } from './module-registry';
import { createNotificationCenter } from './notifications/center';
import { createAutoclickerMainModule } from './modules/autoclicker';
import { createWallpaperMainModule } from './modules/wallpaper';
import { createAudioMainModule } from './modules/audio';
import { createClipboardMainModule } from './modules/clipboard';
import { createColorPickerMainModule } from './modules/color-picker';
import { createIconsMainModule } from './modules/icons';
import { createDesktopMainModule } from './modules/desktop';
import { createLauncherMainModule } from './modules/launcher';
import { createAiMainModule } from './modules/ai';
import { createOcrMainModule } from './modules/ocr';
import { createScreenshotMainModule } from './modules/screenshot';
import { SettingsStore } from './settings';
import { CaptureRepo, originalPathFor, thumbPathFor } from './storage/captures';
import { openDb } from './storage/db';
import { ShortcutManager } from './shortcuts';
import { TrayController } from './tray';
import { streamDeckTheme } from '../common/streamdeck';
import { setupStreamDeckPlugin } from './streamdeck-plugin';
import { setupAwake } from './awake';
import { setupBatteries } from './batteries';
import { setupReminders } from './reminders';
import { setupUpdater } from './updater';
import { noterMajDispo, surveillerErreursPrincipal } from './passerelle/agent';
import { SCHEMA_COMMUN_PRIVILEGES, servirCommun } from './passerelle/commun';
import { setupPasserelle } from './passerelle';
import {
  applyAppearance,
  broadcast,
  createMainWindow,
  installAppearanceHooks,
  setCloseToTray,
  setQuitting,
  showMainWindow
} from './windows';

// Protocole interne servant les images à la galerie sans désactiver la
// sécurité web : mo-media://capture/<id> et mo-media://thumb/<id>.
// mo-commun://v1/… : l'interface commune du hub (style Encre), copie de l'agent
// ou copie de secours livrée dans l'installeur (passerelle/commun.ts).
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'mo-media',
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true }
  },
  SCHEMA_COMMUN_PRIVILEGES
]);

// Erreurs du processus principal : notées pour le journal d'erreurs du hub.
surveillerErreursPrincipal();

// Une seule instance : relancer l'app remet la fenêtre au premier plan.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  void bootstrap();
}

/** Arguments venus du clic droit du bureau (Windows) : --desktop-new-zone, --desktop-settings. */
let handleArgv: ((argv: string[]) => boolean) | null = null;

async function bootstrap(): Promise<void> {
  app.on('second-instance', (_e, argv) => {
    if (!handleArgv?.(argv)) showMainWindow();
  });
  app.on('before-quit', () => setQuitting(true));

  await app.whenReady();
  app.setAppUserModelId('com.supernon0.multioutils'); // notifications Windows

  applyPendingRestore();
  const db = openDb(path.join(app.getPath('userData'), 'multioutils.db'));
  registerBackups(db);
  const defaultStorageDir = path.join(app.getPath('pictures'), 'MultiOutils');
  const settings = new SettingsStore(db, defaultStorageDir);
  const i18n = new I18n(settings.get().language);
  const events = new EventEmitter();
  const shortcuts = new ShortcutManager();
  const registry = new MainModuleRegistry();

  setCloseToTray(settings.get().closeToTray);
  installAppearanceHooks();
  applyAppearance(settings.get().appearance);

  const localService = new LocalService();
  const notifications = createNotificationCenter({
    settings: () => settings.get().notifications,
    t: (key, vars) => i18n.t(key, vars)
  });

  const ctx: MainHostContext = {
    db,
    settings,
    i18n,
    shortcuts,
    events,
    notify(title, body, opts) {
      notifications.notify(title, body, opts);
    },
    notifications,
    showMainWindow,
    broadcast,
    registerLocalCommand: (id, run) => localService.register(id, run),
    registerLocalRoute: (method, pattern, handler, options) =>
      localService.registerRoute(method, pattern, handler, options),
    hasLocalCommand: (id) => localService.has(id),
    runLocalCommand: (id) => localService.run(id)
  };

  servirCommun();

  // Résolution des images (l'accès fichier reste confiné au process main).
  const repo = new CaptureRepo(db);
  let audioMedia: ((id: string, request: Request) => Promise<Response>) | undefined;
  let recordingMedia: ((host: string, id: string, request: Request) => Promise<Response>) | undefined;
  protocol.handle('mo-media', (request) => {
    const url = new URL(request.url);
    const id = decodeURIComponent(url.pathname.replace(/^\//, ''));
    if (url.host === 'audio') return audioMedia?.(id, request) ?? new Response(null, { status: 404 });
    if (url.host === 'recording' || url.host === 'montage') {
      return recordingMedia?.(url.host, id, request) ?? new Response(null, { status: 404 });
    }
    const capture = repo.get(id);
    if (!capture) return new Response('not found', { status: 404 });
    let file = capture.path;
    if (url.host === 'thumb') {
      const thumb = thumbPathFor(capture);
      if (fs.existsSync(thumb)) file = thumb;
    } else if (url.host === 'original') {
      // image d'origine pour la ré-édition (le fichier principal est aplati)
      const original = originalPathFor(capture);
      if (fs.existsSync(original)) file = original;
    }
    if (!fs.existsSync(file)) return new Response('gone', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });

  // Minuteurs et rappels tapés dans le lanceur : prêts avant lui, démarrés après.
  const reminders = setupReminders(ctx);
  const awake = setupAwake(ctx);
  // Casque et souris Logitech (G HUB) : pop-up quand il faut charger, touche Stream Deck.
  const batteries = setupBatteries(ctx);

  // Modules : la capture est le premier outil, l'hôte n'en code aucun en dur.
  registry.register(createScreenshotMainModule((handler) => { recordingMedia = handler; }));
  registry.register(createColorPickerMainModule());
  registry.register(createIconsMainModule());
  registry.register(createOcrMainModule());
  registry.register(createAiMainModule());
  registry.register(createClipboardMainModule());
  registry.register(createAutoclickerMainModule());
  registry.register(createAudioMainModule((handler) => { audioMedia = handler; }));
  registry.register(createLauncherMainModule());
  registry.register(createDesktopMainModule());
  registry.register(createWallpaperMainModule());
  await registry.activateAll(ctx);
  handleArgv = (argv) => {
    if (argv.includes('--desktop-new-zone')) {
      void ctx.runLocalCommand?.('desktop.newZone');
      return true;
    }
    if (argv.includes('--desktop-settings')) {
      showMainWindow({ view: 'tool', toolId: 'desktop' });
      return true;
    }
    return false;
  };
  const launchedFor = handleArgv(process.argv);

  registerHostIpc(ctx);
  const updater = setupUpdater(ctx, { onDisponible: noterMajDispo });
  // Le panel de la Passerelle : agent, apparence du hub, « Mes sites ».
  const passerelle = setupPasserelle(ctx, () => updater);
  setupStreamDeckPlugin();
  // Couleurs des touches Stream Deck : le plugin suit l'accent et le thème de l'app.
  localService.registerRoute('GET', /^\/theme$/, () => streamDeckTheme(settings.get().appearance, nativeTheme.shouldUseDarkColors));
  // Touche Stream Deck « Minuteur » : prévient aussi dans le logiciel quand il sonne.
  localService.registerRoute(
    'POST',
    /^\/streamdeck\/minuteur$/,
    (url) => {
      const nom = (url.searchParams.get('nom') ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 60);
      ctx.notify(i18n.t('streamdeck.timerDone'), nom || undefined);
      return { ok: true };
    },
    { nativeOnly: true }
  );
  localService.start();
  reminders.start();

  const statuses = shortcuts.applyAll();
  // Un raccourci laissé vide (nouvelles captures) n'est pas un conflit.
  const conflicts = statuses.filter((s) => s.accelerator && !s.ok);
  if (conflicts.length > 0) {
    ctx.notify(
      i18n.t('settings.shortcuts.conflict'),
      conflicts.map((c) => c.accelerator).join(' · '),
      { error: true, onClick: () => showMainWindow({ view: 'settings', section: 'shortcuts' }) }
    );
  }

  const tray = new TrayController(() => [awake.trayItem()]);
  tray.create(ctx, registry);

  // Synchronise l'enregistrement au démarrage avec le réglage courant.
  if (app.isPackaged) {
    const current = settings.get();
    app.setLoginItemSettings({
      openAtLogin: current.autostart,
      args: current.startMinimized ? ['--hidden'] : []
    });
  }

  app.on('will-quit', () => {
    passerelle.arreter();
    reminders.stop();
    awake.stop();
    batteries.stop();
    shortcuts.dispose();
    registry.deactivateAll();
    localService.stop();
    tray.destroy();
    notifications.dispose();
  });

  // premier lancement : fenêtre visible pour l'assistant (docs/02 §2.3)
  const startHidden =
    (process.argv.includes('--hidden') || launchedFor) && settings.get().firstRunDone;
  createMainWindow(!startHidden);

  // Expose applySettings aux tests manuels de dev (garde une référence).
  void applySettings;
}
