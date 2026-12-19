/**
 * Icônes de l'atelier proposées comme logos de site sur le hub (module
 * « logos » du hub, 1.24.0 ou plus) : la fenêtre dessine la silhouette de
 * chaque icône du dossier « Hub », ici on envoie toute la liste :
 *
 *   PUT {hub}/api/site/v1/logos   Authorization: Bearer {jeton de site.json}
 *   {"icones": [{"id", "nom", "png"}]}  →  200 {"ok": true, "icones": n}
 *
 * Rien à faire tant que l'agent n'a pas écrit site.json avec hub et jeton.
 * Un échec : une ligne dans erreurs.jsonl, nouvel essai au prochain changement.
 */
import { net } from 'electron';
import fs from 'node:fs';
import { hubLogosPayload } from '../../common/icons';
import { noterErreur } from './agent';
import { fichier } from './chemins';

export interface AccesHub {
  hub: string;
  jeton: string;
}

export interface ResultatLogos {
  ok: boolean;
  /** Nombre d'icônes gardées par le hub. */
  icones?: number;
  message?: string;
}

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

/** hub et jeton de site.json (écrit par l'agent), sinon null. */
export function lireAccesHub(): AccesHub | null {
  try {
    const brut = JSON.parse(fs.readFileSync(fichier('site.json'), 'utf8')) as Record<string, unknown>;
    const hub = typeof brut.hub === 'string' ? brut.hub.trim().replace(/\/+$/, '') : '';
    const jeton = typeof brut.jeton === 'string' ? brut.jeton.trim() : '';
    if (!/^https?:\/\/[^/\s]+$/.test(hub) || !jeton) return null;
    return { hub, jeton };
  } catch {
    return null;
  }
}

/** Envoie la liste complète (elle remplace celle du hub). */
export async function envoyerLogos(
  acces: AccesHub,
  items: Array<{ id: string; name: string; png: string }>,
  fetcher: Fetch
): Promise<ResultatLogos> {
  const corps = hubLogosPayload(items);
  let r: Response;
  try {
    r = await fetcher(`${acces.hub}/api/site/v1/logos`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${acces.jeton}`,
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify(corps)
    });
  } catch (err) {
    return { ok: false, message: `Hub injoignable : ${err instanceof Error ? err.message : String(err)}` };
  }
  let reponse: Record<string, unknown> = {};
  try {
    reponse = (await r.json()) as Record<string, unknown>;
  } catch {
    // réponse vide ou pas en JSON
  }
  if (r.ok && reponse.ok !== false) {
    return { ok: true, icones: typeof reponse.icones === 'number' ? reponse.icones : corps.icones.length };
  }
  const detail = typeof reponse.message === 'string' ? reponse.message : '';
  const message =
    r.status === 401
      ? 'Le hub a refusé le jeton du logiciel'
      : r.status === 403
        ? "Le hub n'accepte ces logos que du logiciel"
        : r.status === 422
          ? `Le hub a refusé une icône${detail ? ` : ${detail}` : ''}`
          : `Le hub a répondu ${r.status}${detail ? ` : ${detail}` : ''}`;
  return { ok: false, message };
}

/** Appel venu de la fenêtre (icons:envoyerHub) : vérifie, envoie, note l'échec. */
export async function envoyerLogosHub(brut: unknown[]): Promise<ResultatLogos> {
  const acces = lireAccesHub();
  if (!acces) return { ok: false, message: 'pas de site.json' };
  const items = brut
    .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
    .map((x) => ({ id: String(x.id ?? ''), name: String(x.name ?? ''), png: String(x.png ?? '') }))
    .filter((x) => x.id);
  const res = await envoyerLogos(acces, items, (url, init) => net.fetch(url, init));
  if (!res.ok) {
    noterErreur({ message: `Logos du hub non envoyés : ${res.message ?? 'erreur'}`, chemin: 'icônes · dossier Hub' });
  }
  return res;
}
