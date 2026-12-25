import { describe, expect, it } from 'vitest';
import { convertCurrency, parseEcbRates, parseFrankfurterRates, readConversion, type CurrencyRequest } from './units';

const fr = (q: string): string | null => {
  const r = readConversion(q, true);
  return r?.kind === 'unit' ? r.text.replace(/\u202f/g, ' ') : r ? `${r.amount} ${r.from}>${r.to}` : null;
};

describe('unités', () => {
  it.each([
    ['12 pouces en cm', '30,48 cm'],
    ['12" en cm', '30,48 cm'],
    ['12 in in cm', '30,48 cm'],
    ['pouce en cm', '2,54 cm'],
    ['1,5 km en m', '1 500 m'],
    ['1 500 m en km', '1,5 km'],
    ['100 km/h en mph', '62,1371 mph'],
    ['180 °C en °F', '356 °F'],
    ['350 f en c', '176,667 °C'],
    ['-40 celsius en fahrenheit', '-40 °F'],
    ['2 livres en g', '907,185 g'],
    ['3 cuillères à soupe en ml', '45 ml'],
    ['2 cups to ml', '473,176 ml'],
    ['90 min en h', '1,5 h'],
    ['2 Go en Mo', '2 000 Mo'],
    ['100 Mb en Mo', '12,5 Mo'],
    ['100 MB en Mb', '800 Mbit'],
    ['20 m² en pieds carrés', '215,278 pi²'],
    ['(2+3) kg en g', '5 000 g'],
    ['5 ch = kw', '3,67749 kW']
  ])('%s', (q, attendu) => expect(fr(q)).toBe(attendu));

  it('ne répond pas aux recherches ordinaires', () => {
    for (const q of ['musique en ligne', 'cm', '12 cm', '12 cm en kg', 'photos en mer', 'traduire en anglais', '12 en 13', '10 cm en cm', ''])
      expect(readConversion(q, true)).toBeNull();
  });
});

describe('monnaies', () => {
  it('reconnaît symboles, noms et codes', () => {
    expect(fr('30 $ en €')).toBe('30 USD>EUR');
    expect(fr('$30 to eur')).toBe('30 USD>EUR');
    expect(fr('1 200 euros en dollars')).toBe('1200 EUR>USD');
    expect(fr('50 livres en euros')).toBe('50 GBP>EUR');
    expect(fr('20 francs suisses en €')).toBe('20 CHF>EUR');
    expect(fr('50 livres en kg')).toBe('22,6796 kg');
  });

  it('lit les taux de la BCE et convertit en passant par l’euro', () => {
    const xml = `<gesmes:Envelope><Cube><Cube time='2026-12-24'><Cube currency='USD' rate='1.2000'/><Cube currency='JPY' rate='180.00'/><Cube currency='GBP' rate='0.8000'/><Cube currency='CHF' rate='0.94'/><Cube currency='CAD' rate='1.6'/></Cube></Cube></gesmes:Envelope>`;
    const table = parseEcbRates(xml);
    expect(table?.date).toBe('2026-12-24');
    if (!table) return;
    const go = (q: string, comma = true): string | undefined =>
      convertCurrency(readConversion(q, comma) as CurrencyRequest, table, comma)?.text.replace(/\u202f/g, ' ');
    expect(go('30 $ en €')).toBe('25 €');
    expect(go('31 $ en €')).toBe('25,83 €');
    expect(go('1000 £ en $')).toBe('1 500 $');
    expect(go('1 ¥ en €')).toBe('0,00556 €');
    expect(go('1000 gbp to usd', false)).toBe('$1,500');
    expect(convertCurrency({ kind: 'currency', amount: 1, from: 'EUR', to: 'THB' }, table, true)).toBeNull();
  });

  it('refuse un fichier inattendu', () => {
    expect(parseEcbRates('<html>erreur</html>')).toBeNull();
    expect(parseFrankfurterRates({ base: 'USD', date: '2026-12-24', rates: {} })).toBeNull();
    expect(
      parseFrankfurterRates({ base: 'EUR', date: '2026-12-24', rates: { USD: 1.2, GBP: 0.8, JPY: 180, CHF: 0.9, CAD: 1.6 } })?.rates.USD
    ).toBe(1.2);
  });
});
