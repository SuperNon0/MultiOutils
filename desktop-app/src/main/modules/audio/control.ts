import type { AudioCommand, AudioControl } from '@multioutils/shared';

export function readAudioControl(value: unknown): AudioControl | null {
  if (typeof value !== 'object' || value === null) return null;
  const input = value as Record<string, unknown>;
  const { action, target } = input;
  if (typeof target !== 'string' || target.length > 512) return null;
  if (action === 'mute') return { action, target };
  if ((action === 'volume' || action === 'step') && typeof input.value === 'number' && Number.isFinite(input.value)) {
    return { action, target, value: input.value };
  }
  return null;
}

export function readAudioCommand(value: unknown): AudioCommand | null {
  const simple = readAudioControl(value);
  if (simple) return simple;
  if (typeof value !== 'object' || value === null) return null;
  const { action, target, value: pinned } = value as Record<string, unknown>;
  if (action === 'pin' && typeof target === 'string' && target.length <= 512 && typeof pinned === 'boolean') {
    return { action, target, value: pinned };
  }
  return null;
}
