/**
 * Code QR (texte court : l'adresse d'une page), dessiné par le site lui-même :
 * rien n'est demandé à un service extérieur. Norme ISO/IEC 18004, mode octet,
 * correction « M » (environ 15 % du dessin peut être caché), versions 1 à 10.
 */

/** Octets de correction par bloc, puis nombre de blocs, pour les versions 1 à 10 en « M ». */
const CORRECTION = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
const BLOCS = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5];

function octetsBruts(v: number): number {
  let bits = (16 * v + 128) * v + 64;
  if (v >= 2) {
    const n = Math.floor(v / 7) + 2;
    bits -= (25 * n - 10) * n - 55;
    if (v >= 7) bits -= 36;
  }
  return Math.floor(bits / 8);
}

/** Produit dans le corps de Galois GF(2^8 / 0x11D). */
function produit(x: number, y: number): number {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z;
}

function diviseur(degre: number): number[] {
  const res = new Array<number>(degre).fill(0);
  res[degre - 1] = 1;
  let racine = 1;
  for (let i = 0; i < degre; i++) {
    for (let j = 0; j < degre; j++) {
      res[j] = produit(res[j], racine);
      if (j + 1 < degre) res[j] ^= res[j + 1];
    }
    racine = produit(racine, 2);
  }
  return res;
}

function reste(donnees: number[], div: number[]): number[] {
  const res = new Array<number>(div.length).fill(0);
  for (const b of donnees) {
    const f = b ^ (res.shift() as number);
    res.push(0);
    div.forEach((c, i) => {
      res[i] ^= produit(c, f);
    });
  }
  return res;
}

/** Le code QR d'un texte : une grille carrée, vrai = case noire. */
export function codeQr(texte: string): boolean[][] {
  const octets = [...Buffer.from(texte, 'utf8')];
  const utiles = (v: number): number => octetsBruts(v) - CORRECTION[v - 1] * BLOCS[v - 1];
  let version = 1;
  while (version <= 10 && utiles(version) * 8 < 4 + (version < 10 ? 8 : 16) + octets.length * 8) version++;
  if (version > 10) throw new Error('Texte trop long pour un code QR.');

  // Suite de bits : mode octet, longueur, contenu, puis remplissage.
  const bits: number[] = [];
  const ajouter = (valeur: number, n: number): void => {
    for (let i = n - 1; i >= 0; i--) bits.push((valeur >>> i) & 1);
  };
  ajouter(4, 4);
  ajouter(octets.length, version < 10 ? 8 : 16);
  for (const b of octets) ajouter(b, 8);
  const capacite = utiles(version) * 8;
  ajouter(0, Math.min(4, capacite - bits.length));
  ajouter(0, (8 - (bits.length % 8)) % 8);
  for (let bourre = 0xec; bits.length < capacite; bourre ^= 0xec ^ 0x11) ajouter(bourre, 8);
  const donnees: number[] = [];
  for (let i = 0; i < bits.length; i += 8) donnees.push(parseInt(bits.slice(i, i + 8).join(''), 2));

  // Blocs avec leur correction, puis entrelacés.
  const nBlocs = BLOCS[version - 1];
  const nCorr = CORRECTION[version - 1];
  const bruts = octetsBruts(version);
  const nCourts = nBlocs - (bruts % nBlocs);
  const tailleCourt = Math.floor(bruts / nBlocs);
  const div = diviseur(nCorr);
  const blocs: number[][] = [];
  for (let i = 0, k = 0; i < nBlocs; i++) {
    const morceau = donnees.slice(k, k + tailleCourt - nCorr + (i < nCourts ? 0 : 1));
    k += morceau.length;
    const corr = reste(morceau, div);
    if (i < nCourts) morceau.push(-1); // case vide, sautée plus bas
    blocs.push(morceau.concat(corr));
  }
  const flux: number[] = [];
  for (let i = 0; i < blocs[0].length; i++) for (const b of blocs) if (b[i] >= 0) flux.push(b[i]);

  const taille = version * 4 + 17;
  const cases = Array.from({ length: taille }, () => new Array<boolean>(taille).fill(false));
  const fixes = Array.from({ length: taille }, () => new Array<boolean>(taille).fill(false));
  const poser = (x: number, y: number, noir: boolean): void => {
    cases[y][x] = noir;
    fixes[y][x] = true;
  };
  const bit = (v: number, i: number): boolean => ((v >>> i) & 1) !== 0;

  // Repères : pointillés, trois coins, petits carrés d'alignement.
  for (let i = 0; i < taille; i++) {
    poser(6, i, i % 2 === 0);
    poser(i, 6, i % 2 === 0);
  }
  for (const [cx, cy] of [[3, 3], [taille - 4, 3], [3, taille - 4]]) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        const x = cx + dx;
        const y = cy + dy;
        if (x >= 0 && x < taille && y >= 0 && y < taille) poser(x, y, d !== 2 && d !== 4);
      }
    }
  }
  if (version > 1) {
    const n = Math.floor(version / 7) + 2;
    const pas = n === 2 ? taille - 13 : Math.ceil((taille - 13) / (2 * n - 2)) * 2;
    const pos = [6];
    for (let p = taille - 7; pos.length < n; p -= pas) pos.splice(1, 0, p);
    pos.forEach((cx, i) =>
      pos.forEach((cy, j) => {
        if ((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0)) return;
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) poser(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      })
    );
  }
  const poserFormat = (masque: number): void => {
    const d = masque; // niveau « M » = 00
    let r = d;
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const f = ((d << 10) | r) ^ 0x5412;
    for (let i = 0; i <= 5; i++) poser(8, i, bit(f, i));
    poser(8, 7, bit(f, 6));
    poser(8, 8, bit(f, 7));
    poser(7, 8, bit(f, 8));
    for (let i = 9; i < 15; i++) poser(14 - i, 8, bit(f, i));
    for (let i = 0; i < 8; i++) poser(taille - 1 - i, 8, bit(f, i));
    for (let i = 8; i < 15; i++) poser(8, taille - 15 + i, bit(f, i));
    poser(8, taille - 8, true);
  };
  poserFormat(0);
  if (version >= 7) {
    let r = version;
    for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
    const v = (version << 12) | r;
    for (let i = 0; i < 18; i++) {
      const a = taille - 11 + (i % 3);
      const b = Math.floor(i / 3);
      poser(a, b, bit(v, i));
      poser(b, a, bit(v, i));
    }
  }

  // Contenu, en zigzag depuis le coin bas droit.
  let k = 0;
  for (let droite = taille - 1; droite >= 1; droite -= 2) {
    if (droite === 6) droite = 5;
    for (let v = 0; v < taille; v++) {
      for (let j = 0; j < 2; j++) {
        const x = droite - j;
        const y = ((droite + 1) & 2) === 0 ? taille - 1 - v : v;
        if (!fixes[y][x] && k < flux.length * 8) {
          cases[y][x] = bit(flux[k >>> 3], 7 - (k & 7));
          k++;
        }
      }
    }
  }

  // Le masque qui donne le dessin le plus facile à lire.
  const MASQUES: Array<(x: number, y: number) => boolean> = [
    (x, y) => (x + y) % 2 === 0,
    (_x, y) => y % 2 === 0,
    (x) => x % 3 === 0,
    (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
    (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
    (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0
  ];
  const masquer = (m: number): void => {
    for (let y = 0; y < taille; y++) {
      for (let x = 0; x < taille; x++) if (!fixes[y][x] && MASQUES[m](x, y)) cases[y][x] = !cases[y][x];
    }
  };
  let meilleur = 0;
  let mini = Infinity;
  for (let m = 0; m < 8; m++) {
    masquer(m);
    poserFormat(m);
    const p = penalite(cases);
    if (p < mini) {
      mini = p;
      meilleur = m;
    }
    masquer(m);
  }
  masquer(meilleur);
  poserFormat(meilleur);
  return cases;
}

function penalite(cases: boolean[][]): number {
  const n = cases.length;
  let total = 0;
  let noirs = 0;
  const FAUX_REPERES = ['10111010000', '00001011101'];
  for (const lire of [(a: number, b: number) => cases[a][b], (a: number, b: number) => cases[b][a]]) {
    for (let a = 0; a < n; a++) {
      let ligne = '';
      for (let b = 0; b < n; b++) ligne += lire(a, b) ? '1' : '0';
      for (const suite of ligne.match(/0{5,}|1{5,}/g) ?? []) total += suite.length - 2;
      for (const repere of FAUX_REPERES) {
        for (let i = ligne.indexOf(repere); i >= 0; i = ligne.indexOf(repere, i + 1)) total += 40;
      }
    }
  }
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const c = cases[y][x];
      if (c) noirs++;
      if (x + 1 < n && y + 1 < n && c === cases[y][x + 1] && c === cases[y + 1][x] && c === cases[y + 1][x + 1]) total += 3;
    }
  }
  return total + Math.floor(Math.abs((noirs * 20) / (n * n) - 10)) * 10;
}

/** Le même code en image SVG, avec sa marge blanche (noir sur blanc dans les deux thèmes). */
export function qrSvg(texte: string): string {
  const cases = codeQr(texte);
  const marge = 4;
  const n = cases.length + marge * 2;
  let d = '';
  cases.forEach((ligne, y) =>
    ligne.forEach((noir, x) => {
      if (noir) d += `M${x + marge} ${y + marge}h1v1h-1z`;
    })
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n * 8}" height="${n * 8}" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path d="${d}"/></svg>`;
}
