/**
 * Module « Fonds d'écran » (côté main) : fonds animés faits de couleurs,
 * posés derrière les icônes du bureau, un par écran.
 *
 * Pour ne jamais ralentir le PC :
 * - une petite fenêtre par écran, dessinée en petit par la carte graphique
 *   (renderer/modules/wallpaper/engine.ts), 15 à 30 images/s au plus ;
 * - l'animation d'un écran s'arrête dès qu'une fenêtre agrandie ou un jeu le
 *   cache, quand le PC est verrouillé ou en veille, et sur batterie (réglage) ;
 * - rien ne tourne quand le fond animé est éteint.
 */
import { BrowserWindow, dialog, ipcMain, nativeImage, powerMonitor, screen, type Display, type MenuItemConstructorOptions } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import {
  couleursPrincipales,
  defaultFondsReglages,
  ecransRecouverts,
  fondPourEcran,
  normalizeFondsReglages,
  type FondPause,
  type FondRendu,
  type FondsEtat,
  type FondsReglages
} from '../../../common/wallpaper';
import type { MainHostContext, MainToolModule } from '../../module-registry';
import { loadRenderer, preloadPath } from '../../windows';
import {
  cheminFondWindows,
  enPlace,
  ensureFondWin32,
  fenetresVisibles,
  fondWin32Error,
  garderOrdre,
  hwndOf,
  poserDerriereIcones,
  redessinerFondWindows
} from './win32';

const STORE_KEY = 'fonds.reglages';
/** Coup d'œil sur les fenêtres ouvertes (écrans cachés, Explorateur redémarré). */
const VEILLE_MS = 1500;

interface FenetreFond {
  win: BrowserWindow;
  ecranId: string;
  /** Rectangle de l'écran (pixels réels) au moment de la pose. */
  cle: string;
  pose: boolean;
  pause: FondPause;
  graine: number;
}

/** Rectangle d'un écran en pixels réels (Windows travaille en pixels réels). */
function rectReel(d: Display): { x: number; y: number; width: number; height: number } {
  if (process.platform !== 'win32') return d.bounds;
  return screen.dipToScreenRect(null, d.bounds);
}

function ecransTries(): Display[] {
  return [...screen.getAllDisplays()].sort((a, b) => a.bounds.x - b.bounds.x || a.bounds.y - b.bounds.y);
}

export function createWallpaperMainModule(): MainToolModule {
  let ctx: MainHostContext;
  let possible = false;
  let erreur: string | null = null;
  const fenetres = new Map<string, FenetreFond>();
  let veille: ReturnType<typeof setInterval> | null = null;
  let rebatir: ReturnType<typeof setTimeout> | null = null;
  let verrouille = false;
  let surBatterie = false;

  const kvGet = (): string | null => {
    const row = ctx.db.prepare('SELECT value FROM settings WHERE key = ?').get(STORE_KEY) as { value: string } | undefined;
    return row?.value ?? null;
  };
  const kvSet = (value: string): void => {
    ctx.db
      .prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
      .run(STORE_KEY, value);
  };

  let cache: FondsReglages | null = null;
  const reglages = (): FondsReglages => {
    if (cache) return cache;
    const raw = kvGet();
    try {
      cache = normalizeFondsReglages(raw ? JSON.parse(raw) : undefined);
    } catch {
      cache = defaultFondsReglages();
    }
    return cache;
  };
  const enregistrer = (r: FondsReglages): FondsReglages => {
    cache = normalizeFondsReglages(r);
    kvSet(JSON.stringify(cache));
    return cache;
  };

  const etat = (): FondsEtat => {
    const r = reglages();
    const principal = screen.getPrimaryDisplay().id;
    return {
      possible,
      erreur,
      ecrans: ecransTries().map((d) => {
        const reel = rectReel(d);
        const f = fenetres.get(String(d.id));
        return {
          id: String(d.id),
          nom: d.label || '',
          largeur: reel.width,
          hauteur: reel.height,
          principal: d.id === principal,
          fond: r.actif && f?.pose ? (fondPourEcran(r, String(d.id))?.id ?? null) : null,
          pause: f?.pause ?? null
        };
      })
    };
  };

  const diffuserEtat = (): void => ctx.broadcast('fonds:etat', etat());

  const rendu = (f: FenetreFond): FondRendu => {
    const r = reglages();
    return {
      fond: fondPourEcran(r, f.ecranId),
      fps: r.fluidite,
      pause: f.pause !== null,
      graine: f.graine
    };
  };
  const envoyer = (f: FenetreFond): void => {
    if (!f.win.isDestroyed()) f.win.webContents.send('fonds:rendu', rendu(f));
  };

  const fermer = (id: string): void => {
    const f = fenetres.get(id);
    fenetres.delete(id);
    if (f && !f.win.isDestroyed()) f.win.destroy();
  };
  const toutFermer = (): void => {
    const avait = fenetres.size > 0;
    for (const id of [...fenetres.keys()]) fermer(id);
    if (avait && possible) redessinerFondWindows();
  };

  const creer = (d: Display, graine: number): void => {
    const id = String(d.id);
    const fond = fondPourEcran(reglages(), id);
    const reel = rectReel(d);
    const win = new BrowserWindow({
      ...d.bounds,
      show: false,
      frame: false,
      transparent: false,
      backgroundColor: fond?.couleurs[0] ?? '#000000',
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      focusable: false,
      skipTaskbar: true,
      hasShadow: false,
      thickFrame: false,
      enableLargerThanScreen: true,
      title: 'MultiOutils — Fond animé',
      webPreferences: {
        preload: preloadPath(),
        contextIsolation: true,
        nodeIntegration: false,
        // L'animation s'arrête d'elle-même quand l'écran est caché (veille ci-dessous).
        backgroundThrottling: false,
        spellcheck: false
      }
    });
    const f: FenetreFond = { win, ecranId: id, cle: JSON.stringify(reel), pose: false, pause: null, graine };
    fenetres.set(id, f);
    win.on('closed', () => {
      if (fenetres.get(id)?.win === win) fenetres.delete(id);
    });
    win.webContents.on('render-process-gone', () => {
      // Plantage du dessin : on retire ce fond, Windows remet le sien.
      fermer(id);
      if (possible) redessinerFondWindows(fenetres.size === 0);
      erreur = ctx.i18n.t('fonds.error.crash');
      diffuserEtat();
    });
    win.once('ready-to-show', () => {
      if (win.isDestroyed()) return;
      const err = poserDerriereIcones(hwndOf(win.getNativeWindowHandle()), reel);
      if (err) {
        // Jamais de fenêtre plein écran devant les autres : on abandonne.
        erreur = ctx.i18n.t(`fonds.error.${err}`);
        fermer(id);
        diffuserEtat();
        return;
      }
      erreur = null;
      f.pose = true;
      win.showInactive();
      diffuserEtat();
    });
    loadRenderer(win, `fond/${encodeURIComponent(id)}`);
  };

  /** Ouvre, ferme ou met à jour les fenêtres selon les réglages et les écrans. */
  const appliquer = (): void => {
    const r = reglages();
    if (!r.actif || !possible) {
      toutFermer();
      arreterVeille();
      diffuserEtat();
      return;
    }
    const ecrans = ecransTries();
    const vus = new Set<string>();
    ecrans.forEach((d, i) => {
      const id = String(d.id);
      vus.add(id);
      const fond = fondPourEcran(r, id);
      const f = fenetres.get(id);
      if (!fond) {
        if (f) {
          fermer(id);
          redessinerFondWindows(fenetres.size === 0);
        }
        return;
      }
      if (f && f.cle !== JSON.stringify(rectReel(d))) fermer(id); // écran changé : on repose
      if (!fenetres.has(id)) creer(d, i);
      else envoyer(fenetres.get(id)!);
    });
    for (const id of [...fenetres.keys()]) if (!vus.has(id)) fermer(id);
    demarrerVeille();
    diffuserEtat();
  };

  /** Arrête ou relance l'animation de chaque écran. */
  const surveiller = (): void => {
    const r = reglages();
    if (!r.actif || fenetres.size === 0) return;
    // L'Explorateur a redémarré (ou le bureau a changé) : on repose tout.
    for (const f of fenetres.values()) {
      if (f.pose && !enPlace(hwndOf(f.win.getNativeWindowHandle()))) {
        toutFermer();
        setTimeout(appliquer, 1000);
        return;
      }
    }
    garderOrdre();
    const ecrans = ecransTries();
    const caches =
      r.pauseFenetre && !verrouille ? ecransRecouverts(ecrans.map(rectReel), fenetresVisibles()) : ecrans.map(() => false);
    let change = false;
    ecrans.forEach((d, i) => {
      const f = fenetres.get(String(d.id));
      if (!f) return;
      const pause: FondPause = verrouille
        ? 'verrou'
        : r.pauseBatterie && surBatterie
          ? 'batterie'
          : caches[i]
            ? 'fenetre'
            : null;
      if (pause !== f.pause) {
        f.pause = pause;
        envoyer(f);
        change = true;
      }
    });
    if (change) diffuserEtat();
  };

  const demarrerVeille = (): void => {
    if (veille) return;
    veille = setInterval(surveiller, VEILLE_MS);
    surveiller();
  };
  const arreterVeille = (): void => {
    if (veille) clearInterval(veille);
    veille = null;
  };

  const plusTard = (ms: number): void => {
    if (rebatir) clearTimeout(rebatir);
    rebatir = setTimeout(() => {
      rebatir = null;
      appliquer();
    }, ms);
  };

  /** Couleurs principales d'une image (fichier). */
  const couleursDe = (fichier: string): string[] => {
    if (!fichier || !fs.existsSync(fichier)) return [];
    let img = nativeImage.createFromPath(fichier);
    if (img.isEmpty()) img = nativeImage.createFromBuffer(fs.readFileSync(fichier));
    if (img.isEmpty()) return [];
    const petit = img.resize({ width: 96, quality: 'good' });
    // toBitmap : BGRA sous Windows et Linux (format natif de Skia).
    return couleursPrincipales(petit.toBitmap(), 4, 'bgra');
  };

  const basculer = (): void => {
    const r = reglages();
    enregistrer({ ...r, actif: !r.actif });
    ctx.broadcast('fonds:reglages', reglages());
    appliquer();
    ctx.events.emit('tray-refresh');
  };

  const onEcrans = (): void => plusTard(800);
  const onVerrou = (): void => {
    verrouille = true;
    surveiller();
  };
  const onDeverrou = (): void => {
    verrouille = false;
    surveiller();
  };
  const onBatterie = (): void => {
    surBatterie = true;
    surveiller();
  };
  const onSecteur = (): void => {
    surBatterie = false;
    surveiller();
  };
  const onReveil = (): void => {
    verrouille = false;
    plusTard(1500);
  };

  return {
    id: 'wallpaper',

    async activate(hostCtx: MainHostContext): Promise<void> {
      ctx = hostCtx;
      possible = await ensureFondWin32();
      if (!possible && fondWin32Error() !== 'platform') erreur = fondWin32Error();
      surBatterie = powerMonitor.isOnBatteryPower();

      ipcMain.handle('fonds:get', () => ({ reglages: reglages(), etat: etat() }));
      ipcMain.handle('fonds:set', (_e, value: unknown) => {
        const r = enregistrer(normalizeFondsReglages(value));
        appliquer();
        ctx.events.emit('tray-refresh');
        return r;
      });
      ipcMain.handle('fonds:couleursWindows', () => {
        let fichier = possible ? cheminFondWindows() : '';
        if (!fichier || !fs.existsSync(fichier)) {
          // Windows 10/11 garde une copie du fond ici (même pour un diaporama).
          const appdata = process.env['APPDATA'] ?? '';
          fichier = path.join(appdata, 'Microsoft', 'Windows', 'Themes', 'TranscodedWallpaper');
        }
        return couleursDe(fichier);
      });
      ipcMain.handle('fonds:couleursImage', async (e) => {
        const parent = BrowserWindow.fromWebContents(e.sender);
        const opts = {
          title: ctx.i18n.t('fonds.image.title'),
          properties: ['openFile' as const],
          filters: [{ name: ctx.i18n.t('fonds.image.filter'), extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif'] }]
        };
        const res = parent ? await dialog.showOpenDialog(parent, opts) : await dialog.showOpenDialog(opts);
        if (res.canceled || !res.filePaths[0]) return null;
        return couleursDe(res.filePaths[0]);
      });
      ipcMain.on('fonds:pret', (e, ecranId: unknown) => {
        const f = fenetres.get(String(ecranId));
        if (f && f.win.webContents === e.sender) envoyer(f);
      });

      screen.on('display-added', onEcrans);
      screen.on('display-removed', onEcrans);
      screen.on('display-metrics-changed', onEcrans);
      powerMonitor.on('lock-screen', onVerrou);
      powerMonitor.on('unlock-screen', onDeverrou);
      powerMonitor.on('suspend', onVerrou);
      powerMonitor.on('resume', onReveil);
      powerMonitor.on('on-battery', onBatterie);
      powerMonitor.on('on-ac', onSecteur);

      ctx.registerLocalCommand('fonds.toggle', basculer);
      // Laisse le bureau (et les zones) s'installer avant de poser les fonds.
      if (reglages().actif) plusTard(1200);
    },

    trayMenuItems(hostCtx: MainHostContext): MenuItemConstructorOptions[] {
      if (!possible) return [];
      const { t } = hostCtx.i18n;
      return [{ label: t(reglages().actif ? 'fonds.tray.off' : 'fonds.tray.on'), click: basculer }];
    },

    deactivate(): void {
      arreterVeille();
      if (rebatir) clearTimeout(rebatir);
      toutFermer();
      screen.removeListener('display-added', onEcrans);
      screen.removeListener('display-removed', onEcrans);
      screen.removeListener('display-metrics-changed', onEcrans);
      powerMonitor.removeListener('lock-screen', onVerrou);
      powerMonitor.removeListener('unlock-screen', onDeverrou);
      powerMonitor.removeListener('suspend', onVerrou);
      powerMonitor.removeListener('resume', onReveil);
      powerMonitor.removeListener('on-battery', onBatterie);
      powerMonitor.removeListener('on-ac', onSecteur);
    }
  };
}
