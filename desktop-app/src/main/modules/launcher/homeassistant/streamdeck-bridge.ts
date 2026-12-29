/**
 * Pont Home Assistant pour le plugin Stream Deck : l'app garde UNE connexion
 * WebSocket à HA (adresse + jeton chiffré déjà réglés dans MultiOutils) et la
 * met à disposition du plugin par le service local (127.0.0.1:41320). Le
 * jeton ne quitte jamais l'app.
 *
 *   GET  /ha/status             état de la connexion
 *   GET  /ha/catalog            entités (nom, pièce, étage), pièces, étages
 *   GET  /ha/services           services et leurs champs (en français si HA les a)
 *   GET  /ha/states?ids=a,b     états courants
 *   GET  /ha/wait?since=n&ids=  attente longue d'un changement (25 s max) ; avec only=1,
 *                               seulement un changement de ces entités
 *   GET  /ha/icons?names=mdi:a  tracés SVG des icônes Material Design
 *   GET  /ha/image?src=…        image HA (caméra, pochette) réduite, en data URL
 *   POST /ha/call               { domain, service, data?, target? }
 *   POST /ha/event              { type, data? }
 *   POST /ha/template           { template }
 *   POST /ha/camera/open        { id } : la caméra en grand dans une fenêtre
 *   POST /ha/pick               { current?, domains?, title? } : grand sélecteur d'entités,
 *                               répond { id } (null si fermé sans choisir)
 */
import { BrowserWindow, ipcMain, nativeImage, screen, session } from 'electron';
import { EntityChanges } from './changes';
import { setupHaKeyEditor } from './key-editor';
import { loadRenderer, preloadPath } from '../../../windows';
import WebSocket from 'ws';
// Lecteur HLS (vidéo des caméras), injecté dans la fenêtre de la caméra.
import hlsSource from 'hls.js/dist/hls.light.min.js?raw';
import * as mdi from '@mdi/js';
import { HaSocket, cleanHaUrl, type WsCtor } from '@multioutils/shared/src/ha/socket';
import { buildCatalog, defaultIcon, mdiExportName, normalizeServices, type HaCatalog, type HaServiceInfo } from '@multioutils/shared/src/ha/model';
import type { MainHostContext } from '../../../module-registry';
import type { HaSettings } from '../../../../common/launcher';
import type { HaState } from '../core/homeassistant';

const ENTITY_ID = /^[a-z0-9_]+\.[a-z0-9_]+$/;
const WAIT_MAX_MS = 25_000;
const IMAGE_MAX_BYTES = 8 * 1024 * 1024;
/** HA attend lui-même 10 s une image de caméra : on lui laisse un peu plus. */
const CAMERA_STILL_TIMEOUT_MS = 12_000;
/** Une image par seconde environ dans la fenêtre de la caméra. */
const CAMERA_FRAME_MS = 1000;
/** Délai pour que la vidéo d'une caméra démarre (HA ouvre le flux de la caméra). */
const HLS_START_TIMEOUT_MS = 20_000;
const CAMERA_PARTITION = 'mo-camera';
/** Délai pour que la vidéo WebRTC démarre. */
const WEBRTC_START_TIMEOUT_MS = 15_000;

export interface HaCallLog {
  at: number;
  what: string;
  ok: boolean;
  error?: string;
}

export interface StreamDeckBridge {
  /** Adresse ou jeton changés : on se reconnecte. */
  restart(): void;
  /** Sortie de veille. */
  nudge(): void;
  /**
   * États tenus à jour en direct, ou null si la connexion n'est pas (encore) là.
   * `start` : l'appelant va en redemander souvent, on ouvre la connexion.
   */
  live(start: boolean): HaState[] | null;
  log(): HaCallLog[];
  dispose(): void;
}

interface Deps {
  ctx: MainHostContext;
  settings(): HaSettings;
  token(): string | null;
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const obj = (v: unknown): Record<string, unknown> | undefined =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : undefined;

export function createStreamDeckBridge(deps: Deps): StreamDeckBridge {
  const urls = (): string[] => [deps.settings().url, deps.settings().remoteUrl].filter((u) => !!cleanHaUrl(u));
  const socket = new HaSocket({ urls, token: deps.token, WebSocket: WebSocket as unknown as WsCtor });
  const calls: HaCallLog[] = [];
  let catalogCache: { at: number; value: HaCatalog } | null = null;
  let servicesCache: { at: number; value: HaServiceInfo[] } | null = null;
  const changes = new EntityChanges();
  const waiters = new Set<() => void>();
  let cameraWin: BrowserWindow | null = null;

  socket.onChange((changed) => {
    changes.note(changed.map((s) => s.entity_id), socket.version);
    for (const w of [...waiters]) w();
  });
  socket.onStatus(() => {
    for (const w of [...waiters]) w();
  });

  const configured = (): boolean => urls().length > 0 && !!deps.token();

  const remember = (what: string, ok: boolean, error?: string): void => {
    calls.unshift({ at: Date.now(), what, ok, error });
    calls.length = Math.min(calls.length, 100);
  };

  const status = () => ({
    configured: configured(),
    state: socket.state,
    base: socket.base,
    version: socket.version
  });

  const pick = (ids: string[]): Record<string, unknown> => {
    const out: Record<string, unknown> = {};
    for (const id of ids) {
      const s = socket.getState(id);
      if (s) out[id] = s;
    }
    return out;
  };
  const idsOf = (url: URL): string[] =>
    str(url.searchParams.get('ids'))
      .split(',')
      .map((x) => x.trim())
      .filter((x) => ENTITY_ID.test(x))
      .slice(0, 200);

  const catalog = async (): Promise<HaCatalog> => {
    if (catalogCache && Date.now() - catalogCache.at < 60_000 && catalogCache.value.entities.length) return catalogCache.value;
    await socket.ready();
    const soft = <T>(p: Promise<T>): Promise<T | undefined> => p.catch(() => undefined);
    const [entities, devices, areas, floors] = await Promise.all([
      soft(socket.command<unknown[]>({ type: 'config/entity_registry/list' })),
      soft(socket.command<unknown[]>({ type: 'config/device_registry/list' })),
      soft(socket.command<unknown[]>({ type: 'config/area_registry/list' })),
      soft(socket.command<unknown[]>({ type: 'config/floor_registry/list' }))
    ]);
    const value = buildCatalog(socket.allStates(), {
      entities: Array.isArray(entities) ? (entities as never) : [],
      devices: Array.isArray(devices) ? (devices as never) : [],
      areas: Array.isArray(areas) ? (areas as never) : [],
      floors: Array.isArray(floors) ? (floors as never) : []
    });
    catalogCache = { at: Date.now(), value };
    return value;
  };

  const services = async (): Promise<HaServiceInfo[]> => {
    if (servicesCache && Date.now() - servicesCache.at < 5 * 60_000) return servicesCache.value;
    const raw = await socket.command<unknown>({ type: 'get_services' });
    const list = normalizeServices(raw);
    // noms et descriptions en français quand HA les fournit
    try {
      const tr = await socket.command<{ resources?: Record<string, string> }>({
        type: 'frontend/get_translations',
        language: deps.ctx.i18n.language,
        category: 'services'
      });
      const r = tr?.resources ?? {};
      for (const s of list) {
        const k = `component.${s.domain}.services.${s.service}`;
        if (r[`${k}.name`]) s.name = r[`${k}.name`];
        if (r[`${k}.description`]) s.description = r[`${k}.description`];
        for (const f of s.fields) {
          if (r[`${k}.fields.${f.key}.name`]) f.name = r[`${k}.fields.${f.key}.name`];
          if (r[`${k}.fields.${f.key}.description`]) f.description = r[`${k}.fields.${f.key}.description`];
        }
      }
    } catch {
      /* anciennes versions de HA : noms anglais */
    }
    servicesCache = { at: Date.now(), value: list };
    return list;
  };

  const wait = (url: URL): Promise<unknown> => {
    socket.start();
    const since = Number(url.searchParams.get('since') ?? '-1');
    const ids = idsOf(url);
    const only = url.searchParams.get('only') === '1';
    const reply = () => ({ ...status(), states: pick(ids) });
    // since > version : l'app a redémarré, le compteur repart de zéro.
    const moved = (): boolean =>
      only && since >= 0 && since <= socket.version ? changes.changedSince(ids, since) : socket.version !== since;
    if (moved() && socket.state === 'connected') return Promise.resolve(reply());
    return new Promise((resolve) => {
      let done = false;
      const finish = (): void => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        waiters.delete(check);
        resolve(reply());
      };
      const check = (): void => {
        if (moved() || socket.state !== 'connected') finish();
      };
      const timer = setTimeout(finish, WAIT_MAX_MS);
      waiters.add(check);
    });
  };

  const icons = (url: URL): Record<string, string> => {
    const out: Record<string, string> = {};
    const lib = mdi as unknown as Record<string, string>;
    for (const name of str(url.searchParams.get('names')).split(',').slice(0, 100)) {
      const key = mdiExportName(name);
      if (key && typeof lib[key] === 'string') out[name] = lib[key];
    }
    return out;
  };

  /** Image brute de HA (chemin /api/… ou camera.x), avec le jeton de l'app. */
  const fetchHaImage = async (src: string, timeoutMs: number): Promise<Buffer | { error: string }> => {
    await socket.ready();
    const base = socket.base;
    const token = deps.token();
    if (!base || !token) return { error: 'non configuré' };
    let path: string;
    if (ENTITY_ID.test(src) && src.startsWith('camera.')) path = `/api/camera_proxy/${src}`;
    else if (src.startsWith('/api/') && !src.includes('..')) path = src;
    else return { error: 'image refusée' };
    const res = await fetch(base + path, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return { error: `HTTP ${res.status}` };
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > IMAGE_MAX_BYTES) return { error: 'image trop lourde' };
    return buf;
  };

  /** Image HA (chemin /api/… ou camera.x) → data URL réduite. */
  const image = async (url: URL): Promise<{ image: string } | { error: string }> => {
    // Une caméra qui passe par un flux vidéo (imprimante Bambu Lab, caméras RTSP)
    // met plusieurs secondes à donner sa première image : HA attend jusqu'à 10 s.
    const buf = await fetchHaImage(str(url.searchParams.get('src')), CAMERA_STILL_TIMEOUT_MS);
    if (!Buffer.isBuffer(buf)) return buf;
    const size = Math.max(32, Math.min(400, Number(url.searchParams.get('size')) || 144));
    let img = nativeImage.createFromBuffer(buf);
    if (img.isEmpty()) return { error: 'image illisible' };
    // recadrage carré centré, puis réduction
    const { width, height } = img.getSize();
    const side = Math.min(width, height);
    img = img.crop({ x: Math.floor((width - side) / 2), y: Math.floor((height - side) / 2), width: side, height: side }).resize({ width: size, height: size, quality: 'good' });
    return { image: `data:image/jpeg;base64,${img.toJPEG(82).toString('base64')}` };
  };

  /* ───────── grand sélecteur d'entités (fenêtre MultiOutils) ───────── */

  let pickerWin: BrowserWindow | null = null;
  let pickerJob: { current: string; domains: string[]; title: string; resolve: (id: string | null) => void } | null = null;

  const finishPick = (id: string | null): void => {
    const job = pickerJob;
    pickerJob = null;
    job?.resolve(id);
    if (pickerWin && !pickerWin.isDestroyed()) pickerWin.close();
  };

  const openPicker = (body: unknown): Promise<{ id: string | null }> => {
    const b = obj(body) ?? {};
    const domains = Array.isArray(b.domains) ? b.domains.map(String).filter((d) => /^[a-z0-9_]+$/.test(d)).slice(0, 20) : [];
    // un seul sélecteur à la fois : l'ancien demandeur reçoit « rien »
    pickerJob?.resolve(null);
    return new Promise((resolve) => {
      pickerJob = { current: str(b.current), domains, title: str(b.title).slice(0, 80), resolve: (id) => resolve({ id }) };
      if (pickerWin && !pickerWin.isDestroyed()) {
        pickerWin.webContents.send('ha-picker:refresh');
      } else {
        const area = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
        const width = Math.min(1100, area.width - 80);
        const height = Math.min(760, area.height - 80);
        pickerWin = new BrowserWindow({
          width,
          height,
          x: Math.round(area.x + (area.width - width) / 2),
          y: Math.round(area.y + (area.height - height) / 2),
          minWidth: 560,
          minHeight: 420,
          title: 'Choisir une entité',
          backgroundColor: '#0b0f17',
          autoHideMenuBar: true,
          show: false,
          webPreferences: { preload: preloadPath(), contextIsolation: true, nodeIntegration: false }
        });
        pickerWin.setAlwaysOnTop(true, 'floating');
        loadRenderer(pickerWin, 'ha-picker');
        pickerWin.once('ready-to-show', () => {
          pickerWin?.show();
          pickerWin?.focus();
        });
        pickerWin.on('closed', () => {
          pickerWin = null;
          if (pickerJob) finishPick(null);
        });
      }
      if (pickerWin) {
        pickerWin.show();
        pickerWin.focus();
      }
    });
  };

  ipcMain.removeHandler('ha-picker:data');
  ipcMain.handle('ha-picker:data', async () => {
    const cat = await catalog();
    const lib = mdi as unknown as Record<string, string>;
    const paths: Record<string, string> = {};
    const entities = cat.entities.map((e) => {
      const icon = defaultIcon(socket.getState(e.id), e.id);
      const key = mdiExportName(icon);
      if (key && lib[key]) paths[icon] = lib[key];
      return { ...e, icon };
    });
    return {
      entities,
      areas: cat.areas,
      floors: cat.floors,
      icons: paths,
      current: pickerJob?.current ?? '',
      domains: pickerJob?.domains ?? [],
      title: pickerJob?.title ?? ''
    };
  });
  ipcMain.removeAllListeners('ha-picker:choose');
  ipcMain.on('ha-picker:choose', (_e, id: unknown) => finishPick(typeof id === 'string' && ENTITY_ID.test(id) ? id : null));

  /*
   * Caméra en grand, dans cet ordre :
   *  1. WebRTC, comme l'interface de HA (go2rtc) : vidéo en direct, sans retard ;
   *  2. le flux HLS de HA, lu par hls.js (quelques secondes de retard) ;
   *  3. des images fixes (/api/camera_proxy, la même que la touche), une par seconde.
   * Le titre de la fenêtre dit lequel est utilisé. On n'utilise jamais
   * /api/camera_proxy_stream (MJPEG) : pour les caméras qui passent par un flux
   * (imprimantes Bambu Lab, RTSP), HA y sert l'image de secours de l'intégration
   * (fond noir, « ! » rouge).
   */
  let cameraId = '';
  let cameraLoop = 0;
  let cameraSessionReady = false;

  const cameraSession = (): Electron.Session => {
    const ses = session.fromPartition(CAMERA_PARTITION);
    if (!cameraSessionReady) {
      cameraSessionReady = true;
      // La page est une adresse data: (origine « null ») : HA ne répond pas aux
      // demandes d'une autre origine. Cette session ne sert qu'à cette fenêtre,
      // et seules les adresses du flux HLS de HA reçoivent l'autorisation.
      ses.webRequest.onHeadersReceived((details, done) => {
        const base = socket.base;
        if (!base || !details.url.startsWith(`${base}/api/hls/`)) return done({});
        const headers = { ...details.responseHeaders };
        for (const k of Object.keys(headers)) if (k.toLowerCase() === 'access-control-allow-origin') delete headers[k];
        headers['Access-Control-Allow-Origin'] = ['*'];
        done({ responseHeaders: headers });
      });
      ses.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
    }
    return ses;
  };

  const inPage = <T,>(win: BrowserWindow, run: number, code: string): Promise<T | undefined> => {
    if (run !== cameraLoop || win.isDestroyed()) return Promise.resolve(undefined);
    return win.webContents.executeJavaScript(code).catch(() => undefined) as Promise<T | undefined>;
  };

  const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

  /** Images fixes en boucle (secours). */
  const runStills = async (win: BrowserWindow, id: string, run: number): Promise<void> => {
    let failures = 0;
    while (run === cameraLoop && !win.isDestroyed()) {
      const started = Date.now();
      try {
        const buf = await fetchHaImage(id, CAMERA_STILL_TIMEOUT_MS);
        if (!Buffer.isBuffer(buf)) throw new Error(buf.error);
        const mime = buf[0] === 0x89 ? 'image/png' : 'image/jpeg';
        failures = 0;
        void inPage(win, run, `window.montrer(${JSON.stringify(`data:${mime};base64,${buf.toString('base64')}`)}, '')`);
      } catch {
        failures++;
        if (failures >= 2) void inPage(win, run, `window.montrer('', ${JSON.stringify('La caméra ne répond pas. Nouvel essai…')})`);
      }
      const wait = (win.isDestroyed() || win.isMinimized() ? 3000 : CAMERA_FRAME_MS) - (Date.now() - started);
      await sleep(Math.max(150, wait));
    }
  };

  /** Adresse complète du flux HLS de la caméra, ou null si HA n'en donne pas. */
  const hlsUrl = async (id: string): Promise<string | null> => {
    try {
      const r = await socket.command<{ url?: string }>({ type: 'camera/stream', entity_id: id, format: 'hls' });
      const url = str(r?.url);
      if (!url.startsWith('/api/hls/') || !socket.base) return null;
      return socket.base + url;
    } catch {
      return null;
    }
  };

  /** Négociation WebRTC avec HA (camera/webrtc/offer) ; vrai si la vidéo joue. */
  const startWebRtc = async (win: BrowserWindow, id: string, run: number): Promise<string> => {
    let config: unknown = {};
    try {
      const r = await socket.command<{ configuration?: unknown }>({ type: 'camera/webrtc/get_client_config', entity_id: id });
      config = r?.configuration ?? {};
    } catch {
      return 'non proposée par HA'; // pas de WebRTC pour cette caméra (ou HA trop ancien)
    }
    const offer = await inPage<string>(win, run, `window.webrtcOffre(${JSON.stringify(config)})`);
    if (typeof offer !== 'string' || !offer) return 'offre impossible';
    let sessionId = '';
    const early: unknown[] = [];
    let failed = '';
    const sendCandidate = (c: unknown): void => {
      void socket.command({ type: 'camera/webrtc/candidate', entity_id: id, session_id: sessionId, candidate: c }).catch(() => undefined);
    };
    let stop: (() => void) | null = null;
    try {
      stop = await socket.subscribe(
        { type: 'camera/webrtc/offer', entity_id: id, offer },
        (ev) => {
          const e = obj(ev) ?? {};
          if (e.type === 'session') {
            sessionId = str(e.session_id);
            for (const c of early.splice(0)) sendCandidate(c);
          } else if (e.type === 'answer') void inPage(win, run, `window.webrtcReponse(${JSON.stringify(str(e.answer))})`);
          else if (e.type === 'candidate') void inPage(win, run, `window.webrtcCandidat(${JSON.stringify(e.candidate ?? null)})`);
          else if (e.type === 'error') failed = `refusée par HA (${str(e.message) || str(e.code) || 'erreur'})`;
        },
        (err) => (failed = `refusée par HA (${err.message})`)
      );
    } catch {
      return 'HA non connecté';
    }
    // candidats de la fenêtre → HA, jusqu'à ce que la vidéo joue ou échoue
    const deadline = Date.now() + WEBRTC_START_TIMEOUT_MS;
    let playing = false;
    while (run === cameraLoop && !win.isDestroyed() && !failed && Date.now() < deadline) {
      const st = await inPage<{ c: unknown[]; etat: string }>(win, run, 'window.webrtcEtat()');
      for (const c of st?.c ?? []) {
        if (sessionId) sendCandidate(c);
        else early.push(c);
      }
      if (st?.etat === 'joue') {
        playing = true;
        break;
      }
      if (st?.etat === 'panne') {
        failed = 'connexion impossible';
        break;
      }
      await sleep(250);
    }
    if (playing) {
      while (run === cameraLoop && !win.isDestroyed()) {
        await sleep(1000);
        const st = await inPage<{ c: unknown[]; etat: string }>(win, run, 'window.webrtcEtat()');
        for (const c of st?.c ?? []) if (sessionId) sendCandidate(c);
        if (st?.etat === 'panne') break;
      }
    }
    stop?.();
    await inPage(win, run, 'window.arreterFlux()');
    return playing ? '' : failed || 'pas de vidéo à temps';
  };

  /** Flux HLS de HA lu par hls.js ; rend quand le flux s'arrête (ou n'a pas démarré). */
  const startHls = async (win: BrowserWindow, id: string, run: number): Promise<string> => {
    const url = await hlsUrl(id);
    if (!url) return 'non proposée par HA';
    await inPage(win, run, hlsSource);
    const started = await inPage<string>(win, run, `window.lancerFlux(${JSON.stringify(url)})`);
    if (started !== 'ok') {
      const why = await inPage<string>(win, run, 'window.raisonPanne || ""');
      await inPage(win, run, 'window.arreterFlux()');
      return why || (started === 'lent' ? 'pas de vidéo à temps' : 'lecture impossible');
    }
    while (run === cameraLoop && !win.isDestroyed()) {
      await sleep(3000);
      if (await inPage<boolean>(win, run, 'window.fluxEnPanne === true')) break;
    }
    await inPage(win, run, 'window.arreterFlux()');
    return '';
  };

  const runCamera = async (win: BrowserWindow, id: string, run: number, name: string): Promise<void> => {
    const title = (mode: string): Promise<unknown> => inPage(win, run, `document.title = ${JSON.stringify(`${name} · ${mode}`)}`);
    const alive = (): boolean => run === cameraLoop && !win.isDestroyed();
    let whyDirect = '';
    let whyHls = '';
    // Une vidéo qui a joué puis s'est coupée est relancée (3 fois au plus).
    for (let attempt = 0; attempt < 3 && alive(); attempt++) {
      await title('vidéo directe');
      whyDirect = await startWebRtc(win, id, run);
      if (!whyDirect) continue;
      if (!alive()) return;
      await title('vidéo');
      whyHls = await startHls(win, id, run);
      if (!whyHls) continue;
      break;
    }
    if (!alive()) return;
    whyDirect ||= 'coupée';
    whyHls ||= 'coupée';
    // Le titre garde la raison : utile pour comprendre une caméra qui reste en images.
    await title(`images (vidéo directe : ${whyDirect} ; vidéo : ${whyHls})`);
    await runStills(win, id, run);
  };

  const cameraPage = (name: string, origin: string): string =>
    `<!doctype html><meta charset="utf-8">` +
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; media-src blob: mediastream:; connect-src ${origin}; style-src 'unsafe-inline'; script-src 'unsafe-inline'">` +
    `<title>${name.replace(/[<&"]/g, '')}</title>` +
    `<style>html,body{margin:0;height:100%;background:#000;display:grid;place-items:center;font:15px system-ui,sans-serif;color:#bbb;overflow:hidden}` +
    `img,video{max-width:100%;max-height:100%;grid-area:1/1}[hidden]{display:none!important}p{grid-area:1/1}</style>` +
    `<video id="f" muted autoplay playsinline hidden></video><img id="v" alt="" hidden><p id="m">Chargement de la caméra…</p>` +
    `<script>(function(){` +
    `var f=document.getElementById('f'),v=document.getElementById('v'),p=document.getElementById('m'),hls=null,pc=null,cands=[],etat='';` +
    `function joue(){f.hidden=false;v.hidden=true;p.hidden=true;}` +
    `window.montrer=function(img,msg){f.hidden=true;if(img){v.src=img;v.hidden=false;}if(msg&&!img){p.textContent=msg;}p.hidden=!!img||(!msg&&!v.hidden);};` +
    `window.arreterFlux=function(){if(hls){hls.destroy();hls=null;}if(pc){pc.close();pc=null;}f.srcObject=null;f.removeAttribute('src');f.hidden=true;};` +
    // WebRTC
    `window.webrtcOffre=function(cfg){etat='';cands=[];pc=new RTCPeerConnection(cfg||{});` +
    `pc.addTransceiver('video',{direction:'recvonly'});pc.addTransceiver('audio',{direction:'recvonly'});` +
    `pc.onicecandidate=function(e){if(e.candidate)cands.push({candidate:e.candidate.candidate,sdpMid:e.candidate.sdpMid,sdpMLineIndex:e.candidate.sdpMLineIndex});};` +
    `pc.ontrack=function(e){if(e.track.kind!=='video')return;f.srcObject=e.streams&&e.streams[0]?e.streams[0]:new MediaStream([e.track]);f.play().catch(function(){});};` +
    `pc.onconnectionstatechange=function(){if(pc&&(pc.connectionState==='failed'||pc.connectionState==='closed'))etat='panne';};` +
    `f.onplaying=function(){if(pc){etat='joue';joue();}};` +
    `return pc.createOffer().then(function(o){return pc.setLocalDescription(o);}).then(function(){return pc.localDescription.sdp;}).catch(function(){etat='panne';return '';});};` +
    `window.webrtcReponse=function(sdp){if(pc)pc.setRemoteDescription({type:'answer',sdp:sdp}).catch(function(){etat='panne';});};` +
    `window.webrtcCandidat=function(c){if(pc&&c)pc.addIceCandidate(typeof c==='string'?{candidate:c,sdpMLineIndex:0}:c).catch(function(){});};` +
    `window.webrtcEtat=function(){var c=cands;cands=[];return {c:c,etat:etat};};` +
    // HLS
    `window.lancerFlux=function(url){window.fluxEnPanne=false;window.raisonPanne='';return new Promise(function(done){` +
    `if(!window.Hls||!Hls.isSupported()){done('non');return;}` +
    `var fini=false;function fin(r){if(!fini){fini=true;clearTimeout(t);done(r);}}` +
    `var t=setTimeout(function(){window.fluxEnPanne=true;fin('lent');},${HLS_START_TIMEOUT_MS});` +
    `hls=new Hls({enableWorker:false,lowLatencyMode:true,liveSyncDurationCount:2,manifestLoadingMaxRetry:6,manifestLoadingRetryDelay:1000});` +
    `hls.on(Hls.Events.ERROR,function(_e,d){if(!d.fatal)return;` +
    `if(d.type===Hls.ErrorTypes.MEDIA_ERROR&&!hls.__repare){hls.__repare=true;hls.recoverMediaError();return;}` +
    `window.raisonPanne=/codec|incompatible/i.test(d.details)?'format vidéo non lu ('+d.details+')':(d.response&&d.response.code?'refusée ('+d.response.code+')':d.details);window.fluxEnPanne=true;fin('erreur');});` +
    `f.onplaying=function(){joue();fin('ok');};` +
    `hls.loadSource(url);hls.attachMedia(f);` +
    `hls.on(Hls.Events.MANIFEST_PARSED,function(){f.play().catch(function(){});});` +
    `});};})();</script>`;

  const openCamera = async (body: unknown): Promise<unknown> => {
    const id = str(obj(body)?.id);
    if (!ENTITY_ID.test(id) || !id.startsWith('camera.')) throw new Error('caméra inconnue');
    await socket.ready();
    const st = socket.getState(id);
    if (!socket.base || !deps.token() || !st) throw new Error('caméra indisponible');
    const name = str(st.attributes?.friendly_name) || id;
    if (cameraWin && !cameraWin.isDestroyed() && cameraId === id) {
      cameraWin.show();
      cameraWin.focus();
      return { ok: true };
    }
    if (!cameraWin || cameraWin.isDestroyed()) {
      const win = new BrowserWindow({
        width: 960,
        height: 560,
        backgroundColor: '#000000',
        autoHideMenuBar: true,
        webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, session: cameraSession() }
      });
      win.on('closed', () => {
        if (cameraWin === win) {
          cameraWin = null;
          cameraId = '';
          cameraLoop++;
        }
      });
      win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
      win.webContents.on('will-navigate', (e) => e.preventDefault());
      cameraWin = win;
    }
    const win = cameraWin;
    const run = ++cameraLoop;
    cameraId = id;
    await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(cameraPage(name, new URL(socket.base).origin))}`);
    win.show();
    win.focus();
    void runCamera(win, id, run, name);
    return { ok: true };
  };

  const call = async (body: unknown): Promise<unknown> => {
    const b = obj(body) ?? {};
    const domain = str(b.domain);
    const service = str(b.service);
    if (!/^[a-z0-9_]+$/.test(domain) || !/^[a-z0-9_]+$/.test(service)) throw new Error('service invalide');
    const what = `${domain}.${service}${obj(b.target)?.entity_id ? ` → ${String(obj(b.target)?.entity_id)}` : ''}`;
    try {
      await socket.callService(domain, service, obj(b.data), obj(b.target));
      remember(what, true);
      return { ok: true };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      remember(what, false, msg);
      throw e;
    }
  };

  const { ctx } = deps;
  const closeKeyEditor = setupHaKeyEditor(ctx);
  const route = ctx.registerLocalRoute;
  route('GET', /^\/ha\/status$/, () => {
    if (configured()) socket.start();
    return status();
  });
  route('GET', /^\/ha\/catalog$/, () => catalog());
  route('GET', /^\/ha\/services$/, () => services());
  route('GET', /^\/ha\/states$/, async (url) => {
    await socket.ready().catch(() => undefined);
    return { ...status(), states: pick(idsOf(url)) };
  });
  route('GET', /^\/ha\/wait$/, (url) => wait(url));
  route('GET', /^\/ha\/icons$/, (url) => icons(url));
  route('GET', /^\/ha\/image$/, (url) => image(url));
  route('POST', /^\/ha\/call$/, (_u, body) => call(body));
  route('POST', /^\/ha\/event$/, async (_u, body) => {
    const b = obj(body) ?? {};
    const type = str(b.type);
    if (!/^[A-Za-z0-9_.-]{1,100}$/.test(type)) throw new Error('événement invalide');
    try {
      await socket.fireEvent(type, obj(b.data));
      remember(`événement ${type}`, true);
    } catch (e) {
      remember(`événement ${type}`, false, e instanceof Error ? e.message : String(e));
      throw e;
    }
    return { ok: true };
  });
  route('POST', /^\/ha\/template$/, async (_u, body) => {
    const template = str(obj(body)?.template).slice(0, 4000);
    if (!template.trim()) return { result: '' };
    return { result: await socket.renderTemplate(template) };
  });
  route('POST', /^\/ha\/camera\/open$/, (_u, body) => openCamera(body));
  route('POST', /^\/ha\/pick$/, (_u, body) => openPicker(body));

  return {
    restart() {
      catalogCache = null;
      servicesCache = null;
      const was = socket.state !== 'off';
      socket.stop();
      if (was && configured()) socket.start();
    },
    nudge: () => socket.nudge(),
    live(start) {
      if (start && configured()) socket.start();
      return socket.state === 'connected' ? socket.allStates() : null;
    },
    log: () => calls,
    dispose() {
      closeKeyEditor();
      socket.stop();
      for (const w of [...waiters]) w();
      cameraLoop++;
      if (cameraWin && !cameraWin.isDestroyed()) cameraWin.destroy();
      finishPick(null);
    }
  };
}
