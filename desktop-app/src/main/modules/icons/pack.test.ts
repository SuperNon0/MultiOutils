import { crc32 } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { PACK_ID, packEntries, packVersion, pngBuffer, safeName, zip } from './pack';

const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('image')]).toString('base64');
const meta = { name: 'Mes icônes', description: 'Test', now: new Date(2026, 11, 25, 18, 5, 9) };

describe('pack d’icônes Stream Deck', () => {
  it('suit le format d’Elgato', () => {
    const { entries, count } = packEntries(
      [
        { id: 'ic_1', name: 'Lampe', tags: ['Maison', 'Maison', 'lightbulb'], png },
        { id: 'ic_1', name: 'Double', tags: [], png },
        { id: '../../ailleurs', name: 'Non', tags: [], png },
        { id: 'ic_2', name: 'Pas une image', tags: [], png: 'AAAA' }
      ],
      { ...meta, preview: png }
    );
    expect(count).toBe(1);
    expect(entries.map((e) => e.name)).toEqual(
      ['manifest.json', 'icons.json', 'icon.svg', 'previews/1-preview.png', 'icons/ic_1.png'].map((f) => `${PACK_ID}/${f}`)
    );
    const manifest = JSON.parse(entries[0].data.toString()) as Record<string, string>;
    for (const field of ['Name', 'Version', 'Author', 'Icon']) expect(manifest[field], field).toBeTruthy();
    expect(JSON.parse(entries[1].data.toString())).toEqual([{ path: 'ic_1.png', name: 'Lampe', tags: ['Maison', 'lightbulb'] }]);
  });

  it('a une version qui monte à chaque envoi', () => {
    const parts = (d: Date): number[] => packVersion(d).split('.').map(Number);
    expect(packVersion(meta.now)).toBe('1.261225.65109');
    const [, day, second] = parts(new Date(2027, 0, 1, 0, 0, 0));
    expect(day).toBeGreaterThan(parts(meta.now)[1]);
    expect(second).toBe(0);
    expect(parts(new Date(2026, 11, 25, 18, 5, 10))[2]).toBeGreaterThan(65109);
  });

  it('écrit un zip lisible', () => {
    const data = Buffer.from('bonjour');
    const out = zip([{ name: 'dossier/é.txt', data }], meta.now);
    expect(out.readUInt32LE(0)).toBe(0x04034b50);
    expect(out.readUInt32LE(14)).toBe(crc32(data));
    const nameLength = out.readUInt16LE(26);
    expect(out.subarray(30, 30 + nameLength).toString()).toBe('dossier/é.txt');
    expect(out.subarray(30 + nameLength, 30 + nameLength + 7).toString()).toBe('bonjour');
    const end = out.length - 22;
    expect(out.readUInt32LE(end)).toBe(0x06054b50);
    expect(out.readUInt32LE(out.readUInt32LE(end + 16))).toBe(0x02014b50);
  });
});

describe('fichier glissé', () => {
  it('a un nom que Windows accepte', () => {
    expect(safeName('Salon : lampe / 2')).toBe('Salon lampe 2');
    expect(safeName('..')).toBe('icone');
    expect(safeName('NUL')).toBe('icone NUL');
    expect(pngBuffer('pas une image')).toBeNull();
    expect(pngBuffer(12)).toBeNull();
  });
});
