import type { AiProviderInfo, AiTranslation } from '../../../common/types';
import {
  AiError,
  parseTranslationJson,
  systemPrompt,
  TRANSLATION_SCHEMA,
  userPrompt,
  type TranslateImage,
  type TranslateProvider
} from './provider';

/**
 * « Par le hub » : MultiOutils pose ses questions à Claude par le hub de la
 * Passerelle (module « ia » du hub, 1.39.0 ou plus). Une seule clé Anthropic,
 * un seul plafond, la dépense visible dans les Paramètres du hub.
 *
 *   POST {hub}/api/site/v1/ia   Authorization: Bearer {jeton de site.json}
 *   {"consigne", "texte", "images": [{"type", "donnees"}], "schema", "usage"}
 *   → {"ok": true, "texte", "donnees"}  ou  {"ok": false, "raison", "message"}
 *
 * Le jeton ne sort jamais du processus principal et n'est jamais écrit dans
 * un journal ni dans un message d'erreur. Si le hub refuse, on montre son
 * message : jamais de bascule cachée vers une clé du logiciel.
 *
 * Ce fichier ne dépend pas d'Electron : la logique est testée par vitest.
 */

/** Le hub choisit le modèle (Claude Haiku 5.5) : affiché, jamais envoyé. */
export const HUB_MODEL = 'claude-haiku-5-5';

/** Attente maximale : le hub coupe à 100 s (limite de Cloudflare). */
export const HUB_TIMEOUT_MS = 100_000;

export const HUB_INFO: AiProviderInfo = {
  id: 'hub',
  label: 'Par le hub',
  models: [{ id: HUB_MODEL }],
  defaultModel: HUB_MODEL,
  fixedModels: true,
  keyUrl: '',
  billingUrl: ''
};

export interface AccesHub {
  hub: string;
  jeton: string;
}

export interface HubRequest {
  consigne: string;
  texte?: string;
  images?: TranslateImage[];
  schema?: Record<string, unknown>;
  /** Deux ou trois mots, sans rien de privé (gardé par le hub pour le suivi). */
  usage: string;
}

export interface HubReply {
  texte: string;
  donnees: unknown;
}

export type HubFetch = (url: string, init: RequestInit) => Promise<Response>;

/** Corps envoyé au hub (images en base64, sans « data:… »). */
export function buildHubBody(req: HubRequest): Record<string, unknown> {
  const corps: Record<string, unknown> = { consigne: req.consigne, usage: req.usage };
  if (req.texte) corps.texte = req.texte;
  if (req.images?.length) corps.images = req.images.map((i) => ({ type: i.mediaType, donnees: i.data }));
  if (req.schema) corps.schema = req.schema;
  return corps;
}

/** Pose la question au hub. Rend sa réponse, ou lève une AiError au message clair. */
export async function askHub(
  acces: AccesHub | null,
  req: HubRequest,
  fetcher: HubFetch,
  timeoutMs = HUB_TIMEOUT_MS
): Promise<HubReply> {
  if (!acces) throw new AiError('noHub');
  let res: Response;
  try {
    res = await fetcher(`${acces.hub}/api/site/v1/ia`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${acces.jeton}`,
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify(buildHubBody(req)),
      signal: AbortSignal.timeout(timeoutMs)
    });
  } catch {
    // le message d'origine peut contenir l'adresse : on garde une phrase simple
    throw new AiError('hubOffline', 'Le hub ne répond pas.');
  }
  let corps: Record<string, unknown> = {};
  try {
    const brut = (await res.json()) as unknown;
    if (brut && typeof brut === 'object') corps = brut as Record<string, unknown>;
  } catch {
    // réponse vide ou pas en JSON (page d'erreur d'un proxy…)
  }
  if (res.status === 401) throw new AiError('hubToken', 'Le hub a refusé le jeton du logiciel.');
  if (res.ok && corps.ok === true) {
    return { texte: typeof corps.texte === 'string' ? corps.texte : '', donnees: corps.donnees ?? null };
  }
  const message =
    typeof corps.message === 'string' && corps.message.trim()
      ? corps.message.trim().slice(0, 300)
      : res.status >= 500 || res.status === 0
        ? 'Le hub ne répond pas.'
        : `Le hub a répondu ${res.status}.`;
  throw new AiError(res.status >= 500 && !corps.message ? 'hubOffline' : 'hub', message);
}

/** Traduction d'une capture par le hub (même consigne et même schéma qu'en direct). */
export async function translateByHub(
  acces: AccesHub | null,
  image: TranslateImage,
  targetLang: string,
  fetcher: HubFetch
): Promise<AiTranslation> {
  const r = await askHub(
    acces,
    {
      consigne: systemPrompt(targetLang),
      texte: userPrompt(targetLang),
      images: [image],
      schema: TRANSLATION_SCHEMA,
      usage: 'traduire une capture'
    },
    fetcher
  );
  const json = r.donnees && typeof r.donnees === 'object' ? JSON.stringify(r.donnees) : r.texte;
  return parseTranslationJson(json, HUB_MODEL);
}

/** Texte libre des autres modules (rangement du Bureau, recherche de sons…). */
export async function textByHub(
  acces: AccesHub | null,
  consigne: string,
  texte: string,
  usage: string,
  fetcher: HubFetch
): Promise<{ text: string; model: string }> {
  const r = await askHub(acces, { consigne, texte, usage }, fetcher);
  return { text: r.texte, model: HUB_MODEL };
}

/**
 * Fournisseur « Par le hub » pour la liste des fournisseurs. Pas de clé : la
 * fonction `acces` lit site.json au moment de la demande (l'agent peut
 * l'écrire pendant que le logiciel tourne).
 */
export function createHubProvider(acces: () => AccesHub | null, fetcher: HubFetch): TranslateProvider {
  return {
    info: HUB_INFO,
    translate: (req) => translateByHub(acces(), req.image, req.targetLang, fetcher),
    async testKey() {
      await askHub(acces(), { consigne: 'Réponds seulement « OK ».', texte: 'OK', usage: 'essai du logiciel' }, fetcher);
    }
  };
}

/**
 * Choix de départ : « Par le hub » quand le logiciel est relié au hub et
 * qu'aucune clé n'est enregistrée. Une seule fois : si Noë change ensuite de
 * fournisseur, on ne revient jamais dessus tout seul.
 */
export function shouldStartOnHub(s: { hubReady: boolean; anyKey: boolean; alreadyDecided: boolean; provider: string }): boolean {
  return s.hubReady && !s.anyKey && !s.alreadyDecided && s.provider !== 'hub';
}
