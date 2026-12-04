/**
 * Réglages du site modifiables dans la page Réglages (table `settings`).
 * Un réglage enregistré passe toujours avant la valeur du .env.
 * Restent dans le .env : le port, l'adresse d'écoute et le dossier de données.
 */
import { getSetting, setSetting } from './db';
import { env } from './env';

/** Adresse du site derrière la passerelle (par défaut multioutils.super-nono.cc). */
export const ADRESSE_PAR_DEFAUT = 'https://multioutils.super-nono.cc';

export function adresseSite(): string {
  return getSetting('site_url') || ADRESSE_PAR_DEFAUT;
}

/** « multioutils.super-nono.cc/ » ou « https://… » → « https://multioutils.super-nono.cc ». */
export function normaliserAdresse(brut: string): string | null {
  const v = brut.trim();
  if (!v) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
    if (!u.hostname.includes('.')) return null;
    return `${u.protocol}//${u.host}`;
  } catch {
    return null;
  }
}

/** Nom d'hôte seul, en minuscules : « https://Ancien.Exemple.fr/ » → « ancien.exemple.fr ». */
function hote(brut: string): string | null {
  const a = normaliserAdresse(brut);
  return a ? new URL(a).host.toLowerCase() : null;
}

export function setAdresseSite(brut: string): boolean {
  const a = normaliserAdresse(brut);
  if (!a) return false;
  setSetting('site_url', a);
  return true;
}

/** Anciennes adresses : leurs pages sont renvoyées vers l'adresse du site. */
export function anciennesAdresses(): string[] {
  return (getSetting('anciennes_adresses') ?? '')
    .split(/[\s,]+/)
    .map((h) => h.trim())
    .filter(Boolean);
}

export function setAnciennesAdresses(brut: string): void {
  const site = hote(adresseSite());
  const liste = [
    ...new Set(
      brut
        .split(/[\s,]+/)
        .map((h) => hote(h))
        .filter((h): h is string => !!h && h !== site)
    )
  ];
  setSetting('anciennes_adresses', liste.join('\n'));
}

/** Faire confiance aux en-têtes X-Forwarded-* de la passerelle (défaut : .env). */
export function confianceProxy(): boolean {
  const v = getSetting('trust_proxy');
  return v === null ? env.trustProxy : v === '1';
}

export function setConfianceProxy(oui: boolean): void {
  setSetting('trust_proxy', oui ? '1' : '0');
}
