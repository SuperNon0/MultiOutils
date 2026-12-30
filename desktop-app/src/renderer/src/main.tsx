import { lazy, StrictMode, Suspense, useEffect, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Language } from '../../common/types';
// Le style vient de l'interface commune du hub (Encre + dessin commun), chargée
// par index.html (mo-commun://v1/commun.css). Ici seulement les composants
// propres au logiciel (app.css), qui ne redéfinissent jamais Encre.
import './app.css';
import './encre/verre.css';
import { useAppearance } from './encre/appearance';
import { installSprites } from './encre/sprite';
import { EncreLayer } from './encre/ui';
import { I18nProvider } from './i18n';
import { Eyedropper } from './windows/Eyedropper';
import { QuickBar } from './windows/QuickBar';
import { RegionOverlay } from './windows/RegionOverlay';
import { WindowPicker } from './windows/WindowPicker';
import { AudioPlayer } from './modules/audio/AudioPlayer';

// Fenêtre principale (tous les outils, l'éditeur…) : à part, pour que les petites
// fenêtres (barre rapide, choix de zone, pipette, zones) s'ouvrent sans la charger.
const App = lazy(() => import('./host/App').then((m) => ({ default: m.App })));

// Home Assistant (pop-ups, barre de la mini fenêtre) : chargés à part aussi.
const HaToasts = lazy(() => import('./modules/launcher/ha/HaToasts').then((m) => ({ default: m.HaToasts })));
const HaDashboardBar = lazy(() =>
  import('./modules/launcher/ha/HaDashboardBar').then((m) => ({ default: m.HaDashboardBar }))
);

// Grand sélecteur d'entités HA (ouvert depuis le Stream Deck).
const HaPicker = lazy(() => import('./modules/launcher/ha/HaPicker').then((m) => ({ default: m.HaPicker })));

// Capture : épingles et enregistrement d'une zone (encodeur GIF), chargés à part.
const PinWindow = lazy(() => import('./windows/PinWindow').then((m) => ({ default: m.PinWindow })));
const Recorder = lazy(() => import('./windows/Recorder').then((m) => ({ default: m.Recorder })));
const ScrollBar = lazy(() => import('./windows/ScrollBar').then((m) => ({ default: m.ScrollBar })));
const RecordBar = lazy(() => import('./windows/RecordBar').then((m) => ({ default: m.RecordBar })));

// Lanceur : chargé à part (son code et launcher.css ne pèsent pas sur la fenêtre principale).
const Launcher = lazy(() => import('./windows/Launcher'));

// Module Bureau : fenêtres des zones et calque de dessin, chargés à part.
const ZoneWindow = lazy(() => import('./modules/desktop/ZoneWindow').then((m) => ({ default: m.ZoneWindow })));
const ZoneDraw = lazy(() => import('./modules/desktop/ZoneDraw').then((m) => ({ default: m.ZoneDraw })));
const ZonePages = lazy(() => import('./modules/desktop/ZonePages').then((m) => ({ default: m.ZonePages })));
// Fonds animés : la fenêtre d'un écran ne charge que son dessin.
const FondWindow = lazy(() => import('./modules/wallpaper/FondWindow').then((m) => ({ default: m.FondWindow })));
const ZonePeek = lazy(() => import('./modules/desktop/ZonePeek').then((m) => ({ default: m.ZonePeek })));

/**
 * Une seule entrée renderer, plusieurs fenêtres : la fenêtre principale (App)
 * et les fenêtres satellites routées par hash (#/region/…, #/quickbar/…,
 * #/picker) — voir src/main/windows.ts (loadRenderer).
 */
function Root(): ReactNode {
  if (window.location.hash === '#/audio-player') return <AudioPlayer />;
  const fond = window.location.hash.match(/^#\/fond\/(.+)$/);
  if (fond) {
    return (
      <Suspense fallback={null}>
        <FondWindow ecranId={decodeURIComponent(fond[1])} />
      </Suspense>
    );
  }
  if (window.location.hash.startsWith('#/launcher')) {
    document.body.dataset.fenetre = 'launcher'; // fond transparent dès le premier rendu
    return (
      <Suspense fallback={null}>
        <Launcher />
      </Suspense>
    );
  }
  return <SatelliteOrApp />;
}

function SatelliteOrApp(): ReactNode {
  const match = window.location.hash.match(
    /^#\/(region|quickbar|picker|eyedropper|pin|recorder|record-bar|scroll-bar|ha-toasts|ha-dashboard|ha-picker|zone|zone-draw|zone-peek|zone-pages)(?:\/(.+))?$/
  );
  const [lang, setLang] = useState<Language | null>(null);

  // Couleur d'accent + thème (Réglages → Apparence) dans TOUTES les fenêtres.
  useAppearance();

  useEffect(() => {
    if (match) void window.api.settings.get().then((s) => setLang(s.language));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!match) {
    return (
      <Suspense fallback={null}>
        <App />
      </Suspense>
    );
  }
  if (!lang) return null;

  const [, route, param] = match;
  document.body.dataset.fenetre = route;
  return (
    <I18nProvider lang={lang}>
      {route === 'region' && param ? (
        <RegionOverlay displayId={param} />
      ) : route === 'eyedropper' && param ? (
        <Eyedropper displayId={param} />
      ) : route === 'pin' ? (
        <Suspense fallback={null}>
          <PinWindow />
        </Suspense>
      ) : route === 'recorder' ? (
        <Suspense fallback={null}>
          <Recorder />
        </Suspense>
      ) : route === 'record-bar' ? (
        <Suspense fallback={null}>
          <RecordBar />
        </Suspense>
      ) : route === 'scroll-bar' ? (
        <Suspense fallback={null}>
          <ScrollBar />
        </Suspense>
      ) : route === 'quickbar' && param ? (
        <QuickBar captureId={param} />
      ) : route === 'picker' ? (
        <WindowPicker />
      ) : route === 'ha-toasts' ? (
        <Suspense fallback={null}>
          <HaToasts />
        </Suspense>
      ) : route === 'zone' ? (
        <Suspense fallback={null}>
          <ZoneWindow />
        </Suspense>
      ) : route === 'zone-draw' && param ? (
        <Suspense fallback={null}>
          <ZoneDraw displayId={param} />
        </Suspense>
      ) : route === 'zone-pages' && param ? (
        <Suspense fallback={null}>
          <ZonePages param={param} />
        </Suspense>
      ) : route === 'zone-peek' ? (
        <Suspense fallback={null}>
          <ZonePeek />
        </Suspense>
      ) : route === 'ha-picker' ? (
        <Suspense fallback={null}>
          <HaPicker />
        </Suspense>
      ) : route === 'ha-dashboard' ? (
        <Suspense fallback={null}>
          <HaDashboardBar />
        </Suspense>
      ) : null}
      <EncreLayer />
    </I18nProvider>
  );
}

installSprites();

// Erreurs des fenêtres : notées pour le journal d'erreurs regroupé du hub.
window.addEventListener('error', (e) => {
  window.api?.panel?.erreur({
    message: e.message || 'Erreur dans une fenêtre',
    detail: e.error instanceof Error ? (e.error.stack ?? '') : `${e.filename ?? ''}:${e.lineno ?? ''}`
  });
});
window.addEventListener('unhandledrejection', (e) => {
  const err = e.reason instanceof Error ? e.reason : new Error(String(e.reason));
  window.api?.panel?.erreur({ message: err.message, detail: err.stack ?? '' });
});

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <Root />
  </StrictMode>
);
