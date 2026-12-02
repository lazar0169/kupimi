import { execSync } from 'node:child_process';

/**
 * Test accounts in the local Supabase stack (`supabase start`). There is no seed data: every
 * worker creates its own users through the admin API, so runs never share or depend on state.
 */

export const PASSWORD = 'e2e-lozinka-123';

const API = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
let serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

function adminKey(): string {
  serviceKey ??= (
    JSON.parse(
      execSync('supabase status -o json', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }),
    ) as Record<string, string>
  ).SERVICE_ROLE_KEY;
  if (!serviceKey) throw new Error('No service role key: is `supabase start` running?');
  return serviceKey;
}

async function call<T>(path: string, init: RequestInit, token = adminKey()): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      apikey: adminKey(),
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...init.headers,
    },
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${init.method ?? 'GET'} ${path}: ${res.status} ${text}`);
  return (text ? JSON.parse(text) : null) as T;
}

export interface Account {
  id: string;
  email: string;
  displayName: string;
}

export async function createAccount(opts: { approved: boolean; displayName?: string }): Promise<Account> {
  const email = `e2e-${crypto.randomUUID().slice(0, 8)}@kupimi.test`;
  const displayName = opts.displayName ?? 'Tester';
  const user = await call<{ id: string }>('/auth/v1/admin/users', {
    method: 'POST',
    body: JSON.stringify({
      email,
      password: PASSWORD,
      email_confirm: true,
      user_metadata: { display_name: displayName },
    }),
  });
  if (opts.approved) {
    await call(`/rest/v1/profiles?id=eq.${user.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ approved: true }),
    });
  }
  return { id: user.id, email, displayName };
}

/** Creates a list owned by `account` with the given items, through the same RPC and table the app uses. */
export async function createList(account: Account, name: string, items: [string, string, string][]) {
  const { access_token } = await call<{ access_token: string }>('/auth/v1/token?grant_type=password', {
    method: 'POST',
    body: JSON.stringify({ email: account.email, password: PASSWORD }),
  });
  const listId = crypto.randomUUID();
  await call(
    '/rest/v1/rpc/create_list',
    { method: 'POST', body: JSON.stringify({ p_id: listId, p_name: name }) },
    access_token,
  );
  if (items.length) {
    await call(
      '/rest/v1/list_items',
      {
        method: 'POST',
        body: JSON.stringify(
          items.map(([itemName, normalizedName, categoryId]) => ({
            id: crypto.randomUUID(),
            list_id: listId,
            name: itemName,
            normalized_name: normalizedName,
            category_id: categoryId,
          })),
        ),
      },
      access_token,
    );
  }
  return listId;
}

export async function inviteCode(listId: string): Promise<string> {
  const rows = await call<{ invite_code: string }[]>(`/rest/v1/lists?id=eq.${listId}&select=invite_code`, {});
  return rows[0]!.invite_code;
}
