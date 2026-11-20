import { describe, expect, it } from 'vitest';
import { computeSuggestions, type PurchaseRecord } from './suggestions';

const DAY = 86_400_000;
const now = new Date(2026, 10, 20, 12, 0);
const ago = (days: number) => new Date(now.getTime() - days * DAY);
const buy = (name: string, ...daysAgo: number[]): PurchaseRecord[] =>
  daysAgo.map((d) => ({ normalizedName: name.toLowerCase(), name, purchasedAt: ago(d) }));

describe('computeSuggestions', () => {
  it('marks an item due when last purchase + average interval has passed', () => {
    // every 7 days, last bought 8 days ago
    const s = computeSuggestions(buy('Mleko', 22, 15, 8), new Set(), now);
    expect(s.due.map((x) => x.name)).toEqual(['Mleko']);
  });

  it('is not due before the average interval passes', () => {
    const s = computeSuggestions(buy('Mleko', 16, 9, 2), new Set(), now);
    expect(s.due).toEqual([]);
    expect(s.frequent.map((x) => x.name)).toEqual(['Mleko']);
  });

  it('needs at least 3 purchases to be due', () => {
    const s = computeSuggestions(buy('Jaja', 30, 20), new Set(), now);
    expect(s.due).toEqual([]);
  });

  it('excludes items already on the list', () => {
    const s = computeSuggestions(buy('Mleko', 22, 15, 8), new Set(['mleko']), now);
    expect(s.due).toEqual([]);
    expect(s.frequent).toEqual([]);
  });

  it('orders frequent by count and does not repeat due items', () => {
    const purchases = [...buy('Hleb', 30, 20, 10, 5, 1), ...buy('Mleko', 22, 15, 8), ...buy('Jaja', 3, 1)];
    const s = computeSuggestions(purchases, new Set(), now);
    expect(s.due.map((x) => x.name)).toEqual(['Mleko']);
    expect(s.frequent.map((x) => x.name)).toEqual(['Hleb', 'Jaja']);
  });

  it('uses the most recent display name', () => {
    const purchases = [
      { normalizedName: 'sargarepa', name: 'sargarepa', purchasedAt: ago(10) },
      { normalizedName: 'sargarepa', name: 'Šargarepa', purchasedAt: ago(1) },
    ];
    expect(computeSuggestions(purchases, new Set(), now).frequent[0]?.name).toBe('Šargarepa');
  });
});
