import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { handlers, dossier } = vi.hoisted(() => ({
  handlers: new Map<string, (...args: unknown[]) => unknown>(),
  dossier: { userData: '' }
}));
vi.mock('electron', () => ({
  app: { getPath: () => dossier.userData, getVersion: () => '0.0.0' },
  clipboard: {},
  dialog: {},
  nativeImage: {},
  net: { fetch: vi.fn() },
  ipcMain: { on: vi.fn(), handle: (canal: string, f: (...args: unknown[]) => unknown) => handlers.set(canal, f) }
}));

import type { IconLibraryState } from '../../../common/icons';
import type { MainHostContext } from '../../module-registry';
import { createIconsMainModule } from './index';

const ctx = (): MainHostContext =>
  ({ broadcast: vi.fn(), events: new EventEmitter(), registerLocalRoute: vi.fn(), i18n: { t: (k: string) => k } }) as unknown as MainHostContext;

const call = <T>(canal: string, ...args: unknown[]): T => handlers.get(canal)!({}, ...args) as T;
const lireFichier = (): IconLibraryState =>
  JSON.parse(fs.readFileSync(path.join(dossier.userData, 'icons', 'library.json'), 'utf8')) as IconLibraryState;

beforeEach(() => {
  dossier.userData = fs.mkdtempSync(path.join(os.tmpdir(), 'mo-icons-'));
  handlers.clear();
});
afterEach(() => fs.rmSync(dossier.userData, { recursive: true, force: true }));

describe('dossier « Hub » côté main', () => {
  it('est créé au chargement, une seule fois', () => {
    const m = createIconsMainModule();
    m.activate(ctx());
    expect(lireFichier().folders.filter((f) => f.id === 'hub')).toHaveLength(1);
    m.deactivate?.();

    const avant = fs.statSync(path.join(dossier.userData, 'icons', 'library.json')).mtimeMs;
    handlers.clear();
    const m2 = createIconsMainModule();
    m2.activate(ctx());
    const etat = call<IconLibraryState>('icons:state');
    expect(etat.folders.filter((f) => f.id === 'hub')).toHaveLength(1);
    expect(fs.statSync(path.join(dossier.userData, 'icons', 'library.json')).mtimeMs).toBe(avant);
  });

  it('ne peut pas être supprimé, mais peut être vidé', async () => {
    const m = createIconsMainModule();
    m.activate(ctx());
    await call('icons:saveDesigns', [{ id: 'logo1', name: 'Logo', folder: 'hub', symbol: { lib: 'phosphor', name: 'house' } }]);
    call('icons:removeFolder', 'hub');
    let etat = call<IconLibraryState>('icons:state');
    expect(etat.folders.some((f) => f.id === 'hub')).toBe(true);
    expect(etat.designs.find((d) => d.id === 'logo1')?.folder).toBe('hub');

    await call('icons:removeDesigns', ['logo1']);
    etat = call<IconLibraryState>('icons:state');
    expect(etat.designs).toHaveLength(0);
    expect(etat.folders.some((f) => f.id === 'hub')).toBe(true);
  });

  it('un autre dossier se supprime toujours', () => {
    const m = createIconsMainModule();
    m.activate(ctx());
    call('icons:saveFolder', { id: 'perso', name: 'Perso', color: '#a99bff' });
    call('icons:removeFolder', 'perso');
    expect(call<IconLibraryState>('icons:state').folders.map((f) => f.id)).toEqual(['hub']);
  });
});
