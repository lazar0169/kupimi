import { CATALOG } from './items';
import { getCategory, type CategoryId } from './categories';
import { normalize, toDisplayName } from './normalize';
import type { CatalogItem } from './types';

export { CATEGORIES, getCategory, isCategoryId, type Category, type CategoryId } from './categories';
export { normalize, toDisplayName } from './normalize';
export type { CatalogItem, CatalogRank } from './types';
export { suggest, type HistoryEntry, type Suggestion } from './search';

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
