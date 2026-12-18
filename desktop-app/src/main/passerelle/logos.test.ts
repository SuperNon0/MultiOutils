import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({ app: { getPath: () => os.tmpdir(), getVersion: () => '0.0.0' }, net: { fetch: vi.fn() } }));

import { envoyerLogos, lireAccesHub } from './logos';

let dossier = '';
beforeEach(() => {
  dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'mo-logos-'));
  process.env.MO_PASSERELLE_DOSSIER = dossier;
});
afterEach(() => {
  delete process.env.MO_PASSERELLE_DOSSIER;
  fs.rmSync(dossier, { recursive: true, force: true });
});

const reponse = (status: number, corps: unknown): Response =>
  new Response(JSON.stringify(corps), { status, headers: { 'Content-Type': 'application/json' } });

describe('accès au hub (site.json)', () => {
  it('rien sans site.json, sans hub ou sans jeton', () => {
    expect(lireAccesHub()).toBeNull();
    fs.writeFileSync(path.join(dossier, 'site.json'), JSON.stringify({ hub: 'https://hub.exemple.fr' }));
    expect(lireAccesHub()).toBeNull();
    fs.writeFileSync(path.join(dossier, 'site.json'), JSON.stringify({ hub: '', jeton: 'abc' }));
    expect(lireAccesHub()).toBeNull();
  });

  it('lit hub et jeton', () => {
    fs.writeFileSync(path.join(dossier, 'site.json'), JSON.stringify({ hub: 'https://hub.exemple.fr/', jeton: ' abc ' }));
    expect(lireAccesHub()).toEqual({ hub: 'https://hub.exemple.fr', jeton: 'abc' });
  });
});

describe('envoi des logos', () => {
  const acces = { hub: 'https://hub.exemple.fr', jeton: 'secret' };

  it('envoie toute la liste en PUT avec le jeton', async () => {
    const fetcher = vi.fn(async () => reponse(200, { ok: true, icones: 1 }));
    const r = await envoyerLogos(acces, [{ id: 'Lampe', name: 'Lampe', png: 'data:image/png;base64,AAAA' }], fetcher);
    expect(r).toEqual({ ok: true, icones: 1 });
    expect(fetcher).toHaveBeenCalledOnce();
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://hub.exemple.fr/api/site/v1/logos');
    expect(init.method).toBe('PUT');
    expect(init.headers).toMatchObject({ Authorization: 'Bearer secret', 'Content-Type': 'application/json' });
    expect(JSON.parse(String(init.body))).toEqual({ icones: [{ id: 'lampe', nom: 'Lampe', png: 'AAAA' }] });
  });

  it('dossier vide : liste vide envoyée', async () => {
    const fetcher = vi.fn(async () => reponse(200, { ok: true, icones: 0 }));
    await envoyerLogos(acces, [], fetcher);
    const [, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({ icones: [] });
  });

  it('dit pourquoi le hub refuse', async () => {
    expect(await envoyerLogos(acces, [], async () => reponse(401, {}))).toMatchObject({ ok: false, message: 'Le hub a refusé le jeton du logiciel' });
    expect((await envoyerLogos(acces, [], async () => reponse(403, {}))).ok).toBe(false);
    expect(await envoyerLogos(acces, [], async () => reponse(422, { message: 'Icône « lampe » trop grande' }))).toMatchObject({
      ok: false,
      message: 'Le hub a refusé une icône : Icône « lampe » trop grande'
    });
    expect(
      await envoyerLogos(acces, [], async () => {
        throw new Error('ECONNREFUSED');
      })
    ).toMatchObject({ ok: false, message: 'Hub injoignable : ECONNREFUSED' });
  });
});
