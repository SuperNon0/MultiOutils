/**
 * État de « Mes sites » dans la fenêtre principale (main/passerelle/sites.ts) :
 * la liste rangée, les pages de chaque site, l'état des vues et les logos.
 */
import { useEffect, useRef, useState } from 'react';
import type { EtatSites, SiteLanceur } from '../../../../common/passerelle';

const VIDE: EtatSites = {
  hub: 'https://super-nono.cc',
  sites: [],
  tous: [],
  cache: true,
  connexion: false,
  horsLigne: false,
  pages: {},
  vues: [],
  actif: null,
  aCote: null
};

export interface SitesHook {
  etat: EtatSites;
  logos: Record<number, string>;
}

export function useSites(): SitesHook {
  const [etat, setEtat] = useState<EtatSites>(VIDE);
  const [logos, setLogos] = useState<Record<number, string>>({});
  const logosRef = useRef(logos);
  logosRef.current = logos;
  const essais = useRef(new Set<number>());
  useEffect(() => {
    let vivant = true;
    const lire = (): void =>
      void window.api.sites.etat().then((r) => {
        if (!vivant) return;
        setEtat(r.etat);
        setLogos(r.logos);
      });
    lire();
    const off = window.api.sites.onEtat((e) => {
      setEtat(e);
      // un logo pas encore reçu : relu (une fois par site et par état)
      const manque = e.tous.filter((s) => s.logo && !(s.id in logosRef.current) && !essais.current.has(s.id));
      if (manque.length) {
        manque.forEach((s) => essais.current.add(s.id));
        window.setTimeout(lire, 3000);
      }
    });
    return () => {
      vivant = false;
      off();
    };
  }, []);
  return { etat, logos };
}

/** Nom affiché d'un site ; le hub est marqué « (hub) ». */
export function nomSite(s: SiteLanceur, hub: string): string {
  return s.id === 0 && !/hub/i.test(s.nom) ? `${s.nom} (${hub})` : s.nom;
}

/** Le hub (numéro 0), même avant la première liste. */
export function hubDe(etat: EtatSites): SiteLanceur {
  return (
    etat.tous.find((s) => s.id === 0) ?? {
      id: 0,
      nom: 'Passerelle',
      adresse: `${etat.hub}/`,
      logo: '',
      couleur: 'lavande',
      icone: 'home',
      ordre: 0,
      etat: 'ok',
      version: '',
      nouvelle_version: ''
    }
  );
}
