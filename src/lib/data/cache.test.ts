import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { Cache } from './cache';
import type { Item, List, Snapshot } from './types';

const list = (id: string): List => ({
  id,
  name: id,
  inviteCode: 'ABCDEFGH',
  createdAt: new Date(1),
  lastActivityAt: new Date(2),
  lastActivityBy: null,
  members: [],
});
const item = (id: string, listId: string): Item => ({
  id,
  listId,
  name: id,
  normalizedName: id,
  categoryId: 'ostalo',
  icon: '🛒',
  quantity: null,
  note: null,
  checked: false,
  checkedAt: null,
  createdBy: 'u',
  updatedBy: 'u',
  createdAt: new Date(1),
  updatedAt: new Date(1),
});
const snap = (lists: List[], items: Item[]): Snapshot => ({ lists, items, purchases: [], overrides: [] });

afterEach(async () => {
  await Cache.clearAll();
});

describe('Cache', () => {
  it('replace drops rows that are no longer on the server', async () => {
    const cache = await Cache.open('u1');
    await cache.replace(snap([list('a')], [item('x', 'a'), item('y', 'a')]), new Date(10));
    await cache.replace(snap([list('a')], [item('x', 'a')]), new Date(20));
    const state = await cache.load();
    expect(state.snapshot.items.map((i) => i.id)).toEqual(['x']);
    expect(state.lastSyncAt).toEqual(new Date(20));
    cache.close();
  });

  it('never exposes one user cache to another user', async () => {
    const a = await Cache.open('alice');
    await a.replace(snap([list('a')], []), new Date());
    a.close();
    const b = await Cache.open('bob');
    expect((await b.load()).snapshot.lists).toEqual([]);
    expect(await Dexie.getDatabaseNames()).toEqual([expect.stringContaining('bob')]);
    b.close();
  });

  it('deleteList removes the list and its items', async () => {
    const cache = await Cache.open('u1');
    await cache.replace(snap([list('a'), list('b')], [item('x', 'a'), item('y', 'b')]), new Date());
    await cache.deleteList('a');
    const { snapshot } = await cache.load();
    expect(snapshot.lists.map((l) => l.id)).toEqual(['b']);
    expect(snapshot.items.map((i) => i.id)).toEqual(['y']);
    cache.close();
  });

  it('clearAll removes every cache database', async () => {
    const cache = await Cache.open('u1');
    cache.close();
    await Cache.clearAll();
    expect(await Dexie.getDatabaseNames()).toEqual([]);
  });
});
