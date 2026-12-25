/**
 * Conversions tapées dans le lanceur : « 12 pouces en cm », « 30 $ en € ».
 * Logique pure (testée) ; les taux de change sont fournis par l'appelant.
 */
import { evaluate, formatNumber } from './calculator';

type Family = 'length' | 'mass' | 'volume' | 'area' | 'speed' | 'time' | 'data' | 'temperature' | 'pressure' | 'energy' | 'power' | 'angle';

interface Unit {
  family: Family;
  /** Symbole affiché. */
  symbol: string;
  /** Valeur en unité de base de la famille (inutile pour les températures). */
  factor: number;
}

/** famille | symbole | facteur | noms acceptés (sans accent, sans pluriel : le « s » final est ignoré) */
const TABLE: Array<[Family, string, number, string]> = [
  ['length', 'mm', 0.001, 'mm millimetre millimeter'],
  ['length', 'cm', 0.01, 'cm centimetre centimeter'],
  ['length', 'dm', 0.1, 'dm decimetre decimeter'],
  ['length', 'm', 1, 'm metre meter'],
  ['length', 'km', 1000, 'km kilometre kilometer'],
  ['length', 'µm', 1e-6, 'µm um micron micrometre micrometer'],
  ['length', 'nm', 1e-9, 'nm nanometre nanometer'],
  ['length', 'po', 0.0254, 'pouce po inch inche in " ”'],
  ['length', 'pi', 0.3048, "pied pi ft foot feet '"],
  ['length', 'yd', 0.9144, 'yd yard verge'],
  ['length', 'mi', 1609.344, 'mile mi mille_terrestre'],
  ['length', 'M', 1852, 'mille_marin mille_nautique nautical_mile nmi'],
  ['length', 'al', 9.4607304725808e15, 'annee-lumiere annee_lumiere light_year al'],
  ['mass', 'mg', 1e-6, 'mg milligramme milligram'],
  ['mass', 'g', 0.001, 'g gr gramme gram'],
  ['mass', 'kg', 1, 'kg kilo kilogramme kilogram'],
  ['mass', 't', 1000, 't tonne'],
  ['mass', 'lb', 0.45359237, 'lb livre pound'],
  ['mass', 'oz', 0.028349523125, 'oz once ounce'],
  ['mass', 'st', 6.35029318, 'stone'],
  ['mass', 'ct', 0.0002, 'carat ct'],
  ['volume', 'ml', 0.001, 'ml millilitre milliliter cm3 cm³ cc'],
  ['volume', 'cl', 0.01, 'cl centilitre centiliter'],
  ['volume', 'dl', 0.1, 'dl decilitre deciliter'],
  ['volume', 'l', 1, 'l litre liter dm3 dm³'],
  ['volume', 'm³', 1000, 'm3 m³ metre_cube cubic_meter'],
  ['volume', 'c. à café', 0.005, 'cuillere_a_cafe cuiller_a_cafe c_a_c cac tsp teaspoon'],
  ['volume', 'c. à soupe', 0.015, 'cuillere_a_soupe cuiller_a_soupe c_a_s cas tbsp tablespoon'],
  ['volume', 'cup', 0.2365882365, 'cup tasse_us tasse_americaine'],
  ['volume', 'tasse', 0.25, 'tasse'],
  ['volume', 'fl oz', 0.0295735295625, 'fl_oz floz once_liquide fluid_ounce'],
  ['volume', 'pinte', 0.56826125, 'pinte pint pt'],
  ['volume', 'gal', 3.785411784, 'gal gallon'],
  ['area', 'mm²', 1e-6, 'mm2 mm² millimetre_carre'],
  ['area', 'cm²', 1e-4, 'cm2 cm² centimetre_carre square_centimeter'],
  ['area', 'm²', 1, 'm2 m² metre_carre square_meter'],
  ['area', 'km²', 1e6, 'km2 km² kilometre_carre square_kilometer'],
  ['area', 'a', 100, 'are'],
  ['area', 'ha', 1e4, 'ha hectare'],
  ['area', 'acre', 4046.8564224, 'acre'],
  ['area', 'pi²', 0.09290304, 'pied_carre pi2 pi² ft2 ft² square_foot square_feet sqft'],
  ['area', 'po²', 0.00064516, 'pouce_carre po2 po² in2 in² square_inch square_inche'],
  ['speed', 'km/h', 1 / 3.6, 'km/h kmh kph kilometre_heure kilometre_par_heure kilometre/heure'],
  ['speed', 'm/s', 1, 'm/s metre_par_seconde metre/seconde meter_per_second'],
  ['speed', 'mph', 0.44704, 'mph mile_par_heure mi/h mile_per_hour'],
  ['speed', 'nœuds', 1852 / 3600, 'noeud nœud knot kt kn'],
  ['speed', 'pi/s', 0.3048, 'pi/s ft/s pied_par_seconde'],
  ['time', 'ms', 0.001, 'ms milliseconde millisecond'],
  ['time', 's', 1, 's sec seconde second'],
  ['time', 'min', 60, 'min mn minute'],
  ['time', 'h', 3600, 'h heure hour hr'],
  ['time', 'j', 86400, 'j jour day'],
  ['time', 'sem.', 604800, 'semaine sem week'],
  ['time', 'mois', 2629746, 'moi mois month'],
  ['time', 'ans', 31556952, 'an annee year yr'],
  ['data', 'bit', 0.125, 'bit'],
  ['data', 'o', 1, 'o octet byte'],
  ['data', 'ko', 1e3, 'ko kb kilooctet kilobyte'],
  ['data', 'Mo', 1e6, 'mo mb megaoctet megabyte mega'],
  ['data', 'Go', 1e9, 'go gb gigaoctet gigabyte giga'],
  ['data', 'To', 1e12, 'to tb teraoctet terabyte tera'],
  ['data', 'Kio', 1024, 'kio kib'],
  ['data', 'Mio', 1024 ** 2, 'mio mib'],
  ['data', 'Gio', 1024 ** 3, 'gio gib'],
  ['data', 'Tio', 1024 ** 4, 'tio tib'],
  ['data', 'kbit', 125, 'kbit kilobit'],
  ['data', 'Mbit', 125e3, 'mbit megabit'],
  ['data', 'Gbit', 125e6, 'gbit gigabit'],
  ['temperature', '°C', 1, '°c c celsiu celsius degre_celsius degre_c degre degree °'],
  ['temperature', '°F', 1, '°f f fahrenheit degre_fahrenheit degre_f'],
  ['temperature', 'K', 1, 'k kelvin'],
  ['pressure', 'Pa', 1, 'pa pascal'],
  ['pressure', 'hPa', 100, 'hpa hectopascal mbar millibar'],
  ['pressure', 'kPa', 1000, 'kpa kilopascal'],
  ['pressure', 'bar', 1e5, 'bar'],
  ['pressure', 'psi', 6894.757293168, 'psi'],
  ['pressure', 'atm', 101325, 'atm atmosphere'],
  ['energy', 'J', 1, 'joule'],
  ['energy', 'kJ', 1000, 'kj kilojoule'],
  ['energy', 'cal', 4.184, 'cal calorie'],
  ['energy', 'kcal', 4184, 'kcal kilocalorie'],
  ['energy', 'Wh', 3600, 'wh watt-heure watt_heure'],
  ['energy', 'kWh', 3.6e6, 'kwh kilowattheure kilowatt-heure kilowatt_heure'],
  ['power', 'W', 1, 'w watt'],
  ['power', 'kW', 1000, 'kw kilowatt'],
  ['power', 'ch', 735.49875, 'ch cv cheval chevaux'],
  ['power', 'hp', 745.6998715822702, 'hp horsepower'],
  ['angle', '°', Math.PI / 180, 'deg'],
  ['angle', 'rad', 1, 'rad radian']
];

/** Codes suivis par la Banque centrale européenne, avec leurs noms usuels. */
const CURRENCY_NAMES: Record<string, string> = {
  EUR: 'eur € euro',
  USD: 'usd $ dollar us$ dollar_americain dollar_us',
  GBP: 'gbp £ livre_sterling pound_sterling',
  CHF: 'chf franc_suisse franc',
  JPY: 'jpy ¥ yen',
  CAD: 'cad $ca ca$ dollar_canadien',
  AUD: 'aud a$ dollar_australien',
  NZD: 'nzd dollar_neo-zelandais',
  CNY: 'cny yuan rmb renminbi',
  HKD: 'hkd dollar_de_hong_kong',
  SGD: 'sgd dollar_de_singapour',
  KRW: 'krw ₩ won',
  INR: 'inr ₹ roupie roupie_indienne',
  IDR: 'idr roupie_indonesienne',
  THB: 'thb ฿ baht',
  MYR: 'myr ringgit',
  PHP: 'php peso_philippin',
  SEK: 'sek couronne_suedoise',
  NOK: 'nok couronne_norvegienne',
  DKK: 'dkk couronne_danoise',
  ISK: 'isk couronne_islandaise',
  CZK: 'czk couronne_tcheque',
  PLN: 'pln zloty zł',
  HUF: 'huf forint',
  RON: 'ron leu lei',
  TRY: 'try ₺ livre_turque lire_turque',
  BRL: 'brl r$ real reai reais',
  MXN: 'mxn peso_mexicain',
  ZAR: 'zar rand',
  ILS: 'ils ₪ shekel'
};

const SYMBOLS: Record<string, string> = { EUR: '€', USD: '$', GBP: '£', JPY: '¥' };

/** Sans accent, minuscule, mots collés par « _ », « s » final retiré. */
function key(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[’`]/g, "'")
    .replace(/\s+/g, '_')
    .split('_')
    .map((w) => (w.length > 2 ? w.replace(/s$/, '') : w))
    .join('_');
}

const UNITS = new Map<string, Unit>();
for (const [family, symbol, factor, names] of TABLE) {
  for (const n of names.split(' ')) if (!UNITS.has(key(n))) UNITS.set(key(n), { family, symbol, factor });
}
const CURRENCIES = new Map<string, string>();
for (const [code, names] of Object.entries(CURRENCY_NAMES)) for (const n of names.split(' ')) CURRENCIES.set(key(n), code);

/** « Mb » est un mégabit, « MB » un mégaoctet : la casse compte seulement ici. */
const CASED: Record<string, string> = { Kb: 'kbit', kb: 'kbit', Mb: 'mbit', Gb: 'gbit' };

const findUnit = (name: string): Unit | undefined => UNITS.get(key(CASED[name.trim()] ?? name));

export interface UnitConversion {
  kind: 'unit';
  value: number;
  /** « 30,48 » (sans l'unité). */
  number: string;
  /** « 30,48 cm ». */
  text: string;
  /** « 12 po ». */
  from: string;
}
export interface CurrencyRequest {
  kind: 'currency';
  amount: number;
  from: string;
  to: string;
}

const toBase = (v: number, u: Unit): number => {
  if (u.family !== 'temperature') return v * u.factor;
  return u.symbol === '°C' ? v + 273.15 : u.symbol === '°F' ? ((v - 32) * 5) / 9 + 273.15 : v;
};
const fromBase = (v: number, u: Unit): number => {
  if (u.family !== 'temperature') return v / u.factor;
  return u.symbol === '°C' ? v - 273.15 : u.symbol === '°F' ? ((v - 273.15) * 9) / 5 + 32 : v;
};

/** Six chiffres significatifs (au moins deux décimales utiles pour les grands nombres). */
function round(v: number): number {
  const abs = Math.abs(v);
  if (abs >= 1e4) return Math.round(v * 100) / 100;
  return Number.parseFloat(v.toPrecision(6));
}

/** 1234567,5 → « 1 234 567,5 » en français, « 1,234,567.5 » en anglais. */
export function groupDigits(text: string, comma: boolean): string {
  if (/e/i.test(text)) return text;
  const [int, dec] = text.split(/[.,]/);
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, comma ? '\u202f' : ',');
  return dec ? `${grouped}${comma ? ',' : '.'}${dec}` : grouped;
}

/** Nombre (ou petit calcul) devant une unité ; vide = 1 (« pouce en cm »). */
function amountOf(text: string): number | null {
  const s = text.trim().replace(/(\d)[\s\u00a0\u202f](?=\d{3}(\D|$))/g, '$1');
  if (!s) return 1;
  if (!/^[-+(\d.,]/.test(s) || /[a-z]/i.test(s)) return null;
  try {
    const v = evaluate(s).value;
    return Number.isFinite(v) ? v : null;
  } catch {
    return null;
  }
}

/** « 12 pouces » → nombre et nom ; les symboles de monnaie peuvent précéder (« $30 »). */
function quantity(text: string): { amount: number; name: string } | null {
  const s = text.trim();
  const after = /^([-+]?[\d(][\d\s\u00a0\u202f.,+*/()×÷-]*)\s*(\D.*)?$/u.exec(s);
  if (after && after[2]) {
    const amount = amountOf(after[1]);
    return amount === null ? null : { amount, name: after[2].trim() };
  }
  const before = /^(us\$|ca\$|r\$|a\$|[$€£¥₩₹฿₺₪])\s*([\d(].*)$/i.exec(s);
  if (before) {
    const amount = amountOf(before[2]);
    return amount === null ? null : { amount, name: before[1] };
  }
  return /^\D+$/.test(s) ? { amount: 1, name: s } : null;
}

const SEPARATOR = /\s(?:en|in|to|vers|into)(?=\s)|\s*(?:=>|->|→|=)\s*/gi;

/**
 * Lit une conversion ; null si ce n'en est pas une. `comma` : écriture
 * française des nombres.
 */
export function readConversion(query: string, comma: boolean): UnitConversion | CurrencyRequest | null {
  const q = query.trim();
  if (q.length < 4 || q.length > 80) return null;
  // chaque séparateur est essayé : « 12 in in cm » en contient deux
  for (const m of q.matchAll(SEPARATOR)) {
    const left = quantity(q.slice(0, m.index));
    const target = q.slice((m.index ?? 0) + m[0].length).trim().replace(/\s*\?$/, '');
    if (!left || !target) continue;
    const from = findUnit(left.name);
    const to = findUnit(target);
    if (from && to && from.family === to.family && from !== to) {
      const value = round(fromBase(toBase(left.amount, from), to));
      const number = formatNumber(value, comma);
      return {
        kind: 'unit',
        value,
        number,
        text: `${groupDigits(number, comma)} ${to.symbol}`,
        from: `${groupDigits(formatNumber(left.amount, comma), comma)} ${from.symbol}`
      };
    }
    const a = CURRENCIES.get(key(left.name)) ?? (key(left.name) === 'livre' && CURRENCIES.has(key(target)) ? 'GBP' : undefined);
    const b = CURRENCIES.get(key(target)) ?? (key(target) === 'livre' && a ? 'GBP' : undefined);
    if (a && b && a !== b) return { kind: 'currency', amount: left.amount, from: a, to: b };
  }
  return null;
}

export interface Rates {
  /** Jour des taux, AAAA-MM-JJ. */
  date: string;
  /** Valeur d'un euro dans chaque monnaie. */
  rates: Record<string, number>;
}

/** Taux de change contre un euro (fichier quotidien de la Banque centrale européenne). */
export function parseEcbRates(xml: string): Rates | null {
  const date = /time=['"](\d{4}-\d{2}-\d{2})['"]/.exec(xml)?.[1];
  const rates: Record<string, number> = { EUR: 1 };
  for (const m of xml.matchAll(/currency=['"]([A-Z]{3})['"]\s+rate=['"]([\d.]+)['"]/g)) {
    const v = Number(m[2]);
    if (v > 0) rates[m[1]] = v;
  }
  return date && Object.keys(rates).length > 5 ? { date, rates } : null;
}

/** Même contenu, tel que renvoyé par frankfurter.dev (secours). */
export function parseFrankfurterRates(json: unknown): Rates | null {
  const r = (json ?? {}) as { date?: unknown; base?: unknown; rates?: unknown };
  if (typeof r.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.date) || r.base !== 'EUR' || !r.rates || typeof r.rates !== 'object') return null;
  const rates: Record<string, number> = { EUR: 1 };
  for (const [code, v] of Object.entries(r.rates)) if (/^[A-Z]{3}$/.test(code) && typeof v === 'number' && v > 0) rates[code] = v;
  return Object.keys(rates).length > 5 ? { date: r.date, rates } : null;
}

export function convertCurrency(req: CurrencyRequest, table: Rates, comma: boolean): { number: string; text: string; from: string } | null {
  const a = table.rates[req.from];
  const b = table.rates[req.to];
  if (!a || !b) return null;
  const money = (v: number, code: string): { number: string; text: string } => {
    // deux décimales, davantage pour les toutes petites sommes
    const fixed = Math.abs(v) >= 0.1 || v === 0 ? v.toFixed(2) : String(Number.parseFloat(v.toPrecision(3)));
    const number = comma ? fixed.replace('.', ',') : fixed;
    const shown = groupDigits(number.replace(/[.,]00$/, ''), comma);
    return { number, text: comma ? `${shown} ${SYMBOLS[code] ?? code}` : `${SYMBOLS[code] ?? `${code} `}${shown}` };
  };
  const out = money((req.amount / a) * b, req.to);
  return { ...out, from: money(req.amount, req.from).text };
}
