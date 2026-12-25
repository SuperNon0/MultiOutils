import argon2 from 'argon2';
import type { NextFunction, Request, Response } from 'express';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { getDb } from './db.ts';

// L'identité des personnes est lue par le kit de la Passerelle seul
// (passerelle-kit/) : ce module ne garde que les JETONS D'API « mo_… » qui
// protègent les adresses ouvertes sans connexion dans le hub (/api/captures,
// /api/clips), appelées par le logiciel PC et les Raccourcis iPhone.

// ── Jetons d'API (docs/04 §1) ────────────────────────────────────────────

export interface TokenInfo {
  id: string;
  name: string | null;
  created_at: string;
  last_used_at: string | null;
  revoked: number;
}

/** Crée un jeton : le clair n'est rendu qu'UNE fois, seul le hash est stocké. */
export async function createToken(name: string): Promise<{ id: string; token: string }> {
  const token = `mo_${randomBytes(32).toString('base64url')}`;
  const hash = await argon2.hash(token, { type: argon2.argon2id });
  const id = randomUUID();
  getDb()
    .prepare('INSERT INTO api_tokens (id, name, token_hash, created_at) VALUES (?, ?, ?, ?)')
    .run(id, name || null, hash, new Date().toISOString());
  return { id, token };
}

export function listTokens(): TokenInfo[] {
  return getDb()
    .prepare(
      'SELECT id, name, created_at, last_used_at, revoked FROM api_tokens ORDER BY created_at DESC'
    )
    .all() as TokenInfo[];
}

export function revokeToken(id: string): boolean {
  return getDb().prepare('UPDATE api_tokens SET revoked = 1 WHERE id = ?').run(id).changes > 0;
}

/** Supprime un jeton pour de bon (bouton « Supprimer », après confirmation). */
export function deleteToken(id: string): boolean {
  return getDb().prepare('DELETE FROM api_tokens WHERE id = ?').run(id).changes > 0;
}

/**
 * Jetons déjà vérifiés depuis le démarrage : empreinte SHA-256 → numéro du
 * jeton, en mémoire seulement. Vérifier un hash argon2id est lent exprès ; le
 * logiciel PC passe toutes les 30 secondes et n'a pas à l'attendre à chaque
 * fois. Un jeton révoqué ou supprimé est refusé tout de suite : la base est
 * relue à chaque appel.
 */
const dejaVerifies = new Map<string, string>();

const empreinte = (raw: string): string => createHash('sha256').update(raw).digest('base64');

function noterUsage(id: string): void {
  getDb().prepare('UPDATE api_tokens SET last_used_at = ? WHERE id = ?').run(new Date().toISOString(), id);
}

/** Jeton déjà vérifié et toujours valable : son numéro, sans calcul argon2. */
function jetonConnu(raw: string): string | null {
  const cle = empreinte(raw);
  const id = dejaVerifies.get(cle);
  if (!id) return null;
  if (!getDb().prepare('SELECT 1 FROM api_tokens WHERE id = ? AND revoked = 0').get(id)) {
    dejaVerifies.delete(cle);
    return null;
  }
  noterUsage(id);
  return id;
}

async function findValidToken(raw: string): Promise<string | null> {
  const rows = getDb()
    .prepare('SELECT id, token_hash FROM api_tokens WHERE revoked = 0')
    .all() as Array<{ id: string; token_hash: string }>;
  for (const row of rows) {
    const ok = await argon2.verify(row.token_hash, raw).catch(() => false);
    if (ok) {
      noterUsage(row.id);
      dejaVerifies.set(empreinte(raw), row.id);
      return row.id;
    }
  }
  return null;
}

// ── Middleware ──────────────────────────────────────────────────────────

// Un jeton invalide peut parcourir tous les hashes. Borne le travail Argon2
// simultané sans changer les jetons déjà configurés sur les clients : /api est
// joignable depuis Internet.
const MAX_TOKEN_CHECKS = 2;
let activeTokenChecks = 0;

/** Format strict d'un jeton : « mo_ » + 43 caractères base64url. */
const TOKEN_FORMAT = /^mo_[A-Za-z0-9_-]{43}$/;

/** API : jeton Bearer « mo_… » obligatoire. Aucun cookie, aucune session. */
export function requireApiToken(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization ?? '';
  const raw = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!TOKEN_FORMAT.test(raw)) {
    res.status(401).json({ error: 'jeton invalide' });
    return;
  }
  if (jetonConnu(raw)) {
    next();
    return;
  }
  if (activeTokenChecks >= MAX_TOKEN_CHECKS) {
    res.setHeader('Retry-After', '1');
    res.status(429).json({ error: 'vérification de jetons occupée' });
    return;
  }
  activeTokenChecks += 1;
  void findValidToken(raw)
    .finally(() => { activeTokenChecks -= 1; })
    .then((id) => {
      if (id) next();
      else res.status(401).json({ error: 'jeton invalide' });
    })
    .catch(next);
}
