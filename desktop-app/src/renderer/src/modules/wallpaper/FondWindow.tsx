import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { FondRendu } from '../../../../common/wallpaper';
import { degradeFixe, FondEngine, grainTuile } from './engine';
import './fonds.css';

/**
 * Fenêtre d'un écran, posée derrière les icônes du bureau : seulement le
 * dessin, rien d'autre (pas d'interface, pas de thème à charger).
 */
export function FondWindow({ ecranId }: { ecranId: string }): ReactNode {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<FondEngine | null>(null);
  const [rendu, setRendu] = useState<FondRendu | null>(null);

  useEffect(() => {
    document.body.dataset.fenetre = 'fond';
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new FondEngine(canvas);
    engineRef.current = engine;
    const taille = (): void =>
      engine.taille(Math.round(window.innerWidth * devicePixelRatio), Math.round(window.innerHeight * devicePixelRatio));
    taille();
    window.addEventListener('resize', taille);
    const off = window.api.fonds.onRendu((r) => setRendu(r));
    window.api.fonds.pret(ecranId);
    return () => {
      off();
      window.removeEventListener('resize', taille);
      engine.detruire();
      engineRef.current = null;
    };
  }, [ecranId]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || !rendu?.fond) return;
    engine.regler(rendu.fond, rendu.graine, rendu.fps);
    if (rendu.pause) engine.arreter();
    else engine.demarrer();
  }, [rendu]);

  const fond = rendu?.fond ?? null;
  const fixe = fond && engineRef.current && !engineRef.current.pret ? degradeFixe(fond) : undefined;
  return (
    <div className="fd-plein" style={{ background: fixe ?? fond?.couleurs[0] ?? '#000' }}>
      <canvas ref={canvasRef} className="fd-canvas" />
      {fond?.grain && <div className="fd-grain" style={{ backgroundImage: `url(${grainTuile()})` }} />}
    </div>
  );
}
