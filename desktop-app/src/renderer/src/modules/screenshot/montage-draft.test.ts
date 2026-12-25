import { beforeEach, describe, expect, it, vi } from 'vitest';
import { currentMontage, dropMontage, keepMontage, openMontage, saveMontage, savingMontage } from './montage-draft';

const close = vi.fn();
let finish: (name: string) => void;
let fail: (e: Error) => void;
const exporting = vi.fn(() => new Promise<string>((ok, ko) => ([finish, fail] = [ok, ko])));

beforeEach(() => {
  vi.stubGlobal('window', { api: { montage: { close, export: exporting } } });
  dropMontage();
  close.mockClear();
});

const cut = { id: 'p1', source: 's1', start: 0, end: 4 };

describe('montage gardé en changeant d’outil', () => {
  it('revient tel quel, et disparaît une fois fermé', () => {
    const d = openMontage('a.mp4');
    keepMontage({ ...d, pieces: [cut], time: 2 });
    expect(openMontage('a.mp4')).toMatchObject({ pieces: [cut], time: 2 });
    dropMontage();
    expect(close).toHaveBeenCalledTimes(1);
    // le dernier affichage de la vue qui se ferme ne le fait pas revenir
    keepMontage({ ...d, pieces: [cut] });
    expect(currentMontage()).toBeNull();
  });

  it('enregistré pendant qu’on est ailleurs : il se ferme tout seul', async () => {
    const d = { ...openMontage('a.mp4'), pieces: [cut] };
    const job = saveMontage(d);
    expect(savingMontage('a.mp4')).toBe(job);
    expect(savingMontage('b.mp4')).toBeNull();
    finish('a (montage).mp4');
    expect(await job).toBe('a (montage).mp4');
    expect(currentMontage()).toBeNull();
    expect(savingMontage('a.mp4')).toBeNull();
  });

  it('un échec garde le montage', async () => {
    const job = saveMontage({ ...openMontage('a.gif'), pieces: [cut] });
    fail(new Error('export'));
    await expect(job).rejects.toThrow('export');
    expect(currentMontage()?.name).toBe('a.gif');
    expect(currentMontage()?.gif).toBe(true);
    expect(close).not.toHaveBeenCalled();
  });
});
