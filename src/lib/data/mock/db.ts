import { normalize, resolve } from '$lib/catalog';
import type { CategoryOverride, Item, List, Purchase } from '../types';

export interface MockUser {
  id: string;
  email: string;
  password: string;
  displayName: string;
  approved: boolean;
}

export type MockList = Omit<List, 'members'> & { deletedAt: Date | null };
export type MockItem = Item & { deletedAt: Date | null };
export type MockPurchase = Purchase & { listItemId: string | null };

export interface MockDb {
  users: MockUser[];
  lists: MockList[];
  members: { listId: string; userId: string; joinedAt: Date }[];
  items: MockItem[];
  purchases: MockPurchase[];
  overrides: CategoryOverride[];
  joinAttempts: { userId: string; at: Date }[];
}

const KEY = 'kupimi-mock-db';
const DATE_KEY = /(At|^at)$/;

export function loadDb(): MockDb {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      return JSON.parse(raw, (k, v) =>
        DATE_KEY.test(k) && typeof v === 'string' ? new Date(v) : v,
      ) as MockDb;
    }
  } catch {
    // corrupt or unavailable storage: fall through to a fresh seed
  }
  return seedDb();
}

export function saveDb(db: MockDb) {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    // demo only
  }
}

export function clearDb() {
  localStorage.removeItem(KEY);
}

export const ME = 'u-jelena';
export const ANA = 'u-ana';
export const MARKO = 'u-marko';
export const DEMO_JOIN_CODE = 'ZABAVA27';

const MIN = 60_000;
const DAY = 24 * 60 * MIN;

function seedDb(now = Date.now()): MockDb {
  const at = (msAgo: number) => new Date(now - msAgo);
  const lists: MockList[] = [
    list('l-nedeljna', 'Nedeljna', 'NDLJ4K7P', at(40 * DAY), at(5 * MIN), ANA),
    list('l-apoteka', 'Apoteka', 'APTK8M3R', at(30 * DAY), at(DAY + 3 * 60 * MIN), ME),
    list('l-vikendica', 'Vikendica', 'VKND5H2T', at(20 * DAY), at(12 * DAY), ME),
    list('l-rodjendan', 'Rođendan', DEMO_JOIN_CODE, at(10 * DAY), at(2 * 60 * MIN), MARKO),
  ];
  const members = [
    { listId: 'l-nedeljna', userId: ME, joinedAt: at(40 * DAY) },
    { listId: 'l-nedeljna', userId: ANA, joinedAt: at(39 * DAY) },
    { listId: 'l-apoteka', userId: ME, joinedAt: at(30 * DAY) },
    { listId: 'l-apoteka', userId: ANA, joinedAt: at(30 * DAY) },
    { listId: 'l-apoteka', userId: MARKO, joinedAt: at(29 * DAY) },
    { listId: 'l-vikendica', userId: ME, joinedAt: at(20 * DAY) },
    { listId: 'l-rodjendan', userId: ANA, joinedAt: at(10 * DAY) },
    { listId: 'l-rodjendan', userId: MARKO, joinedAt: at(10 * DAY) },
  ];

  let n = 0;
  const item = (
    listId: string,
    name: string,
    by: string,
    opts: { checked?: boolean; quantity?: string; note?: string; ago?: number } = {},
  ): MockItem => {
    const r = resolve(name, new Map());
    const time = at(opts.ago ?? (n + 1) * 7 * MIN);
    return {
      id: `i-${++n}`,
      listId,
      ...r,
      quantity: opts.quantity ?? null,
      note: opts.note ?? null,
      checked: opts.checked ?? false,
      checkedAt: opts.checked ? time : null,
      createdBy: by,
      updatedBy: by,
      createdAt: time,
      updatedAt: time,
      deletedAt: null,
    };
  };

  const items: MockItem[] = [
    item('l-nedeljna', 'Mleko', ANA, { quantity: '2 l', note: 'Ono sa plavim čepom, 2,8%' }),
    item('l-nedeljna', 'Hleb', ME),
    item('l-nedeljna', 'Jaja', ANA, { quantity: '10 kom' }),
    item('l-nedeljna', 'Šargarepa', ME),
    item('l-nedeljna', 'Banane', ANA, { checked: true, ago: 20 * MIN }),
    item('l-nedeljna', 'Paradajz', ME),
    item('l-nedeljna', 'Kajmak', ANA),
    item('l-nedeljna', 'Kisela pavlaka', ME, { checked: true, ago: 25 * MIN }),
    item('l-nedeljna', 'Pileće belo', ANA, { quantity: '1 kg' }),
    item('l-nedeljna', 'Ajvar', ME, { note: 'Ljuti' }),
    item('l-nedeljna', 'Plazma', ANA),
    item('l-nedeljna', 'Kisela voda', ME, { quantity: '6 x 1,5 l', checked: true, ago: 30 * MIN }),
    item('l-nedeljna', 'Deterdžent za sudove', ANA),
    item('l-nedeljna', 'Toalet papir', ME),
    item('l-nedeljna', 'Daska za seckanje', ME),
    item('l-apoteka', 'Vitamin C', ANA),
    item('l-apoteka', 'Flasteri', MARKO),
    item('l-apoteka', 'Pasta za zube', ME, { checked: true, ago: DAY }),
    item('l-vikendica', 'Ugalj', ME),
    item('l-vikendica', 'Kobasice', ME),
    item('l-vikendica', 'Pivo', ME, { quantity: '12' }),
    item('l-rodjendan', 'Torta', MARKO),
    item('l-rodjendan', 'Sveće', ANA),
  ];

  const purchases: MockPurchase[] = [];
  const history: [string, number[]][] = [
    ['Mleko', [30, 24, 17, 10, 3]],
    ['Hleb', [21, 14, 8, 5, 2, 1]],
    ['Jogurt', [32, 25, 18, 11]],
    ['Banane', [28, 20, 13, 6]],
    ['Kafa', [45, 30, 16]],
    ['Krompir', [40, 26, 12]],
    ['Sir', [20, 9]],
    ['Jaja', [14, 6]],
    ['Luk', [18]],
    ['Kesice za smeće', [35, 5]],
  ];
  for (const [name, days] of history) {
    for (const d of days) {
      purchases.push({
        id: `p-${purchases.length + 1}`,
        listId: 'l-nedeljna',
        normalizedName: normalize(name),
        name: resolve(name, new Map()).name,
        purchasedAt: at(d * DAY),
        listItemId: null,
      });
    }
  }

  return {
    users: [
      user(ME, 'demo@kupimi.rs', 'Jelena', true),
      user(ANA, 'ana@kupimi.rs', 'Ana', true),
      user(MARKO, 'marko@kupimi.rs', 'Marko', true),
      user('u-novi', 'novi@kupimi.rs', 'Novi korisnik', false),
    ],
    lists,
    members,
    items,
    purchases,
    overrides: [{ listId: 'l-nedeljna', normalizedName: 'daska za seckanje', categoryId: 'hemija' }],
    joinAttempts: [],
  };
}

function list(
  id: string,
  name: string,
  inviteCode: string,
  createdAt: Date,
  lastActivityAt: Date,
  lastActivityBy: string,
): MockList {
  return { id, name, inviteCode, createdAt, lastActivityAt, lastActivityBy, deletedAt: null };
}

function user(id: string, email: string, displayName: string, approved: boolean): MockUser {
  return { id, email, password: 'demo1234', displayName, approved };
}
