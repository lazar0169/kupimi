import type { CategoryId } from './categories';

/** 1 = staple most households buy monthly, 2 = common, 3 = occasional. Drives autocomplete order. */
export type CatalogRank = 1 | 2 | 3;

export interface CatalogItem {
  name: string;
  category: CategoryId;
  icon?: string;
  aliases?: string[];
  rank: CatalogRank;
}
