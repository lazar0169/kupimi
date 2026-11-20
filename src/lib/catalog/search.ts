import { CATALOG } from './items';
import { normalize } from './normalize';
import type { CatalogRank } from './types';

export interface HistoryEntry {
  name: string;
  normalizedName: string;
  /** How often it was bought or added on this list. */
  count: number;
  lastAt: Date;
}

export interface Suggestion {
  name: string;
  normalizedName: string;
  fromHistory: boolean;
}

interface Indexed {
  name: string;
  normalizedName: string;
  keys: { key: string; words: string[]; alias: boolean }[];
  rank: CatalogRank;
}

const index = (name: string, aliases: readonly string[] = [], rank: CatalogRank = 2): Indexed => {
  const normalizedName = normalize(name);
  const keys = [normalizedName, ...aliases.map(normalize)].map((key, i) => ({
    key,
    words: key.split(' '),
    alias: i > 0,
  }));
  return { name, normalizedName, keys, rank };
};

const CATALOG_INDEX: Indexed[] = CATALOG.map((c) => index(c.name, c.aliases, c.rank));

const MATCH = { exact: 100, prefix: 75, words: 65, contains: 30, fuzzy: 20 } as const;
const ALIAS_PENALTY = 25;
const RANK_BONUS: Record<CatalogRank, number> = { 1: 20, 2: 8, 3: 0 };
const HISTORY_BONUS = 50;
const RECENT_MS = 30 * 24 * 60 * 60 * 1000;
const FUZZY_MIN_LENGTH = 4;

/** Optimal string alignment distance, giving up once it exceeds `max`. */
export function editDistance(a: string, b: string, max = 1): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    let rowMin = Infinity;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        v = Math.min(v, d[i - 2]![j - 2]! + 1);
      d[i]![j] = v;
      rowMin = Math.min(rowMin, v);
    }
    if (rowMin > max) return max + 1;
  }
  return d[a.length]![b.length]!;
}

/** Typo budget per word: one edit, two for long words. */
const typoBudget = (token: string) => (token.length >= 8 ? 2 : 1);

/** The token is within its typo budget of the start of the word. */
function fuzzyPrefix(token: string, word: string): boolean {
  const max = typoBudget(token);
  for (let n = token.length - max; n <= token.length + max; n++) {
    if (n > 0 && editDistance(token, word.slice(0, n), max) <= max) return true;
  }
  return false;
}

/**
 * Every query token matches a different word of the key, in any order: by prefix, or, when
 * `fuzzy`, with a small typo budget for tokens of 4+ characters.
 */
function tokensMatchWords(tokens: string[], words: string[], fuzzy: boolean): boolean {
  const used = new Set<number>();
  return tokens.every((t) => {
    const ok = (w: string) => w.startsWith(t) || (fuzzy && t.length >= FUZZY_MIN_LENGTH && fuzzyPrefix(t, w));
    const i = words.findIndex((w, j) => !used.has(j) && ok(w));
    if (i < 0) return false;
    used.add(i);
    return true;
  });
}

function matchScore(q: string, tokens: string[], entry: Indexed, fuzzy: boolean): number {
  let best = 0;
  for (const { key, words, alias } of entry.keys) {
    let s = 0;
    if (key === q) s = MATCH.exact;
    else if (key.startsWith(q)) s = MATCH.prefix;
    else if (tokensMatchWords(tokens, words, false)) s = MATCH.words;
    else if (q.length >= 4 && key.includes(q)) s = MATCH.contains;
    else if (fuzzy && tokensMatchWords(tokens, words, true)) s = MATCH.fuzzy;
    if (s > 0 && alias) s -= ALIAS_PENALTY;
    best = Math.max(best, s);
  }
  return best;
}

/**
 * Autocomplete: the list's own history first, then match quality, then how common the item is,
 * then the shorter name. Typo tolerance kicks in only when nothing matches exactly.
 */
export function suggest(query: string, history: readonly HistoryEntry[], now: Date, limit = 6): Suggestion[] {
  const q = normalize(query);
  if (!q) return [];
  const tokens = q.split(' ');

  const historyByName = new Map(history.map((h) => [h.normalizedName, h]));
  const candidates = new Map<string, Indexed>();
  for (const c of CATALOG_INDEX) candidates.set(c.normalizedName, c);
  for (const h of history) {
    if (!candidates.has(h.normalizedName)) candidates.set(h.normalizedName, index(h.name, [], 3));
  }

  const run = (fuzzy: boolean) => {
    const scored: { s: Suggestion; score: number }[] = [];
    for (const c of candidates.values()) {
      const match = matchScore(q, tokens, c, fuzzy);
      if (match === 0) continue;
      const h = historyByName.get(c.normalizedName);
      const historyScore = h
        ? HISTORY_BONUS +
          Math.min(h.count, 10) * 3 +
          (now.getTime() - h.lastAt.getTime() < RECENT_MS ? 10 : 0)
        : 0;
      scored.push({
        s: { name: h?.name ?? c.name, normalizedName: c.normalizedName, fromHistory: !!h },
        score: match + RANK_BONUS[c.rank] + historyScore,
      });
    }
    return scored;
  };

  let scored = run(false);
  if (scored.length === 0 && tokens.some((t) => t.length >= FUZZY_MIN_LENGTH)) scored = run(true);
  return scored
    .sort(
      (a, b) =>
        b.score - a.score || a.s.name.length - b.s.name.length || a.s.name.localeCompare(b.s.name, 'sr-Latn'),
    )
    .slice(0, limit)
    .map((x) => x.s);
}
