import { buildProfileArchive } from '../ha/profile-zip';
import { profileManifest } from './layout';

export function buildAudioProfile(): Uint8Array {
  return buildProfileArchive('28ED188F-D106-4F46-89E5-0A13EB0F4B0C', profileManifest());
}
