import { describe, expect, it } from 'vitest';
import { editDistance, suggest, type HistoryEntry } from './search';

const now = new Date(2026, 10, 20);
const names = (q: string, history: HistoryEntry[] = []) => suggest(q, history, now, 8).map((s) => s.name);
const hist = (name: string, count: number, daysAgo = 1): HistoryEntry => ({
  name,
  normalizedName: name.toLowerCase(),
  count,
  lastAt: new Date(now.getTime() - daysAgo * 86_400_000),
});

describe('suggest', () => {
  it('returns nothing for an empty query', () => {
    expect(suggest('  ', [], now)).toEqual([]);
  });

  it('puts the staple first for a short prefix', () => {
    expect(names('mle')[0]).toBe('Mleko');
  });

  it('matches regardless of diacritics and script', () => {
    expect(names('sarg')).toContain('Šargarepa');
    expect(names('шарг')).toContain('Šargarepa');
  });

  it('matches several word prefixes in any order', () => {
    expect(names('smrz gra')).toContain('Smrznuti grašak');
    expect(names('gra smrz')).toContain('Smrznuti grašak');
  });

  it('tolerates one typo when nothing matches exactly', () => {
    expect(names('mleok')).toContain('Mleko');
    expect(names('šargarpa')).toContain('Šargarepa');
  });

  it('tolerates a typo in any word of a multi-word query', () => {
    expect(names('zmrznuti spanac')[0]).toBe('Smrznuti spanać');
    expect(names('smrznuti spanak')[0]).toBe('Smrznuti spanać');
    expect(names('zmrz span')).toContain('Smrznuti spanać');
  });

  it('allows two typos in long words', () => {
    expect(names('šargerapa')).toContain('Šargarepa');
  });

  it('does not use typo tolerance for short queries', () => {
    expect(names('mlk')).not.toContain('Mleko');
  });

  it('ranks the list history above the catalog', () => {
    const history = [hist('Mleko bez laktoze', 6)];
    expect(names('mle', history)[0]).toBe('Mleko bez laktoze');
  });

  it('suggests custom history items that are not in the catalog', () => {
    expect(names('dask', [hist('Daska za seckanje', 1)])).toEqual(['Daska za seckanje']);
  });

  it('surfaces a topic for words like "dohrana": baby food only, not diapers', () => {
    const r = names('dohrana');
    expect(r.length).toBeGreaterThan(0);
    expect(r.some((n) => /formula|kašica|mleko/i.test(n))).toBe(true);
    expect(r).not.toContain('Pelene');
  });

  it('surfaces a whole category for its name', () => {
    expect(names('hemija').length).toBeGreaterThan(0);
  });

  it('respects the limit', () => {
    expect(suggest('s', [], now, 3)).toHaveLength(3);
  });
});

describe('editDistance', () => {
  it.each([
    ['mleko', 'mleko', 0],
    ['mleok', 'mleko', 1],
    ['mleo', 'mleko', 1],
    ['mlekoo', 'mleko', 1],
    ['mlk', 'mleko', 2],
  ])('%s vs %s', (a, b, d) => {
    expect(Math.min(editDistance(a, b), 2)).toBe(d);
  });
});
