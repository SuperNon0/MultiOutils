import { createRoot } from 'react-dom/client';
import '../src/renderer/src/encre/polices.css';
import '../src/renderer/src/encre/encre.css';
import '../src/renderer/src/app.css';
import { installSprites } from '../src/renderer/src/encre/sprite';
import { I18nProvider } from '../src/renderer/src/i18n';
import { Sidebar } from '../src/renderer/src/host/Sidebar';
import { modules } from '../src/renderer/src/registry';
import { AudioPanel } from '../src/renderer/src/modules/audio/AudioPanel';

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
    ].map(([name, icon], i) => ({ id: 'c' + i, name, volume: 90, icon: icon || undefined })) },
    { id: 'b2', name: 'Stream', output: 'o1', clips: [] },
    { id: 'b3', name: 'Musiques', output: null, clips: [] }
  ],
  playing: 'c3', playbackError: false,
  routes: [{ name: 'Casque principal', device: 'o1', connected: true }, { name: 'Enceintes', device: 'o2', connected: true }],
  canRoute: true, silence: 8, overlap: false,
  call: cable === 'none'
    ? { installed: false, microphone: null, enabled: false, working: null, installing: false }
    : { installed: true, microphone: 'Micro MultiOutils (VB-Audio Virtual Cable)', enabled: true, working: true, installing: false }
};
const levels = { 'app:1': 0.42, 'app:2': 0.55, 'app:3': 0.2, 'app:4': 0.7, mic: 0.35 };
const never = new Promise(() => undefined);
const api: Record<string, unknown> = {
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
createRoot(document.getElementById('root')!).render(
  <I18nProvider lang="fr">
    <div className="app">
      <Sidebar modules={modules} active="audio" version="0.20.0" onSelect={() => undefined} />
      <div className="main"><main className="pages"><section className="page on" data-page="audio"><AudioPanel /></section></main></div>
    </div>
  </I18nProvider>
);
