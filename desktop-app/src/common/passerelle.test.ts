import { describe, expect, it } from 'vitest';
import {
  chercherSites,
  cheminSur,
  connexionGoogle,
  dansLeDomaine,
  domaineDe,
  garderVues,
  vuesMax,
  lireListeSites,
  lireMessageSite,
  logoAReprendre,
  memeSite,
  rangerSites,
  type SiteLanceur
} from './passerelle';

const D = 'super-nono.cc';

describe('domaine', () => {
  it('lit le domaine du hub', () => {
    expect(domaineDe('https://super-nono.cc')).toBe(D);
    expect(domaineDe('pas une adresse')).toBe(D);
  });
  it('garde seulement https://*.<domaine>', () => {
    expect(dansLeDomaine('https://super-nono.cc/', D)).toBe(true);
    expect(dansLeDomaine('https://cine.super-nono.cc/listes', D)).toBe(true);
    expect(dansLeDomaine('http://cine.super-nono.cc/', D)).toBe(false);
    expect(dansLeDomaine('https://super-nono.cc.evil.com/', D)).toBe(false);
    expect(dansLeDomaine('https://evilsuper-nono.cc/', D)).toBe(false);
    expect(dansLeDomaine('https://x:y@cine.super-nono.cc/', D)).toBe(false);
    expect(dansLeDomaine('javascript:alert(1)', D)).toBe(false);
  });
  it('reconnaît la connexion Google', () => {
    expect(connexionGoogle('https://accounts.google.com/o/oauth2')).toBe(true);
    expect(connexionGoogle('https://accounts.google.fr/')).toBe(true);
    expect(connexionGoogle('https://google.com/')).toBe(false);
    expect(connexionGoogle('http://accounts.google.com/')).toBe(false);
  });
  it('compare les origines', () => {
    expect(memeSite('https://cine.super-nono.cc/a', 'https://cine.super-nono.cc/')).toBe(true);
    expect(memeSite('https://bot.super-nono.cc/a', 'https://cine.super-nono.cc/')).toBe(false);
  });
});

describe('cheminSur', () => {
  it('accepte un chemin du site', () => {
    expect(cheminSur('/listes')).toBe(true);
    expect(cheminSur('/titre/12?x=1#a')).toBe(true);
  });
  it('refuse le reste', () => {
    for (const c of ['', 'listes', '//evil.com', '/\\evil', 'https://x', '/a\nb', 42, null, '/' + 'a'.repeat(600)]) {
      expect(cheminSur(c)).toBe(false);
    }
  });
});

describe('lireMessageSite', () => {
  it('lit les menus et retire les adresses douteuses', () => {
    const m = lireMessageSite({
      passerelle: 'menus',
      v: 1,
      menus: [
        { nom: 'Listes', icone: 'list', adresse: '/listes', groupe: 'Bibliothèque' },
        { nom: 'Ailleurs', adresse: 'https://evil.com' },
        { nom: '', adresse: '/vide' }
      ],
      actif: '/listes',
      parametres: '//evil'
    });
    expect(m).toEqual({
      passerelle: 'menus',
      menus: [{ nom: 'Listes', icone: 'list', adresse: '/listes', groupe: 'Bibliothèque' }],
      actif: '/listes',
      parametres: ''
    });
  });
  it('refuse une autre version ou un message inconnu', () => {
    expect(lireMessageSite({ passerelle: 'pret', v: 2 })).toBeNull();
    expect(lireMessageSite({ passerelle: 'inconnu' })).toBeNull();
    expect(lireMessageSite({ passerelle: 'touche', touche: 'ctrl+w' })).toBeNull();
    expect(lireMessageSite('pret')).toBeNull();
  });
  it('lit pret, titre et touche', () => {
    expect(lireMessageSite({ passerelle: 'pret', v: 1, site: { nom: 'Ciné', version: '2.1.0' } })).toEqual({
      passerelle: 'pret',
      site: { nom: 'Ciné', version: '2.1.0' }
    });
    expect(lireMessageSite({ passerelle: 'titre', titre: 'Listes' })).toEqual({ passerelle: 'titre', titre: 'Listes' });
    expect(lireMessageSite({ passerelle: 'touche', touche: 'ctrl+k' })).toEqual({ passerelle: 'touche', touche: 'ctrl+k' });
  });
});

const site = (id: number, nom: string, ordre = id): SiteLanceur => ({
  id,
  nom,
  adresse: `https://${nom.toLowerCase()}.super-nono.cc/`,
  logo: '',
  couleur: 'lavande',
  icone: '',
  ordre,
  etat: 'ok',
  version: '',
  nouvelle_version: ''
});

describe('lireListeSites', () => {
  it('garde les sites du domaine, sans doublon, rangés', () => {
    const l = lireListeSites(
      {
        format: 1,
        sites: [
          { id: 2, nom: 'Ciné', adresse: 'https://cine.super-nono.cc', ordre: 2, etat: 'panne', nouvelle_version: '2.2.0' },
          { id: 0, nom: 'Passerelle (hub)', adresse: 'https://super-nono.cc/', ordre: 0 },
          { id: 3, nom: 'Pirate', adresse: 'https://evil.com/' },
          { id: 2, nom: 'Doublon', adresse: 'https://cine.super-nono.cc' },
          { id: 4, nom: 'Bot', adresse: 'https://bot.super-nono.cc', logo: 'https://evil.com/x.png', etat: 'bizarre' }
        ]
      },
      D
    );
    expect(l.map((s) => s.id)).toEqual([0, 2, 4]);
    expect(l[1]).toMatchObject({ adresse: 'https://cine.super-nono.cc/', etat: 'panne', nouvelle_version: '2.2.0' });
    expect(l[2]).toMatchObject({ logo: '', etat: 'ok' });
  });
  it('refuse un autre format', () => {
    expect(lireListeSites({ format: 2, sites: [{ id: 1, adresse: 'https://a.super-nono.cc' }] }, D)).toEqual([]);
    expect(lireListeSites(null, D)).toEqual([]);
  });
});

describe('rangerSites et garderVues', () => {
  it('masque et range selon le choix de Noë', () => {
    const l = [site(0, 'Hub'), site(1, 'Cine'), site(2, 'Bot'), site(3, 'Essai')];
    const r = rangerSites(l, { masques: [3], ordre: [2, 0] });
    expect(r.map((s) => s.id)).toEqual([2, 0, 1]);
  });
  it('garde plus de sites ouverts quand le PC a de la mémoire', () => {
    const Go = 1024 ** 3;
    // Windows annonce un peu moins que la mémoire installée
    expect([4, 7.8, 15.9, 31.9].map((n) => vuesMax(n * Go))).toEqual([6, 8, 12, 12]);
    expect(garderVues([1, 2, 3, 4, 5, 6, 7], 8, 8)).toEqual({ garder: [8, 1, 2, 3, 4, 5, 6, 7], fermer: [] });
  });
  it('garde au plus 6 vues, la plus ancienne sort', () => {
    expect(garderVues([1, 2, 3, 4, 5, 6], 7)).toEqual({ garder: [7, 1, 2, 3, 4, 5], fermer: [6] });
    expect(garderVues([1, 2, 3], 2)).toEqual({ garder: [2, 1, 3], fermer: [] });
  });
});

describe('chercherSites', () => {
  const sites = [site(0, 'Passerelle (hub)'), site(2, 'Ciné'), site(4, 'BotPanel')];
  const pages = {
    2: { menus: [{ nom: 'Listes', icone: '', adresse: '/listes' }, { nom: 'Bibliothèque', icone: '', adresse: '/' }], actif: '', parametres: '' }
  };
  it('« ciné » ouvre Ciné, sans accent aussi', () => {
    expect(chercherSites(sites, pages, 'ciné')[0]).toMatchObject({ site: { id: 2 }, score: 100 });
    expect(chercherSites(sites, pages, 'cine')[0]).toMatchObject({ site: { id: 2 } });
  });
  it('« ciné listes » ouvre la page', () => {
    const r = chercherSites(sites, pages, 'ciné listes');
    expect(r[0]).toMatchObject({ site: { id: 2 }, page: { adresse: '/listes' } });
  });
  it('le nom d’une page seul (3 lettres au moins)', () => {
    expect(chercherSites(sites, pages, 'list')[0]).toMatchObject({ page: { adresse: '/listes' } });
    expect(chercherSites(sites, pages, 'li')).toEqual([]);
  });
  it('rien pour une recherche vide', () => {
    expect(chercherSites(sites, pages, '  ')).toEqual([]);
  });
});

describe('logos du lanceur gardés en cache', () => {
  const src = 'https://hub.exemple.fr/marque/site-3-192.png?v=aaa';
  it('télécharge un logo pas encore gardé', () => {
    expect(logoAReprendre({ logos: {}, logosSrc: {} }, { id: 3, logo: src })).toBe(true);
  });
  it('garde le logo tant que son adresse ne change pas', () => {
    expect(logoAReprendre({ logos: { 3: 'data:image/png;base64,AA' }, logosSrc: { 3: src } }, { id: 3, logo: src })).toBe(false);
  });
  it('le reprend quand l’adresse change (nouveau logo, nouvelle couleur)', () => {
    const cache = { logos: { 3: 'data:image/png;base64,AA' }, logosSrc: { 3: src } };
    expect(logoAReprendre(cache, { id: 3, logo: src.replace('aaa', 'bbb') })).toBe(true);
  });
  it('reprend une fois les logos d’un ancien cache sans adresse', () => {
    expect(logoAReprendre({ logos: { 3: 'data:image/png;base64,AA' } }, { id: 3, logo: src })).toBe(true);
  });
  it('sans logo annoncé : rien à faire', () => {
    expect(logoAReprendre({ logos: {}, logosSrc: {} }, { id: 3, logo: '' })).toBe(false);
  });
});
