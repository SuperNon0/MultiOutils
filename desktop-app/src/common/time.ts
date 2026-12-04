/** Temps des passages audio (éditeur de découpe). */

/** 75.25 → « 1:15.2 » */
export function formatTime(seconds: number): string {
  const total = Math.max(0, seconds);
  const minutes = Math.floor(total / 60);
  const rest = total - minutes * 60;
  return `${minutes}:${rest.toFixed(1).padStart(4, '0')}`;
}

/** « 1:15.2 », « 75.2 » ou « 1:02:03 » → secondes (null si illisible). */
export function parseTime(text: string): number | null {
  const parts = text.trim().replace(',', '.').split(':');
  if (!parts.length || parts.length > 3 || parts.some((part) => !/^\d+(\.\d+)?$/.test(part))) return null;
  return parts.reduce((total, part) => total * 60 + Number(part), 0);
}
