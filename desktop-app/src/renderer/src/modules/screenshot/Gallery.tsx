import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent as ReactDragEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode
} from 'react';
import type { Capture, Folder, Tag } from '@multioutils/shared';
import type { Recording } from '../../../../common/montage';
import type {
  CaptureListItem,
  LibraryQuery,
  LibraryView,
  SortKey
} from '../../../../common/types';
import { ui, type MenuItem } from '../../encre/ui';
import { Feuille } from '../../host/Feuille';
import { useHost } from '../../host/context';
import { Icon } from '../../host/Icon';
import { useI18n } from '../../i18n';
import { displayAccelerator, formatBytes, formatDate } from '../../lib/format';
import { captureText } from './CaptureTextSheets';
import { filterRecordings, mergeEntries, recordingKey } from './gallery-entries';
import { LibrarySidebar, type LibSource } from './library/LibrarySidebar';
import { RecordingThumb } from './Recordings';

/** La taille suit l'adresse : une capture modifiée montre tout de suite sa nouvelle image. */
const thumbUrl = (c: Capture): string => `mo-media://thumb/${c.id}?v=${c.sizeBytes ?? 0}`;

type DatePeriod = '' | 'today' | 'week' | 'month';
type ViewMode = 'grid' | 'list';

const VIEWMODE_KEY = 'multioutils.gallery.viewMode';
const PERROW_KEY = 'multioutils.gallery.perRow';

/**
 * Nombre de captures par ligne. 'auto' = responsive : la fenêtre décide combien
 * en tiennent (1 seule, GRANDE, sur une fenêtre étroite ; davantage en
 * s'élargissant) sans jamais descendre sous AUTO_MIN. Un nombre fixe (1 à 6)
 * force ce nombre de colonnes : moins de colonnes = vignettes plus grandes.
 * Dans tous les cas, la vignette garde le ratio de la capture et l'affiche en
 * ENTIER (object-fit: contain), pour qu'on voie toute la capture.
 */
type PerRow = 'auto' | 1 | 2 | 3 | 4 | 5 | 6;
const AUTO_MIN = 380; // largeur mini d'une vignette en mode auto (px)
const DEFAULT_PERROW: PerRow = 'auto';

function parsePerRow(v: string | null): PerRow {
  if (v === 'auto') return 'auto';
  const n = Number(v);
  return n >= 1 && n <= 6 ? (n as PerRow) : DEFAULT_PERROW;
}

function dateFromFor(period: Exclude<DatePeriod, ''>): string {
  const now = new Date();
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (period === 'today') return day.toISOString();
  if (period === 'week') {
    day.setDate(day.getDate() - ((day.getDay() + 6) % 7)); // lundi
    return day.toISOString();
  }
  return new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
}

/** Bibliothèque complète : dossiers, tags, favoris, recherche, corbeille,
 * sélection multiple et actions en lot (docs/00 §4, docs/03). */
export function Gallery({
  onEdit,
  onMontage
}: {
  onEdit(capture: Capture): void;
  /** Ouvrir le montage d'un enregistrement (GIF, vidéo) montré dans la galerie. */
  onMontage(name: string): void;
}): ReactNode {
  const { t, lang } = useI18n();
  const host = useHost();

  const [view, setView] = useState<LibraryView>('library');
  const [source, setSource] = useState<LibSource>({ kind: 'all' });
  const [sort, setSort] = useState<SortKey>('date');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [datePeriod, setDatePeriod] = useState<DatePeriod>('');
  const [activeTagIds, setActiveTagIds] = useState<string[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>(
    () => (localStorage.getItem(VIEWMODE_KEY) as ViewMode) || 'grid'
  );
  const [perRow, setPerRow] = useState<PerRow>(() =>
    parsePerRow(localStorage.getItem(PERROW_KEY))
  );
  const [items, setItems] = useState<CaptureListItem[]>([]);
  // Les GIF et vidéos du dossier « Enregistrements », mêlés aux captures.
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const entries = useMemo(() => mergeEntries(items, recordings, sort), [items, recordings, sort]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const anchorRef = useRef<string | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [fullscreenShortcut, setFullscreenShortcut] = useState('PrintScreen');
  const [remoteReady, setRemoteReady] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const clickTimer = useRef<number | null>(null);
  // Largeur mesurée de la grille → hauteur de vignette calculée en JS (fiable,
  // là où le ratio CSS en % s'effondrait dans la grille flex) + pagination.
  const gridRef = useRef<HTMLDivElement | null>(null);
  const [gridWidth, setGridWidth] = useState(0);
  const [page, setPage] = useState(0);

  useEffect(() => {
    void window.api.remote
      .getConfig()
      .then((c) => setRemoteReady(Boolean(c.url) && c.hasToken));
    return window.api.remote.onConfigChanged((c) =>
      setRemoteReady(Boolean(c.url) && c.hasToken)
    );
  }, []);

  useEffect(() => localStorage.setItem(VIEWMODE_KEY, viewMode), [viewMode]);
  useEffect(() => localStorage.setItem(PERROW_KEY, String(perRow)), [perRow]);

  // Colonnes, taille de vignette (calculée depuis la largeur réelle) et pagination.
  const GRID_GAP = 12;
  const cols =
    perRow === 'auto'
      ? Math.max(1, Math.floor((gridWidth + GRID_GAP) / (AUTO_MIN + GRID_GAP)))
      : perRow;
  const colWidth = gridWidth > 0 ? (gridWidth - (cols - 1) * GRID_GAP) / cols : AUTO_MIN;
  const thumbH = Math.max(90, Math.round(colWidth * 0.58)); // ratio ~16:9/16:10
  const pageSize = viewMode === 'list' ? 40 : Math.max(3, cols * 3);
  const totalPages = Math.max(1, Math.ceil(entries.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const pageEntries = entries.slice(safePage * pageSize, safePage * pageSize + pageSize);

  // Mesure la largeur de la grille (→ hauteur de vignette + nb de colonnes).
  const hasItems = entries.length > 0;
  useEffect(() => {
    const el = gridRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? 0;
      setGridWidth((prev) => (Math.abs(prev - w) > 1 ? w : prev));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [hasItems]);

  // Revenir à la page 1 quand le contenu/filtre/affichage change.
  useEffect(() => {
    setPage(0);
  }, [search, source, sort, datePeriod, activeTagIds, view, perRow, viewMode]);
  // Garder la page dans les bornes si la liste rétrécit.
  useEffect(() => {
    if (page > totalPages - 1) setPage(totalPages - 1);
  }, [page, totalPages]);

  // recherche avec léger debounce
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const effectivePeriod: DatePeriod =
    source.kind === 'smart' ? source.period : datePeriod;

  const refresh = useCallback(async () => {
    const query: LibraryQuery = { view, sort };
    if (source.kind === 'folder') query.folderId = source.folderId;
    if (source.kind === 'favorites') query.favorites = true;
    if (source.kind === 'unsorted') query.unsorted = true;
    if (source.kind === 'sent') query.sent = true;
    const period = source.kind === 'smart' ? source.period : datePeriod;
    if (period) query.dateFrom = dateFromFor(period);
    if (search) query.search = search;
    if (activeTagIds.length > 0) query.tagIds = activeTagIds;
    // Les enregistrements n'ont ni dossier, ni étiquette, ni favori, ni corbeille
    // de MultiOutils : ils ne se montrent que dans « Toutes » et les périodes.
    const withRecordings =
      view === 'library' && (source.kind === 'all' || source.kind === 'smart') && activeTagIds.length === 0;
    const [captures, recs] = await Promise.all([
      window.api.library.list(query),
      withRecordings ? window.api.montage.list().catch(() => []) : Promise.resolve([])
    ]);
    setItems(captures);
    setRecordings(filterRecordings(recs, search, query.dateFrom));
  }, [view, sort, source, datePeriod, search, activeTagIds]);

  const refreshMeta = useCallback(async () => {
    setFolders(await window.api.folders.list());
    setTags(await window.api.tags.list());
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    void refreshMeta();
    void window.api.settings
      .get()
      .then((s) => setFullscreenShortcut(s.shortcuts.fullscreen));
    const unsubChanged = window.api.library.onChanged(() => {
      void refresh();
      void refreshMeta();
    });
    const unsubDone = window.api.capture.onDone((capture) => {
      setView('library');
      setToShow(capture.id);
      void refresh();
    });
    return () => {
      unsubChanged();
      unsubDone();
    };
  }, [refresh, refreshMeta]);

  // Navigation depuis une notification / la barre rapide.
  useEffect(() => {
    if (!host.navCaptureId) return;
    // feuilles de texte : gérées par ScreenshotPanel
    if (host.navAction === 'ocr' || host.navAction === 'translate' || host.navAction === 'montage') return;
    setView('library');
    setToShow(host.navCaptureId);
    if (host.navAction === 'edit') {
      const capture = items.find((c) => c.id === host.navCaptureId);
      if (!capture) return; // attend le rafraîchissement
      host.consumeNavCapture();
      onEdit(capture);
      return;
    }
    host.consumeNavCapture();
  }, [host, host.navCaptureId, items, onEdit]);

  // Nouvelle capture (ou capture demandée) : va à sa page, puis la montre.
  const [toShow, setToShow] = useState<string | null>(null);
  useEffect(() => {
    if (!toShow) return;
    const index = entries.findIndex((e) => e.key === toShow);
    if (index < 0) return; // pas encore dans la liste
    const its = Math.floor(index / pageSize);
    if (its !== safePage) {
      setPage(its);
      return;
    }
    document.getElementById(`shot-${toShow}`)?.scrollIntoView({ block: 'nearest' });
    setToShow(null);
  }, [toShow, entries, pageSize, safePage]);
  useEffect(() => {
    // Cachée par un filtre : on n'y saute pas plus tard, sans prévenir.
    const timer = window.setTimeout(() => setToShow(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toShow]);

  // nettoie la sélection quand la liste change
  useEffect(() => {
    const present = new Set(items.map((c) => c.id));
    setSelectedIds((ids) => (ids.every((id) => present.has(id)) ? ids : ids.filter((id) => present.has(id))));
  }, [items]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selected = useMemo(() => items.filter((c) => selectedSet.has(c.id)), [items, selectedSet]);
  const preview = items.find((c) => c.id === previewId) ?? null;

  // Case à cocher d'une vignette : bascule uniquement cet élément (comme Ctrl+clic).
  const toggleOne = (id: string): void => {
    setSelectedIds((ids) =>
      ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]
    );
    anchorRef.current = id;
  };

  const allSelected = items.length > 0 && selectedIds.length === items.length;
  const toggleAll = (): void =>
    setSelectedIds(allSelected ? [] : items.map((c) => c.id));

  // Flash « Copié » éphémère sur la vignette cliquée.
  const flashCopied = (id: string): void => {
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 700);
  };

  const clickCard = (event: ReactMouseEvent, capture: CaptureListItem): void => {
    // Ctrl/⌘ : (dé)sélection ; Maj : sélection d'une plage.
    if (event.ctrlKey || event.metaKey) {
      toggleOne(capture.id);
      return;
    }
    if (event.shiftKey && anchorRef.current) {
      const a = items.findIndex((c) => c.id === anchorRef.current);
      const b = items.findIndex((c) => c.id === capture.id);
      if (a >= 0 && b >= 0) {
        const [from, to] = a < b ? [a, b] : [b, a];
        setSelectedIds(items.slice(from, to + 1).map((c) => c.id));
      }
      return;
    }
    // En mode sélection (au moins un coché) : un clic simple (dé)sélectionne
    // les autres — plus besoin de viser la petite case.
    if (selectedIds.length > 0) {
      toggleOne(capture.id);
      return;
    }
    // Sinon, en grille + bibliothèque : clic simple = COPIER (double-clic = éditer).
    // On diffère la copie pour l'annuler si un double-clic suit.
    if (viewMode === 'grid' && view === 'library') {
      if (clickTimer.current) window.clearTimeout(clickTimer.current);
      clickTimer.current = window.setTimeout(() => {
        clickTimer.current = null;
        void window.api.library.update({ action: 'copy', id: capture.id });
        flashCopied(capture.id);
      }, 220);
      return;
    }
    // Vue liste / corbeille : le clic simple sélectionne (comportement classique).
    setSelectedIds([capture.id]);
    anchorRef.current = capture.id;
  };

  const dblClickCard = (capture: CaptureListItem): void => {
    if (clickTimer.current) {
      window.clearTimeout(clickTimer.current);
      clickTimer.current = null;
    }
    if (view === 'library') onEdit(capture);
    else setPreviewId(capture.id);
  };

  const dragStart = (event: ReactDragEvent, capture: CaptureListItem): void => {
    event.preventDefault();
    const ids = selectedIds.includes(capture.id) ? selectedIds : [capture.id];
    window.api.library.startDrag(ids);
  };

  const dropOnFolder = async (
    folderId: string | null,
    event: ReactDragEvent
  ): Promise<void> => {
    event.preventDefault();
    const paths = window.api.files.pathsFor(Array.from(event.dataTransfer.files));
    const ids = await window.api.library.dropPaths(paths);
    if (ids.length > 0) {
      await window.api.library.update({ action: 'setFolder', ids, folderId });
    }
  };

  const startRename = (capture: Capture): void => {
    setRenamingId(capture.id);
    setRenameValue(capture.filename);
  };

  const commitRename = async (): Promise<void> => {
    const id = renamingId;
    const name = renameValue.trim();
    setRenamingId(null);
    if (id && name) {
      await window.api.library.update({ action: 'rename', id, name });
    }
  };

  const destroyMany = async (ids: string[]): Promise<void> => {
    const ok = await ui.confirmer(t('gallery.confirmDestroy'), {
      titre: t('gallery.destroy'),
      ok: t('gallery.destroy'),
      danger: true
    });
    if (ok) await window.api.library.update({ action: 'destroy', ids });
  };

  const emptyTrash = async (): Promise<void> => {
    const ok = await ui.confirmer(t('gallery.confirmEmptyTrash'), {
      titre: t('gallery.emptyTrash'),
      ok: t('gallery.emptyTrash'),
      danger: true
    });
    if (ok) await window.api.library.update({ action: 'emptyTrash' });
  };

  // Mettre à la corbeille, avec « Annuler » pendant 5 s (restauration).
  const trashMany = async (ids: string[]): Promise<void> => {
    await window.api.library.update({ action: 'trash', ids });
    ui.toast(t('ui.trashed', { n: ids.length }), {
      annuler: () => window.api.library.update({ action: 'restore', ids })
    });
  };

  /** Menu « ⋯ » d'une capture : le même au bouton ⋯ et au clic droit
   * (vignette, ligne de liste, aperçu), positionné sur le bouton ou la souris. */
  const openCaptureMenu = (
    capture: CaptureListItem,
    anchor: HTMLElement | { x: number; y: number }
  ): void => {
    // traduction déjà faite → « Revoir la traduction » au lieu de « Traduire »
    const savedP = view === 'library' ? window.api.ai.getSaved(capture.id).catch(() => null) : Promise.resolve(null);
    void savedP.then((saved) => showCaptureMenu(capture, anchor, saved !== null));
  };

  const showCaptureMenu = (
    capture: CaptureListItem,
    anchor: HTMLElement | { x: number; y: number },
    translated: boolean
  ): void => {
    const items: Array<MenuItem | null> =
      view === 'library'
        ? [
            { icone: 'copy', texte: t('gallery.copy'), action: () => void window.api.library.update({ action: 'copy', id: capture.id }) },
            { icone: 'edit', texte: t('quickbar.edit'), action: () => {
              setPreviewId(null);
              onEdit(capture);
            } },
            { icone: 'type', texte: t('gallery.rename'), action: () => {
              setPreviewId(null);
              if (viewMode === 'grid') {
                startRename(capture);
                return;
              }
              // vue liste : pas de champ en place → petite question du kit
              void ui
                .demander(t('gallery.rename'), { valeur: capture.filename, ok: t('common.save') })
                .then((name) => {
                  if (name && name !== capture.filename) {
                    void window.api.library.update({ action: 'rename', id: capture.id, name });
                  }
                });
            } },
            null,
            { icone: 'textscan', texte: t('text.ocr.action'), action: () => captureText.open('ocr', capture.id) },
            { icone: 'sparkle', texte: t(translated ? 'text.ai.review' : 'text.ai.action'), action: () => captureText.open('translate', capture.id) },
            { icone: 'palette', texte: t('colorpicker.palette'), action: () => captureText.open('palette', capture.id) },
            null,
            { icone: 'download', texte: t('gallery.saveAs'), action: () => void window.api.library.update({ action: 'saveAs', id: capture.id }) },
            { icone: 'folderopen', texte: t('gallery.reveal'), action: () => void window.api.library.update({ action: 'reveal', id: capture.id }) },
            { icone: 'pin', texte: t('gallery.pin'), action: () => void window.api.library.update({ action: 'pin', id: capture.id }) },
            ...(remoteReady
              ? [{ icone: 'send', texte: t('library.send'), action: () => void window.api.library.update({ action: 'send', ids: [capture.id] }) }]
              : []),
            null,
            { icone: 'trash', texte: t('gallery.delete'), danger: true, touche: t('ui.key.delete'), action: () => {
              setPreviewId(null);
              void trashMany([capture.id]);
            } }
          ]
        : [
            { icone: 'undo', texte: t('gallery.restore'), action: () => void window.api.library.update({ action: 'restore', ids: [capture.id] }) },
            { icone: 'trash', texte: t('gallery.destroy'), danger: true, action: () => void destroyMany([capture.id]) }
          ];
    ui.menu(anchor, items, { titre: capture.filename });
  };

  /** Menu « ⋯ » d'un enregistrement (GIF, vidéo), le même qu'au clic droit. */
  const openRecordingMenu = (r: Recording, anchor: HTMLElement | { x: number; y: number }): void =>
    ui.menu(
      anchor,
      [
        { icone: 'film', texte: t('montage.open'), action: () => onMontage(r.name) },
        { icone: 'play', texte: t('gallery.recording.play'), action: () => void window.api.montage.act(r.name, 'open') },
        { icone: 'folderopen', texte: t('recordings.reveal'), action: () => void window.api.montage.act(r.name, 'reveal') },
        null,
        {
          icone: 'trash',
          texte: t('recordings.trash'),
          danger: true,
          action: () =>
            void window.api.montage
              .act(r.name, 'trash')
              .then(() => ui.toast(t('recordings.trashed')))
              .catch(() => ui.toast(t('gallery.recording.trashFailed')))
        }
      ],
      { titre: r.name }
    );

  /** Clic droit : le menu ⋯ à la souris, jamais le menu natif. */
  const contextMenuFor = (capture: CaptureListItem) => (event: ReactMouseEvent): void => {
    event.preventDefault();
    event.stopPropagation();
    openCaptureMenu(capture, { x: event.clientX, y: event.clientY });
  };

  const openTagMenu = (anchor: HTMLElement): void => {
    if (tags.length === 0) {
      ui.toast(t('library.tag.none'));
      return;
    }
    ui.menu(
      anchor,
      tags.map((tag) => {
        const count = selected.filter((c) => c.tags.some((x) => x.id === tag.id)).length;
        const all = count === selected.length && count > 0;
        return {
          icone: all ? 'check' : count > 0 ? 'minus' : 'tag',
          texte: tag.name,
          action: () =>
            void window.api.library.update({
              action: all ? 'removeTag' : 'addTag',
              ids: selectedIds,
              tagId: tag.id
            })
        };
      }),
      { titre: t('library.tags') }
    );
  };

  const onGridKeyDown = (event: ReactKeyboardEvent): void => {
    if (selectedIds.length === 0 || renamingId) return;
    if (event.key === 'Delete') {
      event.preventDefault();
      if (view === 'library') {
        void trashMany(selectedIds);
      } else {
        void destroyMany(selectedIds);
      }
    } else if ((event.key === ' ' || event.key === 'Enter') && selected[0]) {
      event.preventDefault();
      setPreviewId(selected[0].id);
    }
  };

  const allFavorites = selected.length > 0 && selected.every((c) => c.favorite);

  const folderOptions = ((): Array<{ id: string; label: string }> => {
    const out: Array<{ id: string; label: string }> = [];
    const walk = (parentId: string | null, depth: number): void => {
      for (const folder of folders.filter((f) => f.parentId === parentId)) {
        out.push({ id: folder.id, label: `${'— '.repeat(depth)}${folder.name}` });
        walk(folder.id, depth + 1);
      }
    };
    walk(null, 0);
    return out;
  })();

  return (
    <section className="gallery gallery-with-sidebar">
      <LibrarySidebar
        source={source}
        folders={folders}
        tags={tags}
        activeTagIds={activeTagIds}
        onSource={(s) => {
          setSource(s);
          setView('library');
        }}
        onToggleTag={(id) =>
          setActiveTagIds((ids) =>
            ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]
          )
        }
        onChanged={() => void refreshMeta()}
        onDropCaptures={(folderId, event) => void dropOnFolder(folderId, event)}
      />

      <div className="gallery-main">
        <div className="gallery-toolbar">
          <label className="champ gallery-search">
            <Icon name="search" />
            <input
              type="search"
              placeholder={t('library.searchPlaceholder')}
              aria-label={t('library.searchPlaceholder')}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </label>
          <select
            className="select mo-compact"
            value={effectivePeriod}
            aria-label={t('library.dateFilter')}
            onChange={(e) => {
              const value = e.target.value as DatePeriod;
              if (source.kind === 'smart') {
                if (value) setSource({ kind: 'smart', period: value });
                else setSource({ kind: 'all' });
                setDatePeriod('');
              } else {
                setDatePeriod(value);
              }
            }}
          >
            <option value="">{t('library.date.any')}</option>
            <option value="today">{t('library.today')}</option>
            <option value="week">{t('library.week')}</option>
            <option value="month">{t('library.month')}</option>
          </select>
          <select
            className="select mo-compact"
            value={sort}
            aria-label={t('gallery.sort.date')}
            onChange={(e) => setSort(e.target.value as SortKey)}
          >
            <option value="date">{t('gallery.sort.date')}</option>
            <option value="name">{t('gallery.sort.name')}</option>
            <option value="size">{t('gallery.sort.size')}</option>
          </select>

          <span className="gallery-count mono">{t('gallery.count', { n: entries.length })}</span>

          {items.length > 0 && (
            <button type="button" className={`btn sm${allSelected ? ' pri' : ' gh'}`} onClick={toggleAll}>
              <Icon name="checks" size={16} />
              {allSelected ? t('library.deselectAll') : t('library.selectAll')}
            </button>
          )}

          <div className="gallery-toolbar-right">
            <div className="seg ico" role="group" aria-label={t('library.view.grid')}>
              <button
                type="button"
                className={viewMode === 'grid' ? 'on' : ''}
                title={t('library.view.grid')}
                aria-label={t('library.view.grid')}
                aria-pressed={viewMode === 'grid'}
                onClick={() => setViewMode('grid')}
              >
                <Icon name="grid" size={18} />
              </button>
              <button
                type="button"
                className={viewMode === 'list' ? 'on' : ''}
                title={t('library.view.list')}
                aria-label={t('library.view.list')}
                aria-pressed={viewMode === 'list'}
                onClick={() => setViewMode('list')}
              >
                <Icon name="list" size={18} />
              </button>
            </div>
            {viewMode === 'grid' && (
              <select
                className="select mo-compact"
                value={String(perRow)}
                aria-label={t('library.perRow')}
                title={t('library.perRow')}
                onChange={(e) => setPerRow(parsePerRow(e.target.value))}
              >
                <option value="auto">{t('library.perRow.auto')}</option>
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {t('library.perRow.n', { n })}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              className={`chip${view === 'trash' ? ' on' : ''}`}
              aria-pressed={view === 'trash'}
              onClick={() => setView(view === 'trash' ? 'library' : 'trash')}
            >
              <Icon name="trash" size={16} />
              {t('gallery.view.trash')}
            </button>
            {view === 'trash' && items.length > 0 && (
              <button type="button" className="btn dn sm" onClick={() => void emptyTrash()}>
                {t('gallery.emptyTrash')}
              </button>
            )}
          </div>
        </div>

        {selectedIds.length > 0 && (
          <div className="barre-act sel" role="toolbar" aria-label={t('library.selected', { n: selectedIds.length })}>
            <span className="compte">{t('library.selected', { n: selectedIds.length })}</span>

            {view === 'library' ? (
              <>
                <select
                  className="select mo-compact"
                  value=""
                  aria-label={t('library.moveTo')}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (!value) return;
                    void window.api.library.update({
                      action: 'setFolder',
                      ids: selectedIds,
                      folderId: value === '@none' ? null : value
                    });
                  }}
                >
                  <option value="">{t('library.moveTo')}</option>
                  <option value="@none">{t('library.unsorted')}</option>
                  {folderOptions.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn sm"
                  aria-haspopup="menu"
                  onClick={(e) => openTagMenu(e.currentTarget)}
                >
                  <Icon name="tag" size={16} />
                  <span className="lib">{t('library.tags')}</span>
                </button>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() =>
                    void window.api.library.update({
                      action: 'favorite',
                      ids: selectedIds,
                      value: !allFavorites
                    })
                  }
                >
                  <Icon name={allFavorites ? 'starFilled' : 'star'} size={16} />
                  <span className="lib">{t('library.favorite')}</span>
                </button>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() =>
                    void window.api.library.update({ action: 'export', ids: selectedIds })
                  }
                >
                  <Icon name="export" size={16} />
                  <span className="lib">{t('library.export')}</span>
                </button>
                {remoteReady && (
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() =>
                      void window.api.library.update({ action: 'send', ids: selectedIds })
                    }
                  >
                    <Icon name="send" size={16} />
                    <span className="lib">{t('library.send')}</span>
                  </button>
                )}
                <button type="button" className="btn dn sm" onClick={() => void trashMany(selectedIds)}>
                  <Icon name="trash" size={16} />
                  <span className="lib">{t('gallery.delete')}</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() =>
                    void window.api.library.update({ action: 'restore', ids: selectedIds })
                  }
                >
                  <Icon name="restore" size={16} />
                  {t('gallery.restore')}
                </button>
                <button
                  type="button"
                  className="btn dn sm"
                  onClick={() => void destroyMany(selectedIds)}
                >
                  <Icon name="trash" size={16} />
                  {t('gallery.destroy')}
                </button>
              </>
            )}

            <button
              type="button"
              className="btn gh sm ico"
              title={t('common.cancel')}
              aria-label={t('common.cancel')}
              onClick={() => setSelectedIds([])}
            >
              <Icon name="close" size={18} />
            </button>
          </div>
        )}

        {entries.length === 0 ? (
          <div className="vide gallery-empty">
            <Icon
              name={
                view === 'trash'
                  ? 'trash'
                  : search || activeTagIds.length > 0 || source.kind !== 'all' || effectivePeriod
                    ? 'search'
                    : 'camera'
              }
            />
            <span>
              {view === 'trash'
                ? t('gallery.trashEmptyState')
                : search || activeTagIds.length > 0 || source.kind !== 'all' || effectivePeriod
                  ? t('library.noResults')
                  : t('gallery.empty', {
                      shortcut: displayAccelerator(fullscreenShortcut, lang)
                    })}
            </span>
          </div>
        ) : (
          <div
            ref={gridRef}
            className={viewMode === 'grid' ? 'gallery-grid anim-in' : 'gallery-list liste-r'}
            style={
              viewMode === 'grid'
                ? ({
                    // 'auto' : autant de colonnes qu'il en tient à AUTO_MIN de
                    // large (1 sur fenêtre étroite → plus en s'élargissant).
                    // Nombre fixe : exactement N colonnes (moins = plus grand).
                    // --thumb-h : hauteur de vignette calculée depuis la largeur
                    // réelle de colonne → la capture est montrée en entier et
                    // plus grande quand il y a moins de colonnes.
                    gridTemplateColumns:
                      perRow === 'auto'
                        ? `repeat(auto-fill, minmax(${AUTO_MIN}px, 1fr))`
                        : `repeat(${perRow}, minmax(0, 1fr))`,
                    '--thumb-h': `${thumbH}px`
                  } as CSSProperties)
                : undefined
            }
            tabIndex={0}
            role="listbox"
            aria-multiselectable="true"
            aria-label={t('gallery.title')}
            onKeyDown={onGridKeyDown}
          >
            {pageEntries.map((entry) => {
              if (entry.kind === 'rec') {
                const r = entry.recording;
                const open = (): void => {
                  // en mode sélection, un clic ne doit rien ouvrir
                  if (selectedIds.length === 0) onMontage(r.name);
                };
                const ctx = (event: ReactMouseEvent): void => {
                  event.preventDefault();
                  event.stopPropagation();
                  openRecordingMenu(r, { x: event.clientX, y: event.clientY });
                };
                return viewMode === 'grid' ? (
                  <RecordingCard
                    key={entry.key}
                    recording={r}
                    onOpen={open}
                    onMenu={(anchor) => openRecordingMenu(r, anchor)}
                    onContextMenu={ctx}
                  />
                ) : (
                  <RecordingRow key={entry.key} recording={r} lang={lang} onOpen={open} onContextMenu={ctx} />
                );
              }
              const capture = entry.capture;
              return viewMode === 'grid' ? (
                <GridCard
                  key={capture.id}
                  capture={capture}
                  selected={selectedSet.has(capture.id)}
                  onToggleSelect={() => toggleOne(capture.id)}
                  renaming={renamingId === capture.id}
                  renameValue={renameValue}
                  onRenameChange={setRenameValue}
                  onRenameCommit={() => void commitRename()}
                  onRenameCancel={() => setRenamingId(null)}
                  onClick={(e) => clickCard(e, capture)}
                  onDoubleClick={() => dblClickCard(capture)}
                  onDragStart={(e) => dragStart(e, capture)}
                  onMenu={(anchor) => openCaptureMenu(capture, anchor)}
                  onContextMenu={contextMenuFor(capture)}
                  copied={copiedId === capture.id}
                />
              ) : (
                <ListRow
                  key={capture.id}
                  capture={capture}
                  lang={lang}
                  selected={selectedSet.has(capture.id)}
                  onClick={(e) => clickCard(e, capture)}
                  onDoubleClick={() => dblClickCard(capture)}
                  onDragStart={(e) => dragStart(e, capture)}
                  onContextMenu={contextMenuFor(capture)}
                />
              );
            })}
          </div>
        )}

        {totalPages > 1 && (
          <div className="gallery-pager">
            <button
              type="button"
              className="btn sm"
              disabled={safePage <= 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              <Icon name="back" size={16} />
              {t('gallery.prev')}
            </button>
            <span className="gallery-pager-label mono muted">
              {t('gallery.pageOf', { page: safePage + 1, total: totalPages })}
            </span>
            <button
              type="button"
              className="btn sm"
              disabled={safePage >= totalPages - 1}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            >
              {t('gallery.next')}
              <Icon name="next" size={16} />
            </button>
          </div>
        )}
      </div>

      {preview && (
        <PreviewModal
          capture={preview}
          onClose={() => setPreviewId(null)}
          onContextMenu={contextMenuFor(preview)}
          onEdit={
            view === 'library'
              ? () => {
                  setPreviewId(null);
                  onEdit(preview);
                }
              : undefined
          }
        />
      )}
    </section>
  );
}

function GridCard({
  capture,
  selected,
  onToggleSelect,
  copied,
  renaming,
  renameValue,
  onRenameChange,
  onRenameCommit,
  onRenameCancel,
  onClick,
  onDoubleClick,
  onDragStart,
  onMenu,
  onContextMenu
}: {
  capture: CaptureListItem;
  selected: boolean;
  onToggleSelect(): void;
  copied: boolean;
  renaming: boolean;
  renameValue: string;
  onRenameChange(value: string): void;
  onRenameCommit(): void;
  onRenameCancel(): void;
  onClick(event: ReactMouseEvent): void;
  onDoubleClick(): void;
  onDragStart(event: ReactDragEvent): void;
  onMenu(anchor: HTMLElement): void;
  onContextMenu(event: ReactMouseEvent): void;
}): ReactNode {
  const { t, lang } = useI18n();
  return (
    <div
      id={`shot-${capture.id}`}
      role="option"
      aria-selected={selected}
      className={`shot-card${selected ? ' selected' : ''}${copied ? ' copied' : ''}`}
      draggable
      onDragStart={onDragStart}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      onContextMenu={onContextMenu}
    >
      <div className="shot-thumb">
        <img
          src={thumbUrl(capture)}
          alt={capture.filename}
          loading="lazy"
          draggable={false}
        />
        <button
          type="button"
          className={`shot-check${selected ? ' on' : ''}`}
          role="checkbox"
          aria-checked={selected}
          title={t('library.select')}
          aria-label={t('library.select')}
          onClick={(e) => {
            e.stopPropagation();
            onToggleSelect();
          }}
        >
          <Icon name="check" size={16} />
        </button>
        <button
          type="button"
          className={`shot-fav${capture.favorite ? ' on' : ''}`}
          title={t('library.favorite')}
          aria-label={t('library.favorite')}
          onClick={(e) => {
            e.stopPropagation();
            void window.api.library.update({
              action: 'favorite',
              ids: [capture.id],
              value: !capture.favorite
            });
          }}
        >
          <Icon name={capture.favorite ? 'starFilled' : 'star'} size={16} />
        </button>
        <CardMenu onMenu={onMenu} />
        {copied && (
          <span className="shot-copied">
            <Icon name="check" size={16} />
            {t('gallery.copied')}
          </span>
        )}
      </div>
      <div className="shot-meta">
        {renaming ? (
          <input
            className="input mo-compact shot-rename"
            value={renameValue}
            autoFocus
            onChange={(e) => onRenameChange(e.target.value)}
            onBlur={onRenameCommit}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onRenameCommit();
              if (e.key === 'Escape') onRenameCancel();
            }}
          />
        ) : (
          <div className="shot-name" title={capture.filename}>
            {capture.filename}
          </div>
        )}
        <div className="shot-sub">
          {formatDate(capture.createdAt, lang)}
          {capture.width && capture.height ? ` · ${capture.width}×${capture.height}` : ''}
          {` · ${formatBytes(capture.sizeBytes)}`}
        </div>
        {(capture.tags.length > 0 || capture.remoteState !== 'none') && (
          <div className="shot-tags">
            {capture.tags.map((tag) => (
              <span
                key={tag.id}
                className="shot-tag-dot"
                title={tag.name}
                style={{ background: tag.color ?? 'var(--muted)' }}
              />
            ))}
            {capture.remoteState !== 'none' && (
              <span
                className={`remote-dot ${capture.remoteState}`}
                title={t(`remote.state.${capture.remoteState}`)}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function ListRow({
  capture,
  lang,
  selected,
  onClick,
  onDoubleClick,
  onDragStart,
  onContextMenu
}: {
  capture: CaptureListItem;
  lang: 'fr' | 'en';
  selected: boolean;
  onClick(event: ReactMouseEvent): void;
  onDoubleClick(): void;
  onDragStart(event: ReactDragEvent): void;
  onContextMenu(event: ReactMouseEvent): void;
}): ReactNode {
  return (
    <div
      id={`shot-${capture.id}`}
      role="option"
      aria-selected={selected}
      className={`list-row li${selected ? ' on' : ''}`}
      draggable
      onDragStart={onDragStart}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      onContextMenu={onContextMenu}
    >
      <img
        className="list-thumb"
        src={thumbUrl(capture)}
        alt=""
        loading="lazy"
        draggable={false}
      />
      {capture.favorite && (
        <Icon name="starFilled" size={16} className="acc" />
      )}
      <span className="list-name" title={capture.filename}>
        {capture.filename}
      </span>
      <span className="list-tags">
        {capture.tags.map((tag) => (
          <span
            key={tag.id}
            className="shot-tag-chip"
            style={{ borderColor: tag.color ?? 'var(--line2)' }}
          >
            {tag.name}
          </span>
        ))}
      </span>
      <span className="muted list-date">{formatDate(capture.createdAt, lang)}</span>
      <span className="muted list-dims">
        {capture.width && capture.height ? `${capture.width}×${capture.height}` : '—'}
      </span>
      <span className="muted list-size">{formatBytes(capture.sizeBytes)}</span>
    </div>
  );
}

/** Petite étiquette « Vidéo » ou « GIF » posée sur l'image d'un enregistrement. */
function RecordingBadge({ gif }: { gif: boolean }): ReactNode {
  const { t } = useI18n();
  return (
    <span className={`mo-media-badge${gif ? ' gif' : ''}`}>
      <Icon name={gif ? 'film' : 'play'} size={12} />
      {t(gif ? 'gallery.badge.gif' : 'gallery.badge.video')}
    </span>
  );
}

/** Vignette d'un enregistrement : un clic ouvre le montage. */
function RecordingCard({
  recording,
  onOpen,
  onMenu,
  onContextMenu
}: {
  recording: Recording;
  onOpen(): void;
  onMenu(anchor: HTMLElement): void;
  onContextMenu(event: ReactMouseEvent): void;
}): ReactNode {
  const { t, lang } = useI18n();
  return (
    <div
      id={`shot-${recordingKey(recording.name)}`}
      role="option"
      aria-selected={false}
      className="shot-card mo-rec-carte"
      title={t('montage.open')}
      onClick={onOpen}
      onContextMenu={onContextMenu}
    >
      <div className="shot-thumb">
        <RecordingThumb recording={recording} />
        <RecordingBadge gif={recording.gif} />
        <CardMenu onMenu={onMenu} />
      </div>
      <div className="shot-meta">
        <div className="shot-name" title={recording.name}>
          {recording.name}
        </div>
        <div className="shot-sub">
          {formatDate(new Date(recording.at).toISOString(), lang)}
          {` · ${formatBytes(recording.sizeBytes)}`}
        </div>
      </div>
    </div>
  );
}

function RecordingRow({
  recording,
  lang,
  onOpen,
  onContextMenu
}: {
  recording: Recording;
  lang: 'fr' | 'en';
  onOpen(): void;
  onContextMenu(event: ReactMouseEvent): void;
}): ReactNode {
  return (
    <div
      id={`shot-${recordingKey(recording.name)}`}
      role="option"
      aria-selected={false}
      className="list-row li mo-rec-ligne"
      onClick={onOpen}
      onContextMenu={onContextMenu}
    >
      <span className="list-thumb">
        <RecordingThumb recording={recording} />
      </span>
      <span className="list-name" title={recording.name}>
        {recording.name}
      </span>
      <span className="list-tags">
        <RecordingBadge gif={recording.gif} />
      </span>
      <span className="muted list-date">{formatDate(new Date(recording.at).toISOString(), lang)}</span>
      <span className="muted list-dims">—</span>
      <span className="muted list-size">{formatBytes(recording.sizeBytes)}</span>
    </div>
  );
}

/** Bouton « ⋯ » d'une vignette : ouvre le menu de la capture (le même qu'au
 * clic droit, construit par Gallery.openCaptureMenu). */
function CardMenu({ onMenu }: { onMenu(anchor: HTMLElement): void }): ReactNode {
  const { t } = useI18n();
  return (
    <button
      type="button"
      className="ib verre shot-menu-btn"
      title={t('gallery.more')}
      aria-label={t('gallery.more')}
      aria-haspopup="menu"
      onClick={(event) => {
        event.stopPropagation();
        onMenu(event.currentTarget);
      }}
      onDoubleClick={(event) => event.stopPropagation()}
    >
      <Icon name="more" size={18} />
    </button>
  );
}

function PreviewModal({
  capture,
  onClose,
  onEdit,
  onContextMenu
}: {
  capture: Capture;
  onClose(): void;
  onEdit?: () => void;
  onContextMenu(event: ReactMouseEvent): void;
}): ReactNode {
  const { t, lang } = useI18n();

  return (
    <Feuille
      large
      className="apercu"
      onClose={onClose}
      titre={
        <span className="apercu-t">
          <span className="apercu-nom">{capture.filename}</span>
          <span className="apercu-sous">
            {formatDate(capture.createdAt, lang)}
            {capture.width && capture.height ? ` · ${capture.width}×${capture.height}` : ''}
            {` · ${formatBytes(capture.sizeBytes)}`}
          </span>
        </span>
      }
      actions={
        <span className="ligne apercu-actions">
          {onEdit && (
            <button type="button" className="btn pri sm" onClick={onEdit}>
              <Icon name="edit" size={16} />
              {t('quickbar.edit')}
            </button>
          )}
          <button
            type="button"
            className="btn sm"
            onClick={() => void window.api.library.update({ action: 'copy', id: capture.id })}
          >
            <Icon name="copy" size={16} />
            {t('gallery.copy')}
          </button>
          <button
            type="button"
            className="btn sm"
            onClick={() => void window.api.library.update({ action: 'saveAs', id: capture.id })}
          >
            <Icon name="save" size={16} />
            {t('gallery.saveAs')}
          </button>
        </span>
      }
    >
      <div className="apercu-corps" onContextMenu={onContextMenu}>
        <img src={`mo-media://capture/${capture.id}?v=${capture.sizeBytes ?? 0}`} alt={capture.filename} />
      </div>
    </Feuille>
  );
}
