/**
 * Accès en lecture à « Mes sites » pour les autres parties du logiciel
 * (le lanceur Alt+Espace), sans qu'elles dépendent de la Passerelle.
 */
import type { EtatSites } from '../../common/passerelle';

export interface SourceSites {
  etat(): EtatSites;
}

let source: SourceSites | null = null;

export function definirSourceSites(s: SourceSites | null): void {
  source = s;
}

export function sourceSites(): SourceSites | null {
  return source;
}
