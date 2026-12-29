/**
 * Le logiciel dans la Passerelle (cahier « Lanceur MultiOutils, partie 2 ») :
 * agent du panel (M1), apparence venue du hub (M2), « Mes sites » (M3 à M9).
 * Le lien actuel logiciel → site MultiOutils (captures, clips, jetons mo_)
 * n'est pas touché : il vit à côté, dans ses modules.
 */
import { app, ipcMain, type Rectangle } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type { ApparenceHub, EtatPanel, MessageHote } from '../../common/passerelle';
import type { AppSettings } from '../../common/types';
import { applySettings } from '../ipc';
import type { MainHostContext } from '../module-registry';
import { normalizeAppearance } from '../settings';
import type { UpdaterControl } from '../updater';
import { getMainWindow, inkBackground, preloadPath } from '../windows';
import { AgentLogiciel, lireSiteJson, noterErreur, noterMajDispo } from './agent';
import { creerAlertesSites } from './alertes';
import { dossierLogiciel, dossierPasserelle, fichier } from './chemins';
import { sourceCommun } from './commun';
import { definirSourceSites } from './registre';
import { MesSites } from './sites';

/** La recherche GitHub est relancée en fond quand l'agent est là (pastille du hub). */
const VERIFIER_MAJ_MS = 6 * 3600_000;

export interface Passerelle {
  sites: MesSites;
  arreter(): void;
}

export function setupPasserelle(ctx: MainHostContext, updater: () => UpdaterControl | null): Passerelle {
  const sitesPreload = path.join(path.dirname(preloadPath()), 'sites.js');
  // « Une panne de site te prévient sur le PC » (Réglages → Notifications → Sites)
  const alertes = creerAlertesSites(ctx);
  const sites = new MesSites(
    {
      fenetre: getMainWindow,
      choix: () => ctx.settings.get().mesSites ?? { masques: [], ordre: [] },
      fond: inkBackground,
      // l'état des sites va aussi aux zones « Mes sites » du bureau
      envoyer: (canal, donnees) =>
        canal === 'sites:etat' ? ctx.broadcast(canal, donnees) : getMainWindow()?.webContents.send(canal, donnees),
      onConnecte: () => void synchroniserApparence(),
      onLecture: (liste) => alertes.lecture(liste)
    },
    path.join(app.getPath('userData'), 'mes-sites.json'),
    sitesPreload
  );
  definirSourceSites(sites);

  // ── Apparence : celle de Noë sur le hub, dans les deux sens ───────────
  let apparenceHub: ApparenceHub | null = null;
  let dernierEnvoi = 0;
  const recevoirApparence = (a: ApparenceHub | null): void => {
    if (!a || typeof a.t !== 'number') return;
    apparenceHub = a;
    const ici = ctx.settings.get().appearance;
    if (a.t > (ici.t ?? 0)) {
      dernierEnvoi = a.t; // venue du hub : rien à renvoyer
      applySettings(ctx, { appearance: normalizeAppearance(a) });
    }
  };
  const envoyerApparence = async (a: AppSettings['appearance']): Promise<void> => {
    if (!a.t || a.t <= dernierEnvoi || a.t <= (apparenceHub?.t ?? 0)) return;
    dernierEnvoi = a.t;
    try {
      const corps = { accent: a.accent, theme: a.theme, taille: a.taille, contraste: a.contraste, mouvement: a.mouvement, t: a.t };
      const r = await sites.appelHub('/api/apparence', { method: 'PUT', body: JSON.stringify(corps) });
      if (r.ok) apparenceHub = corps;
    } catch {
      // hors ligne ou pas connecté : le hub la reprendra au prochain choix
    }
  };
  /** Après une connexion : l'apparence du compte (plus récente que site.json ?). */
  const synchroniserApparence = async (): Promise<void> => {
    try {
      const r = await sites.appelHub('/api/apparence');
      if (!r.ok) return;
      const a = ((await r.json()) as { apparence?: ApparenceHub | null }).apparence ?? null;
      if (a) recevoirApparence(a);
      void envoyerApparence(ctx.settings.get().appearance);
    } catch {
      // rien
    }
  };
  ctx.events.on('settings-changed', (s: AppSettings) => void envoyerApparence(s.appearance));

  // ── Agent ──────────────────────────────────────────────────────────────
  const agent = new AgentLogiciel({
    onSiteJson: (s) => {
      sites.regler(s.hub);
      recevoirApparence(s.apparence);
      getMainWindow()?.webContents.send('panel:change');
    },
    onDemandeMaj: () => {
      void updater()?.mettreAJour();
    }
  });
  const premier = lireSiteJson();
  if (premier) sites.regler(premier.hub);
  agent.demarrer();
  sites.demarrer();

  // Recherche GitHub en fond quand l'agent est là : le hub montre « nouvelle version ».
  const verifierMaj = (): void => {
    if (agent.installe && app.isPackaged) void updater()?.verifier();
  };
  const verifMaj = setInterval(verifierMaj, VERIFIER_MAJ_MS);
  setTimeout(verifierMaj, 60_000);

  // ── IPC ────────────────────────────────────────────────────────────────
  ipcMain.handle('sites:etat', () => ({ etat: sites.etat(), logos: sites.logos() }));
  ipcMain.on('sites:ouvrir', (_e, id: unknown, chemin: unknown) => {
    if (typeof id === 'number') sites.ouvrir(id, typeof chemin === 'string' ? chemin : undefined);
  });
  ipcMain.on('sites:ouvrir-fenetre', (_e, id: unknown) => {
    if (typeof id === 'number' && (id === 0 || sites.etat().tous.some((s) => s.id === id))) ctx.showMainWindow({ view: 'site', siteId: id });
  });
  ipcMain.on('sites:quitter', () => sites.quitter());
  ipcMain.on('sites:zone', (_e, id: unknown, zone: Rectangle | null) => {
    if (typeof id === 'number') sites.reglerZone(id, zone && typeof zone === 'object' ? zone : null);
  });
  ipcMain.on('sites:ouvrir-a-cote', (_e, id: unknown, chemin: unknown) => {
    if (typeof id === 'number') sites.ouvrirACote(id, typeof chemin === 'string' ? chemin : undefined);
  });
  ipcMain.on('sites:fermer-cote', (_e, id: unknown) => {
    if (typeof id === 'number') sites.fermerCote(id);
  });
  ipcMain.on('sites:echanger', () => sites.echanger());
  ipcMain.handle('sites:couvrir', (_e, oui: boolean) => sites.couvrir(Boolean(oui)));
  ipcMain.on('sites:precharger', (_e, id: unknown, chemin: unknown) => {
    if (typeof id === 'number' && typeof chemin === 'string') sites.precharger(id, chemin);
  });
  ipcMain.on('sites:recharger', (_e, id: unknown) => sites.recharger(typeof id === 'number' ? id : undefined));
  ipcMain.on('sites:retour', () => sites.retour());
  ipcMain.on('sites:chercher', (_e, texte: unknown) => {
    const m: MessageHote = { passerelle: 'chercher', texte: String(texte ?? '').slice(0, 200), v: 1 };
    sites.versSite(m);
  });
  ipcMain.handle('sites:rafraichir', () => sites.rafraichir());
  ipcMain.handle('sites:deconnecter', () => sites.deconnecter());
  ipcMain.handle('panel:etat', (): EtatPanel => {
    const s = lireSiteJson();
    return {
      agentInstalle: agent.installe,
      agentLance: agent.lance,
      siteJson: s?.recu ?? '',
      commun: sourceCommun(),
      hub: sites.etat().hub,
      dossier: dossierPasserelle(),
      dossierLogiciel: dossierLogiciel()
    };
  });
  ipcMain.on('panel:erreur', (e, err: { message?: unknown; detail?: unknown; chemin?: unknown }) => {
    let fenetre = '';
    try {
      fenetre = new URL(e.sender.getURL()).hash.replace(/^#\/?/, '').split('/')[0] || 'fenêtre principale';
    } catch {
      fenetre = 'fenêtre';
    }
    noterErreur({
      message: String(err?.message ?? ''),
      detail: String(err?.detail ?? ''),
      chemin: String(err?.chemin ?? '') || fenetre
    });
  });

  // ── Touche Stream Deck « État d'un site » ─────────────────────────────
  ctx.registerLocalRoute('GET', /^\/passerelle\/sites$/, async (url) => {
    if (url.searchParams.get('relire') === '1') await sites.rafraichir();
    const e = sites.etat();
    return {
      horsLigne: e.horsLigne,
      connexion: e.connexion,
      sites: e.tous.map((s) => ({
        id: s.id,
        nom: s.nom,
        etat: s.etat,
        version: s.version,
        nouvelleVersion: s.nouvelle_version,
        logo: sites.logos()[s.id] ?? ''
      }))
    };
  });
  ctx.registerLocalRoute(
    'POST',
    /^\/passerelle\/ouvrir$/,
    (url) => {
      const id = Number(url.searchParams.get('id'));
      if (!Number.isInteger(id) || id < 0 || (id !== 0 && !sites.etat().tous.some((s) => s.id === id))) return { ok: false };
      ctx.showMainWindow({ view: 'site', siteId: id });
      return { ok: true };
    },
    { nativeOnly: true }
  );

  // L'agent relève les erreurs dans ce dossier : il doit exister dès qu'il est installé.
  if (fs.existsSync(fichier('agent.json'))) fs.mkdirSync(dossierPasserelle(), { recursive: true });

  return {
    sites,
    arreter() {
      clearInterval(verifMaj);
      sites.arreter();
      agent.arreter();
    }
  };
}

export { noterMajDispo };
