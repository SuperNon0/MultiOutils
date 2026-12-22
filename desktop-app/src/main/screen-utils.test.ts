import { afterEach, describe, expect, it, vi } from 'vitest';

const { getAllWindows, getSources, getAllDisplays } = vi.hoisted(() => ({
  getAllWindows: vi.fn(),
  getSources: vi.fn(),
  getAllDisplays: vi.fn()
}));
vi.mock('electron', () => ({
  BrowserWindow: { getAllWindows },
  desktopCapturer: { getSources },
  screen: { getAllDisplays }
}));

import { captureDisplays, hideAppWindows } from './screen-utils';

const window = (visible = true) => ({
  isDestroyed: vi.fn(() => false),
  isVisible: vi.fn(() => visible),
  hide: vi.fn(),
  showInactive: vi.fn()
});

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('capture window visibility', () => {
  it('keeps all windows untouched when hiding is disabled', async () => {
    const main = window();
    getAllWindows.mockReturnValue([main]);
    const restore = await hideAppWindows(false);
    restore();
    expect(main.hide).not.toHaveBeenCalled();
    expect(main.showInactive).not.toHaveBeenCalled();
  });

  it('hides visible windows by default and restores only surviving windows', async () => {
    vi.useFakeTimers();
    const main = window();
    const closed = window();
    const hidden = window(false);
    getAllWindows.mockReturnValue([main, closed, hidden]);
    const pending = hideAppWindows();
    expect(main.hide).toHaveBeenCalledOnce();
    expect(closed.hide).toHaveBeenCalledOnce();
    expect(hidden.hide).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(140);
    const restore = await pending;
    closed.isDestroyed.mockReturnValue(true);
    restore();
    expect(main.showInactive).toHaveBeenCalledOnce();
    expect(closed.showInactive).not.toHaveBeenCalled();
    expect(hidden.showInactive).not.toHaveBeenCalled();
  });
});

describe('captureDisplays', () => {
  it('une seule demande pour les écrans de même taille, et la bonne image pour chacun', async () => {
    const display = (id: number, width: number) => ({ id, size: { width, height: 1000 }, scaleFactor: 1 });
    const displays = [display(1, 1920), display(2, 1920), display(3, 2560)];
    getAllDisplays.mockReturnValue(displays);
    getSources.mockResolvedValue([2, 1, 3].map((id) => ({ display_id: String(id), thumbnail: `image ${id}` })));
    const shots = await captureDisplays(displays as never);
    expect(getSources).toHaveBeenCalledTimes(2);
    expect(shots.map((s) => s.image)).toEqual(['image 1', 'image 2', 'image 3']);
  });
});
