import { clipboard, dialog, ipcMain, nativeImage, screen, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type { CaptureType } from '@multioutils/shared';
import type {
  AppSettings,
  CaptureTakeOptions,
  LibraryAction,
  LibraryQuery,
  QuickbarAction,
  RegionRect,
  ShortcutId
} from '../../../common/types';
import type { MontageExport } from '../../../common/montage';
import type { MainHostContext, MainToolModule } from '../../module-registry';
import { CaptureRepo, originalPathFor, thumbPathFor } from '../../storage/captures';
import { FolderRepo } from '../../storage/folders';
import { TagRepo } from '../../storage/tags';
import { getMainWindow } from '../../windows';
import { CaptureEngine } from './capture';
import { QuickBarController } from './quickbar';
import { PinManager } from './pin';
import { besideRegion, regionBounds, resolveLive } from './live-pin';
import { Montage } from './montage';
import { RECORDINGS_FOLDER, RecordController } from './record';
import { copyText } from './copy-text';
import { RegionFlow, type RegionSelection } from './region';
import { RemoteClient } from './remote';
import { ScrollCapture } from './scrolling';
import { physicalSize } from './utils';
import { WindowPickerFlow } from './window-picker';

const SHORTCUT_IDS: ShortcutId[] = [
  'fullscreen',
  'region',
  'window',
  'delayed',
  'lastRegion',
  'scrolling',
  'record',
  'pin',
  'livePin',
  'text'
];

/**
 * Module « Capture d'écran » côté process main. Tout ce qui touche à la
 * capture vit ici : l'hôte n'en connaît que le contrat MainToolModule
 * (docs/00 §0.1, docs/01 §2).
 */
export function createScreenshotMainModule(
  registerMedia: (handler: (host: string, id: string, request: Request) => Promise<Response>) => void
): MainToolModule {
  let engine: CaptureEngine;
  let region: RegionFlow;
  let picker: WindowPickerFlow;
  let quickbar: QuickBarController;
  let repo: CaptureRepo;
  let folders: FolderRepo;
  let tags: TagRepo;
  let remote: RemoteClient;
  let pins: PinManager;
  let scroller: ScrollCapture;
  let recorder: RecordController;

  return {
    id: 'screenshot',

    activate(ctx: MainHostContext): void {
      repo = new CaptureRepo(ctx.db);
      folders = new FolderRepo(ctx.db);
      tags = new TagRepo(ctx.db);
      remote = new RemoteClient(ctx, repo, folders);
      quickbar = new QuickBarController();

      // Vidage automatique de la corbeille après N jours (docs/03 §7)
      try {
        repo.purgeTrash(ctx.settings.get().trashRetentionDays);
      } catch {
        // la purge ne doit jamais empêcher le démarrage
      }
      engine = new CaptureEngine(ctx, repo);
      const report = (err: unknown): void => {
        const msg = err instanceof Error ? err.message : String(err);
        ctx.notify(ctx.i18n.t('notif.captureError', { msg }), undefined, { error: true });
      };
      pins = new PinManager(ctx, {
        save: (image) => {
          try {
            const capture = engine.importImage(image, { quiet: true });
            ctx.notify(ctx.i18n.t('pin.saved'));
            return capture.id;
          } catch (err) {
            report(err);
            return null;
          }
        },
        edit: (captureId) =>
          ctx.showMainWindow({ view: 'tool', toolId: 'screenshot', captureId, action: 'edit' })
      });
      scroller = new ScrollCapture(ctx, (image) => {
        try {
          engine.saveImage(image);
        } catch (err) {
          report(err);
        }
      });
      recorder = new RecordController(ctx);
      const montage = new Montage(
        () => path.join(ctx.settings.get().storageDir, RECORDINGS_FOLDER),
        (progress) => ctx.broadcast('montage:progress', progress)
      );
      registerMedia((host, id, request) => montage.serve(host, id, request.headers.get('range')));
      ipcMain.handle('montage:list', () => montage.list());
      ipcMain.handle('montage:open', (_event, name: string) => montage.open(String(name)));
      ipcMain.handle('montage:export', async (_event, request: MontageExport) => {
        const name = await montage.export(request);
        ctx.broadcast('library:changed'); // la galerie montre aussi les enregistrements
        return name;
      });
      ipcMain.on('montage:close', () => montage.close());
      ipcMain.handle('montage:act', async (_event, name: string, action: 'open' | 'reveal' | 'trash') => {
        await montage.act(String(name), action);
        if (action === 'trash') ctx.broadcast('library:changed');
      });
      region = new RegionFlow((sel: RegionSelection) => {
        try {
          switch (sel.purpose) {
            case 'capture':
              engine.rememberRegion(sel.display, sel.rect);
              engine.saveImage(sel.image);
              break;
            case 'pin':
              pins.open(sel.image, {
                at: regionBounds(sel),
                scale: sel.image.getSize().width / sel.rect.width
              });
              break;
            case 'livePin':
              void resolveLive(sel)
                .then((live) => {
                  // Une fenêtre filmée ne voit pas l'épingle : elle peut se poser
                  // sur la zone. L'écran filmé, si : elle se met à côté.
                  const at = live.live.mode === 'window' ? regionBounds(sel) : besideRegion(sel);
                  pins.open(sel.image, {
                    at: at ?? undefined,
                    scale: sel.image.getSize().width / sel.rect.width,
                    live
                  });
                })
                .catch(report);
              break;
            case 'text':
              // points de l'image par point d'écran : moins d'agrandissement à 150 %
              void copyText(ctx, sel.image, sel.image.getSize().width / Math.max(1, sel.rect.width));
              break;
            case 'scroll':
              void scroller.run(sel).catch(report);
              break;
            case 'record':
              void recorder.start(sel, recordFormat).catch(report);
              break;
          }
        } catch (err) {
          sel.restore();
          report(err);
        }
      });
      // Format demandé pour l'enregistrement en cours de tracé.
      let recordFormat = ctx.settings.get().recordFormat;
      picker = new WindowPickerFlow((image, appName) => {
        try {
          engine.saveImage(image, { appName });
        } catch (err) {
          report(err);
        }
      });
      engine.setFlows({
        startRegion: (purpose = 'capture') => {
          if (scroller.active || recorder.active) return Promise.resolve();
          return region.start(ctx.settings.get().hideAppDuringCapture, purpose);
        },
        startWindowPicker: () => picker.start(ctx.settings.get().hideAppDuringCapture),
        toggleRecord: async (format) => {
          if (recorder.active) {
            recorder.stop();
            return;
          }
          if (scroller.active) return;
          recordFormat = format ?? ctx.settings.get().recordFormat;
          await region.start(true, 'record');
        }
      });
      engine.onCaptureSaved = (capture) => quickbar.show(capture);

      // Photo reçue du téléphone (module Presse-papiers → docs/00 §9.4) : on
      // l'importe dans la bibliothèque de captures. Le module Presse-papiers ne
      // référence jamais ce module directement : tout passe par ctx.events.
      ctx.events.on(
        'import-capture',
        (payload: { image: Electron.NativeImage; createdAt?: string }) => {
          try {
            engine.importImage(payload.image, { createdAt: payload.createdAt });
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            ctx.notify(ctx.i18n.t('notif.captureError', { msg }), undefined, { error: true });
          }
        }
      );

      // Raccourcis globaux du module (docs/00 §1.2)
      const settings = ctx.settings.get();
      const runs: Record<ShortcutId, () => void> = {
        fullscreen: () => void engine.take('fullscreen'),
        region: () => void engine.take('region'),
        window: () => void engine.take('window'),
        delayed: () => void engine.take('delayed'),
        lastRegion: () => void engine.take('lastRegion'),
        scrolling: () => void engine.take('scrolling'),
        record: () => void engine.take('record'),
        pin: () => void engine.take('pin'),
        livePin: () => void engine.take('livePin'),
        text: () => void engine.take('text')
      };
      for (const id of SHORTCUT_IDS) {
        ctx.shortcuts.register({
          id,
          accelerator: settings.shortcuts[id],
          run: runs[id]
        });
      }

      // Commandes du service localhost (Stream Deck, docs/00 §8)
      ctx.registerLocalCommand('capture.fullscreen', () => engine.take('fullscreen'));
      ctx.registerLocalCommand('capture.region', () => engine.take('region'));
      ctx.registerLocalCommand('capture.window', () => engine.take('window'));
      ctx.registerLocalCommand('capture.delayed', () => engine.take('delayed'));
      ctx.registerLocalCommand('capture.lastRegion', () => engine.take('lastRegion'));
      ctx.registerLocalCommand('capture.scrolling', () => engine.take('scrolling'));
      ctx.registerLocalCommand('capture.record', () => engine.take('record'));
      ctx.registerLocalCommand('capture.recordGif', () => engine.take('record', { format: 'gif' }));
      ctx.registerLocalCommand('capture.recordVideo', () => engine.take('record', { format: 'video' }));
      ctx.registerLocalCommand('capture.pin', () => engine.take('pin'));
      ctx.registerLocalCommand('capture.livePin', () => engine.take('livePin'));
      ctx.registerLocalCommand('capture.text', () => engine.take('text'));
      ctx.registerLocalCommand('capture.pinLast', () => pinLast());
      ctx.registerLocalCommand('capture.unpinAll', () => pins.closeAll());

      /** Épingle la dernière capture de la galerie. */
      const pinLast = (): void => {
        const capture = repo.latest();
        if (!capture) {
          ctx.notify(ctx.i18n.t('notif.noCapture'));
          return;
        }
        pinCapture(capture.id);
      };
      const pinCapture = (id: string): void => {
        const capture = repo.get(id);
        if (!capture || !fs.existsSync(capture.path)) return;
        pins.open(nativeImage.createFromPath(capture.path), { captureId: capture.id });
      };
      ctx.registerLocalCommand('library.open', () =>
        ctx.showMainWindow({ view: 'tool', toolId: 'screenshot' })
      );
      ctx.registerLocalCommand('clipboard.last', () => engine.lastToClipboard());

      // Réglages modifiés → resynchronise les accélérateurs
      ctx.events.on('settings-changed', (next: AppSettings) => {
        for (const id of SHORTCUT_IDS) {
          ctx.shortcuts.setAccelerator(id, next.shortcuts[id]);
        }
        ctx.shortcuts.applyAll();
      });

      // ── IPC du module ────────────────────────────────────────────────
      ipcMain.handle(
        'capture:take',
        (_event, type: CaptureType, opts?: CaptureTakeOptions) =>
          engine.take(type, opts)
      );

      ipcMain.handle('region:shot', (_event, displayId: string) =>
        region.shot(displayId)
      );
      ipcMain.on('region:select', (_event, displayId: string, rect: RegionRect) =>
        region.select(displayId, rect)
      );
      ipcMain.on('region:cancel', () => region.cancel());

      ipcMain.handle('picker:list', () => picker.list());
      ipcMain.on('picker:pick', (_event, sourceId: string) => picker.pick(sourceId));
      ipcMain.on('picker:cancel', () => picker.cancel());

      ipcMain.on('quickbar:hover', (_event, hovering: boolean) =>
        quickbar.hover(hovering)
      );
      ipcMain.handle(
        'quickbar:action',
        async (_event, captureId: string, action: QuickbarAction) => {
          switch (action) {
            case 'edit':
              quickbar.closeNow();
              ctx.showMainWindow({
                view: 'tool',
                toolId: 'screenshot',
                captureId,
                action: 'edit'
              });
              break;
            case 'copy':
              engine.copyToClipboard(captureId);
              quickbar.closeNow();
              break;
            case 'saveAs':
              quickbar.closeNow();
              await engine.saveCopyAs(captureId);
              break;
            case 'delete':
              repo.trash(captureId);
              ctx.broadcast('library:changed');
              ctx.notify(ctx.i18n.t('notif.deleted'));
              quickbar.closeNow();
              break;
            case 'send':
              quickbar.closeNow();
              await remote.sendMany([captureId]);
              break;
            case 'pin':
              quickbar.closeNow();
              pinCapture(captureId);
              break;
            case 'translate':
              // la feuille « Traduire (IA) » s'ouvre dans la fenêtre principale
              quickbar.closeNow();
              ctx.showMainWindow({
                view: 'tool',
                toolId: 'screenshot',
                captureId,
                action: 'translate'
              });
              break;
          }
        }
      );

      // ── Bibliothèque (docs/01 §5 : library:list / library:update) ───
      ipcMain.handle('library:list', (_event, query: LibraryQuery) =>
        repo.query({
          ...query,
          view: query?.view ?? 'library',
          sort: query?.sort ?? 'date'
        })
      );
      ipcMain.handle('library:update', async (_event, update: LibraryAction) => {
        switch (update.action) {
          case 'rename':
            repo.rename(update.id, update.name);
            break;
          case 'trash':
            for (const id of update.ids) repo.trash(id);
            break;
          case 'restore':
            for (const id of update.ids) repo.restore(id);
            break;
          case 'destroy':
            for (const id of update.ids) repo.destroy(id);
            break;
          case 'emptyTrash':
            repo.emptyTrash();
            break;
          case 'copy':
            engine.copyToClipboard(update.id);
            break;
          case 'saveAs':
            await engine.saveCopyAs(update.id);
            break;
          case 'pin':
            pinCapture(update.id);
            break;
          case 'reveal': {
            const capture = repo.get(update.id);
            if (capture) shell.showItemInFolder(capture.path);
            break;
          }
          case 'setFolder':
            repo.setFolder(update.ids, update.folderId);
            break;
          case 'favorite':
            repo.setFavorite(update.ids, update.value);
            break;
          case 'addTag':
            repo.addTag(update.ids, update.tagId);
            break;
          case 'removeTag':
            repo.removeTag(update.ids, update.tagId);
            break;
          case 'send':
            await remote.sendMany(update.ids);
            break;
          case 'export': {
            // export en lot : choisir un dossier, copier les fichiers
            const parent = getMainWindow();
            const options = {
              properties: ['openDirectory', 'createDirectory'] as Array<
                'openDirectory' | 'createDirectory'
              >
            };
            const result = parent
              ? await dialog.showOpenDialog(parent, options)
              : await dialog.showOpenDialog(options);
            const target = result.canceled ? null : (result.filePaths[0] ?? null);
            if (target) {
              for (const id of update.ids) {
                const capture = repo.get(id);
                if (!capture || !fs.existsSync(capture.path)) continue;
                let dest = path.join(target, path.basename(capture.path));
                for (let i = 2; fs.existsSync(dest); i++) {
                  const ext = path.extname(capture.path);
                  const base = path.basename(capture.path, ext);
                  dest = path.join(target, `${base}_${i}${ext}`);
                }
                fs.copyFileSync(capture.path, dest);
              }
            }
            break;
          }
        }
        ctx.broadcast('library:changed');
      });

      // ── Dossiers & étiquettes (docs/03) ─────────────────────────────
      ipcMain.handle('folders:list', () => folders.list());
      ipcMain.handle(
        'folders:create',
        (_event, name: string, parentId: string | null, color: string | null) =>
          folders.create(name, parentId, color)
      );
      ipcMain.handle(
        'folders:update',
        (_event, id: string, patch: { name?: string; color?: string | null }) => {
          folders.update(id, patch);
          ctx.broadcast('library:changed');
        }
      );
      ipcMain.handle('folders:delete', (_event, id: string) => {
        folders.delete(id);
        ctx.broadcast('library:changed');
      });

      ipcMain.handle('tags:list', () => tags.list());
      ipcMain.handle('tags:create', (_event, name: string, color: string | null) =>
        tags.create(name, color)
      );
      ipcMain.handle(
        'tags:update',
        (_event, id: string, patch: { name?: string; color?: string | null }) => {
          tags.update(id, patch);
          ctx.broadcast('library:changed');
        }
      );
      ipcMain.handle('tags:delete', (_event, id: string) => {
        tags.delete(id);
        ctx.broadcast('library:changed');
      });

      // ── Glisser-déposer natif (vers un dossier interne OU une autre app,
      //     docs/00 §6 « Glisser-déposer ») ──────────────────────────────
      ipcMain.on('library:startDrag', (event, ids: string[]) => {
        const captures = ids
          .map((id) => repo.get(id))
          .filter((c): c is NonNullable<typeof c> => c != null && fs.existsSync(c.path));
        if (captures.length === 0) return;
        let icon = nativeImage.createFromPath(thumbPathFor(captures[0]));
        if (icon.isEmpty()) icon = nativeImage.createFromPath(captures[0].path);
        if (!icon.isEmpty() && icon.getSize().width > 128) {
          icon = icon.resize({ width: 128 });
        }
        event.sender.startDrag({
          files: captures.map((c) => c.path),
          icon
        } as Electron.Item);
      });
      ipcMain.handle('library:dropPaths', (_event, paths: string[]) =>
        repo.idsByPaths(paths)
      );

      // ── Serveur distant (docs/00 §6) ─────────────────────────────────
      ipcMain.handle('remote:getConfig', () => remote.getConfig());
      ipcMain.handle('remote:setConfig', (_event, url: string, token?: string) => {
        remote.setConfig(url, token);
        ctx.broadcast('remote:configChanged', remote.getConfig());
        return remote.getConfig();
      });
      ipcMain.handle('remote:test', () => remote.test());

      // Résolution des fichiers pour le protocole mo-media:// de l'hôte
      ipcMain.handle('library:resolvePath', (_event, id: string) => {
        const capture = repo.get(id);
        return capture?.path ?? null;
      });

      // ── Éditeur (docs/00 §2.3) ───────────────────────────────────────
      // Enregistre le calque d'annotations et, si fourni, écrase le fichier
      // image aplati (+ vignette + métadonnées).
      ipcMain.handle(
        'editor:save',
        (
          _event,
          payload: { id: string; annotations: string | null; dataUrl?: string }
        ) => {
          const capture = repo.get(payload.id);
          if (!capture) return false;
          if (payload.dataUrl) {
            // Préserve l'image ORIGINALE avant le premier écrasement : la
            // ré-édition repart toujours des pixels d'origine (docs/06).
            const original = originalPathFor(capture);
            if (!fs.existsSync(original) && fs.existsSync(capture.path)) {
              fs.mkdirSync(path.dirname(original), { recursive: true });
              fs.copyFileSync(capture.path, original);
            }
            const image = nativeImage.createFromDataURL(payload.dataUrl);
            if (!image.isEmpty()) {
              const ext = path.extname(capture.path).toLowerCase();
              const buffer =
                ext === '.jpg' || ext === '.jpeg'
                  ? image.toJPEG(ctx.settings.get().jpgQuality)
                  : image.toPNG();
              // Écriture dans un fichier voisin puis remplacement : un disque
              // plein ou une coupure ne laisse jamais une image tronquée.
              const tmp = `${capture.path}.${process.pid}.tmp`;
              try {
                fs.writeFileSync(tmp, buffer);
                fs.renameSync(tmp, capture.path);
              } catch (err) {
                fs.rmSync(tmp, { force: true });
                throw err;
              }
              const { width, height } = image.getSize();
              repo.updateImageMeta(payload.id, {
                width,
                height,
                sizeBytes: buffer.byteLength
              });
              try {
                const thumb = thumbPathFor(capture);
                fs.mkdirSync(path.dirname(thumb), { recursive: true });
                const resized =
                  width > 480 ? image.resize({ width: 480 }) : image;
                fs.writeFileSync(thumb, resized.toPNG());
              } catch {
                // vignette = cache, ne bloque pas l'enregistrement
              }
            }
          }
          // Annotations enregistrées seulement une fois l'image écrite.
          repo.setAnnotations(payload.id, payload.annotations);
          ctx.broadcast('library:changed');
          return true;
        }
      );

      // « Enregistrer sous… » / « Exporter » depuis l'éditeur.
      ipcMain.handle(
        'editor:export',
        async (
          _event,
          payload: { id: string; dataUrl: string; ext: 'png' | 'jpg' | 'webp' }
        ) => {
          const capture = repo.get(payload.id);
          const base = capture
            ? path.basename(capture.filename, path.extname(capture.filename))
            : 'capture';
          const parent = getMainWindow();
          const options = {
            defaultPath: `${base}.${payload.ext}`,
            filters: [
              { name: payload.ext.toUpperCase(), extensions: [payload.ext] }
            ]
          };
          const result = parent
            ? await dialog.showSaveDialog(parent, options)
            : await dialog.showSaveDialog(options);
          if (result.canceled || !result.filePath) return false;
          const base64 = payload.dataUrl.split(',')[1] ?? '';
          fs.writeFileSync(result.filePath, Buffer.from(base64, 'base64'));
          return true;
        }
      );

      // Copie de l'image aplatie dans le presse-papier.
      ipcMain.handle('editor:copy', (_event, dataUrl: string) => {
        const image = nativeImage.createFromDataURL(dataUrl);
        if (!image.isEmpty()) {
          clipboard.writeImage(image);
          ctx.notify(ctx.i18n.t('notif.copied'));
        }
      });
    },

    trayMenuItems(ctx: MainHostContext) {
      const { t } = ctx.i18n;
      const settings = ctx.settings.get();
      const displays = screen.getAllDisplays();

      const items: Electron.MenuItemConstructorOptions[] = [
        {
          label: t('tray.capture.fullscreen'),
          accelerator: settings.shortcuts.fullscreen,
          registerAccelerator: false,
          click: () => void engine.take('fullscreen')
        },
        {
          label: t('tray.capture.region'),
          accelerator: settings.shortcuts.region,
          registerAccelerator: false,
          click: () => void engine.take('region')
        },
        {
          label: t('tray.capture.window'),
          accelerator: settings.shortcuts.window,
          registerAccelerator: false,
          click: () => void engine.take('window')
        },
        {
          label: t('tray.capture.delayed', { s: settings.delayedSeconds }),
          accelerator: settings.shortcuts.delayed,
          registerAccelerator: false,
          click: () => void engine.take('delayed')
        },
        {
          label: t('tray.capture.more'),
          submenu: [
            {
              label: t('tray.capture.lastRegion'),
              accelerator: settings.shortcuts.lastRegion || undefined,
              registerAccelerator: false,
              enabled: settings.lastRegion !== null,
              click: () => void engine.take('lastRegion')
            },
            {
              label: t('tray.capture.text'),
              accelerator: settings.shortcuts.text || undefined,
              registerAccelerator: false,
              click: () => void engine.take('text')
            },
            {
              label: t('tray.capture.scrolling'),
              accelerator: settings.shortcuts.scrolling || undefined,
              registerAccelerator: false,
              click: () => void engine.take('scrolling')
            },
            recorder.active
              ? { label: t('tray.capture.recordStop'), click: () => recorder.stop() }
              : {
                  label: t('tray.capture.recordGif'),
                  click: () => void engine.take('record', { format: 'gif' })
                },
            ...(recorder.active
              ? []
              : [
                  {
                    label: t('tray.capture.recordVideo'),
                    click: () => void engine.take('record', { format: 'video' })
                  }
                ]),
            { type: 'separator' },
            {
              label: t('tray.capture.pin'),
              accelerator: settings.shortcuts.pin || undefined,
              registerAccelerator: false,
              click: () => void engine.take('pin')
            },
            {
              label: t('tray.capture.livePin'),
              accelerator: settings.shortcuts.livePin || undefined,
              registerAccelerator: false,
              click: () => void engine.take('livePin')
            },
            ...(pins.count > 0
              ? [{ label: t('tray.capture.unpinAll'), click: () => pins.closeAll() }]
              : [])
          ]
        }
      ];

      if (displays.length > 1) {
        items.push({
          label: t('tray.capture.screenMenu'),
          submenu: displays.map((display, i) => {
            const size = physicalSize(display);
            return {
              label: t('tray.capture.screenItem', {
                n: i + 1,
                w: size.width,
                h: size.height
              }),
              click: () => void engine.take('screen', { displayId: display.id })
            };
          })
        });
      }

      items.push(
        { type: 'separator' },
        {
          label: t('tray.openLibrary'),
          click: () => ctx.showMainWindow({ view: 'tool', toolId: 'screenshot' })
        },
        {
          label: t('tray.lastToClipboard'),
          click: () => engine.lastToClipboard()
        }
      );
      return items;
    }
  };
}
