import { createRoot } from 'react-dom/client';
import '../src/renderer/src/encre/polices.css';
import '../src/renderer/src/encre/encre.css';
import '../src/renderer/src/app.css';
import { installSprites } from '../src/renderer/src/encre/sprite';
import { I18nProvider } from '../src/renderer/src/i18n';
import { Sidebar } from '../src/renderer/src/host/Sidebar';
import { modules } from '../src/renderer/src/registry';
import { AudioPanel } from '../src/renderer/src/modules/audio/AudioPanel';
import emojis from 'emojibase-data/fr/compact.json';
import emojiMessages from 'emojibase-data/fr/messages.json';
import { defaultDesign, renderIconSvg, svgDataUrl, type SymbolArt } from '../src/common/icons';
import { audioSlots } from '../../streamdeck-plugin/src/audio/layout';
import { AUDIO_DARK, designMarkup, renderAudioSlot } from '../../streamdeck-plugin/src/audio/render';

const params = new URLSearchParams(location.search);
document.documentElement.dataset.theme = params.get('th') ?? 'dark';
document.documentElement.dataset.accent = params.get('acc') ?? 'lavande';

const logo = (letter: string, color: string): string => 'data:image/svg+xml;utf8,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="${color}"/><text x="16" y="22" font-family="Segoe UI,Arial" font-weight="700" font-size="17" fill="#fff" text-anchor="middle">${letter}</text></svg>`);
const track = (id: string, name: string, volume: number, group: string | null, color: string, extra = {}) => ({
  id, name, volume, muted: false, peak: 0.3, active: true, outputs: ['o1'], group, pinned: false, locked: false,
  assigned: null, pending: false, icon: logo(name[0], color), ...extra
});
const cable = params.get('cable') ?? 'on';
const snapshot = {
  revision: 1, status: 'ready',
  tracks: [
    track('app:1', 'Discord', 85, 'vocal', '#5865f2'),
    track('app:2', 'Spotify', 42, 'media', '#1db954'),
    track('app:3', 'Google Chrome', 64, 'media', '#e8453c'),
    track('app:4', 'Valorant', 72, 'games', '#ff4655', { assigned: 'o2' }),
    track('app:5', 'OBS Studio', 100, null, '#302e31', { muted: true, active: false }),
    track('app:6', 'Teams', 55, 'vocal', '#6264a7', { active: false, pinned: true })
  ],
  inputs: [{ id: 'i1', name: 'Micro (PRO X Wireless)', volume: 78, muted: false },
    { id: 'i2', name: 'Micro MultiOutils (VB-Audio Virtual Cable)', volume: 100, muted: false }],
  outputs: [{ id: 'o1', name: 'Casque (PRO X Wireless)', volume: 62, muted: false },
    { id: 'o2', name: 'Haut-parleurs (Realtek)', volume: 40, muted: false },
    { id: 'o3', name: 'CABLE Input (VB-Audio Virtual Cable)', volume: 100, muted: false }],
  microphone: 'i1', preferredMicrophone: null, master: 'o1',
  groups: [{ id: 'vocal', name: 'Vocal' }, { id: 'games', name: 'Jeux' }, { id: 'media', name: 'Médias' }],
  banks: [
    { id: 'b1', name: 'Rigolo', output: null, clips: [
      ['Applaudissements', '👏'], ['Ba dum tss', '🥁'], ['Air horn', '📯'], ['Rire', '😂'], ['Wow', '😮'],
      ['Victoire', '🏆'], ['Triste', '🎻'], ['Bruh', '💀'], ['Ding', '🔔'], ['Boing', '🌀'], ['Suspense', '🎬'], ['Bip', '']
    ].map(([name, icon], i) => ({ id: 'c' + i, name, volume: 90, icon: icon || undefined, design: i < 9 ? 'ic_d' + i : undefined })) },
    { id: 'b2', name: 'Stream', output: 'o1', clips: [] },
    { id: 'b3', name: 'Musiques', output: null, clips: [] }
  ],
  playing: 'c3', playbackError: false,
  routes: [{ name: 'Casque principal', device: 'o1', connected: true }, { name: 'Enceintes', device: 'o2', connected: true }],
  canRoute: true, silence: 8, overlap: false, icons: 0,
  call: cable === 'none'
    ? { installed: false, microphone: null, enabled: false, working: null, installing: false }
    : { installed: true, microphone: 'Micro MultiOutils (VB-Audio Virtual Cable)', enabled: true, working: true, installing: false }
};
const levels = { 'app:1': 0.42, 'app:2': 0.55, 'app:3': 0.2, 'app:4': 0.7, mic: 0.35 };
const never = new Promise(() => undefined);
const codes = ['1f44f', '1f941', '1f4ef', '1f602', '1f62e', '1f3c6', '1f3bb', '1f480', '1f514'];
const designs = codes.map((name, i) => defaultDesign({
  id: 'ic_d' + i, name: ['Applaudissements', 'Ba dum tss', 'Air horn', 'Rire', 'Wow', 'Victoire', 'Triste', 'Bruh', 'Ding'][i],
  folder: 'ic_sons', symbol: { lib: 'emoji', name }, bg: i === 2 ? '#ff7a59' : '#141b28', fg: '#ffffff', scale: 0.7
}));
designs.push(defaultDesign({ id: 'ic_x1', name: 'Lampe salon', symbol: { lib: 'phosphor', name: 'lightbulb', weight: 'fill' }, bg: '#e8c547', fg: '#1b1504' }));
const library = { designs, folders: [{ id: 'ic_sons', name: 'Sons', color: '#a99bff' }], themes: [], styles: [], recent: [], builtinThemes: [] };
const svgCache = new Map<string, Promise<SymbolArt | null>>();
const artFor = (ref: { lib: string; name: string }): Promise<SymbolArt | null> => {
  const key = ref.lib + ':' + ref.name;
  if (!svgCache.has(key)) {
    const url = ref.lib === 'emoji' ? '/@fs/home/user/son/node_modules/@twemoji/svg/' + ref.name + '.svg'
      : '/@fs/home/user/son/node_modules/@phosphor-icons/core/assets/fill/' + ref.name + '-fill.svg';
    svgCache.set(key, fetch(url).then((r) => r.ok ? r.text() : null).then((svg) => {
      const open = svg ? /<svg\b[^>]*>/.exec(svg) : null;
      if (!svg || !open) return null;
      const viewBox = /viewBox="([^"]+)"/.exec(open[0])![1];
      return { viewBox, body: svg.slice(open.index + open[0].length, svg.lastIndexOf('</svg>')), paint: 'fill' as const, keep: ref.lib === 'emoji' };
    }));
  }
  return svgCache.get(key)!;
};
const groupKeys = new Map(emojiMessages.groups.map((g) => [g.order, g.key]));
const emojiCatalogCount = (id: string): number => (emojis as Array<{ group?: number }>).filter((e) => groupKeys.get(e.group ?? -1) === id).length;
const emojiCatalog = {
  lib: 'emoji',
  entries: (emojis as Array<{ hexcode: string; label: string; group?: number; tags?: string[] }>)
    .filter((e) => e.group !== undefined && groupKeys.get(e.group) !== 'component')
    .map((e) => ({ name: e.hexcode.toLowerCase().split('-').filter((x) => x !== 'fe0f').join('-'), label: e.label, cat: groupKeys.get(e.group!)!, tags: [...e.label.split(' '), ...(e.tags ?? [])] })),
  categories: emojiMessages.groups.filter((g) => g.key !== 'component').map((g) => ({ id: g.key, label: g.message[0].toUpperCase() + g.message.slice(1), count: 0 })).map((c) => ({ ...c, count: emojiCatalogCount(c.id) }))
};
const api: Record<string, unknown> = {
  icons: {
    state: () => Promise.resolve(library),
    onChanged: () => () => undefined,
    packs: () => Promise.resolve([]),
    catalog: (lib: string) => Promise.resolve(lib === 'emoji' ? emojiCatalog : { lib, entries: [], categories: [] }),
    arts: async (refs: Array<{ lib: string; name: string; weight?: string }>) => {
      const out: Record<string, SymbolArt | null> = {};
      for (const r of refs) out[r.lib + ':' + r.name + (r.weight ? '@' + r.weight : '')] = await artFor(r);
      return out;
    }
  },
  audio: {
    wait: (since: number) => since < 0 ? Promise.resolve(snapshot) : never,
    execute: () => Promise.resolve(snapshot),
    levels: () => Promise.resolve(levels),
    importClips: () => Promise.resolve(snapshot),
    player: {}
  }
};
const any = (): unknown => new Proxy(() => Promise.resolve(undefined), {
  get: (_t, key) => key === 'then' ? undefined : any(),
  apply: () => Promise.resolve(undefined)
});
(window as unknown as { api: unknown }).api = new Proxy(api, { get: (t, k: string) => t[k] ?? any() });

installSprites();
if (params.get('deck')) {
  // Aperçu des 15 touches du profil Son (page d'une banque)
  void (async () => {
    const markups = new Map<string, string | null>();
    for (const d of designs) {
      const svg = renderIconSvg({ design: d, art: await artFor(d.symbol!), size: 144 });
      markups.set(d.id, designMarkup(svgDataUrl(svg)));
    }
    const page = { mode: 'soundboards' as const, bank: 'b1', step: 5, masterColumn: false, number: 0 };
    const slots = audioSlots(snapshot as never, page as never);
    document.body.style.background = '#0b0d10';
    document.getElementById('root')!.innerHTML = '<div style="display:grid;grid-template-columns:repeat(5,120px);gap:14px;padding:26px;background:#17191d;border-radius:28px;width:max-content;margin:24px">'
      + slots.map((slot) => '<img width="120" height="120" style="border-radius:16px" src="' + renderAudioSlot(slot, AUDIO_DARK, undefined, markups.get(slot.design ?? '') ?? null) + '">').join('') + '</div>';
  })();
} else createRoot(document.getElementById('root')!).render(
  <I18nProvider lang="fr">
    <div className="app">
      <Sidebar modules={modules} active="audio" version="0.20.0" onSelect={() => undefined} />
      <div className="main"><main className="pages"><section className="page on" data-page="audio"><AudioPanel /></section></main></div>
    </div>
  </I18nProvider>
);
