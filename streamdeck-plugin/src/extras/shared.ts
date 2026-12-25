/** Outils communs aux touches qui dessinent leur image et parlent au logiciel. */

const APP = 'http://127.0.0.1:41320';
const LONG_PRESS_MS = 450;

/** Surface minimale d'une touche. */
export interface Key {
  id: string;
  setImage(image?: string): Promise<void>;
  setTitle(title: string): Promise<void>;
  showOk(): Promise<void>;
  showAlert(): Promise<void>;
}

export async function get<T>(path: string, ms = 2500): Promise<T | null> {
  try {
    const r = await fetch(APP + path, { signal: AbortSignal.timeout(ms) });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

export async function post<T>(path: string): Promise<T | null> {
  try {
    const r = await fetch(APP + path, { method: 'POST', signal: AbortSignal.timeout(3000) });
    return r.ok ? ((await r.json().catch(() => ({}))) as T) : null;
  } catch {
    return null;
  }
}

/** N'envoie l'image au Deck que si elle a changé. */
export class Painter {
  private last = new Map<string, string>();
  async paint(key: Key, image: string): Promise<void> {
    if (this.last.get(key.id) === image) return;
    this.last.set(key.id, image);
    await key.setImage(image);
  }
  forget(id: string): void {
    this.last.delete(id);
  }
}

/** Appui court / appui long sur une touche. */
export class Hold {
  private timers = new Map<string, { timer?: ReturnType<typeof setTimeout>; held: boolean }>();
  down(id: string, onLong: () => void): void {
    const h = { held: false, timer: undefined as ReturnType<typeof setTimeout> | undefined };
    h.timer = setTimeout(() => {
      h.timer = undefined;
      h.held = true;
      onLong();
    }, LONG_PRESS_MS);
    this.timers.set(id, h);
  }
  /** true si c'était un appui court. */
  up(id: string): boolean {
    const h = this.timers.get(id);
    this.timers.delete(id);
    if (!h) return false;
    if (h.timer) clearTimeout(h.timer);
    return !h.held;
  }
}
