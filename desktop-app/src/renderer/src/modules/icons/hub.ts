/**
 * Dossier « Hub » de l'atelier : ses icônes partent sur le hub de la Passerelle
 * comme logos de site (seulement leur forme). Au démarrage, puis 5 secondes
 * après le dernier changement de la bibliothèque : silhouette de chaque icône
 * (blanc sur fond transparent, PNG 256 px), et toute la liste envoyée par le
 * main. Rien tant que l'agent du panel n'a pas écrit site.json.
 */
import { HUB_PNG_TAILLE, hubDesigns, hubSignature, hubSilhouette, type IconDesign } from '../../../../common/icons';
import { designSvg, ensureArts, svgToPng } from './art';

const ATTENTE_MS = 5_000;

let minuteur: number | null = null;
let enCours = false;
let encore = false;
/** Empreinte de la dernière liste bien reçue par le hub. */
let envoyee = '';
let derniers: IconDesign[] = [];

async function silhouettes(designs: IconDesign[]): Promise<Array<{ id: string; name: string; png: string }>> {
  const formes = hubDesigns(designs)
    .map((d) => hubSilhouette(d))
    .filter((d): d is IconDesign => !!d);
  await ensureArts(formes.map((d) => d.symbol));
  const out: Array<{ id: string; name: string; png: string }> = [];
  for (const d of formes) {
    try {
      const png = await svgToPng(designSvg(d, HUB_PNG_TAILLE), HUB_PNG_TAILLE);
      out.push({ id: d.id, name: d.name, png: png.replace(/^data:image\/png;base64,/, '') });
    } catch {
      // symbole introuvable ou image illisible : icône sautée
    }
  }
  return out;
}

async function envoyer(): Promise<void> {
  minuteur = null;
  if (enCours) {
    encore = true;
    return;
  }
  enCours = true;
  try {
    const designs = derniers;
    const hub = await window.api.icons.hubPret();
    if (!hub) return;
    const signature = `${hub}|${hubSignature(designs)}`;
    if (signature === envoyee) return;
    const res = await window.api.icons.envoyerHub(await silhouettes(designs));
    if (res.ok) envoyee = signature;
  } catch {
    // le main a noté l'erreur ; nouvel essai au prochain changement
  } finally {
    enCours = false;
    if (encore) {
      encore = false;
      planifier(0);
    }
  }
}

function planifier(delai = ATTENTE_MS): void {
  if (minuteur !== null) window.clearTimeout(minuteur);
  minuteur = window.setTimeout(() => void envoyer(), delai);
}

/** Lancé une fois par le module Icônes. */
export function demarrerEnvoiHub(): void {
  void window.api.icons.state().then((s) => {
    derniers = s.designs;
    planifier(0);
  });
  window.api.icons.onChanged((s) => {
    derniers = s.designs;
    planifier();
  });
  // site.json écrit ou changé par l'agent : ce qui n'est pas encore parti part
  window.api.panel.onChange(() => planifier());
}
