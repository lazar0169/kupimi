import {
  createClient,
  isAuthApiError,
  isAuthError,
  isAuthRetryableFetchError,
  type PostgrestError,
  type SupabaseClient,
} from '@supabase/supabase-js';
import type { CategoryId } from '$lib/catalog';
import type { Backend, RealtimeStatus } from './backend';
import { AppError, toAppError, type ErrorCode } from './errors';
import { REQUEST_TIMEOUT_MS } from './net';
import type {
  CategoryOverride,
  Change,
  Item,
  ItemPatch,
  List,
  NewItem,
  Profile,
  Purchase,
  Session,
  Snapshot,
} from './types';

/** supabase-js keeps the session in localStorage under this key; getSession() reads it offline. */
const STORAGE_KEY = 'kupimi-auth';
/** Matches `max_rows` in supabase/config.jsonc (the hosted default). */
const PAGE = 1000;
const SIGN_OUT_WAIT_MS = 3_000;

// One literal (not a concatenation): supabase-js parses the select string at the type level.
const LIST_COLUMNS =
  'id, name, invite_code, created_at, last_activity_at, last_activity_by, list_members(user_id, joined_at, profiles(display_name))';

/** Error messages raised by our RPCs that map one-to-one onto ErrorCodes. */
const RPC_CODES = new Set<ErrorCode>([
  'forbidden',
  'not_found',
  'last_member',
  'invalid_code',
  'already_member',
  'rate_limited',
]);

type Row = Record<string, unknown>;

/**
 * Backend on Supabase. The server enforces every rule (RLS, column grants, triggers, RPCs in
 * supabase/migrations); this class only translates rows and errors.
 */
export class SupabaseBackend implements Backend {
  private client: SupabaseClient;

  constructor(url: string, key: string) {
    this.client = createClient(url, key, {
      auth: {
        storageKey: STORAGE_KEY,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
      // Every request, including auth and token refreshes, gets a hard timeout: weak signal hangs.
      global: { fetch: timedFetch },
    });
  }

  // ---------- auth ----------

  /** Reads the stored session without the network, so the app can open offline from the cache. */
  async getSession(): Promise<Session | null> {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const user = raw ? (JSON.parse(raw) as { user?: { id?: string; email?: string } }).user : null;
      return user?.id ? { userId: user.id, email: user.email ?? '' } : null;
    } catch {
      return null;
    }
  }

  async signIn(email: string, password: string): Promise<Session> {
    const { data, error } = await this.client.auth.signInWithPassword({ email, password });
    if (error) throw authError(error);
    return { userId: data.user.id, email: data.user.email ?? email };
  }

  async signUp(displayName: string, email: string, password: string): Promise<Session> {
    const { data, error } = await this.client.auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName } },
    });
    if (error) throw authError(error);
    // Email confirmation is off (config.jsonc); without a session the project is misconfigured.
    if (!data.session || !data.user) throw new AppError('unknown', 'sign-up returned no session');
    return { userId: data.user.id, email: data.user.email ?? email };
  }

  /** Local scope clears this device first, so signing out never waits on the network. */
  async signOut(): Promise<void> {
    await Promise.race([
      this.client.auth.signOut({ scope: 'local' }).catch(() => {}),
      new Promise((done) => setTimeout(done, SIGN_OUT_WAIT_MS)),
    ]);
  }

  onSignedOut(callback: () => void): void {
    this.client.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') callback();
    });
  }

  // ---------- reads ----------

  async fetchProfile(signal: AbortSignal): Promise<Profile> {
    const user = await this.user();
    const { data, error } = await this.client
      .from('profiles')
      .select('id, display_name, approved')
      .eq('id', user.id)
      .abortSignal(signal)
      .single();
    if (error) throw dbError(error);
    return { id: data.id, email: user.email, displayName: data.display_name, approved: data.approved };
  }

  async fetchSnapshot(signal: AbortSignal): Promise<Snapshot> {
    const [lists, items, purchases, overrides] = await Promise.all([
      this.all((from, to) =>
        this.client
          .from('lists')
          .select(LIST_COLUMNS)
          .is('deleted_at', null)
          .order('id')
          .range(from, to)
          .abortSignal(signal),
      ),
      this.all((from, to) =>
        this.client
          .from('list_items')
          .select('*')
          .is('deleted_at', null)
          .order('id')
          .range(from, to)
          .abortSignal(signal),
      ),
      this.all((from, to) =>
        this.client
          .from('purchases')
          .select('id, list_id, normalized_name, name, purchased_at')
          .order('id')
          .range(from, to)
          .abortSignal(signal),
      ),
      this.all((from, to) =>
        this.client
          .from('category_overrides')
          .select('list_id, normalized_name, category_id')
          .order('list_id')
          .order('normalized_name')
          .range(from, to)
          .abortSignal(signal),
      ),
    ]);
    // RLS also returns rows of soft-deleted lists (members may restore them); drop those.
    const live = new Set(lists.map((l) => l.id as string));
    const onLive = (r: Row) => live.has(r.list_id as string);
    return {
      lists: lists.map(toList),
      items: items.filter(onLive).map(toItem),
      purchases: purchases.filter(onLive).map(toPurchase),
      overrides: overrides.filter(onLive).map(toOverride),
    };
  }

  // ---------- profile and lists ----------

  async updateDisplayName(displayName: string, signal: AbortSignal): Promise<void> {
    const user = await this.user();
    await this.one(
      this.client
        .from('profiles')
        .update({ display_name: displayName })
        .eq('id', user.id)
        .select('id')
        .abortSignal(signal),
    );
  }

  async createList(id: string, name: string, signal: AbortSignal): Promise<List> {
    const { error } = await this.client.rpc('create_list', { p_id: id, p_name: name }).abortSignal(signal);
    if (error) throw dbError(error);
    return toList(
      await this.one(this.client.from('lists').select(LIST_COLUMNS).eq('id', id).abortSignal(signal)),
    );
  }

  async renameList(listId: string, name: string, signal: AbortSignal): Promise<void> {
    await this.one(
      this.client
        .from('lists')
        .update({ name })
        .eq('id', listId)
        .is('deleted_at', null)
        .select('id')
        .abortSignal(signal),
    );
  }

  async deleteList(listId: string, signal: AbortSignal): Promise<void> {
    await this.setListDeleted(listId, new Date().toISOString(), signal);
  }

  async restoreList(listId: string, signal: AbortSignal): Promise<void> {
    await this.setListDeleted(listId, null, signal);
  }

  async rotateInviteCode(listId: string, signal: AbortSignal): Promise<string> {
    const { data, error } = await this.client
      .rpc('rotate_invite_code', { p_list_id: listId })
      .abortSignal(signal);
    if (error) throw dbError(error);
    return data as string;
  }

  async joinList(code: string, signal: AbortSignal): Promise<string> {
    const { data, error } = await this.client.rpc('join_list', { p_code: code }).abortSignal(signal);
    if (error) throw dbError(error);
    // join_list answers with a value instead of raising, so its rate limit is never rolled back.
    const result = data as { list_id?: string; error?: string };
    if (result.list_id) return result.list_id;
    throw rpcError(result.error ?? 'unknown');
  }

  async removeMember(listId: string, userId: string, signal: AbortSignal): Promise<void> {
    const { error } = await this.client
      .rpc('remove_member', { p_list_id: listId, p_user_id: userId })
      .abortSignal(signal);
    if (error) throw dbError(error);
  }

  // ---------- items ----------

  async insertItem(item: NewItem, signal: AbortSignal): Promise<Item> {
    const row = {
      id: item.id,
      list_id: item.listId,
      name: item.name,
      normalized_name: item.normalizedName,
      category_id: item.categoryId,
      icon: item.icon,
      quantity: item.quantity,
      note: item.note,
    };
    // ON CONFLICT DO NOTHING: a retry after a timeout that did commit must not fail or duplicate.
    const { data, error } = await this.client
      .from('list_items')
      .upsert(row, { onConflict: 'id', ignoreDuplicates: true })
      .select('*')
      .abortSignal(signal);
    if (error) throw dbError(error);
    if (data[0]) return toItem(data[0]);
    return toItem(
      await this.one(this.client.from('list_items').select('*').eq('id', item.id).abortSignal(signal)),
    );
  }

  async updateItem(itemId: string, patch: ItemPatch, signal: AbortSignal): Promise<Item> {
    return toItem(
      await this.one(
        this.client
          .from('list_items')
          .update(toItemRow(patch))
          .eq('id', itemId)
          .is('deleted_at', null)
          .select('*')
          .abortSignal(signal),
      ),
    );
  }

  async deleteItems(itemIds: string[], signal: AbortSignal): Promise<void> {
    const { error } = await this.client
      .from('list_items')
      .update({ deleted_at: new Date().toISOString() })
      .in('id', itemIds)
      .is('deleted_at', null)
      .abortSignal(signal);
    if (error) throw dbError(error);
  }

  async restoreItems(itemIds: string[], signal: AbortSignal): Promise<Item[]> {
    const { data, error } = await this.client
      .from('list_items')
      .update({ deleted_at: null })
      .in('id', itemIds)
      .select('*')
      .abortSignal(signal);
    if (error) throw dbError(error);
    return data.map(toItem);
  }

  async setCategoryOverride(
    listId: string,
    normalizedName: string,
    categoryId: CategoryId,
    signal: AbortSignal,
  ): Promise<void> {
    const { error } = await this.client
      .from('category_overrides')
      .upsert(
        { list_id: listId, normalized_name: normalizedName, category_id: categoryId },
        { onConflict: 'list_id,normalized_name' },
      )
      .abortSignal(signal);
    if (error) throw dbError(error);
  }

  // ---------- realtime ----------

  subscribe(onChange: (c: Change) => void, onStatus: (s: RealtimeStatus) => void): () => void {
    let closed = false;
    const channel = this.client.channel(`kupimi-${crypto.randomUUID()}`);
    const on = (table: string, handle: (row: Row, deleted: boolean) => Change) =>
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, (payload) => {
        if (closed) return;
        const row = (payload.eventType === 'DELETE' ? payload.old : payload.new) as Row;
        onChange(handle(row, payload.eventType === 'DELETE'));
      });
    on('lists', (r) => ({ table: 'lists', list: toListRow(r), deleted: r.deleted_at != null }));
    on('list_items', (r) => ({ table: 'items', item: toItem(r), deleted: r.deleted_at != null }));
    on('category_overrides', (r) => ({ table: 'overrides', override: toOverride(r) }));
    // Joins, leaves and removals: the store refetches, since membership decides what is visible.
    on('list_members', () => ({ table: 'members' }));
    channel.subscribe((status) => {
      if (closed) return;
      if (status === 'SUBSCRIBED') onStatus('connected');
      else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        onStatus('disconnected');
      }
    });
    return () => {
      // Our own unsubscribe reports CLOSED; that is not a connectivity problem.
      closed = true;
      void this.client.removeChannel(channel);
    };
  }

  // ---------- plumbing ----------

  private async user(): Promise<{ id: string; email: string }> {
    const { data, error } = await this.client.auth.getSession();
    if (error) throw authError(error);
    const user = data.session?.user;
    if (!user) throw new AppError('forbidden', 'no session');
    return { id: user.id, email: user.email ?? '' };
  }

  /** Exactly one row, or `not_found` (RLS hides rows the user may not see or change). */
  private async one(query: PromiseLike<{ data: Row[] | null; error: PostgrestError | null }>): Promise<Row> {
    const { data, error } = await query;
    if (error) throw dbError(error);
    if (!data?.[0]) throw new AppError('not_found');
    return data[0];
  }

  /** PostgREST caps responses at `max_rows`; read page by page until a short page. */
  private async all(
    page: (from: number, to: number) => PromiseLike<{ data: Row[] | null; error: PostgrestError | null }>,
  ): Promise<Row[]> {
    const rows: Row[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await page(from, from + PAGE - 1);
      if (error) throw dbError(error);
      rows.push(...(data ?? []));
      if (!data || data.length < PAGE) return rows;
    }
  }

  private async setListDeleted(listId: string, deletedAt: string | null, signal: AbortSignal) {
    await this.one(
      this.client
        .from('lists')
        .update({ deleted_at: deletedAt })
        .eq('id', listId)
        .select('id')
        .abortSignal(signal),
    );
  }
}

// ---------- fetch with timeout ----------

const timedFetch: typeof fetch = (input, init) => {
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
  return fetch(input, { ...init, signal });
};

// ---------- errors ----------

function rpcError(message: string): AppError {
  return RPC_CODES.has(message as ErrorCode)
    ? new AppError(message as ErrorCode)
    : new AppError('unknown', message);
}

/** postgrest-js turns a rejected fetch into an error whose message starts with the error's name. */
function dbError(e: PostgrestError): AppError {
  const msg = e.message ?? '';
  if (/^(AbortError|TimeoutError)\b/.test(msg)) return new AppError('timeout', msg);
  if (/^(TypeError|FetchError)\b/.test(msg)) return new AppError('network', msg);
  if (RPC_CODES.has(msg as ErrorCode)) return new AppError(msg as ErrorCode);
  // 42501: insufficient privilege or RLS violation. PGRST301/303: missing or expired JWT.
  if (e.code === '42501' || e.code === 'PGRST301' || e.code === 'PGRST303')
    return new AppError('forbidden', msg);
  return new AppError('unknown', `${e.code}: ${msg}`);
}

function authError(e: unknown): AppError {
  if (isAuthRetryableFetchError(e)) return new AppError('network', e.message);
  if (isAuthApiError(e)) {
    if (e.code === 'invalid_credentials') return new AppError('invalid_credentials');
    if (e.code === 'user_already_exists' || e.code === 'email_exists') return new AppError('email_taken');
    if (e.code === 'weak_password') return new AppError('weak_password');
  }
  if (isAuthError(e)) return new AppError('unknown', e.message);
  return toAppError(e);
}

// ---------- rows ----------

const date = (v: unknown) => new Date(v as string);
const dateOrNull = (v: unknown) => (v == null ? null : date(v));

function toListRow(r: Row): Omit<List, 'members'> {
  return {
    id: r.id as string,
    name: r.name as string,
    inviteCode: r.invite_code as string,
    createdAt: date(r.created_at),
    lastActivityAt: date(r.last_activity_at),
    lastActivityBy: (r.last_activity_by as string | null) ?? null,
  };
}

function toList(r: Row): List {
  const members = (r.list_members ?? []) as {
    user_id: string;
    joined_at: string;
    profiles: { display_name: string } | null;
  }[];
  return {
    ...toListRow(r),
    members: members
      .map((m) => ({
        userId: m.user_id,
        displayName: m.profiles?.display_name ?? '',
        joinedAt: date(m.joined_at),
      }))
      .sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime()),
  };
}

function toItem(r: Row): Item {
  return {
    id: r.id as string,
    listId: r.list_id as string,
    name: r.name as string,
    normalizedName: r.normalized_name as string,
    categoryId: r.category_id as CategoryId,
    icon: (r.icon as string) ?? '',
    quantity: (r.quantity as string | null) ?? null,
    note: (r.note as string | null) ?? null,
    checked: r.checked as boolean,
    checkedAt: dateOrNull(r.checked_at),
    createdBy: (r.created_by as string | null) ?? '',
    updatedBy: (r.updated_by as string | null) ?? '',
    createdAt: date(r.created_at),
    updatedAt: date(r.updated_at),
  };
}

function toItemRow(p: ItemPatch): Row {
  const row: Row = {};
  if (p.name !== undefined) row.name = p.name;
  if (p.normalizedName !== undefined) row.normalized_name = p.normalizedName;
  if (p.categoryId !== undefined) row.category_id = p.categoryId;
  if (p.icon !== undefined) row.icon = p.icon;
  if (p.quantity !== undefined) row.quantity = p.quantity;
  if (p.note !== undefined) row.note = p.note;
  if (p.checked !== undefined) row.checked = p.checked;
  return row;
}

function toPurchase(r: Row): Purchase {
  return {
    id: r.id as string,
    listId: r.list_id as string,
    normalizedName: r.normalized_name as string,
    name: r.name as string,
    purchasedAt: date(r.purchased_at),
  };
}

function toOverride(r: Row): CategoryOverride {
  return {
    listId: r.list_id as string,
    normalizedName: r.normalized_name as string,
    categoryId: r.category_id as CategoryId,
  };
}
