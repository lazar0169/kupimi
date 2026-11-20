import type { CategoryId } from '$lib/catalog';

export interface Session {
  userId: string;
  email: string;
}

export interface Profile {
  id: string;
  email: string;
  displayName: string;
  approved: boolean;
}

export interface Member {
  userId: string;
  displayName: string;
  joinedAt: Date;
}

export interface List {
  id: string;
  name: string;
  inviteCode: string;
  createdAt: Date;
  lastActivityAt: Date;
  lastActivityBy: string | null;
  members: Member[];
}

export interface Item {
  id: string;
  listId: string;
  name: string;
  normalizedName: string;
  categoryId: CategoryId;
  icon: string;
  quantity: string | null;
  note: string | null;
  checked: boolean;
  checkedAt: Date | null;
  createdBy: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Purchase {
  id: string;
  listId: string;
  normalizedName: string;
  name: string;
  purchasedAt: Date;
}

export interface CategoryOverride {
  listId: string;
  normalizedName: string;
  categoryId: CategoryId;
}

/** Everything the signed-in user can see. Fetched and cached as a whole. */
export interface Snapshot {
  lists: List[];
  items: Item[];
  purchases: Purchase[];
  overrides: CategoryOverride[];
}

export type NewItem = Pick<
  Item,
  'id' | 'listId' | 'name' | 'normalizedName' | 'categoryId' | 'icon' | 'quantity' | 'note'
>;

export type ItemPatch = Partial<
  Pick<Item, 'name' | 'normalizedName' | 'categoryId' | 'icon' | 'quantity' | 'note' | 'checked'>
>;

/** Server-pushed change. `deleted` rows are soft deletes and must be removed locally. */
export type Change =
  | { table: 'lists'; list: Omit<List, 'members'>; deleted: boolean }
  | { table: 'items'; item: Item; deleted: boolean }
  | { table: 'overrides'; override: CategoryOverride }
  | { table: 'members' };
