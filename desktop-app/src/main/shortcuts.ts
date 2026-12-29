import { globalShortcut } from 'electron';
import type { ShortcutStatus } from '../common/types';

export interface GlobalShortcutDef {
  id: string;
  accelerator: string;
  run(): void;
}

/**
 * Raccourcis clavier globaux (docs/00 §1.2) : fonctionnent sans focus,
 * réassignables, avec détection de conflit (l'enregistrement échoue si la
 * combinaison est déjà prise par une autre application).
 */
export class ShortcutManager {
  private defs = new Map<string, GlobalShortcutDef>();
  /** Raccourcis réellement posés dans Windows : id → combinaison. */
  private active = new Map<string, string>();

  register(def: GlobalShortcutDef): void {
    this.defs.set(def.id, def);
  }

  unregister(id: string): void {
    this.defs.delete(id);
  }

  setAccelerator(id: string, accelerator: string): void {
    const def = this.defs.get(id);
    if (def) def.accelerator = accelerator;
  }

  /**
   * Met Windows d'accord avec la liste et rapporte les conflits. Seuls les
   * raccourcis qui ont changé sont reposés : les autres restent disponibles
   * sans coupure (appelé à chaque réglage modifié).
   */
  applyAll(): ShortcutStatus[] {
    for (const [id, accelerator] of this.active) {
      if (this.defs.get(id)?.accelerator === accelerator) continue;
      globalShortcut.unregister(accelerator);
      this.active.delete(id);
    }
    for (const { id, accelerator } of this.defs.values()) {
      if (!accelerator || this.active.has(id)) continue;
      try {
        // l'action est relue au moment de l'appui : un module peut la remplacer
        if (globalShortcut.register(accelerator, () => this.defs.get(id)?.run())) this.active.set(id, accelerator);
      } catch {
        // combinaison refusée par Electron : signalée comme un conflit
      }
    }
    return this.status();
  }

  status(): ShortcutStatus[] {
    return [...this.defs.values()].map(({ id, accelerator }) => ({
      id,
      accelerator,
      ok: !!accelerator && this.active.get(id) === accelerator
    }));
  }

  dispose(): void {
    globalShortcut.unregisterAll();
    this.active.clear();
    this.defs.clear();
  }
}
