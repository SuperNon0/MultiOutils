/// <reference lib="dom" />
/**
 * Preload des vues « Mes sites » (contrat « hôte » v1 du hub, côté logiciel).
 *
 * Il expose window.passerelleHote = { nom, envoyer(message) } AVANT que la page
 * démarre (le site passe en mode intégré sans éclair de sa barre), et seulement
 * aux pages https du domaine des sites. Rien d'autre du logiciel n'est exposé :
 * pas de fichiers, pas de Node. Les messages de l'hôte arrivent au site par un
 * MessageEvent sur window.
 */
import { contextBridge, ipcRenderer } from 'electron';

const domaine = (process.argv.find((a) => a.startsWith('--mo-domaine=')) ?? '').slice('--mo-domaine='.length);
const ici = location.hostname.toLowerCase();
const duDomaine =
  location.protocol === 'https:' && !!domaine && (ici === domaine || ici.endsWith(`.${domaine}`));

if (duDomaine) {
  contextBridge.exposeInMainWorld('passerelleHote', {
    nom: 'multioutils',
    v: 1,
    envoyer(message: unknown): void {
      try {
        // copie simple (pas de fonctions ni d'objets du site)
        ipcRenderer.send('hote:message', JSON.parse(JSON.stringify(message ?? null)));
      } catch {
        // message impossible à copier : ignoré
      }
    }
  });
  ipcRenderer.on('hote:vers-site', (_e, message: unknown) => {
    window.postMessage(message, location.origin);
  });
  // Survol d'un menu dans la barre du logiciel : la page est téléchargée d'avance
  // (comme Chrome le fait au survol d'un lien), le clic l'affiche plus vite.
  ipcRenderer.on('hote:precharger', (_e, chemin: unknown) => {
    if (typeof chemin !== 'string' || !/^\/(?![/\\])[^\s\\<>"`]{0,500}$/.test(chemin)) return;
    const lien = document.createElement('link');
    lien.rel = 'prefetch';
    lien.href = new URL(chemin, location.origin).toString();
    (document.head ?? document.documentElement).appendChild(lien);
    setTimeout(() => lien.remove(), 60_000);
  });
}
