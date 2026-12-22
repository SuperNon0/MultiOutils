import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { IconLibraryPublic } from '../../../../common/api';
import {
  CURATED,
  SERIES_MAX,
  buildSeries,
  defaultDesign,
  newIconId,
  seriesName,
  styleLook,
  symbolKey,
  type IconDesign,
  type IconStyle,
  type IconTheme,
  type SymbolRef
} from '../../../../common/icons';
import { Aide, ui } from '../../encre/ui';
import { Feuille } from '../../host/Feuille';
import { Icon } from '../../host/Icon';
import { useI18n } from '../../i18n';
import { designUrl, requestArts, useArtVersion } from './art';
import { ThemeGroups } from './IconEditor';
import { PHOSPHOR_WEIGHTS, SymbolPicker } from './SymbolPicker';

interface Item {
  symbol: SymbolRef;
  name: string;
}

type Base = 'open' | 'default' | string;
type Colors = 'style' | 'rainbow' | 'theme';

/**
 * « Créer une série » : plusieurs icônes du même style d'un coup, pour une
 * page de Stream Deck. On choisit les symboles, un style, les couleurs et le
 * dossier ; l'aperçu montre la série avant de la créer.
 */
export function SeriesSheet({
  state,
  open,
  folder,
  onClose,
  onDone
}: {
  state: IconLibraryPublic;
  /** Icône ouverte dans l'éditeur : son apparence peut servir de modèle. */
  open: IconDesign | null;
  /** Dossier affiché dans la grille (proposé par défaut). */
  folder: string | null;
  onClose(): void;
  onDone(folder: string | null, created: IconDesign[]): void;
}): ReactNode {
  const { t } = useI18n();
  useArtVersion();
  const [items, setItems] = useState<Item[]>([]);
  const [picking, setPicking] = useState(false);
  const [base, setBase] = useState<Base>(open ? 'open' : state.styles[0]?.id ?? 'default');
  const [colors, setColors] = useState<Colors>('style');
  const [theme, setTheme] = useState<IconTheme | null>(null);
  const [weight, setWeight] = useState('');
  const [target, setTarget] = useState<string>(folder ?? 'new');
  const [folderName, setFolderName] = useState(t('icons.series.defaultFolder'));
  const [busy, setBusy] = useState(false);

  const look = useMemo((): IconStyle['look'] => {
    if (base === 'open' && open) return styleLook(open);
    const s = state.styles.find((x) => x.id === base);
    return s ? s.look : styleLook(defaultDesign());
  }, [base, open, state.styles]);

  // la graisse commune compte : « play fin » et « play gras » font la même icône
  const keyOf = (s: SymbolRef, w = weight): string => symbolKey(w && s.lib === 'phosphor' ? { ...s, weight: w } : s);
  const keys = useMemo(() => items.map((i) => symbolKey(i.symbol)), [items]);
  const full = items.length >= SERIES_MAX;

  const add = (list: Array<{ symbol: SymbolRef; label?: string }>): void => {
    setItems((cur) => {
      const seen = new Set(cur.map((i) => keyOf(i.symbol)));
      const next = [...cur];
      for (const { symbol, label } of list) {
        if (next.length >= SERIES_MAX) break;
        const k = keyOf(symbol);
        if (seen.has(k)) continue;
        seen.add(k);
        next.push({ symbol, name: seriesName(symbol, label) });
      }
      return next;
    });
    requestArts(list.map((x) => x.symbol));
  };

  const toggle = (symbol: SymbolRef, label?: string): void => {
    const k = keyOf(symbol);
    if (items.some((i) => keyOf(i.symbol) === k)) setItems((cur) => cur.filter((i) => keyOf(i.symbol) !== k));
    else if (full) ui.toast(t('icons.series.full', { n: SERIES_MAX }));
    else add([{ symbol, label }]);
  };

  const readyMenu = (e: React.MouseEvent<HTMLButtonElement>): void => {
    ui.menu(
      e.currentTarget,
      CURATED.map((c) => ({
        texte: `${c.label} (${Math.min(15, c.names.length)})`,
        icone: 'folder',
        action: () => add(c.names.slice(0, 15).map((name) => ({ symbol: { lib: 'phosphor', name, weight: weight || 'fill' } as SymbolRef })))
      }))
    );
  };

  const pickWeight = (w: string): void => {
    setWeight(w);
    const seen = new Set<string>();
    setItems((cur) => cur.filter((i) => {
      const k = keyOf(i.symbol, w);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    }));
  };

  const move = (i: number, by: number): void => {
    const j = i + by;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    setItems(next);
  };

  const preview = useMemo(
    () =>
      buildSeries({
        look,
        items,
        folder: null,
        colors: colors === 'rainbow' ? 'rainbow' : colors === 'theme' ? theme : null,
        weight: weight || null,
        now: 0
      }),
    [look, items, colors, theme, weight]
  );
  useEffect(() => requestArts(preview.map((d) => d.symbol)), [preview]);

  const create = async (): Promise<void> => {
    if (!items.length || busy) return;
    setBusy(true);
    try {
      let folderId: string | null = target === 'none' ? null : target;
      if (target === 'new') {
        const f = await window.api.icons.saveFolder({ id: newIconId(), name: folderName.trim() || t('icons.series.defaultFolder'), color: '#a99bff' });
        folderId = f?.id ?? null;
      }
      const list = buildSeries({
        look,
        items,
        folder: folderId,
        colors: colors === 'rainbow' ? 'rainbow' : colors === 'theme' ? theme : null,
        weight: weight || null
      });
      const saved = (await window.api.icons.saveDesigns(list)).filter((d): d is IconDesign => !!d);
      onDone(folderId, saved);
    } finally {
      setBusy(false);
    }
  };

  const hasPhosphor = items.some((i) => i.symbol.lib === 'phosphor');

  return (
    <Feuille titre={t('icons.series.title')} onClose={onClose} large className="ic-series">
      <div className="ic-series-body">
        <div className="ic-series-opts">
          <section className="ic-sec">
            <div className="ligne ic-series-h">
              <h3>{t('icons.series.symbols')}</h3>
              <span className="muted petit mono">{items.length} / {SERIES_MAX}</span>
              <Aide titre={t('icons.series.title')} texte={t('icons.series.help')} />
            </div>
            <div className="ligne ic-series-add">
              <button type="button" className="btn sm" onClick={() => setPicking(true)} disabled={full}>
                <Icon name="plus" size={15} /> {t('icons.series.addSymbols')}
              </button>
              <button type="button" className="btn sm gh" onClick={readyMenu} disabled={full}>
                <Icon name="layers" size={15} /> {t('icons.series.ready')}
              </button>
              {items.length > 0 && (
                <button type="button" className="btn sm gh" onClick={() => setItems([])}>
                  {t('icons.series.clear')}
                </button>
              )}
            </div>
          </section>

          <section className="ic-sec">
            <label className="lbl" htmlFor="ic-series-base">{t('icons.series.style')}</label>
            <select id="ic-series-base" className="select" value={base} onChange={(e) => setBase(e.target.value)}>
              {open && <option value="open">{t('icons.series.fromOpen', { name: open.name })}</option>}
              {state.styles.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
              <option value="default">{t('icons.series.defaultStyle')}</option>
            </select>
          </section>

          <section className="ic-sec">
            <span className="lbl">{t('icons.colors')}</span>
            <div className="seg ic-seg">
              <button type="button" className={colors === 'style' ? 'on' : ''} onClick={() => setColors('style')}>{t('icons.series.colorsStyle')}</button>
              <button type="button" className={colors === 'rainbow' ? 'on' : ''} onClick={() => setColors('rainbow')}>{t('icons.series.colorsEach')}</button>
              <button type="button" className={colors === 'theme' ? 'on' : ''} onClick={() => setColors('theme')}>{t('icons.series.colorsTheme')}</button>
            </div>
            {colors === 'theme' && <ThemeGroups state={state} current={theme ?? undefined} onPick={setTheme} />}
          </section>

          {hasPhosphor && (
            <section className="ic-sec">
              <span className="lbl">{t('icons.series.weight')}</span>
              <div className="seg ic-seg ic-series-w">
                <button type="button" className={weight === '' ? 'on' : ''} onClick={() => pickWeight('')}>{t('icons.series.keepWeight')}</button>
                {PHOSPHOR_WEIGHTS.map((w) => (
                  <button key={w} type="button" className={weight === w ? 'on' : ''} onClick={() => pickWeight(w)}>{t(`icons.weight.${w}`)}</button>
                ))}
              </div>
            </section>
          )}

          <section className="ic-sec">
            <label className="lbl" htmlFor="ic-series-folder">{t('icons.series.folder')}</label>
            <select id="ic-series-folder" className="select" value={target} onChange={(e) => setTarget(e.target.value)}>
              <option value="new">{t('icons.newFolder')}</option>
              {state.folders.map((f) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
              <option value="none">{t('icons.noFolder')}</option>
            </select>
            {target === 'new' && (
              <input className="input" value={folderName} maxLength={60} onChange={(e) => setFolderName(e.target.value)} aria-label={t('icons.name')} />
            )}
          </section>
        </div>

        <div className="ic-series-prev">
          {!items.length ? (
            <div className="vide ic-vide">
              <p>{t('icons.series.empty')}</p>
            </div>
          ) : (
            <div className="ic-series-grid">
              {preview.map((d, i) => items[i] && (
                <div key={symbolKey(items[i].symbol)} className="ic-series-it">
                  <img src={designUrl(d, 144)} alt="" draggable={false} />
                  <input
                    className="input"
                    value={items[i].name}
                    maxLength={80}
                    aria-label={t('icons.name')}
                    onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
                  />
                  <div className="ic-series-it-act">
                    <button type="button" className="btn xs gh" disabled={i === 0} onClick={() => move(i, -1)} title={t('icons.series.before')}>
                      <Icon name="back" size={13} />
                    </button>
                    <button type="button" className="btn xs gh" onClick={() => setItems(items.filter((_, j) => j !== i))} title={t('icons.series.remove')}>
                      <Icon name="x" size={13} />
                    </button>
                    <button type="button" className="btn xs gh" disabled={i === items.length - 1} onClick={() => move(i, 1)} title={t('icons.series.after')}>
                      <Icon name="next" size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          {items.length > 15 && <p className="muted petit">{t('icons.series.pages', { n: Math.ceil(items.length / 15) })}</p>}
        </div>
      </div>

      <div className="ligne ic-series-foot">
        <button type="button" className="btn gh" onClick={onClose}>{t('icons.cancel')}</button>
        <button type="button" className="btn pri" disabled={!items.length || busy} onClick={() => void create()}>
          {t('icons.series.create', { n: items.length })}
        </button>
      </div>

      {picking && (
        <SymbolPicker
          current={null}
          recent={state.recent}
          picked={keys}
          titre={t('icons.series.pickTitle', { n: items.length, max: SERIES_MAX })}
          onPick={toggle}
          onClose={() => setPicking(false)}
          actions={
            <button type="button" className="btn sm pri" onClick={() => setPicking(false)}>
              {t('icons.series.done')}
            </button>
          }
        />
      )}
    </Feuille>
  );
}
