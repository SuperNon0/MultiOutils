import { beforeEach, describe, expect, it, vi } from 'vitest';

const { posed, globalShortcut } = vi.hoisted(() => {
  const posed = new Map<string, () => void>();
  return {
    posed,
    globalShortcut: {
      register: vi.fn((accelerator: string, run: () => void) => {
        if (accelerator === 'Alt+F4') return false; // déjà prise par un autre logiciel
        if (accelerator === 'Invalide') throw new Error('combinaison invalide');
        posed.set(accelerator, run);
        return true;
      }),
      unregister: vi.fn((accelerator: string) => void posed.delete(accelerator)),
      unregisterAll: vi.fn(() => posed.clear())
    }
  };
});
vi.mock('electron', () => ({ globalShortcut }));
import { ShortcutManager } from './shortcuts';

let manager: ShortcutManager;
beforeEach(() => {
  posed.clear();
  vi.clearAllMocks();
  manager = new ShortcutManager();
});

describe('raccourcis globaux', () => {
  it('ne repose que ce qui a changé', () => {
    const a = vi.fn();
    manager.register({ id: 'a', accelerator: 'Ctrl+1', run: a });
    manager.register({ id: 'b', accelerator: 'Ctrl+2', run: vi.fn() });
    expect(manager.applyAll().every((s) => s.ok)).toBe(true);
    globalShortcut.register.mockClear();
    manager.setAccelerator('b', 'Ctrl+3');
    expect(manager.applyAll()).toEqual([
      { id: 'a', accelerator: 'Ctrl+1', ok: true },
      { id: 'b', accelerator: 'Ctrl+3', ok: true }
    ]);
    expect(globalShortcut.register).toHaveBeenCalledTimes(1);
    expect(globalShortcut.unregister.mock.calls).toEqual([['Ctrl+2']]);
    posed.get('Ctrl+1')?.();
    expect(a).toHaveBeenCalledOnce();
  });

  it('échange deux combinaisons et retire un raccourci supprimé ou vidé', () => {
    manager.register({ id: 'a', accelerator: 'Ctrl+1', run: vi.fn() });
    manager.register({ id: 'b', accelerator: 'Ctrl+2', run: vi.fn() });
    manager.applyAll();
    manager.setAccelerator('a', 'Ctrl+2');
    manager.setAccelerator('b', 'Ctrl+1');
    expect(manager.applyAll().every((s) => s.ok)).toBe(true);
    manager.setAccelerator('a', '');
    manager.unregister('b');
    expect(manager.applyAll()).toEqual([{ id: 'a', accelerator: '', ok: false }]);
    expect(posed.size).toBe(0);
  });

  it('lance l’action du moment, même remplacée après coup', () => {
    const avant = vi.fn();
    const apres = vi.fn();
    manager.register({ id: 'a', accelerator: 'Ctrl+1', run: avant });
    manager.applyAll();
    manager.register({ id: 'a', accelerator: 'Ctrl+1', run: apres });
    manager.applyAll();
    posed.get('Ctrl+1')?.();
    expect(avant).not.toHaveBeenCalled();
    expect(apres).toHaveBeenCalledOnce();
  });

  it('signale les conflits, sans faire tomber les autres', () => {
    manager.register({ id: 'pris', accelerator: 'Alt+F4', run: vi.fn() });
    manager.register({ id: 'invalide', accelerator: 'Invalide', run: vi.fn() });
    manager.register({ id: 'bon', accelerator: 'Ctrl+1', run: vi.fn() });
    expect(manager.applyAll().map((s) => s.ok)).toEqual([false, false, true]);
  });
});
