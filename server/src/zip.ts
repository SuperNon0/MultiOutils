/**
 * Un zip envoyé au fur et à mesure, sans compression (images, vidéos et PDF
 * sont déjà compressés) et sans rien garder en mémoire ni sur le disque.
 */
import fs from 'node:fs';
import { Readable, type Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { crc32 } from 'node:zlib';

/** Au-delà, un zip classique ne sait plus décrire ses fichiers. */
export const ZIP_MAXI = 4_000_000_000;

export interface EntreeZip {
  nom: string;
  date: Date;
  /** Un fichier du disque, ou un texte. */
  contenu: { fichier: string } | { texte: string };
}

/** Date au format MS-DOS du zip, à l'heure de Paris comme le reste du site. */
function dateDos(d: Date): { heure: number; jour: number } {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Paris', hourCycle: 'h23',
      year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric'
    })
      .formatToParts(Number.isFinite(d.getTime()) ? d : new Date())
      .map((x) => [x.type, Number(x.value)])
  );
  return {
    heure: (p.hour << 11) | (p.minute << 5) | (p.second >> 1),
    jour: (Math.max(0, p.year - 1980) << 9) | (p.month << 5) | p.day
  };
}

/** Des noms simples et tous différents : « a.png », « a (2).png »… */
export function nomsUniques(noms: string[]): string[] {
  const pris = new Set<string>();
  return noms.map((brut) => {
    const propre =
      brut.replace(/[\u0000-\u001f\\/:*?"<>|]+/g, '-').replace(/^[.\s]+|[.\s]+$/g, '').slice(0, 150) || 'fichier';
    const point = propre.lastIndexOf('.');
    const [base, ext] = point > 0 ? [propre.slice(0, point), propre.slice(point)] : [propre, ''];
    let nom = propre;
    for (let n = 2; pris.has(nom.toLowerCase()); n++) nom = `${base} (${n})${ext}`;
    pris.add(nom.toLowerCase());
    return nom;
  });
}

/** Écrit le zip dans `sortie` puis la ferme. S'arrête si la personne annule. */
export async function envoyerZip(sortie: Writable, entrees: EntreeZip[]): Promise<void> {
  await pipeline(Readable.from(morceaux(entrees), { objectMode: false }), sortie);
}

/** Le zip, morceau par morceau. */
async function* morceaux(entrees: EntreeZip[]): AsyncGenerator<Uint8Array> {
  const noms = nomsUniques(entrees.map((x) => x.nom));
  const centre: Buffer[] = [];
  let position = 0;
  let nombre = 0;
  for (const [i, entree] of entrees.entries()) {
    const texte = 'texte' in entree.contenu ? Buffer.from(entree.contenu.texte, 'utf8') : null;
    const lire = (): AsyncIterable<Buffer> | Buffer[] =>
      texte ? [texte] : fs.createReadStream((entree.contenu as { fichier: string }).fichier);
    // Première lecture : la taille et l'empreinte, écrites avant le contenu.
    let crc = 0;
    let taille = 0;
    try {
      for await (const b of lire()) {
        crc = crc32(b, crc);
        taille += b.length;
      }
    } catch {
      continue; // fichier disparu entre-temps : le reste du zip est bon
    }
    const nom = Buffer.from(noms[i], 'utf8');
    const { heure, jour } = dateDos(entree.date);
    const commun = Buffer.alloc(26);
    commun.writeUInt16LE(20, 0);
    commun.writeUInt16LE(0x0800, 2); // noms en UTF-8
    commun.writeUInt16LE(heure, 6);
    commun.writeUInt16LE(jour, 8);
    commun.writeUInt32LE(crc, 10);
    commun.writeUInt32LE(taille, 14);
    commun.writeUInt32LE(taille, 18);
    commun.writeUInt16LE(nom.length, 22);
    yield Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), commun, nom]);
    let ecrits = 0;
    for await (const b of lire()) {
      if (b.length === 0) continue; // un texte vide
      yield b;
      ecrits += b.length;
    }
    if (ecrits !== taille) throw new Error('fichier modifié pendant la lecture');
    const suite = Buffer.alloc(14);
    suite.writeUInt32LE(position, 10);
    centre.push(Buffer.concat([Buffer.from('PK\x01\x02\x14\x00', 'latin1'), commun, suite, nom]));
    position += 30 + nom.length + taille;
    nombre++;
  }
  const table = Buffer.concat(centre);
  const fin = Buffer.alloc(22);
  fin.write('PK\x05\x06', 0, 'latin1');
  fin.writeUInt16LE(nombre, 8);
  fin.writeUInt16LE(nombre, 10);
  fin.writeUInt32LE(table.length, 12);
  fin.writeUInt32LE(position, 16);
  yield Buffer.concat([table, fin]);
}
