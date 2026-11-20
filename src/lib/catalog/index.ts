import { CATALOG } from './items';
import { getCategory, type CategoryId } from './categories';
import { normalize, toDisplayName } from './normalize';
import type { CatalogItem } from './types';

export { CATEGORIES, getCategory, isCategoryId, type Category, type CategoryId } from './categories';
export { normalize, toDisplayName } from './normalize';
export type { CatalogItem } from './types';

interface Entry {
  item: CatalogItem;
  key: string;
  isAlias: boolean;
}

const entries: Entry[] = CATALOG.flatMap((item) => [
  { item, key: normalize(item.name), isAlias: false },
  ...(item.aliases ?? []).map((a) => ({ item, key: normalize(a), isAlias: true })),
]);
const byKey = new Map(entries.map((e) => [e.key, e]));

export interface Resolved {
  name: string;
  normalizedName: string;
  categoryId: CategoryId;
  icon: string;
}

/**
 * Category resolution order: per-list override, then catalog name or alias, then `ostalo`.
 * An exact catalog name match also restores proper diacritics ("sargarepa" -> "Šargarepa").
 */
export function resolve(input: string, overrides: ReadonlyMap<string, CategoryId>): Resolved {
  const normalizedName = normalize(input);
  const hit = byKey.get(normalizedName);
  const name = hit && !hit.isAlias ? hit.item.name : toDisplayName(input);
  const categoryId = overrides.get(normalizedName) ?? hit?.item.category ?? 'ostalo';
  const icon =
    hit?.item.icon && hit.item.category === categoryId ? hit.item.icon : getCategory(categoryId).icon;
  return { name, normalizedName, categoryId, icon };
}

/** Catalog entries whose name or alias contains the query; prefix matches first. */
export function searchCatalog(query: string, limit: number): CatalogItem[] {
  const q = normalize(query);
  if (!q) return [];
  const prefix: CatalogItem[] = [];
  const inner: CatalogItem[] = [];
  const seen = new Set<CatalogItem>();
  for (const e of entries) {
    if (seen.has(e.item)) continue;
    const words = e.key.split(' ');
    if (e.key.startsWith(q) || words.some((w) => w.startsWith(q))) {
      prefix.push(e.item);
      seen.add(e.item);
    } else if (e.key.includes(q)) {
      inner.push(e.item);
      seen.add(e.item);
    }
  }
  return [...prefix, ...inner].slice(0, limit);
}
