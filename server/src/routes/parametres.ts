import { Router, type NextFunction, type Request, type Response } from 'express';
import { createToken, deleteToken, listTokens, revokeToken } from '../auth.ts';
import { layout } from '../html.ts';

/**
 * Paramètres : la page commune de la Passerelle (le kit y met ses sections :
 * Apparence, Mon compte, Écran d'accueil, Mes données, Mise à jour, Journal,
 * Version et nouveautés…) et les sections de MultiOutils (Jetons d'API,
 * Envois, Adresse), déclarées dans passerelle.ts.
 *
 * La section « Jetons d'API » est dessinée par site.js et parle aux routes
 * /admin/tokens… ci-dessous : hors /api, donc derrière Authentik et la garde du
 * kit (personne vérifiée). Les envois exigent l'en-tête X-Site: 1.
 */
export const parametresRouter = Router();

parametresRouter.get('/parametres', (_req, res) => {
  res.set('Cache-Control', 'no-store').send(
    layout(
      'Paramètres',
      `<div class="page-h"><h1 class="page-t">Paramètres</h1></div>
      <div data-commun-parametres></div>`,
      { active: 'parametres' }
    )
  );
});

// Anciennes adresses de la page Réglages (le kit renvoie déjà /reglages).
parametresRouter.get(['/admin', '/admin/update/status'], (_req, res) => {
  res.redirect(301, '/parametres');
});

/** Les envois de la section Jetons viennent de site.js (même origine, X-Site: 1). */
function depuisLeSite(req: Request, res: Response, next: NextFunction): void {
  if (req.headers['x-site'] !== '1') {
    res.status(403).json({ ok: false, erreur: 'Appel refusé (en-tête X-Site manquant).' });
    return;
  }
  next();
}

parametresRouter.get('/admin/tokens', (_req, res) => {
  res.set('Cache-Control', 'no-store').json({
    ok: true,
    jetons: listTokens().map((t) => ({
      id: t.id,
      nom: t.name,
      cree: t.created_at,
      utilise: t.last_used_at,
      revoque: !!t.revoked
    }))
  });
});

parametresRouter.post('/admin/tokens', depuisLeSite, (req, res, next) => {
  const nom = String((req.body as Record<string, unknown> | undefined)?.name ?? '').trim().slice(0, 80);
  if (!nom) {
    res.status(422).json({ ok: false, erreur: 'Donne un nom au jeton (par exemple « PC bureau »).' });
    return;
  }
  createToken(nom)
    .then(({ id, token }) => res.set('Cache-Control', 'no-store').json({ ok: true, id, nom, jeton: token }))
    .catch(next);
});

parametresRouter.post('/admin/tokens/:id/revoke', depuisLeSite, (req, res) => {
  if (!revokeToken(req.params.id)) {
    res.status(404).json({ ok: false, erreur: "Ce jeton n'existe plus." });
    return;
  }
  res.json({ ok: true });
});

parametresRouter.post('/admin/tokens/:id/supprimer', depuisLeSite, (req, res) => {
  if (!deleteToken(req.params.id)) {
    res.status(404).json({ ok: false, erreur: "Ce jeton n'existe plus." });
    return;
  }
  res.json({ ok: true });
});

// Compat contrat docs/04 §3 (DELETE = révoquer).
parametresRouter.delete('/admin/tokens/:id', depuisLeSite, (req, res) => {
  revokeToken(req.params.id);
  res.json({ revoked: true });
});
