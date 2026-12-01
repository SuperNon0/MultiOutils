import { createHash } from 'node:crypto';
import { win32 } from 'node:path';
import type { TypeObject } from 'koffi';
import { audioVolume, type AudioDevice } from '@multioutils/shared';

type Koffi = Pick<typeof import('koffi'), 'load' | 'call' | 'decode' | 'out' | 'proto' | 'sizeof'>;
type Ptr = bigint;
type Mutation = { volume: number } | { muted: boolean };

export interface NativeTrack {
  id: string;
  name: string;
  executable?: string;
  volume: number;
  muted: boolean;
  peak: number;
  output: string;
}

export interface NativeAudioState {
  inputs: AudioDevice[];
  outputs: AudioDevice[];
  defaultInput: string | null;
  defaultOutput: string | null;
  tracks: NativeTrack[];
}

/** Les GUID Windows stockent les trois premiers champs en little-endian. */
export function guid(value: string): Buffer {
  const bytes = Buffer.from(value.replaceAll('-', ''), 'hex');
  bytes.subarray(0, 4).reverse();
  bytes.subarray(4, 6).reverse();
  bytes.subarray(6, 8).reverse();
  return bytes;
}

const CLSID_ENUMERATOR = guid('bcde0395-e52f-467c-8e3d-c4579291692e');
const IID_ENUMERATOR = guid('a95664d2-9614-4f35-a746-de8db63617e6');
const IID_ENDPOINT = guid('5cdf2c82-841e-4546-9722-0cf74078229a');
const IID_MANAGER = guid('77aa99a0-1bd6-484f-8bc7-2c654c9a9b6f');
const IID_SESSION = guid('bfb7ff88-7239-4fc9-8fa2-07c950be9c6d');
const IID_SIMPLE_VOLUME = guid('87ce5498-68d6-44e5-9215-6da47ef883d8');
const IID_PEAK_METER = guid('c02216f6-8c67-4b5b-9d00-d008e73e0064');
const FRIENDLY_NAME = Buffer.concat([guid('a45c254e-df1c-4efd-8020-67d146a850e0'), Buffer.from([14, 0, 0, 0])]);

const ENDPOINT = { activate: 3, openPropertyStore: 4, getId: 5 };
const ENDPOINT_VOLUME = { setVolume: 7, getVolume: 9, setMute: 14, getMute: 15 };
const SESSION_VOLUME = { setVolume: 3, getVolume: 4, setMute: 5, getMute: 6 };

function idFor(kind: string, key: string): string {
  return kind + ':' + createHash('sha256').update(key).digest('hex').slice(0, 32);
}

export function applicationId(executable: string): string {
  // Les installations Squirrel (dont Discord) changent de sous-dossier à chaque mise à jour.
  const key = win32.normalize(executable).toLowerCase().replace(/\\app-\d+(?:\.\d+)+\\/g, '\\');
  return idFor('app', key);
}

/** Accès direct aux interfaces publiques MMDevice et Core Audio de Windows. */
export class CoreAudio {
  private readonly signatures = new Map<string, TypeObject>();
  private readonly free: (ptr: Ptr) => void;
  private readonly clearVariant: (buffer: Buffer) => number;
  private readonly uninitialize: () => void;
  private readonly openProcess: (access: number, inherit: number, pid: number) => Ptr | null;
  private readonly queryProcess: (handle: Ptr, flags: number, buffer: Buffer, size: number[]) => number;
  private readonly closeHandle: (handle: Ptr) => number;
  private readonly enumerator: Ptr;
  private readonly ptrSize: number;
  private readonly deviceNames = new Map<string, string>();
  private readonly processImage = Buffer.alloc(32768 * 2);
  /** Chemin de l'exécutable par PID, gardé d'une lecture à l'autre tant que le PID est vu. */
  private paths = new Map<number, string | undefined>();

  private constructor(private readonly k: Koffi) {
    this.ptrSize = k.sizeof('void *');
    const ole = k.load('ole32.dll');
    const kernel = k.load('kernel32.dll');
    const init = ole.func('int32 __stdcall CoInitializeEx(void *, uint32)');
    const uninit = ole.func('void __stdcall CoUninitialize()');
    const create = ole.func('int32 __stdcall CoCreateInstance(const void *, void *, uint32, const void *, _Out_ void **)');
    this.free = ole.func('void __stdcall CoTaskMemFree(void *)');
    this.clearVariant = ole.func('int32 __stdcall PropVariantClear(void *)');
    this.openProcess = kernel.func('void * __stdcall OpenProcess(uint32, int32, uint32)');
    this.queryProcess = kernel.func('int32 __stdcall QueryFullProcessImageNameW(void *, uint32, void *, _Inout_ uint32 *)');
    this.closeHandle = kernel.func('int32 __stdcall CloseHandle(void *)');

    const result = init(null, 2);
    // Electron peut avoir déjà initialisé ce thread avec un autre modèle COM.
    if (result < 0 && result !== -2147417850) throw new Error('CoInitializeEx: ' + result);
    this.uninitialize = result < 0 ? () => undefined : uninit;
    const out: Array<Ptr | null> = [null];
    const hr = create(CLSID_ENUMERATOR, null, 1, IID_ENUMERATOR, out);
    if (hr < 0 || !out[0]) {
      this.uninitialize();
      throw new Error('CoCreateInstance(MMDeviceEnumerator): ' + hr);
    }
    this.enumerator = out[0];
  }

  static async open(): Promise<CoreAudio> {
    if (process.platform !== 'win32') throw new Error('Core Audio requires Windows');
    const module = await import('koffi');
    return new CoreAudio(module.default ?? module);
  }

  dispose(): void {
    this.release(this.enumerator);
    this.uninitialize();
  }

  private call(ref: Ptr, slot: number, result: string, args: string[], params: unknown[]): number {
    const key = [result, ...args].join(',');
    let signature = this.signatures.get(key);
    if (!signature) {
      signature = this.k.proto(
        '__stdcall',
        result,
        ['void *', ...args.map((arg) => arg.startsWith('>') ? this.k.out(arg.slice(1)) : arg)]
      );
      this.signatures.set(key, signature);
    }
    const table = this.k.decode(ref, 'void *') as Ptr;
    const method = this.k.decode(table, slot * this.ptrSize, 'void *') as Ptr;
    return this.k.call(method, signature, ref, ...params) as number;
  }

  private hr(ref: Ptr, slot: number, args: string[], params: unknown[]): number {
    return this.call(ref, slot, 'int32', args, params);
  }

  private read<T>(ref: Ptr, slot: number, type: string, args: string[] = [], params: unknown[] = []): T | null {
    const out: Array<T | null> = [null];
    return this.hr(ref, slot, [...args, '>' + type + '*'], [...params, out]) < 0 ? null : out[0];
  }

  private release(ref: Ptr): void {
    this.call(ref, 2, 'uint32', [], []);
  }

  private use<T>(ref: Ptr | null, run: (value: Ptr) => T): T | null {
    if (!ref) return null;
    try { return run(ref); } finally { this.release(ref); }
  }

  private query(ref: Ptr, iid: Buffer): Ptr | null {
    return this.read<Ptr>(ref, 0, 'void *', ['void *'], [iid]);
  }

  private activate(ref: Ptr, iid: Buffer): Ptr | null {
    return this.read<Ptr>(ref, ENDPOINT.activate, 'void *', ['void *', 'uint32', 'void *'], [iid, 23, null]);
  }

  private ownString(ref: Ptr, slot: number): string {
    const value = this.read<Ptr>(ref, slot, 'void *');
    if (!value) return '';
    try { return this.k.decode(value, 'char16_t', -1) as string; } finally { this.free(value); }
  }

  private withDevices(flow: number, run: (device: Ptr) => void): void {
    const collection = this.read<Ptr>(this.enumerator, 3, 'void *', ['int32', 'uint32'], [flow, 1]);
    this.use(collection, (devices) => {
      const count = this.read<number>(devices, 3, 'uint32') ?? 0;
      for (let i = 0; i < count; i++) {
        this.use(this.read<Ptr>(devices, 4, 'void *', ['uint32'], [i]), run);
      }
    });
  }

  private defaultDevice(flow: number): string | null {
    return this.use(this.read<Ptr>(this.enumerator, 4, 'void *', ['int32', 'int32'], [flow, 1]),
      (device) => this.ownString(device, ENDPOINT.getId) || null);
  }

  private endpointName(device: Ptr, id: string): string {
    const cached = this.deviceNames.get(id);
    if (cached) return cached;
    const store = this.read<Ptr>(device, ENDPOINT.openPropertyStore, 'void *', ['uint32'], [0]);
    const name = this.use(store, (props) => {
      const value = Buffer.alloc(this.ptrSize === 8 ? 24 : 16);
      try {
        const hr = this.hr(props, 5, ['void *', 'void *'], [FRIENDLY_NAME, value]);
        if (hr < 0 || value.readUInt16LE() !== 31) return null; // VT_LPWSTR
        return this.k.decode(value, 8, 'str16') as string | null;
      } finally { this.clearVariant(value); }
    });
    if (name) this.deviceNames.set(id, name);
    return name ?? id;
  }

  private processPath(pid: number): string | undefined {
    const handle = this.openProcess(0x1000, 0, pid);
    if (!handle) return undefined;
    try {
      const size = [this.processImage.length / 2];
      return this.queryProcess(handle, 0, this.processImage, size)
        ? this.processImage.toString('utf16le', 0, size[0] * 2) : undefined;
    } finally { this.closeHandle(handle); }
  }

  private withSessions(device: Ptr, run: (control: Ptr, source: Ptr) => void): void {
    this.use(this.activate(device, IID_MANAGER), (manager) =>
      this.use(this.read<Ptr>(manager, 5, 'void *'), (list) => {
        const count = this.read<number>(list, 3, 'int32') ?? 0;
        for (let i = 0; i < count; i++) {
          this.use(this.read<Ptr>(list, 4, 'void *', ['int32'], [i]), (control) => {
            if (this.read<number>(control, 3, 'int32') === 2) return; // expired
            this.use(this.query(control, IID_SESSION), (source) => run(control, source));
          });
        }
      }));
  }

  private identity(
    source: Ptr, paths: Map<number, string | undefined>, known = this.paths
  ): Pick<NativeTrack, 'id' | 'name' | 'executable'> {
    const pid = this.read<number>(source, 14, 'uint32') ?? 0;
    if (this.hr(source, 15, [], []) === 0) return { id: 'system', name: 'Windows' };
    if (!paths.has(pid)) paths.set(pid, known.has(pid) ? known.get(pid) : pid ? this.processPath(pid) : undefined);
    const executable = paths.get(pid);
    if (executable) {
      const name = win32.basename(executable, win32.extname(executable));
      return { id: applicationId(executable), name, executable };
    }
    const key = this.ownString(source, 12) || String(pid);
    // GetDisplayName peut renvoyer une référence de ressource @…
    const display = this.ownString(source, 4);
    return { id: idFor('session', key), name: display && !display.startsWith('@') ? display : 'PID ' + pid };
  }

  private levels(volume: Ptr, slots: typeof ENDPOINT_VOLUME): { volume: number; muted: boolean } {
    return {
      volume: audioVolume((this.read<number>(volume, slots.getVolume, 'float') ?? 0) * 100),
      muted: Boolean(this.read<number>(volume, slots.getMute, 'int32'))
    };
  }

  snapshot(): NativeAudioState {
    const inputs: AudioDevice[] = [];
    const outputs: AudioDevice[] = [];
    const tracks: NativeTrack[] = [];
    const paths = new Map<number, string | undefined>();
    for (const [flow, devices] of [[0, outputs], [1, inputs]] as const) {
      this.withDevices(flow, (device) => {
        const id = this.ownString(device, ENDPOINT.getId);
        if (!id) return;
        this.use(this.activate(device, IID_ENDPOINT), (volume) => {
          devices.push({ id, name: this.endpointName(device, id), ...this.levels(volume, ENDPOINT_VOLUME) });
        });
        if (flow !== 0) return;
        this.withSessions(device, (control, source) => {
          this.use(this.query(control, IID_SIMPLE_VOLUME), (volume) => {
            const peak = this.use(this.query(control, IID_PEAK_METER), (meter) =>
              this.read<number>(meter, 3, 'float')) ?? 0;
            tracks.push({
              ...this.identity(source, paths),
              ...this.levels(volume, SESSION_VOLUME),
              peak: Math.max(0, Math.min(1, peak)),
              output: id
            });
          });
        });
      });
    }
    // Oublie les PID disparus (un PID peut être réattribué à un autre programme).
    this.paths = paths;
    return { inputs, outputs, defaultInput: this.defaultDevice(1), defaultOutput: this.defaultDevice(0), tracks };
  }

  private mutate(volume: Ptr, slots: typeof ENDPOINT_VOLUME, change: Mutation): boolean {
    return 'muted' in change
      ? this.hr(volume, slots.setMute, ['int32', 'void *'], [Number(change.muted), null]) === 0
      : this.hr(volume, slots.setVolume, ['float', 'void *'], [change.volume / 100, null]) === 0;
  }

  changeDevice(id: string, change: Mutation): boolean {
    const device = this.read<Ptr>(this.enumerator, 5, 'void *', ['str16'], [id]);
    return this.use(device, (endpoint) => this.use(this.activate(endpoint, IID_ENDPOINT),
      (volume) => this.mutate(volume, ENDPOINT_VOLUME, change))) ?? false;
  }

  changeTrack(id: string, change: Mutation): boolean {
    let applied = false;
    const paths = new Map<number, string | undefined>();
    this.withDevices(0, (device) => this.withSessions(device, (control, source) => {
      if (this.identity(source, paths).id !== id) return;
      const changed = this.use(this.query(control, IID_SIMPLE_VOLUME),
        (volume) => this.mutate(volume, SESSION_VOLUME, change));
      applied ||= Boolean(changed);
    }));
    return applied;
  }
}
