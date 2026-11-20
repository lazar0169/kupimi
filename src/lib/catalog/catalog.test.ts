import { describe, expect, it } from 'vitest';
import { CATALOG } from './items';
import { CATEGORIES, normalize, resolve, searchCatalog, type CategoryId } from './index';

const none = new Map<string, CategoryId>();

describe('catalog data', () => {
  it('has 350-400 items with valid categories', () => {
    expect(CATALOG.length).toBeGreaterThanOrEqual(350);
    expect(CATALOG.length).toBeLessThanOrEqual(400);
    const ids = new Set(CATEGORIES.map((c) => c.id));
    for (const item of CATALOG) expect(ids).toContain(item.category);
  });

  it('has no normalized collisions across names and aliases', () => {
    const keys = CATALOG.flatMap((i) => [i.name, ...(i.aliases ?? [])]).map(normalize);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('resolve', () => {
  it('matches Latin, unaccented and Cyrillic input to the same catalog item', () => {
    for (const input of ['Šargarepa', 'sargarepa', 'шаргарепа']) {
      expect(resolve(input, none)).toMatchObject({
        name: 'Šargarepa',
        normalizedName: 'sargarepa',
        categoryId: 'voce-povrce',
      });
    }
  });

  it('matches aliases but keeps what the user typed', () => {
    const alias = CATALOG.find((i) => i.aliases?.length)!;
    const r = resolve(alias.aliases![0]!, none);
    expect(r.categoryId).toBe(alias.category);
  });

  it('prefers a list override over the catalog', () => {
    const r = resolve('Šargarepa', new Map([['sargarepa', 'smrznuto' as CategoryId]]));
    expect(r.categoryId).toBe('smrznuto');
    expect(r.icon).toBe('🧊');
  });

  it('falls back to ostalo for unknown items', () => {
    expect(resolve('  nešto   čudno ', none)).toEqual({
      name: 'Nešto čudno',
      normalizedName: 'nesto cudno',
      categoryId: 'ostalo',
      icon: '🛒',
    });
  });
});

describe('searchCatalog', () => {
  it('finds by prefix regardless of script and diacritics', () => {
    expect(searchCatalog('sarg', 5).map((i) => i.name)).toContain('Šargarepa');
    expect(searchCatalog('шарг', 5).map((i) => i.name)).toContain('Šargarepa');
  });

  it('returns nothing for empty input and respects the limit', () => {
    expect(searchCatalog('  ', 5)).toEqual([]);
    expect(searchCatalog('a', 3)).toHaveLength(3);
  });
});
