import type { AudioCommand, AudioControl } from '@multioutils/shared';

export function readAudioControl(value: unknown): AudioControl | null {
  if (typeof value !== 'object' || value === null) return null;
  const input = value as Record<string, unknown>;
  const { action, target } = input;
  if (action === 'stop' || action === 'windows-mixer') return { action };
  if (typeof target !== 'string' || target.length > 512) return null;
  if (action === 'mute' || action === 'play') return { action, target };
  if ((action === 'volume' || action === 'step') && typeof input.value === 'number' && Number.isFinite(input.value)) {
    return { action, target, value: input.value };
  }
  return null;
}

export function readAudioCommand(value: unknown): AudioCommand | null {
  const simple = readAudioControl(value);
  if (simple) return simple;
  if (typeof value !== 'object' || value === null) return null;
  const data = value as Record<string, unknown>;
  const { action, target, name, group, icon, before } = data;
  if (action === 'microphone' && target === null) return { action, target };
  if ((action === 'group-add' || action === 'bank-add') && typeof name === 'string') return { action, name };
  if (typeof target !== 'string' || target.length > 512) return null;
  switch (action) {
    case 'pin':
    case 'lock':
      return typeof data.value === 'boolean' ? { action, target, value: data.value } : null;
    case 'microphone':
    case 'clip-remove':
      return { action, target };
    case 'track-group':
      return typeof group === 'string' || group === null ? { action, target, group } : null;
    case 'bank-rename':
      return typeof name === 'string' ? { action, target, name } : null;
    case 'clip-move':
      return typeof before === 'string' || before === null ? { action, target, before } : null;
    case 'clip-edit':
      return {
        action, target,
        name: typeof name === 'string' ? name : undefined,
        icon: typeof icon === 'string' ? icon : undefined,
        value: typeof data.value === 'number' && Number.isFinite(data.value) ? data.value : undefined
      };
  }
  return null;
}
