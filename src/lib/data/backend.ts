import type { CategoryId } from '$lib/catalog';
import type { Change, Item, ItemPatch, List, NewItem, Profile, Session, Snapshot } from './types';

export type RealtimeStatus = 'connected' | 'disconnected';

/**
 * The server boundary, implemented with supabase-js in `supabase.ts`.
 * Every network method takes an AbortSignal and throws AppError. Only the store calls this.
 */
export interface Backend {
  /** Locally persisted session, no network. */
  getSession(): Promise<Session | null>;
  signIn(email: string, password: string, signal: AbortSignal): Promise<Session>;
  signUp(displayName: string, email: string, password: string, signal: AbortSignal): Promise<Session>;
  signOut(): Promise<void>;
  /** Called when the server ends the session (refresh token revoked or expired, sign-out elsewhere). */
  onSignedOut(callback: () => void): void;

  fetchProfile(signal: AbortSignal): Promise<Profile>;
  updateDisplayName(displayName: string, signal: AbortSignal): Promise<void>;
  fetchSnapshot(signal: AbortSignal): Promise<Snapshot>;

  createList(id: string, name: string, signal: AbortSignal): Promise<List>;
  renameList(listId: string, name: string, signal: AbortSignal): Promise<void>;
  deleteList(listId: string, signal: AbortSignal): Promise<void>;
  /** Undo of deleteList: clears `deleted_at`. */
  restoreList(listId: string, signal: AbortSignal): Promise<void>;
  /** Replaces the invite code; the old one stops working immediately. Returns the new code. */
  rotateInviteCode(listId: string, signal: AbortSignal): Promise<string>;
  /** Returns the joined list id. */
  joinList(code: string, signal: AbortSignal): Promise<string>;
  removeMember(listId: string, userId: string, signal: AbortSignal): Promise<void>;

  /** Idempotent on `item.id`: retrying after a timeout must not create a duplicate. */
  insertItem(item: NewItem, signal: AbortSignal): Promise<Item>;
  updateItem(itemId: string, patch: ItemPatch, signal: AbortSignal): Promise<Item>;
  deleteItems(itemIds: string[], signal: AbortSignal): Promise<void>;
  /** Undo of deleteItems: clears `deleted_at` and returns the restored rows. */
  restoreItems(itemIds: string[], signal: AbortSignal): Promise<Item[]>;
  setCategoryOverride(
    listId: string,
    normalizedName: string,
    categoryId: CategoryId,
    signal: AbortSignal,
  ): Promise<void>;

  subscribe(onChange: (c: Change) => void, onStatus: (s: RealtimeStatus) => void): () => void;
}
