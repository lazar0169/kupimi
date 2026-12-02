import { SvelteSet } from 'svelte/reactivity';
import { normalize, resolve, type CategoryId, type HistoryEntry } from '$lib/catalog';
import type { Backend } from './backend';
import { Cache } from './cache';
import { connection } from './connection.svelte';
import { AppError, errorMessage, isConnectivityError, toAppError } from './errors';
import { REQUEST_TIMEOUT_MS, withTimeout } from './net';
import { plural } from '$lib/time/plural';
import type {
  CategoryOverride,
  Change,
  Item,
  ItemPatch,
  List,
  Profile,
  Purchase,
  Session,
  Snapshot,
} from './types';

export type Phase = 'booting' | 'signedOut' | 'unapproved' | 'ready';

export interface WriteError {
  id: number;
  title: string;
  detail: string;
  retry?: () => void;
}

/** A completed destructive action that can still be reversed for a few seconds. */
export interface UndoNotice {
  id: number;
  text: string;
  undo: () => void;
}

export type AddResult = 'added' | 'unchecked' | 'exists' | 'empty';

export interface ItemEdit {
  name: string;
  categoryId: CategoryId;
  quantity: string | null;
  note: string | null;
}

interface WriteOp<T> {
  ids: string[];
  label: string;
  /** Applies the optimistic change and returns a function that undoes it. */
  apply: () => () => void;
  run: (signal: AbortSignal) => Promise<T>;
  /** Called with the server's answer; must also update the cache. */
  commit?: (result: T) => void;
}

const MAX_ERRORS = 3;
const ERROR_TTL_MS = 12_000;
const UNDO_TTL_MS = 5_000;
const byCreated = (a: List, b: List) => a.createdAt.getTime() - b.createdAt.getTime();

/**
 * Single source of truth for the UI. Reads come from memory (seeded from the cache, refreshed
 * from the server); writes are optimistic, online-only, and reverted on any failure.
 */
export class Store {
  phase = $state<Phase>('booting');
  session = $state<Session | null>(null);
  profile = $state<Profile | null>(null);
  lists = $state<List[]>([]);
  items = $state<Item[]>([]);
  purchases = $state<Purchase[]>([]);
  overrides = $state<CategoryOverride[]>([]);
  /** Time of the last successful full sync; shown as "poslednje stanje od HH:MM" while offline. */
  lastSyncAt = $state<Date | null>(null);
  /** Entity ids (items, lists, the profile) with a write in flight. */
  pending = new SvelteSet<string>();
  errors = $state<WriteError[]>([]);
  undoNotice = $state<UndoNotice | null>(null);

  private cache: Cache | null = null;
  private unsubscribe: (() => void) | null = null;
  private realtimeUp = false;
  private refreshing: Promise<void> | null = null;
  private signingOut = false;
  private errorSeq = 0;

  constructor(
    private backend: Backend,
    private timeoutMs = REQUEST_TIMEOUT_MS,
  ) {}

  get userId(): string | null {
    return this.session?.userId ?? null;
  }

  // ---------- session ----------

  async boot(): Promise<void> {
    this.backend.onSignedOut(() => {
      if (this.session && !this.signingOut) void this.signOut();
    });
    const session = await this.backend.getSession();
    if (session) await this.startSession(session);
    else this.phase = 'signedOut';
  }

  /** Returns an error message, or null on success. */
  async signIn(email: string, password: string): Promise<string | null> {
    try {
      const session = await this.request((s) => this.backend.signIn(email.trim(), password, s));
      await this.startSession(session);
      return null;
    } catch (e) {
      return errorMessage(toAppError(e));
    }
  }

  async signUp(displayName: string, email: string, password: string): Promise<string | null> {
    if (password.length < 8) return errorMessage(new AppError('weak_password'));
    try {
      const session = await this.request((s) =>
        this.backend.signUp(displayName.trim(), email.trim(), password, s),
      );
      await this.startSession(session);
      return null;
    } catch (e) {
      return errorMessage(toAppError(e));
    }
  }

  async signOut(): Promise<void> {
    this.signingOut = true;
    this.stopRealtime();
    connection.stop();
    await this.backend.signOut().finally(() => (this.signingOut = false));
    this.cache?.close();
    this.cache = null;
    await Cache.clearAll().catch((e) => console.warn('cache clear failed', e));
    this.session = null;
    this.profile = null;
    this.applySnapshot({ lists: [], items: [], purchases: [], overrides: [] });
    this.lastSyncAt = null;
    this.errors = [];
    this.undoNotice = null;
    this.phase = 'signedOut';
  }

  private async startSession(session: Session): Promise<void> {
    this.session = session;
    try {
      this.cache = await Cache.open(session.userId);
      const cached = await this.cache.load();
      if (cached.profile) {
        this.profile = cached.profile;
        if (cached.profile.approved && cached.lastSyncAt) {
          this.applySnapshot(cached.snapshot);
          this.lastSyncAt = cached.lastSyncAt;
          this.phase = 'ready';
        } else if (!cached.profile.approved) {
          this.phase = 'unapproved';
        }
      }
    } catch (e) {
      console.warn('cache unavailable', e);
      this.cache = null;
    }
    if (this.phase === 'signedOut') this.phase = 'booting';
    connection.start(() => this.refresh());
    void this.refresh();
  }

  // ---------- sync ----------

  /** Refetches everything. Concurrent calls share one request. Never throws. */
  refresh(): Promise<void> {
    if (!this.session) return Promise.resolve();
    this.refreshing ??= this.doRefresh().finally(() => (this.refreshing = null));
    return this.refreshing;
  }

  private async doRefresh(): Promise<void> {
    try {
      const profile = await this.request((s) => this.backend.fetchProfile(s));
      this.profile = profile;
      this.toCache((c) => c.putProfile(profile));
      if (!profile.approved) {
        this.stopRealtime();
        this.applySnapshot({ lists: [], items: [], purchases: [], overrides: [] });
        this.phase = 'unapproved';
        connection.markReachable();
        return;
      }
      // Subscribe before fetching so nothing that happens in between is missed.
      this.ensureRealtime();
      const snapshot = await this.request((s) => this.backend.fetchSnapshot(s));
      const syncedAt = new Date();
      this.applySnapshot(snapshot);
      this.lastSyncAt = syncedAt;
      this.phase = 'ready';
      connection.markReachable();
      this.toCache((c) => c.replace(snapshot, syncedAt));
    } catch (e) {
      const err = toAppError(e);
      connection.reportFailure(err);
      if (!isConnectivityError(err)) console.error('refresh failed', err);
    }
  }

  /** Entities with a write in flight keep their optimistic local state until that write settles. */
  private applySnapshot(s: Snapshot) {
    const keep = <T extends { id: string }>(server: T[], local: T[]): T[] => {
      // Pending ids also cover optimistic deletes, which must not reappear from the server copy.
      const isPending = (x: T) => this.pending.has(x.id);
      return [...server.filter((x) => !isPending(x)), ...local.filter(isPending)];
    };
    this.lists = keep(s.lists, this.lists).sort(byCreated);
    this.items = keep(s.items, this.items);
    this.purchases = s.purchases;
    this.overrides = s.overrides;
  }

  private ensureRealtime() {
    if (this.unsubscribe && this.realtimeUp) return;
    this.stopRealtime();
    this.unsubscribe = this.backend.subscribe(
      (c) => this.applyChange(c),
      (status) => {
        const wasDown = !this.realtimeUp;
        this.realtimeUp = status === 'connected';
        if (!this.realtimeUp) connection.markUnreachable();
        else if (wasDown && this.lastSyncAt) void this.refresh();
      },
    );
  }

  private stopRealtime() {
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.realtimeUp = false;
  }

  private applyChange(c: Change) {
    switch (c.table) {
      case 'items': {
        if (!this.findList(c.item.listId)) return void this.refresh();
        if (c.deleted) this.removeItemsLocal([c.item.id]);
        else this.upsertItemLocal(c.item);
        return;
      }
      case 'lists': {
        const list = this.findList(c.list.id);
        if (c.deleted) {
          if (list) this.removeListLocal(c.list.id);
          return;
        }
        if (!list) return void this.refresh();
        Object.assign(list, c.list);
        this.toCache((cache) => cache.putList($state.snapshot(list)));
        return;
      }
      case 'overrides':
        this.upsertOverrideLocal(c.override);
        return;
      case 'members':
        void this.refresh();
    }
  }

  // ---------- reads ----------

  findList(id: string): List | undefined {
    return this.lists.find((l) => l.id === id);
  }

  findItem(id: string): Item | undefined {
    return this.items.find((i) => i.id === id);
  }

  overridesFor(listId: string): Map<string, CategoryId> {
    return new Map(
      this.overrides.filter((o) => o.listId === listId).map((o) => [o.normalizedName, o.categoryId]),
    );
  }

  /** Names used on this list before (past purchases and current items), for autocomplete ranking. */
  historyFor(listId: string): HistoryEntry[] {
    const byName = new Map<string, HistoryEntry>();
    const add = (name: string, normalizedName: string, at: Date) => {
      const h = byName.get(normalizedName);
      if (!h) byName.set(normalizedName, { name, normalizedName, count: 1, lastAt: at });
      else {
        h.count++;
        if (at > h.lastAt) Object.assign(h, { name, lastAt: at });
      }
    };
    for (const p of this.purchases) if (p.listId === listId) add(p.name, p.normalizedName, p.purchasedAt);
    for (const i of this.items) if (i.listId === listId) add(i.name, i.normalizedName, i.createdAt);
    return [...byName.values()];
  }

  /** "ti" for the current user, the member's name, or null for someone no longer on the list. */
  personLabel(list: List, userId: string | null): string | null {
    if (!userId) return null;
    if (userId === this.userId) return 'ti';
    return list.members.find((m) => m.userId === userId)?.displayName ?? null;
  }

  // ---------- item writes ----------

  addItem(listId: string, rawName: string): AddResult {
    if (!rawName.trim()) return 'empty';
    const r = resolve(rawName, this.overridesFor(listId));
    const existing = this.items.find((i) => i.listId === listId && i.normalizedName === r.normalizedName);
    if (existing) {
      if (!existing.checked) return 'exists';
      void this.setChecked(existing, false);
      return 'unchecked';
    }
    const me = this.userId!;
    const now = new Date();
    const item: Item = {
      id: crypto.randomUUID(),
      listId,
      ...r,
      quantity: null,
      note: null,
      checked: false,
      checkedAt: null,
      createdBy: me,
      updatedBy: me,
      createdAt: now,
      updatedAt: now,
    };
    const { id, name, normalizedName, categoryId, icon, quantity, note } = item;
    void this.write({
      ids: [id],
      label: name,
      apply: () => {
        this.items.push(item);
        return () => this.removeItemsLocal([id], false);
      },
      run: (s) =>
        this.backend.insertItem({ id, listId, name, normalizedName, categoryId, icon, quantity, note }, s),
      commit: (saved) => this.upsertItemLocal(saved),
    });
    return 'added';
  }

  setChecked(item: Item, checked: boolean): Promise<boolean> {
    return this.patchItem(item, { checked });
  }

  /** Applies the edit sheet. A category change also becomes the list's override for that name. */
  async editItem(item: Item, edit: ItemEdit): Promise<boolean> {
    const patch: ItemPatch = {};
    const name = edit.name.trim().replace(/\s+/g, ' ');
    if (name && name !== item.name) {
      patch.name = name;
      patch.normalizedName = normalize(name);
    }
    if (edit.categoryId !== item.categoryId) {
      patch.categoryId = edit.categoryId;
      patch.icon = resolve(
        name || item.name,
        new Map([[normalize(name || item.name), edit.categoryId]]),
      ).icon;
    }
    if (edit.quantity !== item.quantity) patch.quantity = edit.quantity;
    if (edit.note !== item.note) patch.note = edit.note;
    if (Object.keys(patch).length === 0) return true;

    const ok = await this.patchItem(item, patch);
    if (ok && patch.categoryId) {
      await this.setOverride(item.listId, patch.normalizedName ?? item.normalizedName, patch.categoryId);
    }
    return ok;
  }

  deleteItem(item: Item): Promise<boolean> {
    return this.removeItems(item.listId, [item.id], item.name, `Obrisano: ${item.name}`);
  }

  /** "Obriši kupljeno": soft-deletes every checked item in the list. */
  clearChecked(listId: string): Promise<boolean> {
    const ids = this.items.filter((i) => i.listId === listId && i.checked).map((i) => i.id);
    if (ids.length === 0) return Promise.resolve(true);
    const n = ids.length;
    return this.removeItems(
      listId,
      ids,
      'Brisanje kupljenog',
      `Obrisano kupljeno: ${n} ${plural(n, 'stavka', 'stavke', 'stavki')}`,
    );
  }

  private patchItem(item: Item, patch: ItemPatch): Promise<boolean> {
    const id = item.id;
    if (this.pending.has(id)) return Promise.resolve(false);
    return this.write({
      ids: [id],
      label: item.name,
      apply: () => {
        const current = this.findItem(id);
        if (!current) return () => {};
        const before = $state.snapshot(current);
        Object.assign(current, patch, { updatedBy: this.userId!, updatedAt: new Date() });
        if (patch.checked !== undefined) current.checkedAt = patch.checked ? new Date() : null;
        return () => {
          const now = this.findItem(id);
          if (now) Object.assign(now, before);
        };
      },
      run: (s) => this.backend.updateItem(id, patch, s),
      commit: (saved) => this.upsertItemLocal(saved),
    });
  }

  private async removeItems(listId: string, ids: string[], label: string, done: string): Promise<boolean> {
    if (ids.some((id) => this.pending.has(id))) return false;
    const removed = this.items.filter((i) => ids.includes(i.id)).map((i) => $state.snapshot(i));
    const ok = await this.write({
      ids,
      label,
      apply: () => {
        this.items = this.items.filter((i) => !ids.includes(i.id));
        return () => {
          if (this.findList(listId)) this.items.push(...removed);
        };
      },
      run: (s) => this.backend.deleteItems(ids, s),
      commit: () => this.toCache((c) => c.deleteItems(ids)),
    });
    if (ok) this.offerUndo(done, () => void this.restoreItems(listId, removed));
    return ok;
  }

  /** Undo for item deletes: a real write that clears `deleted_at` again. */
  private restoreItems(listId: string, removed: Item[]): Promise<boolean> {
    const ids = removed.map((i) => i.id);
    return this.write({
      ids,
      label: 'Vraćanje',
      apply: () => {
        if (this.findList(listId)) this.items.push(...removed.filter((r) => !this.findItem(r.id)));
        return () => this.removeItemsLocal(ids, false);
      },
      run: (s) => this.backend.restoreItems(ids, s),
      commit: (saved) => saved.forEach((i) => this.upsertItemLocal(i)),
    });
  }

  private setOverride(listId: string, normalizedName: string, categoryId: CategoryId): Promise<boolean> {
    const override = { listId, normalizedName, categoryId };
    return this.write({
      ids: [],
      label: 'Kategorija',
      apply: () => {
        const prev = this.overrides.find((o) => o.listId === listId && o.normalizedName === normalizedName);
        const before = prev ? { ...prev } : null;
        this.upsertOverrideLocal(override, false);
        return () => {
          this.overrides = this.overrides.filter(
            (o) => !(o.listId === listId && o.normalizedName === normalizedName),
          );
          if (before) this.overrides.push(before);
        };
      },
      run: (s) => this.backend.setCategoryOverride(listId, normalizedName, categoryId, s),
      commit: () => this.toCache((c) => c.putOverride(override)),
    });
  }

  // ---------- list writes ----------

  /** Returns the new list id immediately so the UI can navigate into it. */
  createList(rawName: string): string | null {
    const name = rawName.trim();
    if (!name) return null;
    const me = this.profile!;
    const now = new Date();
    const id = crypto.randomUUID();
    const list: List = {
      id,
      name,
      inviteCode: '',
      createdAt: now,
      lastActivityAt: now,
      lastActivityBy: me.id,
      members: [{ userId: me.id, displayName: me.displayName, joinedAt: now }],
    };
    void this.write({
      ids: [id],
      label: name,
      apply: () => {
        this.lists.push(list);
        return () => this.removeListLocal(id, false);
      },
      run: (s) => this.backend.createList(id, name, s),
      commit: (saved) => {
        const current = this.findList(id);
        if (current) Object.assign(current, saved);
        this.toCache((c) => c.putList(saved));
      },
    });
    return id;
  }

  renameList(list: List, rawName: string): Promise<boolean> {
    const name = rawName.trim();
    const id = list.id;
    if (!name || name === list.name || this.pending.has(id)) return Promise.resolve(false);
    return this.write({
      ids: [id],
      label: list.name,
      apply: () => {
        const current = this.findList(id);
        const before = current?.name;
        if (current) current.name = name;
        return () => {
          const now = this.findList(id);
          if (now && before !== undefined) now.name = before;
        };
      },
      run: (s) => this.backend.renameList(id, name, s),
      commit: () => {
        const current = this.findList(id);
        if (current) this.toCache((c) => c.putList($state.snapshot(current)));
      },
    });
  }

  /** Deletes the list for every member. */
  async deleteList(list: List): Promise<boolean> {
    const id = list.id;
    if (this.pending.has(id)) return false;
    let restoreLocal: () => void = () => {};
    const ok = await this.write({
      ids: [id],
      label: list.name,
      apply: () => (restoreLocal = this.removeListLocal(id, false)),
      run: (s) => this.backend.deleteList(id, s),
      commit: () => this.toCache((c) => c.deleteList(id)),
    });
    if (ok) {
      this.offerUndo(
        `Lista „${list.name}“ je obrisana`,
        () =>
          void this.write({
            ids: [id],
            label: 'Vraćanje liste',
            apply: () => {
              restoreLocal();
              return () => this.removeListLocal(id, false);
            },
            run: (s) => this.backend.restoreList(id, s),
            commit: () => void this.refresh(),
          }),
      );
    }
    return ok;
  }

  /** Not optimistic: the new code comes from the server. The old code stops working at once. */
  rotateInviteCode(list: List): Promise<boolean> {
    const id = list.id;
    if (this.pending.has(id)) return Promise.resolve(false);
    return this.write({
      ids: [id],
      label: 'Novi kod',
      apply: () => () => {},
      run: (s) => this.backend.rotateInviteCode(id, s),
      commit: (code) => {
        const current = this.findList(id);
        if (!current) return;
        current.inviteCode = code;
        this.toCache((c) => c.putList($state.snapshot(current)));
      },
    });
  }

  /** Removes another member, or leaves the list when `userId` is the current user. */
  removeMember(list: List, userId: string): Promise<boolean> {
    const id = list.id;
    if (this.pending.has(id)) return Promise.resolve(false);
    if (list.members.length <= 1) {
      this.pushError(list.name, errorMessage(new AppError('last_member')));
      return Promise.resolve(false);
    }
    const leaving = userId === this.userId;
    return this.write({
      ids: [id],
      label: list.name,
      apply: () => {
        if (leaving) return this.removeListLocal(id, false);
        const current = this.findList(id);
        const before = current ? [...current.members] : [];
        if (current) current.members = current.members.filter((m) => m.userId !== userId);
        return () => {
          const now = this.findList(id);
          if (now) now.members = before;
        };
      },
      run: (s) => this.backend.removeMember(id, userId, s),
      commit: () => {
        if (leaving) return this.toCache((c) => c.deleteList(id));
        const current = this.findList(id);
        if (current) this.toCache((c) => c.putList($state.snapshot(current)));
      },
    });
  }

  /** Not optimistic: the list is unknown until the server accepts the code. */
  async joinList(code: string): Promise<{ listId: string } | { error: string }> {
    if (!connection.online) return { error: errorMessage(new AppError('offline')) };
    try {
      const listId = await this.request((s) => this.backend.joinList(code, s));
      await this.refresh();
      return { listId };
    } catch (e) {
      const err = toAppError(e);
      connection.reportFailure(err);
      return { error: errorMessage(err) };
    }
  }

  // ---------- profile ----------

  updateDisplayName(rawName: string): Promise<boolean> {
    const name = rawName.trim();
    const profile = this.profile;
    if (!profile || !name || name === profile.displayName) return Promise.resolve(false);
    const setName = (value: string) => {
      if (this.profile) this.profile.displayName = value;
      for (const l of this.lists)
        for (const m of l.members) if (m.userId === profile.id) m.displayName = value;
    };
    const before = profile.displayName;
    return this.write({
      ids: [profile.id],
      label: 'Ime',
      apply: () => {
        setName(name);
        return () => setName(before);
      },
      run: (s) => this.backend.updateDisplayName(name, s),
      commit: () => {
        if (this.profile) this.toCache((c) => c.putProfile($state.snapshot(this.profile!)));
      },
    });
  }

  // ---------- errors ----------

  dismissUndo() {
    this.undoNotice = null;
  }

  private offerUndo(text: string, undo: () => void) {
    const notice = { id: ++this.errorSeq, text, undo };
    this.undoNotice = notice;
    setTimeout(() => {
      if (this.undoNotice?.id === notice.id) this.undoNotice = null;
    }, UNDO_TTL_MS);
  }

  dismissError(id: number) {
    this.errors = this.errors.filter((e) => e.id !== id);
  }

  private pushError(title: string, detail: string, retry?: () => void) {
    const error = { id: ++this.errorSeq, title, detail, retry };
    this.errors = [...this.errors, error].slice(-MAX_ERRORS);
    // The reverted UI already shows the change did not happen; the toast need not block forever.
    setTimeout(() => this.dismissError(error.id), ERROR_TTL_MS);
  }

  // ---------- plumbing ----------

  private request<T>(run: (signal: AbortSignal) => Promise<T>): Promise<T> {
    return withTimeout(run, this.timeoutMs);
  }

  private async write<T>(op: WriteOp<T>): Promise<boolean> {
    if (!connection.online) {
      this.pushError(`Nije sačuvano: ${op.label}`, errorMessage(new AppError('offline')));
      return false;
    }
    const revert = op.apply();
    for (const id of op.ids) this.pending.add(id);
    try {
      const result = await this.request(op.run);
      op.commit?.(result);
      connection.markReachable();
      return true;
    } catch (e) {
      revert();
      const err = toAppError(e);
      connection.reportFailure(err);
      // A timed-out write may still have committed on the server; refetch to show the truth.
      if (err.code === 'timeout' && connection.online) void this.refresh();
      this.pushError(`Nije sačuvano: ${op.label}`, errorMessage(err), () => void this.write(op));
      return false;
    } finally {
      for (const id of op.ids) this.pending.delete(id);
    }
  }

  private toCache(op: (c: Cache) => Promise<void>) {
    if (!this.cache) return;
    op(this.cache).catch((e) => console.warn('cache write failed', e));
  }

  private upsertItemLocal(item: Item) {
    const current = this.findItem(item.id);
    if (current) Object.assign(current, item);
    else this.items.push(item);
    this.toCache((c) => c.putItem(item));
  }

  private removeItemsLocal(ids: string[], persist = true) {
    this.items = this.items.filter((i) => !ids.includes(i.id));
    if (persist) this.toCache((c) => c.deleteItems(ids));
  }

  private upsertOverrideLocal(o: CategoryOverride, persist = true) {
    this.overrides = [
      ...this.overrides.filter((x) => !(x.listId === o.listId && x.normalizedName === o.normalizedName)),
      o,
    ];
    if (persist) this.toCache((c) => c.putOverride(o));
  }

  /** Removes a list and everything under it; returns a function that restores it. */
  private removeListLocal(id: string, persist = true): () => void {
    const list = this.findList(id);
    const snapshot = list && {
      list: $state.snapshot(list),
      items: this.items.filter((i) => i.listId === id).map((i) => $state.snapshot(i)),
    };
    this.lists = this.lists.filter((l) => l.id !== id);
    this.items = this.items.filter((i) => i.listId !== id);
    if (persist) this.toCache((c) => c.deleteList(id));
    return () => {
      if (!snapshot) return;
      this.lists = [...this.lists, snapshot.list].sort(byCreated);
      this.items.push(...snapshot.items);
    };
  }
}
