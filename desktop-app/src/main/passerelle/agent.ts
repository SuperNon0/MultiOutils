/**
 * Le logiciel dans le panel de la Passerelle (M1 du cahier) : il lance l'agent
 * Windows du hub avec lui et l'arrête en quittant, et parle avec lui par des
 * fichiers dans %APPDATA%\MultiOutils\passerelle\ (contrat de logiciel.go) :
 *
 *   site.json          écrit par l'agent : configuration, apparence de Noë, hub
 *   commun/v1/         copie de l'interface commune (style), écrite par l'agent
 *   erreurs.jsonl      écrit ici : une erreur par ligne {t, message, detail, chemin}
 *   maj-dispo.json     écrit ici quand la recherche GitHub trouve une version
 *   demande-maj.json   écrit par l'agent (« Mettre à jour » du hub) : on lance
 *                      NOTRE mise à jour (GitHub), puis on l'efface
 *
 * L'agent est installé par la commande PowerShell du hub (Nouveau site →
 * Logiciel PC) : il n'y a rien à faire ici tant qu'agent.json n'existe pas.
 */
import { app } from 'electron';
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { ApparenceHub } from '../../common/passerelle';
import { HUB_PAR_DEFAUT } from '../../common/passerelle';
import { dossierPasserelle, fichier } from './chemins';

const AGENT_EXE = 'passerelle-agent.exe';
/** Relance après un arrêt : l'agent s'arrête exprès après sa propre mise à jour. */
const RELANCE_MS = [3_000, 10_000, 30_000, 120_000];
const ERREURS_MAX_OCTETS = 2 * 1024 * 1024;
const ERREURS_PAR_MINUTE = 30;

export interface SiteJson {
  hub: string;
  apparence: ApparenceHub | null;
  /** Date (ISO) de la dernière écriture de site.json. */
  recu: string;
}

export interface AgentOptions {
  /** site.json a changé (apparence, hub…). */
  onSiteJson(s: SiteJson): void;
  /** L'agent demande la mise à jour du logiciel. */
  onDemandeMaj(): void;
}

// ── Erreurs (journal d'erreurs regroupé du hub) ──────────────────────────

let derniere = { cle: '', t: 0 };
let fenetre = { debut: 0, n: 0 };

/**
 * Note une erreur du logiciel là où l'agent la relève. Jamais d'exception :
 * un journal qui échoue ne doit rien casser.
 */
export function noterErreur(e: { message: string; detail?: string; chemin?: string }): void {
  try {
    const message = String(e.message || '').slice(0, 500).trim();
    if (!message) return;
    const now = Date.now();
    // la même erreur en boucle ne remplit pas le journal
    const cle = `${message}|${e.chemin ?? ''}`;
    if (cle === derniere.cle && now - derniere.t < 60_000) return;
    derniere = { cle, t: now };
    if (now - fenetre.debut > 60_000) fenetre = { debut: now, n: 0 };
    if (++fenetre.n > ERREURS_PAR_MINUTE) return;
    const dossier = dossierPasserelle();
    if (!fs.existsSync(dossier)) return; // pas d'agent : rien à relever
    const f = path.join(dossier, 'erreurs.jsonl');
    try {
      // fichier trop gros : on repart de zéro (l'agent relit alors depuis le début)
      if (fs.statSync(f).size > ERREURS_MAX_OCTETS) fs.writeFileSync(f, '');
    } catch {
      // pas encore de fichier
    }
    const ligne = {
      t: now / 1000,
      message,
      detail: String(e.detail ?? '').slice(0, 8000),
      chemin: String(e.chemin ?? '').slice(0, 300),
      version: app.getVersion()
    };
    fs.appendFileSync(f, JSON.stringify(ligne) + '\n');
  } catch {
    // journal indisponible : tant pis
  }
}

/** Erreurs du processus principal, sans changer son comportement. */
export function surveillerErreursPrincipal(): void {
  process.on('uncaughtExceptionMonitor', (err) =>
    noterErreur({ message: err?.message ?? String(err), detail: err?.stack, chemin: 'processus principal' })
  );
  process.on('unhandledRejection', (reason) => {
    const err = reason instanceof Error ? reason : new Error(String(reason));
    noterErreur({ message: err.message, detail: err.stack, chemin: 'processus principal (promesse)' });
  });
  app.on('render-process-gone', (_e, wc, details) => {
    if (details.reason === 'clean-exit') return;
    noterErreur({
      message: `Une fenêtre s'est arrêtée (${details.reason})`,
      detail: `code ${details.exitCode}`,
      chemin: safeUrl(wc.getURL())
    });
  });
  app.on('child-process-gone', (_e, details) => {
    if (details.reason === 'clean-exit' || details.reason === 'killed') return;
    noterErreur({ message: `Processus ${details.type} arrêté (${details.reason})`, chemin: details.name ?? '' });
  });
}

/** Adresse sans paramètres ni fragment (rien de personnel dans le journal). */
function safeUrl(u: string): string {
  try {
    const x = new URL(u);
    if (x.protocol === 'file:') return x.hash.replace(/^#\/?/, '') || 'fenêtre principale';
    return `${x.origin}${x.pathname}`;
  } catch {
    return '';
  }
}

// ── Mises à jour vues par l'agent ────────────────────────────────────────

/** La recherche GitHub a trouvé une nouvelle version : l'agent la montre au hub. */
export function noterMajDispo(version: string): void {
  try {
    if (!fs.existsSync(dossierPasserelle()) || !/^[0-9][0-9A-Za-z.+-]{0,39}$/.test(version)) return;
    ecrireAtomique(fichier('maj-dispo.json'), JSON.stringify({ version }));
  } catch {
    // rien de grave
  }
}

function ecrireAtomique(chemin: string, contenu: string): void {
  const tmp = `${chemin}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, contenu);
  fs.renameSync(tmp, chemin);
}

// ── site.json ────────────────────────────────────────────────────────────

export function lireSiteJson(): SiteJson | null {
  try {
    const f = fichier('site.json');
    const brut = JSON.parse(fs.readFileSync(f, 'utf8')) as Record<string, unknown>;
    const hub = typeof brut.hub === 'string' && /^https:\/\/[^/]+$/.test(brut.hub.replace(/\/+$/, ''))
      ? brut.hub.replace(/\/+$/, '')
      : HUB_PAR_DEFAUT;
    const a = brut.apparence && typeof brut.apparence === 'object' ? (brut.apparence as ApparenceHub) : null;
    return { hub, apparence: a, recu: fs.statSync(f).mtime.toISOString() };
  } catch {
    return null;
  }
}

// ── L'agent ──────────────────────────────────────────────────────────────

export class AgentLogiciel {
  private enfant: ChildProcess | null = null;
  private arret = false;
  private essais = 0;
  private minuteur: NodeJS.Timeout | null = null;
  private veille: fs.FSWatcher | null = null;
  private sonde: NodeJS.Timeout | null = null;
  private empreinteSite = '';

  constructor(private readonly o: AgentOptions) {}

  get installe(): boolean {
    return fs.existsSync(fichier('agent.json')) && fs.existsSync(fichier(AGENT_EXE));
  }

  get lance(): boolean {
    return !!this.enfant && this.enfant.exitCode === null;
  }

  demarrer(): void {
    this.arret = false;
    this.surveillerFichiers();
    if (process.platform === 'win32') this.lancer();
  }

  /** Relit l'état (après l'installation de l'agent par la commande du hub). */
  relancerSiBesoin(): void {
    if (!this.lance && !this.arret && process.platform === 'win32') this.lancer();
  }

  private lancer(): void {
    if (this.lance || !this.installe) return;
    const exe = fichier(AGENT_EXE);
    try {
      const enfant = spawn(exe, [], {
        cwd: dossierPasserelle(),
        windowsHide: true,
        stdio: 'ignore',
        detached: false
      });
      this.enfant = enfant;
      const debut = Date.now();
      enfant.on('error', (err) => {
        noterErreur({ message: "L'agent du panel ne démarre pas", detail: err.message, chemin: 'agent' });
        // Jamais lancé : pas d'événement « exit » à attendre pour réessayer.
        if (enfant.pid === undefined) this.prevoirRelance(enfant);
      });
      enfant.on('exit', (code) => {
        if (this.arret) return;
        // tourné plus de 5 minutes : on repart du plus court délai
        if (Date.now() - debut > 5 * 60_000) this.essais = 0;
        if (code !== 0 && this.essais >= 2) {
          noterErreur({ message: `L'agent du panel s'est arrêté (code ${code ?? '?'})`, chemin: 'agent' });
        }
        this.prevoirRelance(enfant);
      });
    } catch (err) {
      noterErreur({ message: "L'agent du panel ne démarre pas", detail: String(err), chemin: 'agent' });
    }
  }

  private prevoirRelance(enfant: ChildProcess): void {
    if (this.enfant === enfant) this.enfant = null;
    if (this.arret || this.minuteur) return;
    const attente = RELANCE_MS[Math.min(this.essais++, RELANCE_MS.length - 1)];
    this.minuteur = setTimeout(() => {
      this.minuteur = null;
      this.lancer();
    }, attente);
  }

  arreter(): void {
    this.arret = true;
    if (this.minuteur) clearTimeout(this.minuteur);
    this.minuteur = null;
    if (this.sonde) clearInterval(this.sonde);
    this.veille?.close();
    this.veille = null;
    const e = this.enfant;
    this.enfant = null;
    if (e && e.exitCode === null) {
      try {
        e.kill();
      } catch {
        // déjà arrêté
      }
    }
  }

  /** site.json et demande-maj.json : surveillés (événements + sondage, plus sûr sous Windows). */
  private surveillerFichiers(): void {
    const verifier = (): void => {
      this.verifierSiteJson();
      this.verifierDemandeMaj();
      // agent installé pendant que le logiciel tourne : on le lance
      if (!this.lance && !this.minuteur && process.platform === 'win32' && this.installe) this.lancer();
    };
    verifier();
    try {
      fs.mkdirSync(dossierPasserelle(), { recursive: true });
      this.veille = fs.watch(dossierPasserelle(), { persistent: false }, (_t, nom) => {
        if (nom === 'site.json' || nom === 'demande-maj.json') setTimeout(verifier, 200);
      });
    } catch {
      // pas de surveillance : le sondage suffit
    }
    this.sonde = setInterval(verifier, 30_000);
  }

  private verifierSiteJson(): void {
    const s = lireSiteJson();
    if (!s) return;
    const empreinte = JSON.stringify([s.hub, s.apparence]);
    if (empreinte === this.empreinteSite) return;
    this.empreinteSite = empreinte;
    this.o.onSiteJson(s);
  }

  private verifierDemandeMaj(): void {
    const f = fichier('demande-maj.json');
    if (!fs.existsSync(f)) return;
    try {
      fs.unlinkSync(f);
    } catch {
      return; // pas pu l'effacer : on réessaiera, sans lancer deux fois
    }
    this.o.onDemandeMaj();
  }
}
