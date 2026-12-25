import { awakeImage, nextReminder, remindersImage } from './render';
import { describe, expect, it, vi } from 'vitest';
import manifest from '../../com.supernon0.multioutils.sdPlugin/manifest.json';
import { clock, colorImage, hasUpdate, inkOn, rasterLogo, siteImage, siteStatus, timerImage, type SiteInfo } from './render';
import { durationOf, newTimer, press, remaining, reset, tick, withDuration } from './timer';

vi.mock('@elgato/streamdeck', () => ({
  default: { actions: { registerAction: () => undefined } },
  action: () => (c: unknown) => c,
  SingletonAction: class {}
}));

const decode = (url: string): string => decodeURIComponent(url.replace(/^data:image\/svg\+xml;charset=utf8,/, ''));

describe('minuteur', () => {
  it('reads the duration from the settings, 5 min by default, capped at 24 h', () => {
    expect(durationOf({})).toBe(300_000);
    expect(durationOf({ minutes: '2', secondes: 30 })).toBe(150_000);
    expect(durationOf({ minutes: 0, secondes: 0 })).toBe(300_000);
    expect(durationOf({ minutes: 99999 })).toBe(24 * 3600_000);
    expect(durationOf({ secondes: 0.2 })).toBe(1000);
  });

  it('starts, pauses, resumes, rings and stops', () => {
    let t = newTimer(10_000);
    t = press(t, 0);
    expect(t.state).toBe('running');
    expect(remaining(t, 4000)).toBe(6000);
    t = press(t, 4000);
    expect(t.state).toBe('paused');
    expect(remaining(t, 99_000)).toBe(6000);
    t = press(t, 100_000);
    expect(tick(t, 105_999).rang).toBe(false);
    const r = tick(t, 106_000);
    expect(r.rang).toBe(true);
    expect(r.timer.state).toBe('done');
    expect(tick(r.timer, 200_000).rang).toBe(false); // ne sonne qu'une fois
    expect(press(r.timer, 200_000).state).toBe('idle');
  });

  it('resets on long press and takes a new duration only when stopped', () => {
    const running = press(newTimer(10_000), 0);
    expect(reset(running)).toEqual(newTimer(10_000));
    expect(withDuration(newTimer(10_000), 60_000)).toEqual(newTimer(60_000));
    const kept = withDuration(running, 60_000);
    expect(kept.state).toBe('running');
    expect(kept.endsAt).toBe(10_000);
  });

  it('draws the time left and the name', () => {
    expect(clock(65_000)).toBe('1:05');
    expect(clock(3_725_000)).toBe('1:02:05');
    expect(clock(400)).toBe('0:01');
    const svg = decode(timerImage({ state: 'running', remainingMs: 61_000, durationMs: 120_000, name: 'Pâtes <ok>', flash: false }));
    expect(svg).toContain('>1:01<');
    expect(svg).toContain('Pâtes &lt;ok&gt;');
    expect(decode(timerImage({ state: 'done', remainingMs: 0, durationMs: 1, name: '', flash: true }))).toContain('Fini');
  });
});

const site = (patch: Partial<SiteInfo> = {}): SiteInfo => ({ id: 3, nom: 'Ciné', etat: 'ok', version: '1.0.0', nouvelleVersion: '', logo: '', ...patch });

describe('état d\u2019un site', () => {
  it('maps the state to a label', async () => {
    const { siteView } = await import('./actions');
    expect(siteStatus(siteView(null, null)).label).toBe('Choisir un site');
    expect(siteStatus(siteView(null, 3)).label).toBe('Logiciel fermé');
    const data = { horsLigne: false, connexion: false, sites: [site(), site({ id: 4, etat: 'panne' }), site({ id: 5, etat: 'maintenance' })] };
    expect(siteStatus(siteView(data, 3)).label).toBe('En ligne');
    expect(siteStatus(siteView(data, 4)).label).toBe('En panne');
    expect(siteStatus(siteView(data, 5)).label).toBe('Maintenance');
    expect(siteStatus(siteView(data, 9)).label).toBe('Site retiré');
    expect(siteStatus(siteView({ ...data, horsLigne: true }, 3)).label).toBe('Hors ligne');
    expect(siteStatus(siteView({ ...data, connexion: true }, 3)).label).toBe('À reconnecter');
  });

  it('shows the update badge and only raster logos', () => {
    expect(hasUpdate(site({ nouvelleVersion: '1.1.0' }))).toBe(true);
    expect(hasUpdate(site({ nouvelleVersion: '1.0.0' }))).toBe(false);
    expect(decode(siteImage({ kind: 'site', site: site({ nouvelleVersion: '2.0.0' }) }))).toContain('MAJ');
    expect(rasterLogo('data:image/png;base64,AAAA')).toBe('data:image/png;base64,AAAA');
    expect(rasterLogo('data:image/svg+xml;base64,AAAA')).toBeNull();
    expect(rasterLogo('https://exemple.fr/logo.png')).toBeNull();
    const svg = decode(siteImage({ kind: 'site', site: site({ nom: '<b>' }) }));
    expect(svg).not.toContain('<b>');
  });
});

describe('dernière couleur', () => {
  it('fills the key with the colour and a readable code', () => {
    expect(inkOn('#ffffff')).toBe('#16181c');
    expect(inkOn('#000000')).toBe('#ffffff');
    const svg = decode(colorImage('#3366ff'));
    expect(svg).toContain('fill="#3366FF"');
    expect(svg).toContain('>#3366FF<');
    expect(decode(colorImage(null))).toContain('Aucune couleur');
    expect(decode(colorImage('red'))).toContain('Aucune couleur');
  });
});

describe('PC : rester allumé', () => {
  it('shows the time left, no end, or the normal state', () => {
    expect(decode(awakeImage({ now: 0, active: true, until: 3_600_000 }, 60_000))).toContain('>59:00<');
    expect(decode(awakeImage({ now: 0, active: true, until: null }, 0))).toContain('Reste allumé');
    expect(decode(awakeImage({ now: 0, active: false, until: null }, 0))).toContain('Veille normale');
    expect(decode(awakeImage({ now: 0, active: true, until: 10 }, 20))).toContain('Veille normale');
    expect(decode(awakeImage(null, 0))).toContain('Logiciel fermé');
  });
});

describe('minuteurs et rappels', () => {
  it('shows the next one and how many follow', () => {
    const items = [
      { id: 'b', label: 'Appeler <Paul>', at: 9_000_000 },
      { id: 'a', label: 'Pâtes', at: 65_000, durationMs: 130_000 },
      { id: 'vieux', label: 'Passé', at: -5 }
    ];
    expect(nextReminder(items, 0)?.id).toBe('a');
    const svg = decode(remindersImage(items, 0));
    for (const part of ['>1:05<', 'Pâtes', 'et 1 de plus', 'width="50.0"']) expect(svg).toContain(part);
    expect(decode(remindersImage(items, 70_000))).not.toContain('<Paul>');
    expect(decode(remindersImage([], 0))).toContain('Aucun rappel');
    expect(decode(remindersImage(null, 0))).toContain('Logiciel fermé');
  });
});

describe('manifeste', () => {
  it('declares each key with their panel and images', () => {
    for (const [uuid, pi] of [['timer', 'ui/timer.html'], ['site-status', 'ui/site-status.html'], ['color-last', 'ui/color-last.html'], ['awake', 'ui/awake.html'], ['reminders', 'ui/reminders.html']]) {
      const a = manifest.Actions.find((x) => x.UUID === `com.supernon0.multioutils.${uuid}`);
      expect(a, uuid).toBeDefined();
      expect(a?.PropertyInspectorPath).toBe(pi);
      expect(a?.States).toHaveLength(1);
    }
  });
});
