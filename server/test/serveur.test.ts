/**
 * Essais du site (Node 22.18 ou plus) : npm run verifier, dans server/.
 *  - Mes données : export puis import (aperçu, puis import confirmé, sans rien supprimer) ;
 *  - jeton « mo_ » toujours accepté sur les adresses du logiciel PC et de l'iPhone,
 *    pages et fichiers refusés sans personne vérifiée (faux en-têtes compris).
 */
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';

const RACINE = path.resolve(import.meta.dirname, '..');
const DONNEES = fs.mkdtempSync(path.join(os.tmpdir(), 'multioutils-essai-'));
process.env.DATA_DIR = DONNEES;

const { getDb } = await import('../src/db.ts');
const { ensureDirs, uploadsDir } = await import('../src/env.ts');
const { createToken } = await import('../src/auth.ts');
const { exporterDonnees, importerDonnees } = await import('../src/donnees.ts');

ensureDirs();
const db = getDb();
fs.writeFileSync(path.join(uploadsDir, 'srv_aaaaaaaaaaaa.png'), 'png');
db.prepare(
  'INSERT INTO captures (id, filename, path, created_at, width, height, size_bytes, folder, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
).run('srv_aaaaaaaaaaaa', 'a.png', path.join(uploadsDir, 'srv_aaaaaaaaaaaa.png'), '2026-12-01T10:00:00.000Z', 10, 10, 3, 'Travail', '["un"]');
db.prepare(
  "INSERT INTO clips (id, kind, content, path, filename, size_bytes, source, folder, tags, mime, created_at) VALUES (?, 'text', ?, NULL, NULL, 5, 'iphone', ?, ?, NULL, ?)"
).run('clip_bbbbbbbbbbbb', 'salut', 'Notes', '["x"]', '2026-12-01T11:00:00.000Z');

describe('Mes données', () => {
  test("l'export garde dossiers, étiquettes, captures et clips, sans jeton", async () => {
    await createToken('essai');
    const d = exporterDonnees();
    assert.deepEqual(d.dossiers, { captures: ['Travail'], clips: ['Notes'] });
    assert.deepEqual(d.etiquettes, { captures: ['un'], clips: ['x'] });
    assert.equal(d.captures[0].fichier, 'srv_aaaaaaaaaaaa.png');
    assert.equal(d.clips[0].content, 'salut');
    assert.ok(!JSON.stringify(d).includes('token'), "aucun jeton dans l'export");
  });

  test("l'import montre d'abord ce qu'il change, puis remet sans rien supprimer", async () => {
    const d = exporterDonnees();
    d.captures[0].folder = 'Perso';
    d.captures[0].tags = ['deux'];
    d.clips[0].content = 'bonjour';
    d.clips.push({ ...d.clips[0], id: 'clip_cccccccccccc', content: 'nouveau', folder: null, tags: [] });
    d.captures.push({ ...d.captures[0], id: 'srv_dddddddddddd', fichier: 'absent.png' });

    const apercu = await importerDonnees(d, false);
    assert.match(apercu, /remplacer le dossier et les étiquettes de 1 capture et 1 clip/);
    assert.match(apercu, /rajouter 0 capture et 1 clip/);
    assert.match(apercu, /1 élément est ignoré/);
    assert.equal(
      (db.prepare('SELECT folder FROM captures WHERE id = ?').get('srv_aaaaaaaaaaaa') as { folder: string }).folder,
      'Travail',
      "l'aperçu ne change rien"
    );

    const message = await importerDonnees(d, true);
    assert.match(message, /Import fait/);
    const cap = db.prepare('SELECT folder, tags FROM captures WHERE id = ?').get('srv_aaaaaaaaaaaa') as { folder: string; tags: string };
    assert.equal(cap.folder, 'Perso');
    assert.equal(cap.tags, '["deux"]');
    assert.equal((db.prepare('SELECT content FROM clips WHERE id = ?').get('clip_bbbbbbbbbbbb') as { content: string }).content, 'bonjour');
    assert.equal((db.prepare('SELECT content FROM clips WHERE id = ?').get('clip_cccccccccccc') as { content: string }).content, 'nouveau');
    assert.equal(db.prepare('SELECT 1 FROM captures WHERE id = ?').get('srv_dddddddddddd'), undefined, 'sans fichier : ignorée');
    assert.equal((db.prepare('SELECT COUNT(*) AS n FROM api_tokens').get() as { n: number }).n, 1, 'jetons intacts');
    const sauvegardes = fs.readdirSync(path.join(DONNEES, 'sauvegardes'));
    assert.ok(sauvegardes.some((f) => f.includes('avant-import')), 'base sauvegardée avant');
  });

  test('un fichier illisible est refusé', async () => {
    await assert.rejects(importerDonnees({ captures: [{ id: '../../etc' }] }, false), /illisible/);
    await assert.rejects(importerDonnees('texte', false), /lisibles/);
  });
});

describe('Jeton mo_ et pages', () => {
  const PORT = 3000 + Math.floor(Math.random() * 900) + 50;
  const B = `http://127.0.0.1:${PORT}`;
  const CLE = 'cle-du-site-essai-1234567890';
  let serveur: ChildProcess;
  let jeton = '';

  before(async () => {
    jeton = (await createToken('PC essai')).token;   // créé AVANT le démarrage, comme un jeton existant
    serveur = spawn(process.execPath, [path.join(RACINE, 'src', 'index.ts')], {
      env: {
        ...process.env,
        PORT: String(PORT),
        HOST: '127.0.0.1',
        DATA_DIR: DONNEES,
        PASSERELLE_CLE: CLE,
        PASSERELLE_SITE_JSON: path.join(DONNEES, 'pas-de-site.json'),
        PASSERELLE_DEV_EMAIL: ''
      },
      stdio: 'ignore'
    });
    for (let i = 0; i < 50; i++) {
      try {
        if ((await fetch(`${B}/sante`)).ok) return;
      } catch {
        // pas encore prêt
      }
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error('le site ne démarre pas');
  });
  after(() => serveur?.kill());

  const auth = () => ({ Authorization: `Bearer ${jeton}` });

  test('le jeton mo_ existant marche sur les adresses du PC et de l’iPhone', async () => {
    assert.equal((await fetch(`${B}/api/health`)).status, 200);
    assert.equal((await fetch(`${B}/api/captures?page=1`, { headers: auth() })).status, 200);
    assert.equal((await fetch(`${B}/api/clips?since=`, { headers: auth() })).status, 200);
    const r = await fetch(`${B}/api/clips`, {
      method: 'POST',
      headers: { ...auth(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'depuis le test' })
    });
    assert.equal(r.status, 201);
    const { id } = (await r.json()) as { id: string };
    assert.equal((await fetch(`${B}/api/clips/${id}/raw`, { headers: auth() })).status, 200);
  });

  test('filtre par étiquette entière, numéro de page farfelu, long texte collé, images gardées', async () => {
    const moi = { 'X-Passerelle-Cle': CLE, 'X-Authentik-Email': 'essai@exemple.fr', 'X-Authentik-Username': 'essai' };
    db.prepare(
      'INSERT INTO captures (id, filename, path, created_at, tags) VALUES (?, ?, ?, ?, ?)'
    ).run('srv_eeeeeeeeeeee', 'projet.png', path.join(uploadsDir, 'srv_aaaaaaaaaaaa.png'), '2026-12-02T10:00:00.000Z', '["projet"]');
    const page = async (q: string): Promise<string> => {
      const r = await fetch(`${B}/${q}`, { headers: moi });
      assert.equal(r.status, 200, q);
      return r.text();
    };
    assert.ok((await page('?tag=projet')).includes('srv_eeeeeeeeeeee'));
    assert.ok(!(await page('?tag=pro')).includes('srv_eeeeeeeeeeee'), '« pro » ne trouve pas « projet »');
    for (const q of ['?page=abc', '?page=1.5', '?page=-3']) await page(q);

    const texte = 'é'.repeat(200_000);
    const depot = await fetch(`${B}/clips/deposer`, {
      method: 'POST', redirect: 'manual',
      headers: { ...moi, 'Sec-Fetch-Site': 'same-origin' }, body: new URLSearchParams({ text: texte })
    });
    assert.equal(depot.status, 302);
    assert.ok(db.prepare("SELECT 1 FROM clips WHERE source = 'web' AND length(content) = 200000").get());

    const image = await fetch(`${B}/media/srv_eeeeeeeeeeee`, { headers: moi });
    assert.equal(image.headers.get('cache-control'), 'private, max-age=2592000, immutable');
    assert.equal((await fetch(`${B}/media/srv_eeeeeeeeeeee`)).ok, false, 'toujours refusée sans personne vérifiée');
  });

  test('sans jeton ou avec un faux : 401, sauf /api/health', async () => {
    for (const u of ['/api/captures?page=1', '/api/clips?since=', '/api/clips/clip_bbbbbbbbbbbb/raw', '/api/nouvelle-route']) {
      assert.equal((await fetch(`${B}${u}`)).status, 401, u);
      const faux = { Authorization: 'Bearer mo_AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' };
      assert.equal((await fetch(`${B}${u}`, { headers: faux })).status, 401, u);
    }
  });

  test('pages et fichiers refusés sans personne vérifiée, même avec de faux en-têtes', async () => {
    const faux = { 'X-Authentik-Email': 'noe@exemple.fr', 'X-Authentik-Groups': 'authentik Admins' };
    const mauvaiseCle = { ...faux, 'X-Passerelle-Cle': 'mauvaise-cle-1234567890' };
    for (const u of ['/', '/parametres', '/clips', '/media/srv_aaaaaaaaaaaa', '/clips/clip_bbbbbbbbbbbb/raw', '/api/commun/contrat', '/admin/tokens']) {
      assert.equal((await fetch(`${B}${u}`, { redirect: 'manual' })).status, 401, u);
      assert.equal((await fetch(`${B}${u}`, { headers: faux, redirect: 'manual' })).status, 401, u);
      assert.equal((await fetch(`${B}${u}`, { headers: mauvaiseCle, redirect: 'manual' })).status, 401, u);
      // Un jeton mo_ n'ouvre pas les pages : seulement les adresses du PC et de l'iPhone.
      assert.equal((await fetch(`${B}${u}`, { headers: auth(), redirect: 'manual' })).status, 401, u);
    }
    const bonne = { ...faux, 'X-Passerelle-Cle': CLE };
    assert.equal((await fetch(`${B}/`, { headers: bonne })).status, 200);
    assert.equal((await fetch(`${B}/media/srv_aaaaaaaaaaaa`, { headers: bonne })).status, 200);
  });
});
