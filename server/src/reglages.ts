/**
 * Réglages propres à MultiOutils, déclarés au kit de la Passerelle : ils se
 * changent dans Paramètres (sur le site ou depuis le panel) et sont gardés par
 * le kit dans data/kit/reglages.json. Un réglage enregistré passe avant le
 * .env (MAX_UPLOAD_MB, TRUST_PROXY), qui passe avant la valeur par défaut.
 * Restent seulement dans le .env : le port, l'adresse d'écoute et le dossier
 * de données.
 *
 * Les valeurs déjà enregistrées avant le kit (table `settings`) sont reprises
 * une fois, telles quelles (reprendreAnciensReglages) ; la table n'est pas
 * modifiée.
 */
import fs from 'node:fs';
import path from 'node:path';
import { getSetting } from './db.ts';
import { env } from './env.ts';
import { reglage, type Kit } from './passerelle-kit/passerelle-kit.ts';

/** Adresse du site derrière la passerelle (par défaut multioutils.super-nono.cc). */
export const ADRESSE_PAR_DEFAUT = 'https://multioutils.super-nono.cc';

/** Adresse du hub de la Passerelle : la barre commune y prend le logo du site. */
export const ADRESSE_HUB = 'https://super-nono.cc';

/** Plafond fixe d'un envoi (sécurité mémoire et disque), en Mo. */
export const UPLOAD_CEILING_MB = 1024;

let kit: Kit | null = null;

/** Lu par le kit une fois qu'il est créé (index.ts). Avant : valeurs du .env. */
export function lierKit(k: Kit): void {
  kit = k;
}

function lire(cle: string): unknown {
  if (!kit) return undefined;
  try {
    return kit.reglage(cle);
  } catch {
    return undefined;
  }
}

// ── Déclarations (sections « Envois » et « Adresse » de Paramètres) ───────

export const REGLAGES_ENVOIS = [
  reglage('max_upload_mb', 'nombre', env.maxUploadMb, "Taille maximale d'un envoi, en Mo", {
    min: 1,
    max: UPLOAD_CEILING_MB,
    aide:
      "Pour les captures et les clips (texte, photo, fichier) envoyés par le logiciel PC, l'iPhone ou la page Déposer. S'applique tout de suite, sans redémarrage. Au plus 1024 Mo."
  })
];

export const REGLAGES_ADRESSE = [
  reglage('site_url', 'texte', ADRESSE_PAR_DEFAUT, 'Adresse du site', {
    aide:
      "L'adresse où le site est ouvert, par exemple https://multioutils.super-nono.cc. Le logiciel PC et les Raccourcis iPhone utilisent la même."
  }),
  reglage('anciennes_adresses', 'texte', '', 'Anciennes adresses', {
    aide:
      "Séparées par des espaces ou des virgules. Une page ouverte par une ancienne adresse est renvoyée vers l'adresse du site, au même endroit. Jamais /api : le logiciel PC et les Raccourcis iPhone doivent recevoir la nouvelle adresse."
  }),
  reglage('trust_proxy', 'interrupteur', env.trustProxy, 'Faire confiance à la passerelle', {
    aide:
      "Le site croit les en-têtes X-Forwarded envoyés par la passerelle (adresse d'origine, https). À laisser activé."
  })
];

// ── Lecture ───────────────────────────────────────────────────────────────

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

export function adresseSite(): string {
  return normaliserAdresse(String(lire('site_url') ?? '')) ?? ADRESSE_PAR_DEFAUT;
}

/** Anciennes adresses (noms d'hôte) : leurs pages sont renvoyées vers l'adresse du site. */
export function anciennesAdresses(): string[] {
  const site = hote(adresseSite());
  return [
    ...new Set(
      String(lire('anciennes_adresses') ?? '')
        .split(/[\s,]+/)
        .map((h) => hote(h))
        .filter((h): h is string => !!h && h !== site)
    )
  ];
}

/** Faire confiance aux en-têtes X-Forwarded-* de la passerelle. */
export function confianceProxy(): boolean {
  const v = lire('trust_proxy');
  return typeof v === 'boolean' ? v : env.trustProxy;
}

/** Taille maximale d'un envoi, en Mo (bornée entre 1 et UPLOAD_CEILING_MB). */
export function maxUploadMb(): number {
  const n = Number(lire('max_upload_mb') ?? env.maxUploadMb);
  return Number.isFinite(n) && n > 0 ? Math.min(Math.round(n), UPLOAD_CEILING_MB) : env.maxUploadMb;
}

// ── Reprise des anciennes valeurs (table settings → kit) ───────────────────

/**
 * Une seule fois par réglage : si la table `settings` a une valeur et que le
 * kit n'en a pas encore, elle est reprise telle quelle. Rien n'est effacé.
 */
export function reprendreAnciensReglages(k: Kit): string[] {
  let enregistres: Record<string, unknown> = {};
  try {
    enregistres = JSON.parse(fs.readFileSync(path.join(k.dossier, 'reglages.json'), 'utf8')) ?? {};
  } catch {
    // pas encore de réglages enregistrés par le kit
  }
  const changes: Record<string, unknown> = {};
  const ancien = (cle: string): string | null => {
    try {
      return getSetting(cle);
    } catch {
      return null;
    }
  };
  const mb = ancien('maxUploadMb');
  if (!('max_upload_mb' in enregistres) && mb !== null && Number.isFinite(Number(mb)) && Number(mb) > 0) {
    changes.max_upload_mb = Math.min(Math.max(1, Math.round(Number(mb))), UPLOAD_CEILING_MB);
  }
  const url = ancien('site_url');
  if (!('site_url' in enregistres) && url) changes.site_url = url;
  const anciennes = ancien('anciennes_adresses');
  if (!('anciennes_adresses' in enregistres) && anciennes) {
    changes.anciennes_adresses = anciennes.split(/\s+/).filter(Boolean).join(' ');
  }
  const proxy = ancien('trust_proxy');
  if (!('trust_proxy' in enregistres) && (proxy === '1' || proxy === '0')) changes.trust_proxy = proxy === '1';
  if (Object.keys(changes).length > 0) k.enregistrer(changes);
  return Object.keys(changes);
}
