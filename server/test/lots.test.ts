/** Essais : code QR et zip. */
import assert from 'node:assert/strict';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Writable } from 'node:stream';
import { describe, test } from 'node:test';
import { codeQr, qrSvg } from '../src/qr.ts';
import { envoyerZip, nomsUniques } from '../src/zip.ts';

describe('Code QR', () => {
  test('taille selon la longueur, repères en place, refus au-delà', () => {
    const q = codeQr('https://multioutils.super-nono.cc/captures/srv_aaaaaaaaaaaa');
    assert.equal(q.length, 33); // version 4
    for (const [x, y] of [[0, 0], [26, 0], [0, 26]]) {
      const coin = q.slice(y, y + 7).map((l) => l.slice(x, x + 7).map(Number).join('')).join(' ');
      assert.equal(coin, '1111111 1000001 1011101 1011101 1011101 1000001 1111111');
    }
    assert.equal(codeQr('x'.repeat(213)).length, 57);
    assert.throws(() => codeQr('x'.repeat(214)), /trop long/);
    assert.match(qrSvg('a'), /^<svg [^>]*viewBox="0 0 29 29"/);
  });
});

describe('Zip', () => {
  test('noms simples et tous différents', () => {
    assert.deepEqual(nomsUniques(['a.png', 'A.png', '../b/c.txt', '..', 'sans']), ['a.png', 'A (2).png', '-b-c.txt', 'fichier', 'sans']);
  });

  test('un vrai zip : contenu, noms accentués, fichier disparu sauté', async () => {
    const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'zip-essai-'));
    const image = path.join(dossier, 'image');
    const octets = Buffer.alloc(200_000, 7);
    fs.writeFileSync(image, octets);
    const morceaux: Buffer[] = [];
    const sortie = new Writable({ highWaterMark: 1000, write: (b, _e, fini) => { morceaux.push(b); setImmediate(fini); } });
    const date = new Date('2026-12-25T10:20:30Z');
    await envoyerZip(sortie, [
      { nom: 'Été.png', date, contenu: { fichier: image } },
      { nom: 'perdu.png', date, contenu: { fichier: path.join(dossier, 'absent') } },
      { nom: 'texte.txt', date, contenu: { texte: 'salut é' } }
    ]);
    if (!sortie.writableFinished) await once(sortie, 'finish');
    const zip = Buffer.concat(morceaux);
    fs.rmSync(dossier, { recursive: true });

    // Relu depuis la table de fin, comme le font les logiciels.
    const fin = zip.length - 22;
    assert.equal(zip.readUInt32LE(fin), 0x06054b50);
    assert.equal(zip.readUInt16LE(fin + 10), 2);
    let c = zip.readUInt32LE(fin + 16);
    const lus: Record<string, Buffer> = {};
    for (let i = 0; i < 2; i++) {
      assert.equal(zip.readUInt32LE(c), 0x02014b50);
      const taille = zip.readUInt32LE(c + 24);
      const nom = zip.subarray(c + 46, c + 46 + zip.readUInt16LE(c + 28));
      const debut = zip.readUInt32LE(c + 42);
      assert.equal(zip.readUInt32LE(debut), 0x04034b50);
      lus[nom.toString()] = zip.subarray(debut + 30 + nom.length, debut + 30 + nom.length + taille);
      assert.equal(zip.readUInt16LE(c + 12) >> 11, 11, "heure de Paris");
      c += 46 + nom.length;
    }
    assert.ok(lus['Été.png'].equals(octets));
    assert.equal(lus['texte.txt'].toString(), 'salut é');
  });

  test('un long envoi ne laisse rien derrière lui, un envoi coupé échoue', async () => {
    const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'zip-essai-'));
    const video = path.join(dossier, 'video');
    fs.writeFileSync(video, Buffer.alloc(4_000_000, 1));
    const alertes: string[] = [];
    const noter = (a: Error): void => void alertes.push(a.message);
    process.on('warning', noter);
    let ecoutes = 0;
    const lente = new Writable({
      highWaterMark: 1000,
      write: (_b, _e, fini) => {
        ecoutes = Math.max(ecoutes, lente.listenerCount('close'), lente.listenerCount('error'));
        setImmediate(fini);
      }
    });
    const entree = { nom: 'v.mp4', date: new Date(), contenu: { fichier: video } };
    await envoyerZip(lente, [entree]);
    await new Promise((r) => setImmediate(r));
    process.off('warning', noter);
    assert.ok(ecoutes < 10, `${ecoutes} écoutes en même temps`);
    assert.deepEqual(alertes, []);

    const coupee = new Writable({ write: (_b, _e, fini) => { coupee.destroy(); fini(); } });
    await assert.rejects(envoyerZip(coupee, [entree, { nom: 'vide.txt', date: new Date(), contenu: { texte: '' } }]));
    fs.rmSync(dossier, { recursive: true });
  });
});
