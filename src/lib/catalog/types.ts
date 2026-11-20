import type { CategoryId } from './categories';

export interface CatalogItem {
  name: string;
  category: CategoryId;
  icon?: string;
  aliases?: string[];
}
