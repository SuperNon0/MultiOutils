import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import type { Capture, CaptureType } from '@multioutils/shared';
import type { AppSettings, CaptureTakeOptions, DisplayInfo } from '../../../../common/types';
import { Aide, ui } from '../../encre/ui';
import { useHost } from '../../host/context';
import { Icon } from '../../host/Icon';
import { useI18n } from '../../i18n';
import { displayAccelerator } from '../../lib/format';
import { CaptureTextLayer, captureText } from './CaptureTextSheets';
import { lastDraft } from './editor/drafts';
import { Gallery } from './Gallery';
import { currentMontage, dropMontage, savingMontage } from './montage-draft';
import { Recordings } from './Recordings';

/** L'éditeur (Konva) pèse autant que le reste du logiciel : chargé à part, juste
 * après l'ouverture (voir index.tsx), pour que la fenêtre s'affiche plus tôt. */
export const loadEditor = (): Promise<typeof import('./editor/EditorView')> => import('./editor/EditorView');
const MontageView = lazy(() => import('./MontageView').then((m) => ({ default: m.MontageView })));
const EditorView = lazy(() => loadEditor().then((m) => ({ default: m.EditorView })));

/** Panneau principal de l'outil : barre de capture + bibliothèque, ou
 * l'éditeur quand une capture est en cours d'édition (docs/00 §2). */
export function ScreenshotPanel(): ReactNode {
  const { t, lang } = useI18n();
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [displays, setDisplays] = useState<DisplayInfo[]>([]);
  const host = useHost();
  // Annotations laissées en cours en changeant d'outil : on y revient, sauf si
  // une autre capture est demandée.
  const [editing, setEditing] = useState<Capture | null>(() => (host.navCaptureId ? null : lastDraft()));

  // Enregistrements : la liste, puis le montage de celui qu'on choisit.
  const [recordings, setRecordings] = useState(false);
  // Montage ouvert depuis « Mes enregistrements » : on y revient en le fermant.
  const [fromRecordings, setFromRecordings] = useState(false);
  // Un montage laissé en cours en changeant d'outil revient, sauf si une capture est demandée.
  const [montage, setMontage] = useState<string | null>(() => (host.navCaptureId ? null : currentMontage()?.name ?? null));
  useEffect(() => {
    if (!host.navCaptureId || host.navAction !== 'montage') return;
    const next = host.navCaptureId;
    host.consumeNavCapture();
    void (async () => {
      const now = currentMontage();
      if (now && now.name !== next) {
        const lose = now.past.length > 0 && !savingMontage(now.name);
        if (lose && !(await ui.confirmer(t('montage.leave.text'), { titre: t('montage.leave'), ok: t('montage.leave.ok'), danger: true }))) {
          setMontage(now.name);
          return;
        }
        dropMontage();
      }
      setEditing(null);
      setMontage(next);
    })();
  }, [host, host.navCaptureId, host.navAction, t]);

  // « Extraire le texte » / « Traduire (IA) » demandés de l'extérieur (barre
  // rapide post-capture, lanceur) : la feuille s'ouvre par-dessus le panneau.
  useEffect(() => {
    if (!host.navCaptureId) return;
    if (host.navAction !== 'ocr' && host.navAction !== 'translate') return;
    captureText.open(host.navAction, host.navCaptureId);
    host.consumeNavCapture();
  }, [host, host.navCaptureId, host.navAction]);

  useEffect(() => {
    void window.api.settings.get().then(setSettings);
    void window.api.system.displays().then(setDisplays);
    return window.api.settings.onChanged(setSettings);
  }, []);

  const take = (type: CaptureType, opts?: CaptureTakeOptions): void => {
    void window.api.capture.take(type, opts);
  };

  /** Les autres façons de capturer, dans le menu « ⋯ ». */
  const more = (anchor: HTMLElement): void => {
    const key = (id: keyof AppSettings['shortcuts']): string | undefined =>
      settings?.shortcuts[id] ? displayAccelerator(settings.shortcuts[id], lang) : undefined;
    ui.menu(
      anchor,
      [
        {
          icone: 'refresh',
          texte: t('screenshot.more.lastRegion'),
          touche: key('lastRegion'),
          action: () => take('lastRegion')
        },
        { icone: 'textscan', texte: t('screenshot.more.text'), touche: key('text'), action: () => take('text') },
        { icone: 'rows', texte: t('screenshot.more.scrolling'), touche: key('scrolling'), action: () => take('scrolling') },
        null,
        { icone: 'film', texte: t('screenshot.more.recordGif'), action: () => take('record', { format: 'gif' }) },
        { icone: 'play', texte: t('screenshot.more.recordVideo'), action: () => take('record', { format: 'video' }) },
        { icone: 'folderopen', texte: t('recordings.title'), action: () => setRecordings(true) },
        null,
        { icone: 'pin', texte: t('screenshot.more.pin'), touche: key('pin'), action: () => take('pin') },
        { icone: 'play', texte: t('screenshot.more.livePin'), touche: key('livePin'), action: () => take('livePin') }
      ],
      { titre: t('screenshot.more.title') }
    );
  };

  if (montage) {
    return (
      <Suspense fallback={null}>
        <MontageView
          key={montage}
          name={montage}
          backLabel={t(fromRecordings ? 'recordings.title' : 'screenshot.title')}
          onClose={() => {
            setMontage(null);
            setRecordings(fromRecordings);
            setFromRecordings(false);
          }}
        />
      </Suspense>
    );
  }

  if (editing) {
    return (
      <>
        <Suspense fallback={null}>
          <EditorView capture={editing} onClose={() => setEditing(null)} />
        </Suspense>
        <CaptureTextLayer />
      </>
    );
  }

  const hint =
    settings &&
    t('screenshot.actions.hint', {
      fullscreen: displayAccelerator(settings.shortcuts.fullscreen, lang),
      region: displayAccelerator(settings.shortcuts.region, lang),
      window: displayAccelerator(settings.shortcuts.window, lang),
      delayed: displayAccelerator(settings.shortcuts.delayed, lang)
    });

  return (
    <div className="panel">
      <div className="page-h">
        <h1 className="page-t">
          {t('screenshot.title')} {hint && <Aide titre={t('screenshot.title')} texte={hint} />}
        </h1>
        <div className="ligne capture-bar">
          <button type="button" className="btn pri" onClick={() => take('fullscreen')}>
            <Icon name="fullscreen" />
            {t('screenshot.actions.fullscreen')}
          </button>
          <button type="button" className="btn" onClick={() => take('region')}>
            <Icon name="region" />
            {t('screenshot.actions.region')}
          </button>
          <button type="button" className="btn" onClick={() => take('window')}>
            <Icon name="window" />
            {t('screenshot.actions.window')}
          </button>
          {displays.length > 1 && (
            <button
              type="button"
              className="btn"
              aria-haspopup="menu"
              onClick={(e) =>
                ui.menu(
                  e.currentTarget,
                  displays.map((display) => ({
                    icone: display.primary ? 'staron' : 'monitor',
                    texte: t('tray.capture.screenItem', {
                      n: display.index + 1,
                      w: display.width,
                      h: display.height
                    }),
                    action: () => take('screen', { displayId: display.id })
                  })),
                  { titre: t('tray.capture.screenMenu') }
                )
              }
            >
              <Icon name="screen" />
              {t('screenshot.actions.screen')}
              <Icon name="chevronDown" size={16} />
            </button>
          )}
          <button type="button" className="btn" onClick={() => take('delayed')}>
            <Icon name="clock" />
            {t('screenshot.actions.delayed')}
            {settings ? <span className="mono muted">{settings.delayedSeconds} s</span> : null}
          </button>
          <button
            type="button"
            className="btn ico"
            aria-haspopup="menu"
            title={t('screenshot.more.title')}
            aria-label={t('screenshot.more.title')}
            onClick={(e) => more(e.currentTarget)}
          >
            <Icon name="dots" />
          </button>
        </div>
      </div>

      <Gallery onEdit={setEditing} onMontage={setMontage} />
      {recordings && (
        <Recordings
          onClose={() => setRecordings(false)}
          onMontage={(name) => {
            setRecordings(false);
            setFromRecordings(true);
            setMontage(name);
          }}
        />
      )}
      <CaptureTextLayer />
    </div>
  );
}
