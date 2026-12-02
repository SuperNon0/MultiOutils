import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { WebSound } from '../../../../common/audio';
import { Feuille } from '../../host/Feuille';
import { Icon } from '../../host/Icon';
import { useI18n } from '../../i18n';

const AI_KEY = 'audio.webAi';
const LINK = /^(https?:\/\/)?(www\.)?myinstants\.com\//i;

function readAi(): boolean {
  try { return localStorage.getItem(AI_KEY) !== 'off'; } catch { return true; }
}
function saveAi(value: boolean): void {
  try { localStorage.setItem(AI_KEY, value ? 'on' : 'off'); } catch { /* sans stockage, réglage pour cette fois */ }
}

const keyOf = (sound: WebSound): string => sound.file ?? sound.page ?? sound.title;

/** Lien d'écoute : passe par MultiOutils (mo-media), seulement pour les fichiers du site. */
const previewUrl = (file: string): string => 'mo-media://audio/' + encodeURIComponent('web:' + file);

/**
 * Recherche de sons sur Myinstants : la demande est envoyée au site en
 * plusieurs variantes (et reformulée par l'IA si elle est configurée), puis
 * triée par pertinence. « Ajouter » télécharge le son dans la banque ouverte.
 */
export function WebSounds({ bank, onAdd, onClose }: {
  bank: { id: string; name: string };
  onAdd(sound: WebSound): Promise<boolean>;
  onClose(): void;
}): ReactNode {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const [ai, setAi] = useState(readAi);
  const [results, setResults] = useState<WebSound[] | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [searched, setSearched] = useState('');
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const [adding, setAdding] = useState<Record<string, 'busy' | 'done' | 'error'>>({});
  const player = useRef<HTMLAudioElement | null>(null);

  useEffect(() => () => { player.current?.pause(); }, []);

  async function run(event?: React.FormEvent): Promise<void> {
    event?.preventDefault();
    const text = query.trim();
    if (!text || busy) return;
    setBusy(true); setError(null); setNote(null);
    try {
      if (LINK.test(text)) {
        const sound = await window.api.audio.resolveWeb(/^https?:/i.test(text) ? text : 'https://' + text);
        setResults([sound]); setSuggestions([]); setSearched(''); setMore(false);
        return;
      }
      const found = await window.api.audio.searchWeb(text, ai, 1);
      setResults(found.sounds);
      setSuggestions(found.suggestions);
      setSearched(text); setPage(1);
      setMore(found.sounds.length >= 20);
      if (found.aiFailed) {
        setAi(false); saveAi(false);
        setNote(t('audio.webAiOff'));
      }
    } catch (exception) {
      setError(String(exception).includes('sound-link') ? 'audio.webLinkError' : 'audio.webError');
    } finally {
      setBusy(false);
    }
  }

  async function loadMore(): Promise<void> {
    if (busy || !searched) return;
    setBusy(true); setError(null);
    try {
      const next = await window.api.audio.searchWeb(searched, false, page + 1);
      const known = new Set((results ?? []).map(keyOf));
      const fresh = next.sounds.filter((sound) => !known.has(keyOf(sound)));
      setResults([...(results ?? []), ...fresh]);
      setPage(page + 1);
      setMore(fresh.length > 0 && page + 1 < 20);
    } catch {
      setError('audio.webError');
    } finally {
      setBusy(false);
    }
  }

  async function listen(sound: WebSound): Promise<void> {
    const key = keyOf(sound);
    player.current?.pause();
    if (playing === key) { setPlaying(null); return; }
    try {
      const file = sound.file ?? (await window.api.audio.resolveWeb(sound.page ?? '')).file;
      if (!file) return;
      const audio = new Audio(previewUrl(file));
      player.current = audio;
      audio.onended = () => setPlaying((old) => old === key ? null : old);
      audio.onerror = () => setPlaying((old) => old === key ? null : old);
      setPlaying(key);
      await audio.play();
    } catch {
      setPlaying(null);
    }
  }

  async function add(sound: WebSound): Promise<void> {
    const key = keyOf(sound);
    setAdding((old) => ({ ...old, [key]: 'busy' }));
    const ok = await onAdd(sound);
    setAdding((old) => ({ ...old, [key]: ok ? 'done' : 'error' }));
  }

  return (
    <Feuille large titre={t('audio.webTitle', { bank: bank.name })} onClose={onClose} className="sb-web">
      <form className="sb-web-form" onSubmit={(event) => void run(event)}>
        <div className="sb-web-search">
          <Icon name="search" size={16} />
          <input className="input" type="search" value={query} maxLength={300} autoFocus
            aria-label={t('audio.webSearch')} placeholder={t('audio.webPlaceholder')}
            onChange={(event) => setQuery(event.target.value)} />
          <button type="submit" className="btn pri" disabled={busy || !query.trim()}>
            <Icon name={busy ? 'spin' : 'search'} size={15} className={busy ? 'sb-spin' : undefined} />{t('audio.webGo')}
          </button>
        </div>
        <label className="ligne sb-web-ai">
          <input type="checkbox" className="sw" checked={ai}
            onChange={(event) => { setAi(event.target.checked); saveAi(event.target.checked); }} />
          <Icon name="sparkle" size={14} />{t('audio.webAi')}
        </label>
      </form>
      {suggestions.length > 0 && <p className="muted sb-web-note">{t('audio.webAlso', { list: suggestions.join(' · ') })}</p>}
      {note && <p className="muted sb-web-note">{t(note)}</p>}
      {error && <p className="sb-web-error" role="alert">{t(error)}</p>}
      {results === null && !busy && <div className="vide"><Icon name="search" /><p>{t('audio.webIntro')}</p></div>}
      {results?.length === 0 && <div className="vide"><Icon name="search" /><p>{t('audio.webEmpty')}</p></div>}
      {results && results.length > 0 && (
        <ul className="sb-web-list" aria-busy={busy}>
          {results.map((sound) => {
            const key = keyOf(sound);
            const state = adding[key];
            return (
              <li key={key} className={`sb-web-item${playing === key ? ' joue' : ''}`}
                style={sound.color ? { '--tone': sound.color } as CSSProperties : undefined}>
                <button type="button" className="sb-web-play" onClick={() => void listen(sound)}
                  aria-label={(playing === key ? t('audio.stop') : t('audio.play')) + ' · ' + sound.title}>
                  <Icon name={playing === key ? 'x' : 'play'} size={16} />
                </button>
                <b title={sound.title}>{sound.title}</b>
                <button type="button" className={`btn sm${state === 'done' ? ' gh' : ' pri'}`}
                  disabled={state === 'busy' || state === 'done'} onClick={() => void add(sound)}>
                  <Icon name={state === 'done' ? 'check' : state === 'busy' ? 'spin' : 'plus'} size={15} className={state === 'busy' ? 'sb-spin' : undefined} />
                  {t(state === 'done' ? 'audio.webAdded' : state === 'error' ? 'audio.webRetry' : 'audio.webAdd')}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {more && <button type="button" className="btn sm gh sb-web-more" disabled={busy} onClick={() => void loadMore()}>
        {t('audio.webMore')}
      </button>}
      <small className="muted sb-web-source">{t('audio.webSource')}</small>
    </Feuille>
  );
}
