/**
 * Le kit de la Passerelle, branché à MultiOutils (charte commune de tous les
 * sites de Noë) : garde (personne vérifiée par la clé du site), adresses
 * communes (/parametres, /sante, /statut, /commun/v1/…, /api/commun/…,
 * manifeste, icônes, /sw.js), Mes données, mise à jour par l'agent.
 *
 * - Identité « Moi seul » : qui passe Authentik peut tout faire, sans comptes
 *   ni rôles. Le site ne lit jamais X-Authentik-* lui-même : c'est le kit.
 * - Adresses ouvertes sans personne vérifiée (`publics`) : seulement celles du
 *   logiciel PC et des Raccourcis iPhone. Elles restent sous jeton « mo_… »
 *   (garde-fou en tête d'apiRouter), sauf GET /api/health.
 * - Pas de Claude (MCP) ni de BotPanel sur ce site.
 *
 * Les fichiers du kit (passerelle-kit/) ne se modifient pas : ils viennent du
 * hub (https://super-nono.cc/kit/node/…).
 */
import path from 'node:path';
import { exporterDonnees, importerDonnees } from './donnees.ts';
import { env } from './env.ts';
import { captureCount } from './html.ts';
import { creerKit, type Kit } from './passerelle-kit/passerelle-kit.ts';
import { lierKit, REGLAGES_ADRESSE, REGLAGES_ENVOIS, reprendreAnciensReglages } from './reglages.ts';

/** Dossier server/ (dist/.. une fois compilé, src/.. en développement). */
export const RACINE = path.resolve(import.meta.dirname, '..');

/** Les seules adresses ouvertes dans le hub (logiciel PC et Raccourcis iPhone). */
export const PUBLICS = ['/api/health', '/api/captures', '/api/clips'];

export function brancherKit(app: Parameters<typeof creerKit>[0]): Kit {
  const kit = creerKit(app, {
    id: 'multioutils',
    nom: 'MultiOutils',
    racine: RACINE,
    donnees: path.join(env.dataDir, 'kit'),
    identite: 'seul',
    nouveautes: path.join(RACINE, 'nouveautes.json'),
    icones: path.join(RACINE, 'public', 'icones'),
    publics: PUBLICS,
    modules: { mcp: false, botpanel: false }
  });

  // La barre (menu, onglets, « Plus », bas de barre) est dessinée par le hub :
  // le site donne seulement ses pages. Paramètres, Aide et Se déconnecter sont
  // déjà en bas de la barre commune. `page` = le data-page de <body> (html.ts).
  kit.menu({ nom: 'Galerie', adresse: '/', icone: 'grid', page: 'galerie', pastille: () => captureCount() });
  kit.menu({ nom: 'Clips', adresse: '/clips', icone: 'layers' });
  kit.menu({ nom: 'Déposer', adresse: '/clips/deposer', icone: 'upload', page: 'deposer' });

  kit.section({
    id: 'jetons',
    titre: "Jetons d'API",
    icone: 'key',
    sous: 'Logiciel PC et Raccourcis iPhone',
    intro:
      "Un jeton relie le logiciel PC (Paramètres → Serveur distant) et les Raccourcis iPhone au site, pour envoyer des captures et des clips. Il n'est montré qu'une fois, à sa création.",
    libre: true
  });
  kit.section({
    id: 'envois',
    titre: 'Envois',
    icone: 'upload',
    sous: "Taille maximale d'un envoi",
    intro: "La limite des captures et des clips envoyés au site, depuis le logiciel PC, l'iPhone ou la page Déposer.",
    reglages: REGLAGES_ENVOIS
  });
  kit.section({
    id: 'adresse',
    titre: 'Adresse',
    icone: 'cloud',
    sous: 'Adresse du site, anciennes adresses',
    intro: "L'adresse du site derrière la passerelle. Le port, l'adresse d'écoute et le dossier des données restent dans le fichier .env.",
    reglages: REGLAGES_ADRESSE
  });

  kit.donnees(exporterDonnees, importerDonnees);
  kit.parcours.push('/clips', '/clips/deposer');

  lierKit(kit);
  const repris = reprendreAnciensReglages(kit);
  if (repris.length) console.log(`Réglages repris de l'ancienne page Réglages : ${repris.join(', ')}`);
  return kit;
}
