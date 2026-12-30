import { describe, expect, it, vi } from 'vitest';
import { askHub, buildHubBody, createHubProvider, HUB_MODEL, shouldStartOnHub, textByHub, translateByHub } from './hub';
import { AiError, systemPrompt, TRANSLATION_SCHEMA } from './provider';

const ACCES = { hub: 'https://hub.exemple.fr', jeton: 'mo_jeton_secret_123' };
const IMAGE = { data: 'iVBORw0KGgo=', mediaType: 'image/png' as const };

const reponse = (status: number, corps: unknown): Response =>
  new Response(corps === undefined ? '' : JSON.stringify(corps), { status, headers: { 'Content-Type': 'application/json' } });

/** Faux fetch qui garde l'appel et rend la réponse donnée. */
function faux(status: number, corps: unknown) {
  const appels: Array<{ url: string; init: RequestInit }> = [];
  const fetcher = vi.fn(async (url: string, init: RequestInit) => {
    appels.push({ url, init });
    return reponse(status, corps);
  });
  return { fetcher, appels, corps: () => JSON.parse(String(appels[0].init.body)) as Record<string, unknown> };
}

/** L'erreur levée, pour en lire le code et le message. */
async function erreur(p: Promise<unknown>): Promise<AiError> {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(AiError);
    return e as AiError;
  }
  throw new Error('aucune erreur levée');
}

describe('corps envoyé au hub', () => {
  it('texte seul : consigne, texte et usage, sans images ni schéma', async () => {
    const f = faux(200, { ok: true, texte: 'Rangé', donnees: null });
    const r = await textByHub(ACCES, 'Range ces fichiers', 'a.txt, b.png', 'ranger le bureau', f.fetcher);
    expect(r).toEqual({ text: 'Rangé', model: HUB_MODEL });
    expect(f.appels[0].url).toBe('https://hub.exemple.fr/api/site/v1/ia');
    expect(f.appels[0].init.method).toBe('POST');
    expect(f.appels[0].init.headers).toMatchObject({
      Authorization: 'Bearer mo_jeton_secret_123',
      'Content-Type': 'application/json'
    });
    expect(f.corps()).toEqual({ consigne: 'Range ces fichiers', texte: 'a.txt, b.png', usage: 'ranger le bureau' });
    expect(f.appels[0].init.signal).toBeInstanceOf(AbortSignal);
  });

  it('avec image : base64 sans « data: », type, schéma de traduction', async () => {
    const donnees = { source_language: 'Anglais', original_text: 'Hello', translated_text: 'Bonjour' };
    const f = faux(200, { ok: true, texte: JSON.stringify(donnees), donnees });
    const r = await translateByHub(ACCES, IMAGE, 'Français', f.fetcher);
    expect(r).toEqual({ sourceLanguage: 'Anglais', original: 'Hello', translated: 'Bonjour', model: HUB_MODEL });
    const corps = f.corps();
    expect(corps.images).toEqual([{ type: 'image/png', donnees: 'iVBORw0KGgo=' }]);
    expect(corps.schema).toEqual(TRANSLATION_SCHEMA);
    expect(corps.consigne).toBe(systemPrompt('Français'));
    expect(corps.usage).toBe('traduire une capture');
    expect(String(corps.texte)).toContain('Français');
  });

  it('lit le texte quand le hub ne range pas la réponse dans donnees', async () => {
    const texte = JSON.stringify({ source_language: 'Anglais', original_text: 'Hi', translated_text: 'Salut' });
    const f = faux(200, { ok: true, texte, donnees: null });
    expect((await translateByHub(ACCES, IMAGE, 'Français', f.fetcher)).translated).toBe('Salut');
  });

  it("n'envoie que les champs remplis", () => {
    expect(buildHubBody({ consigne: 'c', usage: 'u', texte: '', images: [] })).toEqual({ consigne: 'c', usage: 'u' });
  });
});

describe('refus du hub', () => {
  const RAISONS: Array<[string, number, string]> = [
    ['non_reglee', 409, "L'IA n'est pas encore réglée dans la Passerelle."],
    ['plafond', 402, "Le plafond de dépense de l'IA est atteint pour ce mois."],
    ['credit', 502, "Il n'y a plus de crédit chez Anthropic."],
    ['cle', 502, 'Anthropic refuse la clé de la Passerelle.'],
    ['occupee', 429, 'Trop de demandes d\'un coup : réessaie dans une minute.'],
    ['demande', 422, 'Il manque la consigne.'],
    ['refus', 422, "Claude n'a pas voulu répondre à cette demande."],
    ['incomplete', 502, 'La réponse est restée incomplète : essaie avec moins de choses à la fois.'],
    ['erreur', 502, 'Anthropic ne répond pas : réessaie dans un instant.']
  ];
  it.each(RAISONS)('%s : le message du hub est montré tel quel', async (raison, status, message) => {
    const f = faux(status, { ok: false, raison, message });
    const e = await erreur(askHub(ACCES, { consigne: 'c', texte: 't', usage: 'u' }, f.fetcher));
    expect(e.code).toBe('hub');
    expect(e.message).toBe(message);
  });

  it('401 : jeton refusé', async () => {
    const e = await erreur(askHub(ACCES, { consigne: 'c', texte: 't', usage: 'u' }, faux(401, { ok: false, message: 'x' }).fetcher));
    expect(e.code).toBe('hubToken');
  });

  it('hub injoignable : « Le hub ne répond pas. »', async () => {
    const fetcher = vi.fn(async () => {
      throw new TypeError(`fetch failed ${ACCES.hub} ${ACCES.jeton}`);
    });
    const e = await erreur(askHub(ACCES, { consigne: 'c', texte: 't', usage: 'u' }, fetcher));
    expect(e.code).toBe('hubOffline');
    expect(e.message).toBe('Le hub ne répond pas.');
  });

  it('page d\'erreur sans JSON (proxy) : hub injoignable', async () => {
    const fetcher = vi.fn(async () => new Response('<html>Bad gateway</html>', { status: 502 }));
    const e = await erreur(askHub(ACCES, { consigne: 'c', texte: 't', usage: 'u' }, fetcher));
    expect(e.code).toBe('hubOffline');
  });

  it('pas relié au hub : rien n\'est envoyé', async () => {
    const f = faux(200, { ok: true, texte: 'x' });
    const e = await erreur(askHub(null, { consigne: 'c', texte: 't', usage: 'u' }, f.fetcher));
    expect(e.code).toBe('noHub');
    expect(f.fetcher).not.toHaveBeenCalled();
  });

  it('le jeton ne paraît jamais dans une erreur', async () => {
    const cas = [
      faux(401, { ok: false, message: 'refusé' }).fetcher,
      faux(500, undefined).fetcher,
      faux(422, { ok: false, raison: 'demande', message: 'Il manque la consigne.' }).fetcher,
      vi.fn(async () => {
        throw new Error(`connect ECONNREFUSED Bearer ${ACCES.jeton}`);
      })
    ];
    for (const fetcher of cas) {
      const e = await erreur(askHub(ACCES, { consigne: 'c', texte: 't', usage: 'u' }, fetcher));
      expect(`${e.code} ${e.message} ${e.stack ?? ''}`).not.toContain(ACCES.jeton);
    }
  });
});

describe('fournisseur « Par le hub »', () => {
  it('lit site.json au moment de la demande', async () => {
    let acces: typeof ACCES | null = null;
    const f = faux(200, { ok: true, texte: 'OK' });
    const p = createHubProvider(() => acces, f.fetcher);
    expect((await erreur(p.testKey('', HUB_MODEL))).code).toBe('noHub');
    acces = ACCES;
    await p.testKey('', HUB_MODEL);
    expect(f.corps().usage).toBe('essai du logiciel');
  });
});

describe('choix de départ', () => {
  const base = { hubReady: true, anyKey: false, alreadyDecided: false, provider: 'anthropic' };
  it('relié au hub et sans clé : « Par le hub »', () => {
    expect(shouldStartOnHub(base)).toBe(true);
  });
  it('une clé déjà enregistrée : on ne change rien', () => {
    expect(shouldStartOnHub({ ...base, anyKey: true })).toBe(false);
  });
  it('pas relié au hub : on ne change rien', () => {
    expect(shouldStartOnHub({ ...base, hubReady: false })).toBe(false);
  });
  it('déjà décidé une fois : on ne revient pas sur le choix de Noë', () => {
    expect(shouldStartOnHub({ ...base, alreadyDecided: true })).toBe(false);
  });
});
