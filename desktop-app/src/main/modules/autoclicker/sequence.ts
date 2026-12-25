import type { AutoclickAction, AutoclickConfig, AutoclickPoint } from '../../../common/types';

/**
 * Règles de l'autoclic sans rien de Windows, pour pouvoir les tester :
 * endroits à cliquer, nombre de clics prévus, souris bougée à la main.
 */

/** Écart (en pixels réels) au-delà duquel on considère que la souris a été bougée. */
export const MOVE_TOLERANCE = 6;

/** Nombre maximum d'endroits dans un profil. */
export const MAX_POINTS = 50;

/** Ce que fait le profil ; un ancien profil clique. */
export function actionOf(cfg: AutoclickConfig): AutoclickAction {
  return cfg.action === 'key' || cfg.action === 'gestures' ? cfg.action : 'mouse';
}

function validPoint(p: unknown): p is AutoclickPoint {
  if (!p || typeof p !== 'object') return false;
  const { x, y } = p as { x: unknown; y: unknown };
  return typeof x === 'number' && typeof y === 'number' && Number.isFinite(x) && Number.isFinite(y);
}

/** Endroits à cliquer dans l'ordre ; vide en mode « là où est la souris ». */
export function targetPoints(cfg: AutoclickConfig): AutoclickPoint[] {
  if (actionOf(cfg) !== 'mouse' || cfg.target !== 'points' || !Array.isArray(cfg.points)) return [];
  return cfg.points
    .filter(validPoint)
    .slice(0, MAX_POINTS)
    .map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) }));
}

/** Vrai si le profil veut cliquer à plusieurs endroits mais n'en a aucun. */
export function missingPoints(cfg: AutoclickConfig): boolean {
  return actionOf(cfg) === 'mouse' && cfg.target === 'points' && targetPoints(cfg).length === 0;
}

/**
 * Clics prévus pour une série, ou null si elle tourne jusqu'à l'arrêt.
 * En mode « plusieurs endroits », le nombre choisi compte des tours :
 * 3 tours de 4 endroits font 12 clics. Pour une touche, ce sont des appuis ;
 * pour des gestes enregistrés, des tours.
 */
export function plannedClicks(cfg: AutoclickConfig): number | null {
  if (cfg.repeat === 'infinite') return null;
  const rounds = Math.max(1, Math.floor(cfg.repeatCount));
  const points = targetPoints(cfg).length;
  return points > 0 ? rounds * points : rounds;
}

/** Vrai si la souris est plus loin que la tolérance de l'endroit où elle devrait être. */
export function movedByHand(expected: AutoclickPoint, now: AutoclickPoint): boolean {
  return (
    Math.abs(now.x - expected.x) > MOVE_TOLERANCE || Math.abs(now.y - expected.y) > MOVE_TOLERANCE
  );
}
