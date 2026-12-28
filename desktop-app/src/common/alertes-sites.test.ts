import { describe, expect, it } from 'vitest';
import { apresEchec, apresLecture, memoireVide } from './alertes-sites';
import type { EtatSite, SiteLanceur } from './passerelle';

const site = (id: number, nom: string, etat: EtatSite): SiteLanceur => ({
  id,
  nom,
  adresse: `https://${nom.toLowerCase()}.exemple.fr/`,
  logo: '',
  couleur: 'lavande',
  icone: 'home',
  ordre: id,
  etat,
  version: '1.0.0',
  nouvelle_version: ''
});

describe('alertes des sites', () => {
  it('premier passage : seuls les sites déjà en panne sont signalés', () => {
    const r = apresLecture(memoireVide(), [site(1, 'Cine', 'ok'), site(2, 'Fuel', 'panne'), site(3, 'Bot', 'maintenance')]);
    expect(r.alertes).toEqual([{ type: 'panne', id: 2, nom: 'Fuel' }]);
  });

  it('une panne puis son retour, une seule fois chacun', () => {
    let m = apresLecture(memoireVide(), [site(1, 'Cine', 'ok')]).memoire;
    let r = apresLecture(m, [site(1, 'Cine', 'panne')]);
    expect(r.alertes).toEqual([{ type: 'panne', id: 1, nom: 'Cine' }]);
    m = r.memoire;
    r = apresLecture(m, [site(1, 'Cine', 'panne')]);
    expect(r.alertes).toEqual([]);
    r = apresLecture(r.memoire, [site(1, 'Cine', 'ok')]);
    expect(r.alertes).toEqual([{ type: 'retour', id: 1, nom: 'Cine' }]);
  });

  it('une maintenance ne prévient pas, mais la fin d’une panne en maintenance oui', () => {
    let r = apresLecture(memoireVide(), [site(1, 'Cine', 'ok')]);
    r = apresLecture(r.memoire, [site(1, 'Cine', 'maintenance')]);
    expect(r.alertes).toEqual([]);
    r = apresLecture(r.memoire, [site(1, 'Cine', 'panne')]);
    r = apresLecture(r.memoire, [site(1, 'Cine', 'maintenance')]);
    expect(r.alertes).toEqual([{ type: 'retour', id: 1, nom: 'Cine' }]);
  });

  it('le hub : prévient après deux échecs, seulement avec Internet, puis son retour', () => {
    let m = apresLecture(memoireVide(), [site(1, 'Cine', 'ok')]).memoire;
    let e = apresEchec(m, true);
    expect(e.alertes).toEqual([]);
    e = apresEchec(e.memoire, true);
    expect(e.alertes).toEqual([{ type: 'hub-panne' }]);
    e = apresEchec(e.memoire, true);
    expect(e.alertes).toEqual([]);
    m = e.memoire;
    const r = apresLecture(m, [site(1, 'Cine', 'ok')]);
    expect(r.alertes).toEqual([{ type: 'hub-retour' }]);
    expect(r.memoire.hubSignale).toBe(false);
  });

  it('sans Internet, le hub n’est pas accusé', () => {
    let e = apresEchec(memoireVide(), false);
    e = apresEchec(e.memoire, false);
    e = apresEchec(e.memoire, false);
    expect(e.alertes).toEqual([]);
  });

  it('les états des sites sont gardés pendant que le hub ne répond pas', () => {
    let m = apresLecture(memoireVide(), [site(1, 'Cine', 'panne')]).memoire;
    m = apresEchec(m, true).memoire;
    const r = apresLecture(m, [site(1, 'Cine', 'panne')]);
    expect(r.alertes).toEqual([]);
  });
});
