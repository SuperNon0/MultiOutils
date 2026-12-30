/**
 * Pose d'une fenêtre DERRIÈRE les icônes du bureau (FFI koffi, comme le
 * module Bureau). Deux dispositions existent selon la version de Windows :
 *
 * - Classique (Windows 10, Windows 11 avant 24H2) : on demande à l'Explorateur
 *   (message 0x052C à Progman) de séparer le fond des icônes. Il crée un
 *   WorkerW de premier niveau juste derrière celui des icônes : notre fenêtre
 *   devient son enfant.
 * - « Bureau surélevé » (Windows 11 24H2 et après, Progman en
 *   WS_EX_NOREDIRECTIONBITMAP) : le fond est un WorkerW ENFANT de Progman.
 *   Microsoft demande alors une fenêtre enfant de Progman, en WS_EX_LAYERED
 *   opaque, rangée sous SHELLDLL_DefView (les icônes) et au-dessus du WorkerW.
 *
 * Tout est vérifié après coup : si la fenêtre n'est pas à sa place, on le dit
 * et on ne l'affiche pas (jamais une fenêtre plein écran devant tout).
 */

type Hwnd = bigint;

interface Api {
  FindWindowW(cls: string | null, title: string | null): Hwnd;
  FindWindowExW(parent: Hwnd, after: Hwnd, cls: string | null, title: string | null): Hwnd;
  SendMessageTimeoutW(h: Hwnd, msg: number, w: number, l: number, flags: number, timeout: number, out: number[]): Hwnd;
  EnumWindows(cb: unknown, l: number): boolean;
  GetParent(h: Hwnd): Hwnd;
  SetParent(h: Hwnd, parent: Hwnd): Hwnd;
  IsWindow(h: Hwnd): boolean;
  IsWindowVisible(h: Hwnd): boolean;
  IsIconic(h: Hwnd): boolean;
  GetWindowLongPtrW(h: Hwnd, index: number): Hwnd;
  SetWindowLongPtrW(h: Hwnd, index: number, value: Hwnd): Hwnd;
  SetLayeredWindowAttributes(h: Hwnd, key: number, alpha: number, flags: number): boolean;
  SetWindowPos(h: Hwnd, after: Hwnd, x: number, y: number, cx: number, cy: number, flags: number): boolean;
  GetWindowRect(h: Hwnd, r: { left: number; top: number; right: number; bottom: number }): boolean;
  GetClassNameW(h: Hwnd, buf: Buffer, max: number): number;
  GetWindowThreadProcessId(h: Hwnd, pid: number[]): number;
  SystemParametersInfoW(action: number, param: number, buf: Buffer | null, winIni: number): boolean;
}

const GWL_STYLE = -16;
const GWL_EXSTYLE = -20;
const WS_CHILD = 0x40000000n;
const WS_POPUP = 0x80000000n;
const WS_CAPTION = 0x00c00000n;
const WS_THICKFRAME = 0x00040000n;
const WS_EX_LAYERED = 0x00080000n;
const WS_EX_TOOLWINDOW = 0x00000080n;
const WS_EX_NOREDIRECTIONBITMAP = 0x00200000n;
const WS_EX_TRANSPARENT = 0x00000020n;
const WS_EX_NOACTIVATE = 0x08000000n;
const LWA_ALPHA = 0x2;
const SWP_NOSIZE = 0x0001;
const SWP_NOMOVE = 0x0002;
const SWP_NOZORDER = 0x0004;
const SWP_NOACTIVATE = 0x0010;
const SWP_FRAMECHANGED = 0x0020;
const SWP_SHOWWINDOW = 0x0040;
const HWND_BOTTOM = 1n;
const SMTO_NORMAL = 0;
const SPI_GETDESKWALLPAPER = 0x0073;
const SPI_SETDESKWALLPAPER = 0x0014;
const SPIF_UPDATEINIFILE = 0x01;
const DWMWA_CLOAKED = 14;

let api: Api | null = null;
let koffiRef: {
  register(fn: (...a: unknown[]) => unknown, type: unknown): unknown;
  unregister(cb: unknown): void;
  pointer(t: unknown): unknown;
} | null = null;
let enumProto: unknown = null;
let dwmCloaked: ((h: Hwnd, attr: number, value: number[], size: number) => number) | null = null;
let initPromise: Promise<void> | null = null;
let initError: string | null = null;

async function init(): Promise<void> {
  if (process.platform !== 'win32') {
    initError = 'platform';
    return;
  }
  try {
    const mod = (await import('koffi')) as unknown as { default?: unknown };
    const koffi = (mod.default ?? mod) as {
      load(name: string): { func(sig: string): (...a: unknown[]) => unknown };
      register(fn: (...a: unknown[]) => unknown, type: unknown): unknown;
      unregister(cb: unknown): void;
      pointer(t: unknown): unknown;
      proto(sig: string): unknown;
      struct(name: string, def: Record<string, unknown>): unknown;
    };
    const u = koffi.load('user32.dll');
    enumProto = koffi.proto('bool __stdcall MoFondEnumProc(intptr hwnd, intptr lParam)');
    koffi.struct('MO_FOND_RECT', { left: 'long', top: 'long', right: 'long', bottom: 'long' });
    const f = <T>(sig: string): T => u.func(sig) as T;
    api = {
      FindWindowW: f('intptr __stdcall FindWindowW(str16 cls, str16 title)'),
      FindWindowExW: f('intptr __stdcall FindWindowExW(intptr parent, intptr after, str16 cls, str16 title)'),
      SendMessageTimeoutW: f(
        'intptr __stdcall SendMessageTimeoutW(intptr h, uint32 msg, uintptr w, intptr l, uint32 flags, uint32 timeout, _Out_ uintptr *res)'
      ),
      EnumWindows: f('bool __stdcall EnumWindows(MoFondEnumProc *cb, intptr l)'),
      GetParent: f('intptr __stdcall GetParent(intptr h)'),
      SetParent: f('intptr __stdcall SetParent(intptr h, intptr parent)'),
      IsWindow: f('bool __stdcall IsWindow(intptr h)'),
      IsWindowVisible: f('bool __stdcall IsWindowVisible(intptr h)'),
      IsIconic: f('bool __stdcall IsIconic(intptr h)'),
      GetWindowLongPtrW: f('intptr __stdcall GetWindowLongPtrW(intptr h, int index)'),
      SetWindowLongPtrW: f('intptr __stdcall SetWindowLongPtrW(intptr h, int index, intptr value)'),
      SetLayeredWindowAttributes: f('bool __stdcall SetLayeredWindowAttributes(intptr h, uint32 key, uint8 alpha, uint32 flags)'),
      SetWindowPos: f('bool __stdcall SetWindowPos(intptr h, intptr after, int x, int y, int cx, int cy, uint32 flags)'),
      GetWindowRect: f('bool __stdcall GetWindowRect(intptr h, _Out_ MO_FOND_RECT *r)'),
      GetClassNameW: f('int __stdcall GetClassNameW(intptr h, void *buf, int max)'),
      GetWindowThreadProcessId: f('uint32 __stdcall GetWindowThreadProcessId(intptr h, _Out_ uint32 *pid)'),
      SystemParametersInfoW: f('bool __stdcall SystemParametersInfoW(uint32 action, uint32 param, void *buf, uint32 winIni)')
    };
    try {
      const dwm = koffi.load('dwmapi.dll');
      dwmCloaked = dwm.func(
        'int32 __stdcall DwmGetWindowAttribute(intptr hwnd, uint32 attr, _Out_ uint32 *value, uint32 size)'
      ) as typeof dwmCloaked;
    } catch {
      dwmCloaked = null;
    }
    koffiRef = koffi;
  } catch (err) {
    initError = err instanceof Error ? err.message : String(err);
    api = null;
  }
}

export async function ensureFondWin32(): Promise<boolean> {
  if (!initPromise) initPromise = init();
  await initPromise;
  return api !== null;
}

export function fondWin32Error(): string | null {
  return initError;
}

export function hwndOf(handle: Buffer): Hwnd {
  return handle.length >= 8 ? handle.readBigUInt64LE(0) : BigInt(handle.readUInt32LE(0));
}

const big = (v: unknown): Hwnd => (typeof v === 'bigint' ? v : BigInt(Number(v) || 0));

function classOf(h: Hwnd): string {
  if (!api || !h) return '';
  const buf = Buffer.alloc(512);
  const n = api.GetClassNameW(h, buf, 256);
  return n > 0 ? buf.toString('utf16le', 0, n * 2) : '';
}

function enumTop(visit: (h: Hwnd) => boolean): void {
  if (!api || !koffiRef) return;
  const cb = koffiRef.register((h: unknown) => visit(big(h)), koffiRef.pointer(enumProto));
  try {
    api.EnumWindows(cb, 0);
  } finally {
    koffiRef.unregister(cb);
  }
}

interface Couche {
  progman: Hwnd;
  /** Parent de nos fenêtres. */
  parent: Hwnd;
  /** Bureau surélevé (24H2+) : enfant de Progman rangé sous les icônes. */
  sureleve: boolean;
  defView: Hwnd;
  workerW: Hwnd;
}

let couche: Couche | null = null;

/** Prépare (ou retrouve) la couche du fond, derrière les icônes. */
function preparerCouche(): Couche | null {
  if (!api) return null;
  const progman = big(api.FindWindowW('Progman', null));
  if (!progman) return null;
  const ex = big(api.GetWindowLongPtrW(progman, GWL_EXSTYLE));
  const sureleve = (ex & WS_EX_NOREDIRECTIONBITMAP) !== 0n;
  // Demande à l'Explorateur de séparer le fond des icônes (sans effet s'il l'a déjà fait).
  api.SendMessageTimeoutW(progman, 0x052c, 0xd, 0x1, SMTO_NORMAL, 1000, [0]);

  let defView = big(api.FindWindowExW(progman, 0n, 'SHELLDLL_DefView', null));
  let workerW = 0n;
  if (sureleve) {
    workerW = big(api.FindWindowExW(progman, 0n, 'WorkerW', null));
    if (!defView) return null;
    return { progman, parent: progman, sureleve, defView, workerW };
  }
  // Classique : le WorkerW qui suit celui qui porte les icônes.
  enumTop((h) => {
    const dv = big(api!.FindWindowExW(h, 0n, 'SHELLDLL_DefView', null));
    if (dv) {
      defView = dv;
      workerW = big(api!.FindWindowExW(0n, h, 'WorkerW', null));
      return false;
    }
    return true;
  });
  if (!workerW) return null;
  return { progman, parent: workerW, sureleve, defView, workerW };
}

/** Rectangle (pixels réels) d'une fenêtre. */
function rectOf(h: Hwnd): { x: number; y: number; width: number; height: number } | null {
  if (!api) return null;
  const r = { left: 0, top: 0, right: 0, bottom: 0 };
  if (!api.GetWindowRect(h, r)) return null;
  return { x: r.left, y: r.top, width: r.right - r.left, height: r.bottom - r.top };
}

/**
 * Pose la fenêtre derrière les icônes, sur `ecran` (pixels réels de l'écran
 * virtuel). Renvoie la cause d'un échec, ou null si tout est en place.
 */
export type ErreurPose = 'absent' | 'bureau' | 'refus' | 'place';
export function poserDerriereIcones(hwnd: Hwnd, ecran: { x: number; y: number; width: number; height: number }): ErreurPose | null {
  if (!api) return 'absent';
  couche = preparerCouche();
  if (!couche) return 'bureau';
  const c = couche;
  // 1. Fenêtre enfant, sans cadre (SetParent garde mal une fenêtre « popup »).
  const style = big(api.GetWindowLongPtrW(hwnd, GWL_STYLE));
  api.SetWindowLongPtrW(hwnd, GWL_STYLE, (style & ~(WS_POPUP | WS_CAPTION | WS_THICKFRAME)) | WS_CHILD);
  // 2. Bureau surélevé : WS_EX_LAYERED opaque AVANT SetParent (demande de Microsoft).
  if (c.sureleve) {
    const ex = big(api.GetWindowLongPtrW(hwnd, GWL_EXSTYLE));
    api.SetWindowLongPtrW(hwnd, GWL_EXSTYLE, ex | WS_EX_LAYERED);
    api.SetLayeredWindowAttributes(hwnd, 0, 255, LWA_ALPHA);
  }
  // 3. Rattachement.
  api.SetParent(hwnd, c.parent);
  if (big(api.GetParent(hwnd)) !== c.parent) return 'refus';
  // 4. Place : coordonnées relatives au parent (son coin = coin de l'écran virtuel).
  const p = rectOf(c.parent) ?? { x: 0, y: 0, width: 0, height: 0 };
  const flags = SWP_NOACTIVATE | SWP_FRAMECHANGED | SWP_SHOWWINDOW;
  if (c.sureleve) {
    // Sous les icônes (SetWindowPos range la fenêtre SOUS « after »)…
    api.SetWindowPos(hwnd, c.defView, ecran.x - p.x, ecran.y - p.y, ecran.width, ecran.height, flags);
    // … et le WorkerW du fond de Windows tout en bas.
    if (c.workerW) api.SetWindowPos(c.workerW, HWND_BOTTOM, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
  } else {
    api.SetWindowPos(hwnd, 0n, ecran.x - p.x, ecran.y - p.y, ecran.width, ecran.height, flags | SWP_NOZORDER);
  }
  return enPlace(hwnd) ? null : 'place';
}

/** La fenêtre est-elle toujours derrière les icônes ? (l'Explorateur a pu redémarrer) */
export function enPlace(hwnd: Hwnd): boolean {
  if (!api || !couche) return false;
  if (!api.IsWindow(couche.parent) || big(api.GetParent(hwnd)) !== couche.parent) return false;
  if (couche.sureleve) {
    // Bureau surélevé : rien ne doit être passé entre nous et les icônes,
    // et le WorkerW du fond de Windows doit rester sous nous.
    if (!api.IsWindow(couche.defView)) return false;
  }
  return true;
}

/** Remet le WorkerW de Windows tout en bas s'il est remonté (bureau surélevé). */
export function garderOrdre(): void {
  if (!api || !couche || !couche.sureleve || !couche.workerW) return;
  if (!api.IsWindow(couche.workerW)) return;
  api.SetWindowPos(couche.workerW, HWND_BOTTOM, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
}

/**
 * Après avoir retiré nos fenêtres : Windows redessine son propre fond
 * (sinon la dernière image du fond animé peut rester affichée).
 */
export function redessinerFondWindows(toutRetire = true): void {
  if (!api) return;
  const sureleve = couche?.sureleve ?? false;
  // Un seul écran rendu à Windows : les autres fonds gardent leur couche.
  if (toutRetire) couche = null;
  if (sureleve) return; // le WorkerW de Windows dessine déjà le fond
  api.SystemParametersInfoW(SPI_SETDESKWALLPAPER, 0, null, SPIF_UPDATEINIFILE);
}

/** Chemin de l'image du fond de Windows (vide si couleur unie). */
export function cheminFondWindows(): string {
  if (!api) return '';
  const buf = Buffer.alloc(1040);
  if (!api.SystemParametersInfoW(SPI_GETDESKWALLPAPER, 520, buf, 0)) return '';
  const s = buf.toString('utf16le');
  const fin = s.indexOf('\u0000');
  return (fin >= 0 ? s.slice(0, fin) : s).trim();
}

function masquee(h: Hwnd): boolean {
  if (!dwmCloaked) return false;
  const v = [0];
  return dwmCloaked(h, DWMWA_CLOAKED, v, 4) === 0 && v[0] !== 0;
}

/**
 * Rectangles (pixels réels) des fenêtres des applications visibles : sert à
 * savoir quel écran est caché par une fenêtre agrandie ou un jeu.
 */
export function fenetresVisibles(): Array<{ x: number; y: number; width: number; height: number }> {
  if (!api) return [];
  const a = api;
  const out: Array<{ x: number; y: number; width: number; height: number }> = [];
  const ignorer = new Set(['Progman', 'WorkerW', 'Shell_TrayWnd', 'Shell_SecondaryTrayWnd', 'Windows.UI.Core.CoreWindow']);
  enumTop((h) => {
    if (!a.IsWindowVisible(h) || a.IsIconic(h) || masquee(h)) return true;
    const ex = big(a.GetWindowLongPtrW(h, GWL_EXSTYLE));
    // Fenêtres outils et calques transparents (incrustations de jeux, de
    // pilotes graphiques…) : ils couvrent l'écran sans le cacher.
    if (ex & (WS_EX_TOOLWINDOW | WS_EX_TRANSPARENT | WS_EX_NOACTIVATE)) return true;
    const pid = [0];
    a.GetWindowThreadProcessId(h, pid);
    if (pid[0] === process.pid) return true;
    if (ignorer.has(classOf(h))) return true;
    const r = rectOf(h);
    if (r && r.width > 0 && r.height > 0) out.push(r);
    return true;
  });
  return out;
}
