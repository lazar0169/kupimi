import { resolve } from '$lib/catalog';
import type { Backend, RealtimeStatus } from '../backend';
import { AppError } from '../errors';
import type { Change, Item, List, Profile, Session, Snapshot } from '../types';
import { demo } from './demo.svelte';
import { clearDb, loadDb, saveDb, type MockDb, type MockItem, type MockList } from './db';

const SESSION_KEY = 'kupimi-mock-session';
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const PURCHASE_UNDO_MS = 10 * 60_000;
const MAX_JOIN_ATTEMPTS_PER_HOUR = 5;

type Listener = { onChange: (c: Change) => void; onStatus: (s: RealtimeStatus) => void };

/**
 * In-memory stand-in for Supabase. It mimics the server rules the real backend will enforce
 * (membership checks, triggers for last activity and purchases, join rate limit) so the UI
 * behaves the same in phase 1 and phase 2.
 */
export class MockBackend implements Backend {
  private db: MockDb = loadDb();
  private listeners = new Set<Listener>();

  // ---------- demo hooks ----------

  setOffline(offline: boolean) {
    demo.offline = offline;
    for (const l of this.listeners) l.onStatus(offline ? 'disconnected' : 'connected');
  }

  approveCurrentUser() {
    const me = this.currentUser();
    if (me) me.approved = true;
    this.persist();
  }

  /** Another member edits a shared list, to show realtime updates and the last change indicator. */
  simulateOtherMember(listId: string) {
    const list = this.liveList(listId);
    const other = this.db.members.find((m) => m.listId === listId && m.userId !== this.uid());
    if (!list || !other) return;
    const open = this.db.items.filter((i) => i.listId === listId && !i.deletedAt && !i.checked);
    const target = open[Math.floor(Math.random() * open.length)];
    if (target && Math.random() < 0.6) {
      this.touchItem(target, other.userId, { checked: true });
    } else {
      const names = ['Limun', 'Pirinač', 'Sir', 'Jogurt', 'Kafa', 'Brašno', 'Šećer', 'Sok od pomorandže'];
      const name = names[Math.floor(Math.random() * names.length)]!;
      const existing = this.db.items.find(
        (i) =>
          i.listId === listId && i.normalizedName === resolve(name, new Map()).normalizedName && !i.deletedAt,
      );
      if (existing) this.touchItem(existing, other.userId, { checked: false });
      else
        this.createItem(
          {
            id: crypto.randomUUID(),
            listId,
            ...resolve(name, this.overridesMap(listId)),
            quantity: null,
            note: null,
          },
          other.userId,
        );
    }
    this.persist();
  }

  reset() {
    clearDb();
    localStorage.removeItem(SESSION_KEY);
  }

  // ---------- auth ----------

  async getSession(): Promise<Session | null> {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? (JSON.parse(raw) as Session) : null;
    } catch {
      return null;
    }
  }

  async signIn(email: string, password: string, signal: AbortSignal): Promise<Session> {
    await this.latency(signal);
    const user = this.db.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
    if (!user || user.password !== password) throw new AppError('invalid_credentials');
    return this.saveSession({ userId: user.id, email: user.email });
  }

  async signUp(displayName: string, email: string, password: string, signal: AbortSignal): Promise<Session> {
    await this.latency(signal);
    if (this.db.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
      throw new AppError('email_taken');
    }
    const user = { id: crypto.randomUUID(), email, password, displayName, approved: false };
    this.db.users.push(user);
    this.persist();
    return this.saveSession({ userId: user.id, email });
  }

  async signOut(): Promise<void> {
    localStorage.removeItem(SESSION_KEY);
    this.listeners.clear();
  }

  // ---------- reads ----------

  async fetchProfile(signal: AbortSignal): Promise<Profile> {
    await this.latency(signal);
    const u = this.requireUser(false);
    return { id: u.id, email: u.email, displayName: u.displayName, approved: u.approved };
  }

  async fetchSnapshot(signal: AbortSignal): Promise<Snapshot> {
    await this.latency(signal);
    this.requireUser();
    const listIds = new Set(this.myListIds());
    return structuredClone({
      lists: this.db.lists.filter((l) => listIds.has(l.id) && !l.deletedAt).map((l) => this.toList(l)),
      items: this.db.items.filter((i) => listIds.has(i.listId) && !i.deletedAt).map(stripItem),
      purchases: this.db.purchases.filter((p) => listIds.has(p.listId)).map(({ listItemId: _, ...p }) => p),
      overrides: this.db.overrides.filter((o) => listIds.has(o.listId)),
    });
  }

  // ---------- writes ----------

  async updateDisplayName(displayName: string, signal: AbortSignal): Promise<void> {
    await this.latency(signal);
    this.requireUser().displayName = displayName;
    this.persist();
    this.emit({ table: 'members' });
  }

  async createList(id: string, name: string, signal: AbortSignal): Promise<List> {
    await this.latency(signal);
    const uid = this.requireUser().id;
    const existing = this.db.lists.find((l) => l.id === id);
    if (existing) return structuredClone(this.toList(existing));
    const now = new Date();
    const list: MockList = {
      id,
      name,
      inviteCode: this.newCode(),
      createdAt: now,
      lastActivityAt: now,
      lastActivityBy: uid,
      deletedAt: null,
    };
    this.db.lists.push(list);
    this.db.members.push({ listId: id, userId: uid, joinedAt: now });
    this.persist();
    return structuredClone(this.toList(list));
  }

  async renameList(listId: string, name: string, signal: AbortSignal): Promise<void> {
    await this.latency(signal);
    const list = this.memberList(listId);
    list.name = name;
    this.touchList(list);
    this.persist();
  }

  async deleteList(listId: string, signal: AbortSignal): Promise<void> {
    await this.latency(signal);
    const list = this.memberList(listId);
    list.deletedAt = new Date();
    this.touchList(list, true);
    this.persist();
  }

  async restoreList(listId: string, signal: AbortSignal): Promise<void> {
    await this.latency(signal);
    const uid = this.requireUser().id;
    const list = this.db.lists.find((l) => l.id === listId);
    if (!list || !this.isMember(listId, uid)) throw new AppError('not_found');
    list.deletedAt = null;
    this.touchList(list);
    this.persist();
    this.emit({ table: 'members' });
  }

  async rotateInviteCode(listId: string, signal: AbortSignal): Promise<string> {
    await this.latency(signal);
    const list = this.memberList(listId);
    list.inviteCode = this.newCode();
    this.touchList(list);
    this.persist();
    return list.inviteCode;
  }

  async joinList(code: string, signal: AbortSignal): Promise<string> {
    await this.latency(signal);
    const uid = this.requireUser().id;
    const hourAgo = Date.now() - 3_600_000;
    const recent = this.db.joinAttempts.filter((a) => a.userId === uid && a.at.getTime() > hourAgo);
    if (recent.length >= MAX_JOIN_ATTEMPTS_PER_HOUR) throw new AppError('rate_limited');
    this.db.joinAttempts.push({ userId: uid, at: new Date() });
    this.persist();
    const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const list = this.db.lists.find((l) => l.inviteCode === clean && !l.deletedAt);
    if (!list) throw new AppError('invalid_code');
    if (this.isMember(list.id, uid)) throw new AppError('already_member');
    this.db.members.push({ listId: list.id, userId: uid, joinedAt: new Date() });
    this.persist();
    this.emit({ table: 'members' });
    return list.id;
  }

  async removeMember(listId: string, userId: string, signal: AbortSignal): Promise<void> {
    await this.latency(signal);
    this.memberList(listId);
    const members = this.db.members.filter((m) => m.listId === listId);
    if (members.length <= 1) throw new AppError('last_member');
    this.db.members = this.db.members.filter((m) => !(m.listId === listId && m.userId === userId));
    this.persist();
    this.emit({ table: 'members' });
  }

  async insertItem(item: Parameters<Backend['insertItem']>[0], signal: AbortSignal): Promise<Item> {
    await this.latency(signal);
    const uid = this.requireUser().id;
    this.memberList(item.listId);
    const existing = this.db.items.find((i) => i.id === item.id);
    const saved = existing ?? this.createItem(item, uid);
    this.persist();
    return structuredClone(stripItem(saved));
  }

  async updateItem(
    itemId: string,
    patch: Parameters<Backend['updateItem']>[1],
    signal: AbortSignal,
  ): Promise<Item> {
    await this.latency(signal);
    const item = this.db.items.find((i) => i.id === itemId && !i.deletedAt);
    if (!item) throw new AppError('not_found');
    this.memberList(item.listId);
    this.touchItem(item, this.uid()!, patch);
    this.persist();
    return structuredClone(stripItem(item));
  }

  async deleteItems(itemIds: string[], signal: AbortSignal): Promise<void> {
    await this.latency(signal);
    for (const id of itemIds) {
      const item = this.db.items.find((i) => i.id === id && !i.deletedAt);
      if (!item) continue;
      this.memberList(item.listId);
      this.touchItem(item, this.uid()!, {}, true);
    }
    this.persist();
  }

  async restoreItems(itemIds: string[], signal: AbortSignal): Promise<Item[]> {
    await this.latency(signal);
    const restored: Item[] = [];
    for (const id of itemIds) {
      const item = this.db.items.find((i) => i.id === id);
      if (!item) continue;
      this.memberList(item.listId);
      item.deletedAt = null;
      this.touchItem(item, this.uid()!, {});
      restored.push(stripItem(item));
    }
    this.persist();
    return structuredClone(restored);
  }

  async setCategoryOverride(
    listId: string,
    normalizedName: string,
    categoryId: Item['categoryId'],
    signal: AbortSignal,
  ): Promise<void> {
    await this.latency(signal);
    this.memberList(listId);
    const override = { listId, normalizedName, categoryId };
    this.db.overrides = [
      ...this.db.overrides.filter((o) => !(o.listId === listId && o.normalizedName === normalizedName)),
      override,
    ];
    this.persist();
    this.emit({ table: 'overrides', override });
  }

  subscribe(onChange: (c: Change) => void, onStatus: (s: RealtimeStatus) => void): () => void {
    const listener = { onChange, onStatus };
    this.listeners.add(listener);
    setTimeout(() => onStatus(demo.offline ? 'disconnected' : 'connected'), 300);
    return () => this.listeners.delete(listener);
  }

  // ---------- simulated server internals ----------

  private async latency(signal: AbortSignal) {
    if (demo.offline) throw new AppError('network');
    const ms = demo.network === 'slow' ? 3_000 : 450;
    await new Promise<void>((done, fail) => {
      const timer = demo.network === 'hang' ? undefined : setTimeout(done, ms);
      signal.addEventListener('abort', () => {
        clearTimeout(timer);
        fail(new DOMException('aborted', 'AbortError'));
      });
    });
    if (demo.network === 'fail') throw new AppError('unknown');
  }

  private createItem(item: Parameters<Backend['insertItem']>[0], by: string): MockItem {
    const now = new Date();
    const saved: MockItem = {
      ...item,
      checked: false,
      checkedAt: null,
      createdBy: by,
      updatedBy: by,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    this.db.items.push(saved);
    this.emit({ table: 'items', item: stripItem(saved), deleted: false });
    this.touchList(this.liveList(item.listId)!, false, by);
    return saved;
  }

  /** Mirrors the list_items trigger: audit fields, purchases, and the list's last activity. */
  private touchItem(item: MockItem, by: string, patch: Partial<Item>, softDelete = false) {
    const now = new Date();
    const wasChecked = item.checked;
    Object.assign(item, patch, { updatedBy: by, updatedAt: now });
    if (softDelete) item.deletedAt = now;
    if (patch.checked === true && !wasChecked) {
      item.checkedAt = now;
      this.db.purchases.push({
        id: crypto.randomUUID(),
        listId: item.listId,
        normalizedName: item.normalizedName,
        name: item.name,
        purchasedAt: now,
        listItemId: item.id,
      });
    }
    if (patch.checked === false && wasChecked) {
      item.checkedAt = null;
      const cutoff = now.getTime() - PURCHASE_UNDO_MS;
      this.db.purchases = this.db.purchases.filter(
        (p) => !(p.listItemId === item.id && p.purchasedAt.getTime() > cutoff),
      );
    }
    this.emit({ table: 'items', item: stripItem(item), deleted: softDelete });
    this.touchList(this.liveList(item.listId)!, false, by);
  }

  private touchList(list: MockList, deleted = false, by = this.uid()!) {
    list.lastActivityAt = new Date();
    list.lastActivityBy = by;
    const { deletedAt: _, ...plain } = list;
    this.emit({ table: 'lists', list: plain, deleted });
  }

  /** Realtime only delivers rows the receiving user may read (RLS). */
  private emit(change: Change) {
    if (demo.offline) return;
    const uid = this.uid();
    const listId =
      change.table === 'items'
        ? change.item.listId
        : change.table === 'lists'
          ? change.list.id
          : change.table === 'overrides'
            ? change.override.listId
            : null;
    if (listId && (!uid || !this.isMember(listId, uid))) return;
    const copy = structuredClone(change);
    setTimeout(() => {
      for (const l of this.listeners) l.onChange(copy);
    }, 150);
  }

  private toList(l: MockList): List {
    const { deletedAt: _, ...rest } = l;
    return {
      ...rest,
      members: this.db.members
        .filter((m) => m.listId === l.id)
        .map((m) => ({
          userId: m.userId,
          joinedAt: m.joinedAt,
          displayName: this.db.users.find((u) => u.id === m.userId)?.displayName ?? '',
        })),
    };
  }

  private newCode(): string {
    const pick = () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    return Array.from({ length: 8 }, pick).join('');
  }

  private overridesMap(listId: string) {
    return new Map(
      this.db.overrides.filter((o) => o.listId === listId).map((o) => [o.normalizedName, o.categoryId]),
    );
  }

  private uid(): string | null {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? (JSON.parse(raw) as Session).userId : null;
    } catch {
      return null;
    }
  }

  private currentUser() {
    const uid = this.uid();
    return this.db.users.find((u) => u.id === uid);
  }

  private requireUser(approved = true) {
    const u = this.currentUser();
    if (!u || (approved && !u.approved)) throw new AppError('forbidden');
    return u;
  }

  private isMember(listId: string, userId: string) {
    return this.db.members.some((m) => m.listId === listId && m.userId === userId);
  }

  private myListIds(): string[] {
    const uid = this.uid();
    return this.db.members.filter((m) => m.userId === uid).map((m) => m.listId);
  }

  private liveList(listId: string) {
    return this.db.lists.find((l) => l.id === listId && !l.deletedAt);
  }

  private memberList(listId: string): MockList {
    const uid = this.requireUser().id;
    const list = this.liveList(listId);
    if (!list) throw new AppError('not_found');
    if (!this.isMember(listId, uid)) throw new AppError('forbidden');
    return list;
  }

  private saveSession(session: Session): Session {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return session;
  }

  private persist() {
    saveDb(this.db);
  }
}

function stripItem(i: MockItem): Item {
  const { deletedAt: _, ...item } = i;
  return item;
}
