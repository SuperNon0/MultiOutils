/**
 * Surveillance à la demande : Windows n'est relu que tant que quelqu'un regarde
 * (page Son ouverte, profil Son affiché sur le Deck). Les clients attendent un
 * changement au lieu de redemander l'état en boucle (« long polling »).
 */
interface Waiter<T> {
  since: number;
  resolve(value: T): void;
  timer: ReturnType<typeof setTimeout>;
}

export class AudioWatch<T extends { revision: number }> {
  private current: T | null = null;
  private revision = 0;
  private signature = '';
  private watchedUntil = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private readonly waiters = new Set<Waiter<T>>();

  constructor(
    private readonly read: () => Promise<Omit<T, 'revision'>>,
    private readonly sign: (value: Omit<T, 'revision'>) => string,
    private readonly options = { interval: 400, linger: 5000, maxWait: 25000 }
  ) {}

  /** Relit Windows maintenant et réveille les clients si quelque chose a changé. */
  async refresh(): Promise<T> {
    const value = await this.read();
    const signature = this.sign(value);
    if (!this.current || signature !== this.signature) {
      this.signature = signature;
      this.revision++;
    }
    this.current = { ...value, revision: this.revision } as T;
    for (const waiter of this.waiters) {
      if (this.revision > waiter.since) this.settle(waiter);
    }
    return this.current;
  }

  /** Renvoie l'état dès qu'il diffère de `since` (ou au bout de maxWait). */
  async wait(since: number): Promise<T> {
    this.keepAlive();
    const current = this.current ?? await this.refresh();
    if (current.revision > since || since > this.revision) return current;
    return new Promise<T>((resolve) => {
      const waiter: Waiter<T> = {
        since, resolve,
        timer: setTimeout(() => this.settle(waiter), this.options.maxWait)
      };
      this.waiters.add(waiter);
    });
  }

  dispose(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    for (const waiter of this.waiters) this.settle(waiter);
  }

  private settle(waiter: Waiter<T>): void {
    clearTimeout(waiter.timer);
    this.waiters.delete(waiter);
    if (this.current) waiter.resolve(this.current);
  }

  private keepAlive(): void {
    this.watchedUntil = Date.now() + this.options.linger;
    if (this.timer) return;
    const tick = (): void => {
      if (Date.now() > this.watchedUntil && this.waiters.size === 0) {
        this.timer = null;
        return;
      }
      void this.refresh().catch(() => undefined).finally(() => {
        if (this.timer) this.timer = setTimeout(tick, this.options.interval);
      });
    };
    this.timer = setTimeout(tick, this.options.interval);
  }
}
