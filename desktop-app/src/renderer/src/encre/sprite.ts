/**
 * Insère les sprites d'icônes dans la page, une seule fois :
 * <svg class="i"><use href="#i-…"/></svg> marche partout.
 *
 * - les icônes d'Encre viennent de l'interface commune du hub
 *   (mo-commun://v1/icones.svg : copie de l'agent, sinon copie de secours) ;
 * - quelques icônes propres aux outils restent ici (icones-app.svg).
 */
import appSprite from './icones-app.svg?raw';

export const COMMUN = 'mo-commun://v1/';

export function installSprites(): void {
  if (document.getElementById('encre-sprites')) return;
  const holder = document.createElement('div');
  holder.id = 'encre-sprites';
  holder.setAttribute('aria-hidden', 'true');
  holder.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  holder.innerHTML = appSprite;
  document.body.prepend(holder);
  const commun = document.createElement('div');
  holder.prepend(commun);
  void fetch(`${COMMUN}icones.svg`)
    .then((r) => (r.ok ? r.text() : ''))
    .then((svg) => {
      if (svg.includes('<svg')) commun.innerHTML = svg;
    })
    .catch(() => undefined);
}
