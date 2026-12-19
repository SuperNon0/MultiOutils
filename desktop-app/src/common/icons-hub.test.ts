import { describe, expect, it } from 'vitest';
import {
  defaultDesign,
  ensureHubFolder,
  HUB_FOLDER_ID,
  HUB_LOGOS_MAX,
  hubDesigns,
  hubLogoId,
  hubLogosPayload,
  hubSignature,
  hubSilhouette,
  renderIconSvg,
  type IconLibraryState,
  type SymbolArt
} from './icons';

const vide = (): IconLibraryState => ({ designs: [], folders: [], themes: [], styles: [], recent: [] });
const sym = { lib: 'phosphor' as const, name: 'house' };

describe('dossier « Hub » de l’atelier', () => {
  it('est créé une seule fois', () => {
    const a = ensureHubFolder(vide());
    expect(a.created).toBe(true);
    expect(a.state.folders).toEqual([{ id: 'hub', name: 'Hub', color: '#a99bff' }]);
    const b = ensureHubFolder(a.state);
    expect(b.created).toBe(false);
    expect(b.state).toBe(a.state);
  });

  it('est reconnu par son identifiant, pas par son nom', () => {
    const renomme = { ...vide(), folders: [{ id: HUB_FOLDER_ID, name: 'Mes logos', color: '#ff7a59' }] };
    expect(ensureHubFolder(renomme).created).toBe(false);
    const homonyme = { ...vide(), folders: [{ id: 'abc', name: 'Hub', color: '#a99bff' }] };
    const r = ensureHubFolder(homonyme);
    expect(r.created).toBe(true);
    expect(r.state.folders.map((f) => f.id)).toEqual(['abc', 'hub']);
  });

  it('seules ses icônes avec un symbole ou une image partent', () => {
    const designs = [
      defaultDesign({ id: 'dedans', folder: 'hub', symbol: sym, createdAt: 2 }),
      defaultDesign({ id: 'image', folder: 'hub', symbol: null, image: 'data:image/png;base64,AAAA', createdAt: 1 }),
      defaultDesign({ id: 'sans-forme', folder: 'hub', symbol: null }),
      defaultDesign({ id: 'ailleurs', folder: 'autre', symbol: sym }),
      defaultDesign({ id: 'rangee-nulle-part', folder: null, symbol: sym })
    ];
    expect(hubDesigns(designs).map((d) => d.id)).toEqual(['image', 'dedans']);
  });

  it('l’empreinte change quand une icône sort du dossier', () => {
    const d = defaultDesign({ id: 'abc', folder: 'hub', symbol: sym });
    const avant = hubSignature([d]);
    expect(hubSignature([{ ...d, folder: null }])).not.toBe(avant);
    expect(hubSignature([{ ...d, folder: null }])).toBe(hubSignature([]));
  });
});

describe('silhouette envoyée au hub', () => {
  const art: SymbolArt = { viewBox: '0 0 256 256', body: '<path d="M0 0h256v256z"/>', paint: 'fill' };

  it('garde la forme, enlève fond, ombre, pastille, texte et version éteinte', () => {
    const d = defaultDesign({
      id: 'abc',
      folder: 'hub',
      symbol: sym,
      fg: '#123456',
      bg: '#abcdef',
      bg2: '#000000',
      shape: 'squircle',
      shadow: 'soft',
      scale: 0.7,
      dx: 10,
      dy: -5,
      rotate: 45,
      text: { value: 'Salut', size: 20, position: 'bottom', weight: 600 },
      badge: { symbol: sym, fg: '#fff', bg: '#000', corner: 'tr' },
      off: { fg: '#111111' }
    });
    const s = hubSilhouette(d);
    expect(s).toMatchObject({ shape: 'none', fg: '#ffffff', bg: 'transparent', bg2: '', shadow: 'none', badge: null, off: null });
    expect(s?.text).toBeUndefined();
    expect(s).toMatchObject({ symbol: sym, scale: 0.7, dx: 10, dy: -5, rotate: 45 });
    const svg = renderIconSvg({ design: s!, art, badgeArt: null, size: 256 });
    expect(svg).not.toContain('<text');
    expect(svg).not.toContain('#abcdef');
    expect(svg).toContain('#ffffff');
    expect(svg).toContain('rotate(45');
  });

  it('saute une icône sans symbole ni image', () => {
    expect(hubSilhouette(defaultDesign({ id: 'abc', symbol: null }))).toBeNull();
  });
});

describe('liste envoyée au hub', () => {
  it('nettoie les identifiants (a-z 0-9 - _, 40 car., sans doublon)', () => {
    const pris = new Set<string>();
    expect(hubLogoId('Ma_Icône.42', pris)).toBe('ma_ic-ne-42');
    expect(hubLogoId('MA_ICÔNE.42', pris)).toBe('ma_ic-ne-42-2');
    expect(hubLogoId('x'.repeat(60), pris)).toBe('x'.repeat(40));
    expect(hubLogoId('x'.repeat(50), pris)).toBe(`${'x'.repeat(38)}-2`);
    expect(hubLogoId('', pris)).toBe('icone');
  });

  it('a le format attendu par le hub', () => {
    const corps = hubLogosPayload([
      { id: 'Lampe', name: '  Lampe du salon  ', png: 'data:image/png;base64,iVBORw0KGgo=' },
      { id: 'n'.repeat(10), name: 'n'.repeat(80), png: 'iVBORw0KGgo=' }
    ]);
    expect(corps).toEqual({
      icones: [
        { id: 'lampe', nom: 'Lampe du salon', png: 'iVBORw0KGgo=' },
        { id: 'nnnnnnnnnn', nom: 'n'.repeat(60), png: 'iVBORw0KGgo=' }
      ]
    });
    expect(JSON.stringify(corps)).not.toContain('data:image');
  });

  it('dossier vide = liste vide envoyée', () => {
    expect(hubLogosPayload([])).toEqual({ icones: [] });
  });

  it('laisse de côté les PNG vides ou trop lourds, et s’arrête à 500', () => {
    const lourd = 'A'.repeat(Math.ceil((300 * 1024 * 4) / 3) + 4);
    expect(hubLogosPayload([{ id: 'a1', name: 'a', png: '' }, { id: 'b1', name: 'b', png: lourd }]).icones).toEqual([]);
    const beaucoup = Array.from({ length: 600 }, (_, i) => ({ id: `i${i}`, name: `${i}`, png: 'AAAA' }));
    expect(hubLogosPayload(beaucoup).icones).toHaveLength(HUB_LOGOS_MAX);
  });
});
