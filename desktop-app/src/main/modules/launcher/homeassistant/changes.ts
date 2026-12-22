/**
 * Dernier changement de chaque entité HA, pour l'attente longue du Stream Deck :
 * une touche n'est réveillée que par les entités qu'elle affiche, et plus par
 * chaque capteur de la maison.
 */
export class EntityChanges {
  private readonly at = new Map<string, number>();

  /** `version` : compteur de la connexion au moment du changement. */
  note(ids: Iterable<string>, version: number): void {
    for (const id of ids) this.at.set(id, version);
  }

  /** Une de ces entités a-t-elle changé après `since` ? */
  changedSince(ids: string[], since: number): boolean {
    return ids.some((id) => (this.at.get(id) ?? 0) > since);
  }
}
