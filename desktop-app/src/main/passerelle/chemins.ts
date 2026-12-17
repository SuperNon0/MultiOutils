/**
 * Où vivent les fichiers partagés avec l'agent du panel (genre « logiciel ») :
 * %APPDATA%\MultiOutils\passerelle\ (voir logiciel.go de l'agent, dépôt
 * SuperNon0/site). Tout est écrit SANS droits administrateur.
 */
import { app } from 'electron';
import path from 'node:path';

/** %APPDATA%\MultiOutils\passerelle (agent.json, site.json, commun/, erreurs.jsonl…). */
export function dossierPasserelle(): string {
  return process.env.MO_PASSERELLE_DOSSIER || path.join(app.getPath('appData'), 'MultiOutils', 'passerelle');
}

/**
 * Dossier du logiciel donné à l'agent (celui qui contient passerelle.json) :
 * <installation>\resources une fois installé ; desktop-app/ en développement.
 */
export function dossierLogiciel(): string {
  return app.isPackaged ? process.resourcesPath : app.getAppPath();
}

/** Copie de secours de l'interface commune livrée dans l'installeur. */
export function dossierCommunSecours(): string {
  return app.isPackaged
    ? path.join(process.resourcesPath, 'commun')
    : path.join(app.getAppPath(), 'resources', 'commun');
}

export const fichier = (nom: string): string => path.join(dossierPasserelle(), nom);
