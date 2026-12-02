import { describe, expect, it } from 'vitest';
import { CURATED } from '../../../common/icons';
import { getArt, getCatalog, mdiExport, splitSvg, twemojiName } from './libraries';

describe('bibliothèques de symboles', () => {
  it('lit les catalogues avec catégories', () => {
    for (const lib of ['phosphor', 'tabler', 'mdi'] as const) {
      const c = getCatalog(lib);
      expect(c.entries.length).toBeGreaterThan(1000);
      expect(c.categories.length).toBeGreaterThan(10);
      expect(c.categories.every((x) => x.label && x.count > 0)).toBe(true);
    }
  });

  it('la sélection ne contient que des symboles Phosphor existants', () => {
    const names = new Set(getCatalog('phosphor').entries.map((e) => e.name));
    const missing = CURATED.flatMap((c) => c.names).filter((n) => !names.has(n));
    expect(missing).toEqual([]);
  });

  it('donne le tracé des symboles', async () => {
    const ph = await getArt({ lib: 'phosphor', name: 'house', weight: 'fill' });
    expect(ph?.viewBox).toBe('0 0 256 256');
    expect(ph?.body).toContain('<path');
    const tb = await getArt({ lib: 'tabler', name: 'home' });
    expect(tb?.paint).toBe('stroke');
    const tf = await getArt({ lib: 'tabler', name: 'home', weight: 'filled' });
    expect(tf?.paint).toBe('fill');
    const md = await getArt({ lib: 'mdi', name: 'lightbulb' });
    expect(md?.body).toMatch(/^<path d="M/);
    expect(await getArt({ lib: 'phosphor', name: '../../etc/passwd' })).toBeNull();
    expect(await getArt({ lib: 'pack', pack: 'absent', name: 'x.png' })).toBeNull();
  });

  it('découpe un SVG sans script', () => {
    const s = splitSvg('<svg xmlns="x" width="20" height="20"><script>alert(1)</script><path onclick="x()" d="M0 0"/></svg>');
    expect(s?.viewBox).toBe('0 0 20 20');
    expect(s?.body).toBe('<path d="M0 0"/>');
    expect(mdiExport('mdi:lamp-outline')).toBe('mdiLampOutline');
  });
});

describe('emojis', () => {
  it('liste les emojis en français, rangés par groupe', () => {
    const c = getCatalog('emoji');
    expect(c.entries.length).toBeGreaterThan(1500);
    expect(c.categories[0].id).toBe('smileys-emotion');
    expect(c.categories.some((x) => x.id === 'component')).toBe(false);
    const trumpet = c.entries.find((e) => e.name === '1f3ba');
    expect(trumpet?.label).toBe('trompette');
  });

  it('dessine un emoji avec ses propres couleurs', async () => {
    const art = await getArt({ lib: 'emoji', name: '1f600' });
    expect(art?.keep).toBe(true);
    expect(art?.viewBox).toBe('0 0 36 36');
    expect(art?.body).toContain('#FFCC4D');
    expect(await getArt({ lib: 'emoji', name: '../x' })).toBeNull();
  });

  it('retrouve le fichier Twemoji avec ou sans sélecteur de variante', () => {
    const files = new Set(['2764', '1f3f3-fe0f-200d-1f308']);
    expect(twemojiName('2764-FE0F', files)).toBe('2764');
    expect(twemojiName('1F3F3-FE0F-200D-1F308', files)).toBe('1f3f3-fe0f-200d-1f308');
    expect(twemojiName('1FAE9', files)).toBeNull();
  });
});
