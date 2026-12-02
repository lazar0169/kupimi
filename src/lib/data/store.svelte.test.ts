import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Backend } from './backend';
import { Cache } from './cache';
import { connection } from './connection.svelte';
import { AppError } from './errors';
import { Store } from './store.svelte';
import type { Item, List, NewItem, Snapshot } from './types';

const ME = 'me';
const list: List = {
  id: 'l1',
  name: 'Nedeljna',
  inviteCode: 'ABCDEFGH',
  createdAt: new Date(1),
  lastActivityAt: new Date(2),
  lastActivityBy: ME,
  members: [{ userId: ME, displayName: 'Ja', joinedAt: new Date(1) }],
};

function fakeBackend(snapshot: Snapshot) {
  const b = {
    getSession: vi.fn(async () => ({ userId: ME, email: 'me@x.rs' })),
    signIn: vi.fn(),
    signUp: vi.fn(),
    signOut: vi.fn(async () => {}),
    onSignedOut: vi.fn(),
    fetchProfile: vi.fn(async () => ({ id: ME, email: 'me@x.rs', displayName: 'Ja', approved: true })),
    updateDisplayName: vi.fn(),
    fetchSnapshot: vi.fn(async () => structuredClone(snapshot)),
    createList: vi.fn(),
    renameList: vi.fn(),
    deleteList: vi.fn(),
    joinList: vi.fn(),
    removeMember: vi.fn(),
    insertItem: vi.fn(async (i: NewItem): Promise<Item> => ({
      ...i,
      checked: false,
      checkedAt: null,
      createdBy: ME,
      updatedBy: ME,
      createdAt: new Date(),
      updatedAt: new Date(),
    })),
    updateItem: vi.fn(),
    deleteItems: vi.fn(async () => {}),
    setCategoryOverride: vi.fn(async () => {}),
    subscribe: vi.fn(() => () => {}),
  };
  return b as typeof b & Backend;
}

async function readyStore(backend: Backend, timeoutMs = 50) {
  const store = new Store(backend, timeoutMs);
  await store.boot();
  await store.refresh();
  expect(store.phase).toBe('ready');
  return store;
}

const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => connection.markReachable());
afterEach(async () => {
  connection.stop();
  await Cache.clearAll();
});

describe('Store writes', () => {
  it('adds optimistically, marks pending, then confirms', async () => {
    const backend = fakeBackend({ lists: [list], items: [], purchases: [], overrides: [] });
    const store = await readyStore(backend);
    expect(store.addItem('l1', 'sargarepa')).toBe('added');
    const item = store.items[0]!;
    expect(item.name).toBe('Šargarepa');
    expect(store.pending.has(item.id)).toBe(true);
    await vi.waitFor(() => expect(store.pending.size).toBe(0));
    expect(store.items).toHaveLength(1);
    expect(store.errors).toEqual([]);
  });

  it('reverts and reports a failed write', async () => {
    const backend = fakeBackend({ lists: [list], items: [], purchases: [], overrides: [] });
    backend.insertItem.mockRejectedValueOnce(new AppError('unknown'));
    const store = await readyStore(backend);
    store.addItem('l1', 'Mleko');
    await vi.waitFor(() => expect(store.errors).toHaveLength(1));
    expect(store.items).toEqual([]);
    expect(store.errors[0]!.title).toContain('Mleko');
  });

  it('turns a hanging request into a visible error but stays online after one timeout', async () => {
    const backend = fakeBackend({ lists: [list], items: [], purchases: [], overrides: [] });
    backend.insertItem.mockImplementationOnce(() => new Promise(() => {}));
    const store = await readyStore(backend, 20);
    store.addItem('l1', 'Mleko');
    await vi.waitFor(() => expect(store.errors).toHaveLength(1));
    expect(store.items).toEqual([]);
    expect(store.errors[0]!.detail).toMatch(/možda nije sačuvana/);
    expect(connection.online).toBe(true);
  });

  it('goes offline after two timeouts in a row', async () => {
    const backend = fakeBackend({ lists: [list], items: [], purchases: [], overrides: [] });
    const store = await readyStore(backend, 20);
    backend.insertItem.mockImplementation(() => new Promise(() => {}));
    backend.fetchSnapshot.mockImplementation(() => new Promise(() => {}));
    store.addItem('l1', 'Mleko');
    store.addItem('l1', 'Hleb');
    await vi.waitFor(() => expect(connection.online).toBe(false));
  });

  it('offers undo after a delete and restores the item', async () => {
    const existing: Item = {
      id: 'i1',
      listId: 'l1',
      name: 'Mleko',
      normalizedName: 'mleko',
      categoryId: 'mlecni',
      icon: '🥛',
      quantity: null,
      note: null,
      checked: false,
      checkedAt: null,
      createdBy: ME,
      updatedBy: ME,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const backend = fakeBackend({ lists: [list], items: [existing], purchases: [], overrides: [] });
    const restoreItems = vi.fn(async () => [existing]);
    Object.assign(backend, { restoreItems });
    const store = await readyStore(backend);
    await store.deleteItem(store.items[0]!);
    expect(store.items).toEqual([]);
    expect(store.undoNotice?.text).toBe('Obrisano: Mleko');
    store.undoNotice!.undo();
    await vi.waitFor(() => expect(store.items).toHaveLength(1));
    expect(restoreItems).toHaveBeenCalledWith(['i1'], expect.anything());
  });

  it('retries an insert with the same id so the server can dedupe it', async () => {
    const backend = fakeBackend({ lists: [list], items: [], purchases: [], overrides: [] });
    backend.insertItem.mockRejectedValueOnce(new AppError('unknown'));
    const store = await readyStore(backend);
    store.addItem('l1', 'Mleko');
    await vi.waitFor(() => expect(store.errors).toHaveLength(1));
    store.errors[0]!.retry!();
    await vi.waitFor(() => expect(store.items).toHaveLength(1));
    const [first, second] = backend.insertItem.mock.calls;
    expect(first![0].id).toBe(second![0].id);
  });

  it('refuses writes while offline without touching state', async () => {
    const backend = fakeBackend({ lists: [list], items: [], purchases: [], overrides: [] });
    const store = await readyStore(backend);
    connection.markUnreachable();
    store.addItem('l1', 'Mleko');
    await flush();
    expect(store.items).toEqual([]);
    expect(backend.insertItem).not.toHaveBeenCalled();
  });

  it('unchecks an existing checked item instead of adding a duplicate', async () => {
    const existing: Item = {
      id: 'i1',
      listId: 'l1',
      name: 'Mleko',
      normalizedName: 'mleko',
      categoryId: 'mlecni',
      icon: '🥛',
      quantity: null,
      note: null,
      checked: true,
      checkedAt: new Date(),
      createdBy: ME,
      updatedBy: ME,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const backend = fakeBackend({ lists: [list], items: [existing], purchases: [], overrides: [] });
    backend.updateItem.mockImplementation(async () => ({ ...existing, checked: false, checkedAt: null }));
    const store = await readyStore(backend);
    expect(store.addItem('l1', 'mleko')).toBe('unchecked');
    expect(store.items[0]!.checked).toBe(false);
    expect(store.addItem('l1', 'Mleko')).toBe('exists');
    expect(backend.insertItem).not.toHaveBeenCalled();
  });

  it('logout clears memory and the cache', async () => {
    const backend = fakeBackend({ lists: [list], items: [], purchases: [], overrides: [] });
    const store = await readyStore(backend);
    await store.signOut();
    expect(store.phase).toBe('signedOut');
    expect(store.lists).toEqual([]);
    const reopened = await Cache.open(ME);
    expect((await reopened.load()).snapshot.lists).toEqual([]);
    reopened.close();
  });

  it('renders from cache before the server answers', async () => {
    const backend = fakeBackend({ lists: [list], items: [], purchases: [], overrides: [] });
    const first = await readyStore(backend);
    await vi.waitFor(async () => {
      const c = await Cache.open(ME);
      const loaded = await c.load();
      c.close();
      expect(loaded.snapshot.lists).toHaveLength(1);
    });
    first['stopRealtime']();

    const slow = fakeBackend({ lists: [], items: [], purchases: [], overrides: [] });
    slow.fetchProfile.mockImplementation(() => new Promise(() => {}));
    const second = new Store(slow, 10_000);
    await second.boot();
    expect(second.phase).toBe('ready');
    expect(second.lists.map((l) => l.name)).toEqual(['Nedeljna']);
  });
});
