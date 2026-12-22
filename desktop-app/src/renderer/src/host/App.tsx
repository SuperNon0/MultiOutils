import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from 'react';
import { changelogToShow, type ChangelogEntry } from '../../../common/changelog';
import type { AppSettings, NavAction } from '../../../common/types';
import { EncreLayer, ui, type PaletteItem } from '../encre/ui';
import { I18nProvider, translate } from '../i18n';
import { modules } from '../registry';
import { HostServicesContext, type HostServices } from './context';
import { FirstRunWizard } from './FirstRunWizard';
import { Feuille } from './Feuille';
import { Icon } from './Icon';
import { NouveautesFeuille } from './Nouveautes';
import { settingsSections, SettingsView } from './SettingsView';
import { Brand, Sidebar } from './Sidebar';
import type { HostContext } from './types';
import { normaliser } from '../../../common/passerelle';
import { SiteScene } from './sites/SiteScene';
import { nomSite, useSites } from './sites/useSites';

/** Onglets de la barre flottante (fenêtre étroite) : 3 outils + Réglages + Plus. */
const TAB_TOOLS = 3;

/**
 * L'HÔTE : menu de gauche (design « encre »), panneau actif, réglages,
 * messages et recherche rapide (Ctrl K). Aucune logique de capture ici — tout
 * vient des modules (docs/00 §0.1).
 */
export function App(): ReactNode {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [version, setVersion] = useState('0.0.0');
  const [active, setActive] = useState<string>(modules[0]?.id ?? 'settings');
  const [settingsSection, setSettingsSection] = useState<{ id: string; n: number } | undefined>();
  const [navCaptureId, setNavCaptureId] = useState<string | null>(null);
  const [navAction, setNavAction] = useState<NavAction>('select');
  const [plusOpen, setPlusOpen] = useState(false);
  const [aideOpen, setAideOpen] = useState(false);
  /** Site affiché à droite de la barre (null : un outil ou les Paramètres). */
  const [siteOuvert, setSiteOuvert] = useState<number | null>(null);
  const sites = useSites();
  const sitesRef = useRef(sites);
  sitesRef.current = sites;
  const siteOuvertRef = useRef(siteOuvert);
  siteOuvertRef.current = siteOuvert;
  /** « Quoi de neuf » : versions installées depuis la dernière ouverture. */
  const [nouveautes, setNouveautes] = useState<ChangelogEntry[] | null>(null);
  const nouveautesCheckedRef = useRef(false);
  const settingsRef = useRef<AppSettings | null>(null);
  const activatedRef = useRef(false);
  settingsRef.current = settings;

  const notify = useCallback((msg: string) => ui.toast(msg), []);

  const openSettings = useCallback((section?: string) => {
    setSiteOuvert(null);
    window.api.sites.quitter();
    setActive('settings');
    setSettingsSection(section ? { id: section, n: Date.now() } : undefined);
  }, []);

  /** Ouvre un site (et une de ses pages) à droite de la barre. */
  const ouvrirSite = useCallback((id: number, chemin?: string) => {
    setPlusOpen(false);
    setSiteOuvert(id);
    window.api.sites.ouvrir(id, chemin);
  }, []);

  /** Deux sites côte à côte : celui-ci s'ouvre à droite du site affiché. */
  const ouvrirSiteACote = useCallback((id: number, chemin?: string) => {
    setPlusOpen(false);
    if (siteOuvertRef.current === null) {
      setSiteOuvert(id);
      window.api.sites.ouvrir(id, chemin);
    } else window.api.sites.ouvrirACote(id, chemin);
  }, []);

  /** Revient à un outil (les sites ouverts restent chargés). */
  const ouvrirOutil = useCallback((id: string) => {
    setSiteOuvert(null);
    window.api.sites.quitter();
    setActive(id);
  }, []);

  /**
   * Paramètres du bas de barre (et Ctrl ,) : toujours ceux du logiciel, même
   * quand un site est ouvert. Ceux d'un site sont dans ses menus, sous son nom.
   */
  const parametres = useCallback(() => openSettings(), [openSettings]);
  useEffect(() => {
    void window.api.settings.get().then(setSettings);
    void window.api.system.version().then(setVersion);
    const unsubSettings = window.api.settings.onChanged(setSettings);
    const unsubNav = window.api.host.onNavigate((nav) => {
      if (nav.view === 'settings') {
        openSettings(nav.section);
      } else if (nav.view === 'site') {
        ouvrirSite(nav.siteId, nav.chemin);
      } else if (nav.toolId === 'ocr') {
        // Ancien onglet « Extraire le texte (OCR) » (lanceur, raccourcis) :
        // l'OCR vit désormais dans la bibliothèque des captures → on ouvre la
        // feuille « Extraire le texte » sur la dernière capture.
        ouvrirOutil('screenshot');
        setNavCaptureId(nav.captureId ?? 'latest');
        setNavAction('ocr');
      } else {
        ouvrirOutil(nav.toolId);
        if (nav.captureId) {
          setNavCaptureId(nav.captureId);
          setNavAction(nav.action ?? 'select');
        }
      }
    });
    // lien interne entre deux pages des Réglages (ex. Lanceur → Home Assistant)
    const onOpenSettings = (e: Event): void => openSettings((e as CustomEvent<string>).detail);
    window.addEventListener('mo:open-settings', onOpenSettings);
    // Ctrl K et Ctrl , tapés dans un site : la recherche et les Paramètres de la fenêtre.
    const unsubTouche = window.api.sites.onTouche((touche) => {
      if (touche === 'ctrl+k') ui.palette.open();
      else parametres();
    });
    // Ctrl , ici aussi (mêmes raccourcis partout).
    const onKey = (e: KeyboardEvent): void => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key === ',') {
        e.preventDefault();
        parametres();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      unsubSettings();
      unsubNav();
      unsubTouche();
      window.removeEventListener('mo:open-settings', onOpenSettings);
      window.removeEventListener('keydown', onKey);
    };
  }, [openSettings, ouvrirSite, ouvrirOutil, parametres]);

  // Activation des modules (une seule fois, quand les réglages sont chargés)
  useEffect(() => {
    if (!settings || activatedRef.current) return;
    activatedRef.current = true;
    const hostCtx: HostContext = {
      storage: window.api.library,
      notify,
      registerShortcut: (def) => void window.api.shortcuts.set(def.id, def.accelerator),
      openTool: ouvrirOutil,
      settings: {
        get: () => settingsRef.current as AppSettings,
        set: (patch) => window.api.settings.set(patch)
      }
    };
    for (const module of modules) void module.activate(hostCtx);
  }, [settings, notify, ouvrirOutil]);

  // « Quoi de neuf » une fois après chaque mise à jour. Première installation :
  // rien à montrer, on retient juste la version.
  useEffect(() => {
    if (!settings || version === '0.0.0' || nouveautesCheckedRef.current) return;
    nouveautesCheckedRef.current = true;
    const entries = changelogToShow(settings.lastSeenVersion, version, !settings.firstRunDone);
    if (entries.length) setNouveautes(entries);
    else if (settings.lastSeenVersion !== version) void window.api.settings.set({ lastSeenVersion: version });
  }, [settings, version]);

  const closeNouveautes = useCallback(() => {
    setNouveautes(null);
    void window.api.settings.set({ lastSeenVersion: version });
  }, [version]);

  // Recherche rapide (Ctrl K) : outils, sections des réglages, actions de capture.
  const lang = settings?.language ?? 'fr';
  useEffect(() => {
    const t = (key: string, vars?: Record<string, string | number>): string =>
      translate(lang, key, vars);
    const etatSites = sites.etat;
    const items: PaletteItem[] = [
      ...modules.map((m) => ({
        id: `tool:${m.id}`,
        groupe: t('palette.group.tools'),
        titre: t(m.name),
        icone: m.icon,
        action: () => ouvrirOutil(m.id)
      })),
      // Les sites et leurs pages (celles que chaque site déclare) : « ciné listes ».
      ...etatSites.sites.flatMap((s) => {
        const nom = nomSite(s, t('sites.hub'));
        return [
          {
            id: `site:${s.id}`,
            groupe: t('sites.groupe'),
            titre: nom,
            icone: s.icone || 'external',
            mots: normaliser(s.nom),
            action: () => ouvrirSite(s.id)
          },
          ...(etatSites.pages[s.id]?.menus ?? []).map((m) => ({
            id: `site:${s.id}:${m.adresse}`,
            groupe: t('sites.groupe'),
            titre: m.nom,
            sous: nom,
            icone: m.icone || 'dot',
            mots: `${normaliser(s.nom)} ${normaliser(m.nom)}`,
            action: () => ouvrirSite(s.id, m.adresse)
          }))
        ];
      }),
      ...settingsSections(modules).map((s) => ({
        id: `settings:${s.id}`,
        groupe: t('palette.group.settings'),
        titre: t(s.title),
        sous: t(s.sub),
        icone: s.icon,
        mots: s.keywords.map((k) => t(k)).join(' '),
        action: () => openSettings(s.id)
      })),
      ...(['fullscreen', 'region', 'window', 'delayed'] as const).map((type) => ({
        id: `capture:${type}`,
        groupe: t('palette.group.actions'),
        titre:
          type === 'delayed'
            ? t('tray.capture.delayed', { s: settingsRef.current?.delayedSeconds ?? 5 })
            : t(`tray.capture.${type}`),
        icone: type === 'delayed' ? 'clock' : type,
        action: () => void window.api.capture.take(type)
      }))
    ];
    ui.palette.setItems(items);
  }, [lang, openSettings, ouvrirOutil, ouvrirSite, sites.etat]);

  const services = useMemo<HostServices>(
    () => ({
      notify,
      openTool: ouvrirOutil,
      openSettings,
      navCaptureId,
      navAction,
      consumeNavCapture: () => setNavCaptureId(null)
    }),
    [notify, openSettings, ouvrirOutil, navCaptureId, navAction]
  );

  if (!settings) return null;

  const update = async (patch: Partial<AppSettings>): Promise<AppSettings> => {
    const next = await window.api.settings.set(patch);
    setSettings(next);
    return next;
  };

  const activeModule = modules.find((m) => m.id === active);
  const select = (id: string): void => {
    setPlusOpen(false);
    if (id === 'settings') openSettings();
    else ouvrirOutil(id);
  };
  const sortie = async (): Promise<void> => {
    const ok = await ui.confirmer(t('pied.sortieConfirm'), {
      danger: true,
      ok: t('pied.sortie'),
      detail: t('pied.sortieDetail')
    });
    if (!ok) return;
    if (siteOuvert !== null) ouvrirOutil(active === 'settings' ? modules[0]?.id ?? 'settings' : active);
    await window.api.sites.deconnecter();
    ui.toast(t('pied.sortieFait'));
  };
  const enSite = siteOuvert !== null;
  // le processus principal a le dernier mot (échange ou fermeture d'un côté)
  const siteAffiche = siteOuvert !== null ? (sites.etat.actif ?? siteOuvert) : null;
  const tabTools = modules.slice(0, TAB_TOOLS);
  const moreTools = modules.slice(TAB_TOOLS);
  const t = (key: string): string => translate(lang, key);

  return (
    <I18nProvider lang={settings.language}>
      <HostServicesContext.Provider value={services}>
        {!settings.firstRunDone ? (
          <FirstRunWizard settings={settings} onDone={update} />
        ) : (
          <>
            <div className="app">
              <Sidebar
                modules={modules}
                active={enSite ? '' : active}
                version={version}
                onSelect={select}
                sites={sites}
                siteOuvert={siteAffiche}
                siteACote={enSite ? sites.etat.aCote : null}
                onOuvrirSite={ouvrirSite}
                onOuvrirSiteACote={ouvrirSiteACote}
                onParametres={parametres}
                onAide={() => setAideOpen(true)}
                onSortie={() => void sortie()}
              />
              <div className="main">
                {/* Barre du haut : fenêtre étroite uniquement (le menu de gauche la remplace). */}
                <header className="top">
                  <Brand />
                  <span className="esp" />
                  <button
                    type="button"
                    className="ib"
                    aria-label={t('palette.label')}
                    onClick={() => ui.palette.open()}
                  >
                    <Icon name="search" size={20} />
                  </button>
                </header>
                {enSite ? (
                  <SiteScene etat={sites.etat} siteId={siteAffiche ?? siteOuvert} />
                ) : (
                <main className={`pages${active === 'settings' ? ' p-reglages' : ''}`}>
                  <section className="page on mo-page" key={active} data-page={active}>
                    {active === 'settings' ? (
                      <SettingsView
                        settings={settings}
                        version={version}
                        section={settingsSection}
                        modules={modules}
                        update={update}
                        onOuvrirHub={(chemin) => ouvrirSite(0, chemin)}
                        onSortie={() => void sortie()}
                      />
                    ) : (
                      activeModule?.renderPanel()
                    )}
                  </section>
                </main>
                )}
              </div>
            </div>

            {/* Barre d'onglets flottante en verre : fenêtre étroite (< 1000 px). */}
            <nav className="tabbar" aria-label={t('sidebar.tools')}>
              {tabTools.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`tab${active === m.id ? ' on' : ''}`}
                  aria-current={active === m.id ? 'page' : undefined}
                  onClick={() => select(m.id)}
                >
                  <span className="ti">
                    <Icon name={m.icon} size={22} />
                  </span>
                  {t(m.name)}
                </button>
              ))}
              <button
                type="button"
                className={`tab${active === 'settings' ? ' on' : ''}`}
                onClick={() => select('settings')}
              >
                <span className="ti">
                  <Icon name="gear" size={22} />
                </span>
                {t('sidebar.settings')}
              </button>
              <button
                type="button"
                className={`tab${moreTools.some((m) => m.id === active) ? ' on' : ''}`}
                aria-haspopup="dialog"
                onClick={() => setPlusOpen(true)}
              >
                <span className="ti">
                  <Icon name="dots" size={22} />
                </span>
                {t('ui.more')}
              </button>
            </nav>
            {nouveautes && (
              <NouveautesFeuille
                entries={nouveautes}
                current={version}
                onClose={closeNouveautes}
                onHistory={() => {
                  closeNouveautes();
                  openSettings('updates');
                }}
              />
            )}
            {aideOpen && (
              <Feuille titre={t('aide.title')} onClose={() => setAideOpen(false)}>
                <div className="liste-r">
                  {(
                    [
                      ['Ctrl K', 'aide.ctrlk'],
                      ['Ctrl ,', 'aide.ctrlvirgule'],
                      ['Alt Espace', 'aide.altespace'],
                      ['F5', 'aide.f5'],
                      ['Ctrl clic', 'aide.ctrlclic'],
                      ['Échap', 'aide.echap']
                    ] as const
                  ).map(([touche, cle]) => (
                    <div key={cle} className="li">
                      <span className="tx">{t(cle)}</span>
                      <span className="kbd">{touche}</span>
                    </div>
                  ))}
                </div>
                <p className="muted petit mo-aide-q">{t('aide.q')}</p>
              </Feuille>
            )}
            {plusOpen && (
              <Feuille titre={t('ui.more')} onClose={() => setPlusOpen(false)}>
                <div className="q-tuiles plus-t">
                  {moreTools.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      className={`qt${active === m.id ? ' on' : ''}`}
                      onClick={() => select(m.id)}
                    >
                      <Icon name={m.icon} size={22} />
                      {t(m.name)}
                    </button>
                  ))}
                </div>
                <button type="button" className="q-ext" onClick={() => {
                  setPlusOpen(false);
                  ui.palette.open();
                }}>
                  <Icon name="search" />
                  <span>{t('palette.label')}</span>
                </button>
              </Feuille>
            )}
          </>
        )}
        <EncreLayer palette={Boolean(settings.firstRunDone)} />
      </HostServicesContext.Provider>
    </I18nProvider>
  );
}
