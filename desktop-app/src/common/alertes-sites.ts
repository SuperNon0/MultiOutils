/**
 * « Une panne de site te prévient sur le PC » : à chaque lecture de la liste
 * des sites (GET /api/lanceur/sites du hub, toutes les 2 min), on compare
 * l'état de chaque site avec celui de la lecture d'avant.
 *
 * - ok/maintenance → panne : « X ne répond plus » (reste à l'écran).
 * - panne → ok : « X répond de nouveau » (remplace la précédente).
 * - Une maintenance est voulue : pas de message.
 * - Le hub lui-même ne répond plus : message seulement après deux lectures
 *   ratées de suite, et si l'ordinateur a Internet.
 *
 * Tout ici est pur (testé) ; l'envoi des notifications est dans
 * main/passerelle/alertes.ts.
 */
import type { EtatSite, SiteLanceur } from './passerelle';

/** Lectures ratées de suite avant de dire que le hub ne répond plus. */
export const HUB_ECHECS_AVANT_ALERTE = 2;

export type AlerteSite =
  | { type: 'panne'; id: number; nom: string }
  | { type: 'retour'; id: number; nom: string }
  | { type: 'hub-panne' }
  | { type: 'hub-retour' };

export interface MemoireAlertes {
  /** Dernier état connu de chaque site (vide : pas encore de lecture). */
  etats: Record<number, EtatSite>;
  /** Lectures du hub ratées de suite. */
  echecsHub: number;
  /** Le message « le hub ne répond plus » est affiché. */
  hubSignale: boolean;
}

export function memoireVide(): MemoireAlertes {
  return { etats: {}, echecsHub: 0, hubSignale: false };
}

/**
 * Une lecture réussie de la liste. Au premier passage (lancement du
 * logiciel), un site déjà en panne est signalé une fois : c'est utile de le
 * savoir en allumant le PC.
 */
export function apresLecture(m: MemoireAlertes, sites: SiteLanceur[]): { memoire: MemoireAlertes; alertes: AlerteSite[] } {
  const alertes: AlerteSite[] = [];
  if (m.hubSignale) alertes.push({ type: 'hub-retour' });
  const etats: Record<number, EtatSite> = {};
  for (const s of sites) {
    etats[s.id] = s.etat;
    const avant = m.etats[s.id];
    if (s.etat === 'panne' && avant !== 'panne') alertes.push({ type: 'panne', id: s.id, nom: s.nom });
    else if (s.etat !== 'panne' && avant === 'panne') alertes.push({ type: 'retour', id: s.id, nom: s.nom });
  }
  return { memoire: { etats, echecsHub: 0, hubSignale: false }, alertes };
}

/**
 * Le hub n'a pas répondu. `enLigne` : l'ordinateur a une connexion (sinon
 * c'est Internet qui manque, pas le hub : on ne dit rien).
 */
export function apresEchec(m: MemoireAlertes, enLigne: boolean): { memoire: MemoireAlertes; alertes: AlerteSite[] } {
  if (!enLigne) return { memoire: { ...m, echecsHub: 0 }, alertes: [] };
  const echecsHub = m.echecsHub + 1;
  if (!m.hubSignale && echecsHub >= HUB_ECHECS_AVANT_ALERTE) {
    return { memoire: { ...m, echecsHub, hubSignale: true }, alertes: [{ type: 'hub-panne' }] };
  }
  return { memoire: { ...m, echecsHub }, alertes: [] };
}
