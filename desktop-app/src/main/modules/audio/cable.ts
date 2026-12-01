import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { AudioDevice } from '@multioutils/shared';

/** Page officielle de VB-Cable (gratuit, signé ; sa licence interdit de l'embarquer dans notre installeur). */
/** Nom donné au micro virtuel après son installation (celui qu'on choisit dans Discord). */
export const CABLE_NAME = 'Micro MultiOutils';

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

function powershell(script: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script], {
      windowsHide: true
    });
    let error = '';
    child.stderr.on('data', (chunk: Buffer) => { error += chunk.toString(); });
    child.on('error', reject);
    child.on('exit', (code) => code === 0 ? resolve() : reject(new Error(error.trim() || 'cable-install ' + code)));
  });
}

const quote = (value: string): string => "'" + value.replace(/'/g, "''") + "'";

/**
 * Télécharge VB-Cable depuis son site, vérifie que l'installeur est signé par
 * VB-Audio, puis le lance en administrateur (Windows demande une confirmation).
 */
export async function installCable(fetchText: (url: string) => Promise<string>): Promise<void> {
  if (process.platform !== 'win32') throw new Error('audio-unsupported');
  let url = CABLE_FALLBACK;
  try {
    url = cableDownloadUrl(await fetchText(CABLE_PAGE)) ?? CABLE_FALLBACK;
  } catch { /* page injoignable : lien connu */ }
  const folder = await mkdtemp(path.join(tmpdir(), 'multioutils-cable-'));
  const zip = path.join(folder, 'cable.zip');
  try {
    await powershell([
      '$ErrorActionPreference = "Stop"',
      `Invoke-WebRequest -UseBasicParsing -Uri ${quote(url)} -OutFile ${quote(zip)}`,
      `Expand-Archive -Path ${quote(zip)} -DestinationPath ${quote(folder)} -Force`,
      `$setup = Join-Path ${quote(folder)} $(if ([Environment]::Is64BitOperatingSystem) { 'VBCABLE_Setup_x64.exe' } else { 'VBCABLE_Setup.exe' })`,
      '$signature = Get-AuthenticodeSignature $setup',
      'if ($signature.Status -ne "Valid" -or $signature.SignerCertificate.Subject -notmatch "VB-Audio|Vincent Burel") { throw "signature" }',
      // -i -h : installation sans fenêtre ; Windows affiche la demande d'administrateur.
      'Start-Process -FilePath $setup -ArgumentList "-i","-h" -Verb RunAs -Wait'
    ].join('; '));
  } finally {
    await rm(folder, { recursive: true, force: true }).catch(() => undefined);
  }
}
