/**
 * Taux de change du lanceur : relus une fois par jour au plus, et seulement
 * quand une conversion de monnaie est tapée. Source : Banque centrale
 * européenne, frankfurter.dev en secours. Rien d'autre n'est envoyé.
 */
import { net } from 'electron';
import { parseEcbRates, parseFrankfurterRates, type Rates } from './core/units';

const ECB = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml';
const FRANKFURTER = 'https://api.frankfurter.dev/v1/latest';
const RETRY_MS = 10 * 60_000;
/** Le lanceur n'attend une réponse que 4 s : au-delà, on dit que c'est indisponible. */
const WAIT_MS = 3500;

interface Stored extends Rates {
  /** Jour de la dernière lecture (local). */
  day: string;
}

const today = (): string => new Date().toDateString();

async function read(url: string): Promise<string> {
  const res = await net.fetch(url, { signal: AbortSignal.timeout(6000), credentials: 'omit' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

export class RatesStore {
  private value: Stored | null;
  private loading: Promise<void> | null = null;
  private failedAt = 0;

  constructor(
    stored: unknown,
    private save: (v: Stored) => void
  ) {
    const v = stored as Stored | null;
    this.value = v && typeof v === 'object' && typeof v.date === 'string' && v.rates && typeof v.rates === 'object' ? v : null;
  }

  /** Taux connus tout de suite ; attend la lecture seulement s'il n'y en a aucun. */
  async get(): Promise<Rates | null> {
    if (this.value?.day !== today() && Date.now() - this.failedAt > RETRY_MS) {
      this.loading ??= this.refresh().finally(() => (this.loading = null));
    }
    if (!this.value && this.loading) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      // La lecture continue derrière : les taux seront là à la prochaine frappe.
      await Promise.race([this.loading, new Promise<void>((done) => (timer = setTimeout(done, WAIT_MS)))]);
      clearTimeout(timer);
    }
    return this.value;
  }

  private async refresh(): Promise<void> {
    let rates: Rates | null = null;
    try {
      rates = parseEcbRates(await read(ECB));
    } catch {
      // BCE injoignable : le secours prend le relais
    }
    if (!rates) {
      try {
        rates = parseFrankfurterRates(JSON.parse(await read(FRANKFURTER)));
      } catch {
        // hors ligne : on garde les derniers taux connus
      }
    }
    if (!rates) {
      this.failedAt = Date.now();
      return;
    }
    this.value = { ...rates, day: today() };
    this.save(this.value);
  }
}
