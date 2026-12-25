/**
 * Pack « Mes icônes » pour le logiciel Stream Deck (Elgato) : un fichier
 * .streamDeckIconPack, c'est-à-dire un zip avec un dossier .sdIconPack dedans.
 * Stream Deck l'installe lui-même quand on l'ouvre, comme notre plugin.
 * Format : https://docs.elgato.com/stream-deck/icons/api/
 */
import { crc32 } from 'node:zlib';

export const PACK_ID = 'com.supernon0.multioutils.icones.sdIconPack';
export const PACK_FILE = 'MultiOutils-Icones.streamDeckIconPack';
/** Une icône dessinée pèse quelques dizaines de Ko ; au-delà, ce n'en est pas une. */
const PNG_MAX = 4_000_000;
const ICONS_MAX = 5000;

/** Une icône à ranger dans le pack ; `png` en base64. */
export interface PackIcon {
  id: string;
  name: string;
  tags: string[];
  png: string;
}

export interface ZipEntry {
  name: string;
  data: Buffer;
}

/** Lit un PNG en base64, ou null si ce n'en est pas un. */
export function pngBuffer(base64: unknown): Buffer | null {
  if (typeof base64 !== 'string' || base64.length > PNG_MAX * 1.4) return null;
  const data = Buffer.from(base64, 'base64');
  return data.length > 8 && data.readUInt32BE(0) === 0x89504e47 ? data : null;
}

/** Nom de fichier Windows correct, sans extension. */
export function safeName(name: string): string {
  const clean = name
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[.\s]+|[.\s]+$/g, '')
    .slice(0, 80)
    .trim();
  // « con », « nul »… sont réservés par Windows
  return !clean || /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(clean) ? `icone ${clean}`.trim() : clean;
}

/** Numéro de version toujours plus grand : Stream Deck voit une mise à jour. */
export function packVersion(now: Date): string {
  const two = (n: number): string => String(n).padStart(2, '0');
  const day = Number(`${two(now.getFullYear() % 100)}${two(now.getMonth() + 1)}${two(now.getDate())}`);
  return `1.${day}.${now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds()}`;
}

// Quatre touches, en gris clair comme le demande Elgato.
const PACK_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 0 56 56"><g fill="none" stroke="#C8C8C8" stroke-width="4">' +
  '<rect x="8" y="8" width="16" height="16" rx="4"/><rect x="32" y="8" width="16" height="16" rx="4" fill="#C8C8C8"/>' +
  '<rect x="8" y="32" width="16" height="16" rx="4"/><rect x="32" y="32" width="16" height="16" rx="4"/></g></svg>';

const text = (v: unknown): string => (typeof v === 'string' ? v : '');

/** Fichiers du pack, prêts à mettre dans le zip. `preview` : image d'aperçu en base64. */
export function packEntries(items: unknown, meta: { name: string; description: string; now: Date; preview?: unknown }): {
  entries: ZipEntry[];
  count: number;
} {
  const list: Array<{ path: string; name: string; tags: string[] }> = [];
  const images: ZipEntry[] = [];
  const seen = new Set<string>();
  for (const raw of (Array.isArray(items) ? items : []).slice(0, ICONS_MAX)) {
    const item = (raw ?? {}) as Partial<PackIcon>;
    // le fichier porte l'identifiant : renommer une icône garde le même fichier
    const id = text(item.id);
    const data = pngBuffer(item.png);
    if (!data || !/^[a-z0-9_-]{1,80}$/i.test(id) || seen.has(id.toLowerCase())) continue;
    seen.add(id.toLowerCase());
    const file = `${id}.png`;
    images.push({ name: `${PACK_ID}/icons/${file}`, data });
    const tags = (Array.isArray(item.tags) ? item.tags : []).map((t) => text(t).trim().slice(0, 60)).filter(Boolean);
    list.push({ path: file, name: text(item.name).trim().slice(0, 80) || 'Icône', tags: [...new Set(tags)].slice(0, 20) });
  }
  const json = (v: unknown): Buffer => Buffer.from(JSON.stringify(v, null, 2), 'utf8');
  const preview = pngBuffer(meta.preview);
  return {
    count: list.length,
    entries: [
      {
        name: `${PACK_ID}/manifest.json`,
        data: json({ Name: meta.name, Version: packVersion(meta.now), Description: meta.description, Author: 'MultiOutils', Icon: 'icon.svg' })
      },
      { name: `${PACK_ID}/icons.json`, data: json(list) },
      { name: `${PACK_ID}/icon.svg`, data: Buffer.from(PACK_ICON, 'utf8') },
      ...(preview ? [{ name: `${PACK_ID}/previews/1-preview.png`, data: preview }] : []),
      ...images
    ]
  };
}

/** Zip sans compression : les PNG sont déjà compressés. */
export function zip(entries: ZipEntry[], now: Date): Buffer {
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const parts: Buffer[] = [];
  const directory: Buffer[] = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const file = Buffer.from(name, 'utf8');
    const common = Buffer.alloc(26);
    common.writeUInt16LE(20, 0);
    common.writeUInt16LE(0x0800, 2); // noms en UTF-8
    common.writeUInt16LE(time, 6);
    common.writeUInt16LE(date, 8);
    common.writeUInt32LE(crc32(data), 10);
    common.writeUInt32LE(data.length, 14);
    common.writeUInt32LE(data.length, 18);
    common.writeUInt16LE(file.length, 22);
    parts.push(Buffer.from('PK\x03\x04', 'latin1'), common, file, data);
    const rest = Buffer.alloc(14);
    rest.writeUInt32LE(offset, 10);
    directory.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), common, rest, file);
    offset += 30 + file.length + data.length;
  }
  const table = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.write('PK\x05\x06', 0, 'latin1');
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(table.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, table, end]);
}
