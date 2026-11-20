import { describe, expect, it } from 'vitest';
import { CATALOG } from './items';
import { CATEGORIES, normalize, resolve, type CategoryId } from './index';

const none = new Map<string, CategoryId>();

describe('catalog data', () => {
  it('has a large catalog with valid categories and ranks', () => {
    expect(CATALOG.length).toBeGreaterThanOrEqual(1500);
    for (const item of CATALOG) expect([1, 2, 3]).toContain(item.rank);
    const ids = new Set(CATEGORIES.map((c) => c.id));
    for (const item of CATALOG) expect(ids).toContain(item.category);
  });

  it('has distinct products as their own entries, not hidden behind aliases', () => {
    const names = new Set(CATALOG.map((i) => normalize(i.name)));
    const required = [
      'Alkoholno sirće',
      'Jabukovo sirće',
      'Alkohol 70%',
      'Labelo',
      'Kupka',
      'Tupferi',
      'Patelina',
      'Proteinski jogurt',
      'Proteinski puding',
      'Tartar sos',
      'Burger sos',
      'Pavlaka za kuvanje',
      'Crveni krompir',
      'Paškanat',
      'Batat',
      'Smrznuti grašak',
      'Smrznuti brokoli',
      'Smrznuta boranija',
      'Bademovo mleko',
      'Grašak',
    ];
    for (const name of required) expect(names, name).toContain(normalize(name));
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
