/**
 * Touches « PC : rester allumé » (empêcher la veille) et « Minuteurs et
 * rappels » (ceux du lanceur). L'état vient du logiciel ; le décompte se fait
 * ici, seconde par seconde, sans le redemander.
 */
import {
  action,
  SingletonAction,
  type DidReceiveSettingsEvent,
  type JsonObject,
  type KeyDownEvent,
  type KeyUpEvent,
  type WillAppearEvent,
  type WillDisappearEvent
} from '@elgato/streamdeck';
import { awakeImage, nextReminder, remindersImage, type AwakeInfo, type ReminderInfo } from './render';
import { get, Hold, Painter, post, type Key } from './shared';

const REDRAW_MS = 1000;
/** Relit l'état du logiciel une fois sur trois. */
const READ_EVERY = 3;

/** Touches affichées d'un même genre : lecture commune, dessin chaque seconde. */
class Board<T extends { now: number }> {
  readonly keys = new Map<string, Key>();
  private readonly paint = new Painter();
  private loop: ReturnType<typeof setInterval> | null = null;
  private ticks = 0;
  private turn = 0;
  private data: T | null = null;
  /** Décalage d'horloge entre le logiciel et le plugin. */
  private shift = 0;

  constructor(
    private readonly path: string,
    private readonly image: (data: T | null, now: number) => string
  ) {}

  get value(): T | null {
    return this.data;
  }

  get now(): number {
    return Date.now() + this.shift;
  }

  async show(key: Key): Promise<void> {
    this.keys.set(key.id, key);
    this.paint.forget(key.id);
    await key.setTitle('');
    this.loop ??= setInterval(() => {
      if (!this.keys.size) {
        if (this.loop) clearInterval(this.loop);
        this.loop = null;
        return;
      }
      this.ticks = (this.ticks + 1) % READ_EVERY;
      if (this.ticks === 0) void this.read();
      else void this.draw();
    }, REDRAW_MS);
    await this.read();
  }

  hide(id: string): void {
    this.keys.delete(id);
  }

  async read(): Promise<void> {
    const turn = ++this.turn;
    const data = await get<T>(this.path);
    if (turn !== this.turn) return;
    this.data = data;
    if (data) this.shift = data.now - Date.now();
    await this.draw();
  }

  private async draw(): Promise<void> {
    const image = this.image(this.data, this.now);
    for (const key of this.keys.values()) await this.paint.paint(key, image);
  }
}

// ── PC : rester allumé ──────────────────────────────────────────────────

const awake = new Board<AwakeInfo>('/veille', awakeImage);
/** Touches réglées sur « jusqu'à ce que je rappuie ». */
const endless = new Set<string>();

function rememberMode(id: string, settings: JsonObject | undefined): void {
  if (settings?.duree === 'sans-fin') endless.add(id);
  else endless.delete(id);
}

@action({ UUID: 'com.supernon0.multioutils.awake' })
export class AwakeKey extends SingletonAction<JsonObject> {
  override async onWillAppear(ev: WillAppearEvent<JsonObject>): Promise<void> {
    const key = ev.action as unknown as Key;
    rememberMode(key.id, ev.payload.settings);
    await awake.show(key);
  }
  override onWillDisappear(ev: WillDisappearEvent<JsonObject>): void {
    awake.hide((ev.action as unknown as Key).id);
  }
  override onDidReceiveSettings(ev: DidReceiveSettingsEvent<JsonObject>): void {
    rememberMode((ev.action as unknown as Key).id, ev.payload.settings);
  }
  override async onKeyDown(ev: KeyDownEvent<JsonObject>): Promise<void> {
    const key = ev.action as unknown as Key;
    if (!(await post(`/veille?mode=${endless.has(key.id) ? 'bascule' : 'bascule-heure'}`))) await key.showAlert();
    await awake.read();
  }
}

// ── Minuteurs et rappels ────────────────────────────────────────────────

const reminders = new Board<{ now: number; items: ReminderInfo[] }>('/rappels', (data, now) =>
  remindersImage(data ? data.items : null, now)
);
const reminderHold = new Hold();

async function stopNext(key: Key): Promise<void> {
  // relu juste avant : on n'arrête que ce qui est vraiment le prochain
  await reminders.read();
  const next = nextReminder(reminders.value?.items ?? [], reminders.now);
  const done = next && (await post<{ ok: boolean }>(`/rappels/arreter?id=${encodeURIComponent(next.id)}`));
  if (!done || !done.ok) return key.showAlert();
  await key.showOk();
  await reminders.read();
}

@action({ UUID: 'com.supernon0.multioutils.reminders' })
export class RemindersKey extends SingletonAction<JsonObject> {
  override onWillAppear(ev: WillAppearEvent<JsonObject>): Promise<void> {
    return reminders.show(ev.action as unknown as Key);
  }
  override onWillDisappear(ev: WillDisappearEvent<JsonObject>): void {
    reminders.hide((ev.action as unknown as Key).id);
  }
  override onKeyDown(ev: KeyDownEvent<JsonObject>): void {
    const key = ev.action as unknown as Key;
    reminderHold.down(key.id, () => void stopNext(key));
  }
  override async onKeyUp(ev: KeyUpEvent<JsonObject>): Promise<void> {
    const key = ev.action as unknown as Key;
    if (reminderHold.up(key.id) && !(await post('/command/launcher.open'))) await key.showAlert();
  }
}
