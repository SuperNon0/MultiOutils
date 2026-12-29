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

  test('un long texte envoyé par l’API est gardé en entier, un trop gros est refusé (jamais coupé)', async () => {
    const envoyer = (text: string): Promise<Response> =>
      fetch(`${B}/api/clips`, {
        method: 'POST',
        headers: { ...auth(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ text })
      });
    const r = await envoyer(`${'a'.repeat(900_000)}FIN`);
    assert.equal(r.status, 201);
    const { id } = (await r.json()) as { id: string };
    const { n } = db.prepare('SELECT length(content) AS n FROM clips WHERE id = ?').get(id) as { n: number };
    assert.equal(n, 900_003);
    assert.equal((await envoyer('a'.repeat(1_100_000))).ok, false);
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

  const moi = { 'X-Passerelle-Cle': CLE, 'X-Authentik-Email': 'essai@exemple.fr', 'X-Authentik-Username': 'essai' };
  const page = async (q: string): Promise<string> => {
    const r = await fetch(`${B}/${q}`, { headers: moi });
    assert.equal(r.status, 200, q);
    return r.text();
  };
  const envoyer = (fichier: Blob, nom: string, meta?: unknown): Promise<Response> => {
    const form = new FormData();
    form.append('file', fichier, nom);
    if (meta !== undefined) form.append('meta', JSON.stringify(meta));
    return fetch(`${B}/api/${meta === undefined ? 'clips' : 'captures'}`, { method: 'POST', headers: auth(), body: form });
  };

  test("les pages montrent et filtrent les jours à l'heure de Paris", async () => {
    db.prepare('INSERT INTO captures (id, filename, path, created_at, folder, tags) VALUES (?, ?, ?, ?, ?, ?)').run(
      'srv_ffffffffffff', 'minuit.png', path.join(uploadsDir, 'srv_aaaaaaaaaaaa.png'), '2025-07-14T22:30:00.000Z', 'Heures', '[]'
    );
    assert.ok((await page('?folder=Heures')).includes('15/07/2025 00:30'));
    assert.ok((await page('?from=2025-07-15&to=2025-07-15')).includes('srv_ffffffffffff'));
    assert.ok(!(await page('?from=2025-07-14&to=2025-07-14')).includes('srv_ffffffffffff'));
    await page('?from=nimporte');
    const csp = (await fetch(`${B}/`, { headers: moi })).headers.get('content-security-policy') ?? '';
    assert.match(csp, /connect-src 'self' https:\/\/super-nono\.cc;/, 'la barre commune peut prendre le logo du site');
    assert.match(csp, /style-src 'self';/);
    // L'API du logiciel PC garde ses jours en temps universel.
    const api = (await (await fetch(`${B}/api/captures?from=2025-07-14&to=2025-07-14`, { headers: auth() })).json()) as { total: number };
    assert.equal(api.total, 1);
  });

  test('noms accentués gardés, extension simplifiée, métadonnées étranges sans reste sur le disque', async () => {
    const r = await envoyer(new Blob(['contenu']), 'Été à la mer.pdf');
    assert.equal(r.status, 201);
    const { id } = (await r.json()) as { id: string };
    const clip = db.prepare('SELECT filename, path FROM clips WHERE id = ?').get(id) as { filename: string; path: string };
    assert.equal(clip.filename, 'Été à la mer.pdf');
    assert.equal(path.extname(clip.path), '.pdf');
    assert.ok((await page('clips')).includes('Été à la mer.pdf'));

    const image = new Blob(['png'], { type: 'image/png' });
    assert.equal((await envoyer(image, 'a.png', null)).status, 400, 'métadonnées « null »');
    assert.equal((await envoyer(image, 'a.png', { filename: 'b.png', width: 'large', folder: { a: 1 } })).status, 201);
    assert.deepEqual(fs.readdirSync(path.join(uploadsDir, '.tmp')), []);
  });

  test('miniatures : légères, gardées, effacées avec leur image', async () => {
    const { default: sharp } = await import('sharp');
    const bruit = Buffer.alloc(1200 * 900 * 3, 0).map(() => Math.random() * 255);
    const png = await sharp(bruit, { raw: { width: 1200, height: 900, channels: 3 } }).png().toBuffer();
    const envoi = await envoyer(new Blob([new Uint8Array(png)], { type: 'image/png' }), 'x.png', { filename: 'bruit.png' });
    const { id } = (await envoi.json()) as { id: string };
    const mini = await fetch(`${B}/media/${id}?mini=1`, { headers: moi });
    assert.equal(mini.headers.get('content-type'), 'image/webp');
    const taille = await sharp(Buffer.from(await mini.arrayBuffer())).metadata();
    assert.deepEqual([taille.width, taille.height], [640, 480]);
    assert.equal((await (await fetch(`${B}/media/${id}`, { headers: moi })).arrayBuffer()).byteLength, png.length, "l'original ne change pas");
    assert.equal((await fetch(`${B}/media/${id}?mini=1`)).status, 401, 'refusée sans personne vérifiée');
    const garde = path.join(DONNEES, 'miniatures', `${id}.webp`);
    assert.ok(fs.existsSync(garde));
    assert.equal((await fetch(`${B}/api/captures/${id}`, { method: 'DELETE', headers: auth() })).status, 200);
    assert.ok(!fs.existsSync(garde));

    // Image illisible : l'original est servi tel quel.
    fs.writeFileSync(path.join(uploadsDir, 'srv_aaaaaaaaaaab.png'), Buffer.alloc(60_000, 1));
    db.prepare('INSERT INTO captures (id, filename, path, created_at, tags) VALUES (?, ?, ?, ?, ?)').run(
      'srv_aaaaaaaaaaab', 'cassee.png', path.join(uploadsDir, 'srv_aaaaaaaaaaab.png'), '2025-01-01T10:00:00.000Z', '[]'
    );
    const cassee = await fetch(`${B}/media/srv_aaaaaaaaaaab?mini=1`, { headers: moi });
    assert.equal((await cassee.arrayBuffer()).byteLength, 60_000);
  });

  test('page Clips : longs textes coupés dans la liste, texte trop long refusé', async () => {
    const debut = 'Début. ';
    const r = await fetch(`${B}/api/clips`, {
      method: 'POST',
      headers: { ...auth(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: `${debut}${'x'.repeat(100_000)}FIN`, tags: ['long'] })
    });
    const { id } = (await r.json()) as { id: string };
    const html = await page('clips?tag=long');
    assert.ok(html.includes('data-long') && html.includes(debut) && !html.includes('xFIN'));
    assert.ok(html.length < 20_000, `page légère (${html.length})`);
    assert.ok((await (await fetch(`${B}/clips/${id}/raw`, { headers: moi })).text()).endsWith('xFIN'));

    const trop = await fetch(`${B}/clips/deposer`, {
      method: 'POST', redirect: 'manual',
      headers: { ...moi, 'Sec-Fetch-Site': 'same-origin' }, body: new URLSearchParams({ text: 'a'.repeat(1_048_577) })
    });
    assert.equal(trop.status, 413);
    assert.match(await trop.text(), /Rien n&#39;a été enregistré|Rien n'a été enregistré/);
  });

  test('plusieurs à la fois : ranger, annuler, zip, supprimer ; code QR', async () => {
    const ids = ['clip_lot000000001', 'clip_lot000000002'];
    const ajout = db.prepare("INSERT INTO clips (id, kind, content, size_bytes, source, folder, tags, created_at) VALUES (?, 'text', ?, 5, 'web', ?, ?, ?)");
    ajout.run(ids[0], 'un', 'Avant', '["x"]', '2024-01-01T10:00:00.000Z');
    ajout.run(ids[1], 'deux', null, '[]', '2024-01-01T10:00:00.000Z');
    const lot = async (corps: unknown, plus: Record<string, string> = { 'X-Site': '1' }): Promise<[number, any]> => {
      const r = await fetch(`${B}/clips/lot`, { method: 'POST', headers: { ...moi, ...plus, 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
      return [r.status, await r.json().catch(() => null)];
    };
    const lire = (id: string) => db.prepare('SELECT folder, tags FROM clips WHERE id = ?').get(id) as { folder: string | null; tags: string } | undefined;

    assert.equal((await lot({ action: 'supprimer', ids }, { 'Sec-Fetch-Site': 'cross-site', 'X-Site': '1' }))[0], 403);
    assert.notEqual((await lot({ action: 'supprimer', ids }, {}))[0], 200, 'X-Site exigé');
    assert.equal((await fetch(`${B}/clips/lot`, { method: 'POST', headers: { 'X-Site': '1' } })).status, 401);
    assert.equal((await lot({ action: 'supprimer', ids: [] }))[0], 400);

    const [code, d] = await lot({ action: 'ranger', ids, ajouter: ['y'], retirer: ['x'] });
    assert.equal(code, 200);
    assert.deepEqual(lire(ids[0]), { folder: 'Avant', tags: '["y"]' });
    assert.deepEqual(lire(ids[1]), { folder: null, tags: '["y"]' });
    await lot({ action: 'ranger', ids, folder: '' });
    assert.equal(lire(ids[0])?.folder, null);
    await lot({ action: 'remettre', avant: d.avant });
    assert.deepEqual(lire(ids[0]), { folder: 'Avant', tags: '["x"]' });

    const zip = await fetch(`${B}/clips/zip?ids=${ids.join('.')}`, { headers: moi });
    assert.match(zip.headers.get('content-disposition') ?? '', /multioutils-clips-.*\.zip/);
    assert.ok(Buffer.from(await zip.arrayBuffer()).includes('texte-2024-01-01 (2).txt'));
    assert.equal((await fetch(`${B}/captures/zip?ids=rien`, { headers: moi })).status, 404);
    // trop d'un coup : refusé avec une page claire, jamais un zip où il en manque
    const trop = await fetch(`${B}/clips/zip?ids=${Array.from({ length: 301 }, (_, i) => `x${i}`).join('.')}`, { headers: moi });
    assert.equal(trop.status, 413);
    assert.match(await trop.text(), /300 au plus/);
    assert.equal((await fetch(`${B}/clips?n=70.5`, { headers: moi })).status, 200);
    assert.equal((await fetch(`${B}/clips/zip?ids=${ids[0]}`)).status, 401);

    const qr = await fetch(`${B}/clips/${ids[0]}/qr`, { headers: moi });
    assert.match(qr.headers.get('content-type') ?? '', /svg/);
    assert.ok((await page(`clips/${ids[0]}`)).includes('data-clip-id="clip_lot000000001"'));
    assert.ok((await page('clips/deposer')).includes('Déposer un clip'));

    assert.deepEqual((await lot({ action: 'supprimer', ids: [...ids, 'clip_inconnu'] }))[1], { ok: true, nombre: 2 });
    assert.equal(lire(ids[0]), undefined);
  });

  test('un jeton révoqué est refusé tout de suite, même juste après avoir servi', async () => {
    const autre = await createToken('à révoquer');
    const h = { Authorization: `Bearer ${autre.token}` };
    for (let i = 0; i < 2; i++) assert.equal((await fetch(`${B}/api/clips?since=9`, { headers: h })).status, 200);
    db.prepare('UPDATE api_tokens SET revoked = 1 WHERE id = ?').run(autre.id);
    assert.equal((await fetch(`${B}/api/clips?since=9`, { headers: h })).status, 401);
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
