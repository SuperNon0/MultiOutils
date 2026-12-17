#!/usr/bin/env node
/**
 * Met à jour la copie de SECOURS de l'interface commune livrée dans
 * l'installeur (resources/commun/v1/). Le logiciel s'en sert seulement quand
 * l'agent n'a pas encore copié celle du hub (premier lancement, pas d'agent).
 *
 *   node scripts/copier-commun.mjs --hub https://super-nono.cc
 *       copie /commun/v1/ du hub, fichier par fichier, vérifiés par le manifeste ;
 *   node scripts/copier-commun.mjs --depot ../chemin/vers/site
 *       la refait depuis un clone du dépôt SuperNon0/site (comme le hub la publie).
 *
 * Seuls les fichiers utiles au logiciel sont gardés : commun.css (polices +
 * Encre + dessin commun), les polices et le sprite d'icônes.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ICI = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const SORTIE = path.join(ICI, '..', 'resources', 'commun', 'v1');
const GARDER = /^(commun\.css|icones\.svg|polices\/[a-z0-9._-]+\.woff2)$/;

const args = process.argv.slice(2);
const val = (nom) => {
  const i = args.indexOf(nom);
  return i >= 0 ? args[i + 1] : undefined;
};
const sha = (b) => createHash('sha256').update(b).digest('hex');

async function depuisHub(hub) {
  const base = `${hub.replace(/\/+$/, '')}/commun/v1/`;
  const m = await (await fetch(base + 'manifeste.json')).json();
  const contenus = {};
  for (const [chemin, f] of Object.entries(m.fichiers)) {
    if (!GARDER.test(chemin)) continue;
    const b = Buffer.from(await (await fetch(base + chemin)).arrayBuffer());
    if (sha(b) !== f.sha256) throw new Error(`${chemin} ne correspond pas au manifeste`);
    contenus[chemin] = b;
  }
  return { contenus, origine: `${hub} (empreinte ${m.empreinte})` };
}

function depuisDepot(depot) {
  const hub = path.join(depot, 'passerelle', 'hub', 'hub');
  const encre = path.join(hub, 'static', 'encre');
  const v1 = path.join(hub, 'commun', 'v1');
  const lire = (...p) => fs.readFileSync(path.join(...p));
  const contenus = {
    // même assemblage que modules/commun/__init__.py (_v1)
    'commun.css': Buffer.concat([lire(encre, 'polices.css'), Buffer.from('\n'), lire(encre, 'encre.css'), Buffer.from('\n'), lire(v1, 'rendu.css')]),
    'icones.svg': lire(encre, 'icones.svg')
  };
  for (const p of fs.readdirSync(path.join(encre, 'polices'))) {
    if (p.endsWith('.woff2')) contenus[`polices/${p}`] = lire(encre, 'polices', p);
  }
  return { contenus, origine: `dépôt ${path.resolve(depot)}` };
}

const hub = val('--hub');
const depot = val('--depot');
if (!hub && !depot) {
  console.error('usage : copier-commun.mjs --hub https://super-nono.cc | --depot <clone de SuperNon0/site>');
  process.exit(2);
}
const { contenus, origine } = hub ? await depuisHub(hub) : depuisDepot(depot);
fs.rmSync(SORTIE, { recursive: true, force: true });
const fichiers = {};
for (const [chemin, b] of Object.entries(contenus).sort()) {
  const dest = path.join(SORTIE, ...chemin.split('/'));
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, b);
  fichiers[chemin] = { sha256: sha(b), taille: b.length };
}
const resume = Object.entries(fichiers).map(([c, f]) => `${c}:${f.sha256}`).join('\n');
const manifeste = {
  format: 1,
  version: 'v1',
  empreinte: sha(Buffer.from(resume)).slice(0, 16),
  secours: true,
  origine,
  fichiers
};
fs.writeFileSync(path.join(SORTIE, 'manifeste.json'), JSON.stringify(manifeste, null, 2) + '\n');
console.log(`Copie de secours écrite (${Object.keys(fichiers).length} fichiers) depuis ${origine}`);
