/// <reference lib="dom" />
/**
 * Preload de la fenêtre de la caméra Home Assistant (touche caméra du Stream Deck).
 *
 * La fenêtre n'a pas de barre : la page la déplace, change sa taille, la ferme
 * ou la décroche du premier plan par ces quelques messages. Rien d'autre du
 * logiciel n'est exposé : pas de fichiers, pas de Node.
 */
import { contextBridge, ipcRenderer } from 'electron';

const nombre = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

contextBridge.exposeInMainWorld('cameraFenetre', {
  deplacer(dx: unknown, dy: unknown): void {
    ipcRenderer.send('camera:deplacer', Math.round(nombre(dx)), Math.round(nombre(dy)));
  },
  zoom(pas: unknown, fx: unknown, fy: unknown): void {
    ipcRenderer.send('camera:zoom', Math.max(-5, Math.min(5, nombre(pas))), nombre(fx), nombre(fy));
  },
  format(largeur: unknown, hauteur: unknown): void {
    ipcRenderer.send('camera:format', nombre(largeur), nombre(hauteur));
  },
  fermer(): void {
    ipcRenderer.send('camera:fermer');
  },
  /** Devant les autres fenêtres ou non ; rend le nouvel état. */
  devant(): Promise<boolean> {
    return ipcRenderer.invoke('camera:devant') as Promise<boolean>;
  },
  estDevant(): Promise<boolean> {
    return ipcRenderer.invoke('camera:estDevant') as Promise<boolean>;
  }
});
