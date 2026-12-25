import { describe, expect, it } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readDuration, serveRange } from '../../ffmpeg';
import { clampRange, peaksOf, readPercent, safeFileName, videoLink } from './video';
import { formatTime, parseTime } from '../../../common/time';

describe('Son d’une vidéo', () => {
  it('accepts web links only', () => {
    expect(videoLink('youtu.be/dQw4w9WgXcQ')).toBe('https://youtu.be/dQw4w9WgXcQ');
    expect(videoLink(' https://www.youtube.com/watch?v=abc&t=3 ')).toBe('https://www.youtube.com/watch?v=abc&t=3');
    expect(videoLink('--exec calc')).toBeNull();
    expect(videoLink('file:///C:/x.mp4')).toBeNull();
    expect(videoLink('localhost')).toBeNull();
  });

  it('reads yt-dlp progress and FFmpeg duration', () => {
    expect(readPercent('[download]  42.3% of  3.20MiB at  1.2MiB/s ETA 00:01')).toBe(42.3);
    expect(readPercent('[youtube] abc: Downloading webpage')).toBeNull();
    expect(readDuration('  Duration: 00:03:12.45, start: 0.000000, bitrate: 128 kb/s')).toBeCloseTo(192.45);
    expect(readDuration('nothing')).toBeNull();
  });

  it('builds normalised waveform peaks', () => {
    const samples = new Int16Array([0, 1000, -2000, 500, 16000, -100, 0, 0]);
    expect(peaksOf(samples, 4)).toEqual([0.063, 0.125, 1, 0]);
    expect(peaksOf(new Int16Array(0), 3)).toEqual([0, 0, 0]);
  });

  it('keeps cuts inside the sound', () => {
    expect(clampRange(-2, 4.12345, 10)).toEqual({ start: 0, end: 4.123 });
    expect(clampRange(8, 30, 10)).toEqual({ start: 8, end: 10 });
    expect(clampRange(5, 5.05, 10)).toBeNull();
    expect(clampRange(Number.NaN, 2, 10)).toBeNull();
  });

  it('makes safe file names and reads typed times', () => {
    expect(safeFileName('AC/DC: "Thunder" ?. ')).toBe('AC DC Thunder');
    expect(safeFileName('???')).toBe('son');
    expect(formatTime(75.25)).toBe('1:15.3');
    expect(parseTime('1:15,2')).toBeCloseTo(75.2);
    expect(parseTime('1:02:03')).toBe(3723);
    expect(parseTime('abc')).toBeNull();
  });

  it('serves byte ranges so the editor can jump to a part', async () => {
    const file = path.join(mkdtempSync(path.join(os.tmpdir(), 'mo-test-')), 'a.mp3');
    writeFileSync(file, Buffer.from('0123456789'));
    const whole = await serveRange(file, null);
    expect(whole.status).toBe(200);
    expect(await whole.text()).toBe('0123456789');
    const part = await serveRange(file, 'bytes=2-5');
    expect(part.status).toBe(206);
    expect(part.headers.get('content-range')).toBe('bytes 2-5/10');
    expect(await part.text()).toBe('2345');
    expect(await (await serveRange(file, 'bytes=7-')).text()).toBe('789');
    expect(await (await serveRange(file, 'bytes=-3')).text()).toBe('789');
    expect((await serveRange(file, 'bytes=20-')).status).toBe(416);
  });
});
