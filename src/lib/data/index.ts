/**
 * The only module UI code may import for data. Swapping MockBackend for the Supabase backend
 * (phase 2) happens here and nowhere else.
 */
import { MockBackend } from './mock/backend';
import { Store } from './store.svelte';

const backend = new MockBackend();

export const store = new Store(backend);
export { connection } from './connection.svelte';
export type { AddResult, ItemEdit, Phase, UndoNotice, WriteError } from './store.svelte';
export type { Item, List, Member, Profile, Purchase } from './types';

/** Phase 1 review tooling; removed together with the mock. */
export { demo, type DemoNetwork } from './mock/demo.svelte';
export { DEMO_JOIN_CODE } from './mock/db';
export const demoActions = {
  setOffline: (offline: boolean) => backend.setOffline(offline),
  approveMe: () => {
    backend.approveCurrentUser();
    void store.refresh();
  },
  otherMemberEdits: (listId: string) => backend.simulateOtherMember(listId),
  reset: async () => {
    await store.signOut();
    backend.reset();
    location.reload();
  },
};
