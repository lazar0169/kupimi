import Dexie, { type Table } from 'dexie';
import type { CategoryOverride, Item, List, Profile, Purchase, Snapshot } from './types';

/**
 * Bump on ANY schema change. The version is part of the database name, so a new version opens
 * a fresh database and the old one is deleted: the cache is rebuilt, never migrated.
 */
const CACHE_VERSION = 1;
const PREFIX = 'kupimi-cache-';

interface Meta {
  key: 'profile' | 'lastSyncAt';
  value: unknown;
}

class CacheDb extends Dexie {
  lists!: Table<List, string>;
  items!: Table<Item, string>;
  purchases!: Table<Purchase, string>;
  overrides!: Table<CategoryOverride, [string, string]>;
  meta!: Table<Meta, string>;

  constructor(name: string) {
    super(name);
    this.version(1).stores({
      lists: 'id',
      items: 'id, listId',
      purchases: 'id, listId',
      overrides: '[listId+normalizedName], listId',
      meta: 'key',
    });
  }
}

export interface CachedState {
  snapshot: Snapshot;
  profile: Profile | null;
  lastSyncAt: Date | null;
}

/**
 * Read-only cache of the signed-in user's data, one database per user. Nothing here is ever a
 * pending write: it only mirrors what the server confirmed.
 */
export class Cache {
  private constructor(private db: CacheDb) {}

  /** Opens the user's cache and deletes every other Kupimi cache on this device. */
  static async open(userId: string): Promise<Cache> {
    const name = `${PREFIX}v${CACHE_VERSION}-${userId}`;
    const names = await Dexie.getDatabaseNames();
    await Promise.all(names.filter((n) => n.startsWith(PREFIX) && n !== name).map((n) => Dexie.delete(n)));
    const db = new CacheDb(name);
    await db.open();
    return new Cache(db);
  }

  static async clearAll(): Promise<void> {
    const names = await Dexie.getDatabaseNames();
    await Promise.all(names.filter((n) => n.startsWith(PREFIX)).map((n) => Dexie.delete(n)));
  }

  close() {
    this.db.close();
  }

  async load(): Promise<CachedState> {
    const { db } = this;
    return db.transaction('r', [db.lists, db.items, db.purchases, db.overrides, db.meta], async () => {
      const [lists, items, purchases, overrides, profile, lastSyncAt] = await Promise.all([
        db.lists.toArray(),
        db.items.toArray(),
        db.purchases.toArray(),
        db.overrides.toArray(),
        db.meta.get('profile'),
        db.meta.get('lastSyncAt'),
      ]);
      return {
        snapshot: { lists, items, purchases, overrides },
        profile: (profile?.value as Profile | undefined) ?? null,
        lastSyncAt: (lastSyncAt?.value as Date | undefined) ?? null,
      };
    });
  }

  /** Replaces everything, so rows deleted on the server never linger here. */
  async replace(snapshot: Snapshot, syncedAt: Date): Promise<void> {
    const { db } = this;
    await db.transaction('rw', [db.lists, db.items, db.purchases, db.overrides, db.meta], async () => {
      await Promise.all([db.lists.clear(), db.items.clear(), db.purchases.clear(), db.overrides.clear()]);
      await Promise.all([
        db.lists.bulkPut(snapshot.lists),
        db.items.bulkPut(snapshot.items),
        db.purchases.bulkPut(snapshot.purchases),
        db.overrides.bulkPut(snapshot.overrides),
        db.meta.put({ key: 'lastSyncAt', value: syncedAt }),
      ]);
    });
  }

  async putProfile(profile: Profile): Promise<void> {
    await this.db.meta.put({ key: 'profile', value: profile });
  }

  async putList(list: List): Promise<void> {
    await this.db.lists.put(list);
  }

  async deleteList(listId: string): Promise<void> {
    const { db } = this;
    await db.transaction('rw', [db.lists, db.items, db.purchases, db.overrides], async () => {
      await db.lists.delete(listId);
      await db.items.where('listId').equals(listId).delete();
      await db.purchases.where('listId').equals(listId).delete();
      await db.overrides.where('listId').equals(listId).delete();
    });
  }

  async putItem(item: Item): Promise<void> {
    await this.db.items.put(item);
  }

  async deleteItems(ids: string[]): Promise<void> {
    await this.db.items.bulkDelete(ids);
  }

  async putOverride(override: CategoryOverride): Promise<void> {
    await this.db.overrides.put(override);
  }
}
