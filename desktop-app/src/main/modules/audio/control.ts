import type { AudioCommand, AudioControl } from '@multioutils/shared';

export function readAudioControl(value: unknown): AudioControl | null {
  if (typeof value !== 'object' || value === null) return null;
  const input = value as Record<string, unknown>;
  const { action, target } = input;
  if (action === 'stop' || action === 'windows-mixer') return { action };
  if (typeof target !== 'string' || target.length > 512) return null;
  if (action === 'mute' || action === 'play') return { action, target };
  if (action === 'route' && (input.route === 0 || input.route === 1)) return { action, target, route: input.route };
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
  if (action === 'silence' && typeof data.value === 'number' && Number.isInteger(data.value)) return { action, value: data.value };
  if ((action === 'overlap' || action === 'call') && typeof data.value === 'boolean') return { action, value: data.value };
  if (action === 'cable-install' || action === 'sound-settings') return { action };
  if (action === 'cable-rename' && typeof name === 'string' && name.trim() && name.length <= 60) return { action, name: name.trim() };
  if (action === 'route-set' && (data.route === 0 || data.route === 1)) {
    const device = data.device;
    if (device !== undefined && device !== null && (typeof device !== 'string' || device.length > 512)) return null;
    return {
      action, route: data.route,
      name: typeof name === 'string' ? name : undefined,
      device: device === undefined ? undefined : device as string | null
    };
  }
  if (typeof target !== 'string' || target.length > 512) return null;
  switch (action) {
    case 'pin':
    case 'lock':
      return typeof data.value === 'boolean' ? { action, target, value: data.value } : null;
    case 'bank-output': {
      const output = data.output;
      if (output !== null && (typeof output !== 'string' || output.length > 512)) return null;
      return { action, target, output };
    }
    case 'track-output': {
      const output = data.output;
      if (output !== null && (typeof output !== 'string' || output.length > 512)) return null;
      return { action, target, output };
    }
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
        design: typeof data.design === 'string' || data.design === null ? data.design : undefined,
        value: typeof data.value === 'number' && Number.isFinite(data.value) ? data.value : undefined
      };
  }
  return null;
}
