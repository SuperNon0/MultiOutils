/** Construit un accélérateur Electron (« Control+Shift+K », « F6 ») depuis un
 *  évènement clavier, ou null (modificateur seul / Échap). */
export function accelFromEvent(e: KeyboardEvent): string | null {
  if (e.key === 'Escape') return null;
  if (['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) return null;
  const parts: string[] = [];
  if (e.ctrlKey) parts.push('Control');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');
  if (e.metaKey) parts.push('Super');
  let key = e.key;
  if (key === ' ') key = 'Space';
  else if (/^Arrow/.test(key)) key = key.replace('Arrow', '');
  else if (key.length === 1) key = key.toUpperCase();
  parts.push(key);
  return parts.join('+');
}
