import { describe, expect, it } from 'vitest';
import { parseBattleNetDb, parseEpicItem } from './games';

describe('Epic Games', () => {
  const item = (over: object): string =>
    JSON.stringify({
      DisplayName: 'Hades',
      AppName: 'Min',
      CatalogNamespace: 'min',
      CatalogItemId: 'fb39bac8278a4126989f0fe12e7353af',
      InstallLocation: 'D:\\Epic\\Hades',
      AppCategories: ['public', 'games', 'applications'],
      MainGameAppName: 'Min',
      bIsIncompleteInstall: false,
      ...over
    });

  it('lit un jeu installé et son adresse de lancement', () => {
    expect(parseEpicItem(item({}))).toEqual({
      store: 'epic',
      key: 'epic:Min',
      name: 'Hades',
      dir: 'D:\\Epic\\Hades',
      url: 'com.epicgames.launcher://apps/min%3Afb39bac8278a4126989f0fe12e7353af%3AMin?action=launch&silent=true'
    });
    expect(parseEpicItem(item({ CatalogItemId: '' }))?.url).toBe('com.epicgames.launcher://apps/Min?action=launch&silent=true');
  });

  it('écarte extensions, moteur, installation non finie et fichier abîmé', () => {
    expect(parseEpicItem(item({ MainGameAppName: 'Autre' }))).toBeNull();
    expect(parseEpicItem(item({ AppCategories: ['public', 'engines'] }))).toBeNull();
    expect(parseEpicItem(item({ AppCategories: [], AppName: 'UE_5.4', MainGameAppName: '' }))).toBeNull();
    expect(parseEpicItem(item({ bIsIncompleteInstall: true }))).toBeNull();
    expect(parseEpicItem('{')).toBeNull();
    expect(parseEpicItem('null')).toBeNull();
  });
});

/* Petit encodeur protobuf pour fabriquer un product.db. */
const varint = (n: number): number[] => (n < 128 ? [n] : [(n & 127) | 128, ...varint(n >> 7)]);
const msg = (no: number, body: number[]): number[] => [...varint(no * 8 + 2), ...varint(body.length), ...body];
const txt = (no: number, s: string): number[] => msg(no, [...new TextEncoder().encode(s)]);
const flag = (no: number, v: boolean): number[] => [...varint(no * 8), v ? 1 : 0];
const product = (uid: string, code: string, dir: string, installed = true): number[] =>
  msg(1, [...txt(1, uid), ...txt(2, code), ...msg(3, [...txt(1, dir), ...txt(2, 'eu')]), ...msg(4, msg(1, [...flag(1, installed), ...flag(2, installed)]))]);

describe('Battle.net', () => {
  it('lit les jeux installés et le dossier du logiciel', () => {
    const db = new Uint8Array([
      ...product('battle.net', 'bna', 'C:/Program Files (x86)/Battle.net'),
      ...product('agent', 'agent', 'C:/ProgramData/Battle.net/Agent'),
      ...product('fenris', 'fenris', 'D:/Jeux/Diablo IV'),
      ...product('hs_beta', 'hsb', 'D:/Jeux/Hearthstone', false),
      ...product('nouveau', 'nv', 'D:/Jeux/Un nouveau jeu')
    ]);
    expect(parseBattleNetDb(db)).toEqual({
      clientDir: 'C:\\Program Files (x86)\\Battle.net',
      games: [
        { store: 'battlenet', key: 'battlenet:fenris', name: 'Diablo IV', dir: 'D:\\Jeux\\Diablo IV', launchCode: 'Fen' },
        { store: 'battlenet', key: 'battlenet:nouveau', name: 'Un nouveau jeu', dir: 'D:\\Jeux\\Un nouveau jeu', launchCode: null }
      ]
    });
  });

  it('un fichier abîmé donne une liste vide', () => {
    expect(parseBattleNetDb(new Uint8Array([255, 255, 255, 3])).games).toEqual([]);
    expect(parseBattleNetDb(new Uint8Array())).toEqual({ games: [], clientDir: null });
  });
});
