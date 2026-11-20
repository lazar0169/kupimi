const CYRILLIC: Record<string, string> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  д: 'd',
  ђ: 'dj',
  е: 'e',
  ж: 'z',
  з: 'z',
  и: 'i',
  ј: 'j',
  к: 'k',
  л: 'l',
  љ: 'lj',
  м: 'm',
  н: 'n',
  њ: 'nj',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  ћ: 'c',
  у: 'u',
  ф: 'f',
  х: 'h',
  ц: 'c',
  ч: 'c',
  џ: 'dz',
  ш: 's',
};

/** Canonical form for search, matching, overrides and history. Never shown to users. */
export function normalize(input: string): string {
  const lower = input.trim().toLowerCase().replace(/\s+/g, ' ');
  let out = '';
  for (const ch of lower) out += CYRILLIC[ch] ?? ch;
  return out.replace(/đ/g, 'dj').normalize('NFD').replace(/\p{M}/gu, '');
}

/** Display form for free text the user typed: trimmed, single spaces, first letter upper case. */
export function toDisplayName(input: string): string {
  const clean = input.trim().replace(/\s+/g, ' ');
  return clean.charAt(0).toLocaleUpperCase('sr-Latn') + clean.slice(1);
}
