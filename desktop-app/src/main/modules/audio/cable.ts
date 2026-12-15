import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { AudioDevice } from '@multioutils/shared';

/** Nom donné au micro virtuel après son installation (celui qu'on choisit dans Discord). */
export const CABLE_NAME = 'Micro MultiOutils';

/** Page officielle de VB-Cable (gratuit, signé ; sa licence interdit de l'embarquer dans notre installeur). */
export const CABLE_PAGE = 'https://vb-audio.com/Cable/';
const CABLE_FALLBACK = 'https://download.vb-audio.com/Download_CABLE/VBCABLE_Driver_Pack45.zip';

/**
 * Le nom Windows d'un périphérique est « Nom (Adaptateur) ». Renommer le micro
 * dans Windows ne change que la première partie : on reconnaît VB-Cable par
 * son adaptateur, et par son nom d'origine à défaut.
 */
export function findCable(outputs: AudioDevice[], inputs: AudioDevice[]): { input?: AudioDevice; output?: AudioDevice } {
  const adapter = /VB-Audio Virtual Cable/i;
  return {
    input: outputs.find((item) => adapter.test(item.name)) ?? outputs.find((item) => /^CABLE Input\b/i.test(item.name)),
    output: inputs.find((item) => adapter.test(item.name)) ?? inputs.find((item) => /^CABLE Output\b/i.test(item.name))
  };
}

/** Lien de téléchargement trouvé sur la page officielle (le numéro de version change). */
export function cableDownloadUrl(page: string): string | null {
  const match = page.match(/https?:\/\/download\.vb-audio\.com\/Download_CABLE\/VBCABLE_Driver_Pack\d+\.zip/i)
    ?? page.match(/["'](\/?Download_CABLE\/VBCABLE_Driver_Pack\d+\.zip)["']/i);
  if (!match) return null;
  return match[0].startsWith('http') ? match[0] : 'https://download.vb-audio.com/' + match[1].replace(/^\//, '');
}

/** Raisons d'échec affichées à l'écran (clé i18n audio.cableError.<raison>). */
export type CableFailure = 'download' | 'signature' | 'refused' | 'failed';

export class CableError extends Error {
  constructor(readonly reason: CableFailure, detail?: string) {
    super(detail ? `cable-${reason}: ${detail}` : `cable-${reason}`);
  }
}

/** Code de sortie du script PowerShell → raison. */
export function cableFailure(code: number | null): CableFailure {
  return code === 2 ? 'signature' : code === 3 ? 'refused' : 'failed';
}

function powershell(script: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script], {
      windowsHide: true
    });
    let error = '';
    child.stderr.on('data', (chunk: Buffer) => { error += chunk.toString(); });
    child.on('error', (cause) => reject(new CableError('failed', cause.message)));
    child.on('exit', (code) => code === 0 ? resolve() : reject(new CableError(cableFailure(code), error.trim() || String(code))));
  });
}

const quote = (value: string): string => "'" + value.replace(/'/g, "''") + "'";

/**
 * Script lancé après le téléchargement : décompresse, retrouve l'installeur
 * (même rangé dans un sous-dossier), vérifie qu'il est signé par VB-Audio,
 * puis l'ouvre en administrateur. Windows affiche sa demande d'accord, puis la
 * fenêtre de VB-Cable avec son bouton « Install Driver ».
 */
export function cableScript(folder: string, zip: string): string {
  return [
    '$ErrorActionPreference = "Stop"',
    `Expand-Archive -LiteralPath ${quote(zip)} -DestinationPath ${quote(folder)} -Force`,
    `$name = if ([Environment]::Is64BitOperatingSystem) { 'VBCABLE_Setup_x64.exe' } else { 'VBCABLE_Setup.exe' }`,
    `$setup = Get-ChildItem -LiteralPath ${quote(folder)} -Recurse -Filter $name | Select-Object -First 1`,
    'if (-not $setup) { exit 4 }',
    '$signature = Get-AuthenticodeSignature -LiteralPath $setup.FullName',
    'if ($signature.Status -ne "Valid" -or $signature.SignerCertificate.Subject -notmatch "VB-Audio|Burel") { exit 2 }',
    // Code 1223 : la demande d'administrateur a été refusée.
    'try { Start-Process -FilePath $setup.FullName -WorkingDirectory $setup.DirectoryName -Verb RunAs -Wait } ' +
      'catch { $e = $_.Exception; while ($e) { if ($e.NativeErrorCode -eq 1223) { exit 3 }; $e = $e.InnerException }; throw }'
  ].join('; ');
}

/**
 * Télécharge VB-Cable depuis son site (par Electron : mêmes réglages réseau
 * que le reste de l'appli), puis lance son installeur officiel.
 */
export async function installCable(download: (url: string) => Promise<Response>): Promise<void> {
  if (process.platform !== 'win32') throw new Error('audio-unsupported');
  let url = CABLE_FALLBACK;
  try {
    const page = await download(CABLE_PAGE);
    if (page.ok) url = cableDownloadUrl(await page.text()) ?? CABLE_FALLBACK;
  } catch { /* page injoignable : lien connu */ }
  const folder = await mkdtemp(path.join(tmpdir(), 'multioutils-cable-'));
  const zip = path.join(folder, 'cable.zip');
  try {
    let data: Buffer;
    try {
      const response = await download(url);
      if (!response.ok) throw new Error('HTTP ' + response.status);
      data = Buffer.from(await response.arrayBuffer());
    } catch (cause) {
      throw new CableError('download', (cause as Error).message);
    }
    // Un zip commence toujours par « PK ».
    if (data.length < 1000 || data[0] !== 0x50 || data[1] !== 0x4b) throw new CableError('download', 'not a zip');
    await writeFile(zip, data);
    await powershell(cableScript(folder, zip));
  } finally {
    await rm(folder, { recursive: true, force: true }).catch(() => undefined);
  }
}
