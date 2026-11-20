const COUNT = 7;

/** Stable accent color for a list, as a CSS variable reference (see --kp-list-* tokens). */
export function listColor(listId: string): string {
  let h = 0;
  for (const ch of listId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return `var(--kp-list-${(h % COUNT) + 1})`;
}
