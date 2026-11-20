export type CategoryId =
  | 'voce-povrce'
  | 'hleb'
  | 'mlecni'
  | 'meso-riba'
  | 'delikatesi'
  | 'zitarice'
  | 'konzerve'
  | 'zacini-ulja'
  | 'slatkisi'
  | 'kafa-caj'
  | 'pice'
  | 'smrznuto'
  | 'hemija'
  | 'higijena'
  | 'beba'
  | 'ostalo';

export interface Category {
  id: CategoryId;
  name: string;
  icon: string;
  order: number;
  /** Extra words that surface this category's items in autocomplete ("kozmetika" -> Lična higijena). */
  keywords?: string[];
  /** Words that surface only some items: topic -> word prefixes an item name must contain. */
  topics?: Record<string, string[]>;
}

export const CATEGORIES: readonly Category[] = [
  { id: 'voce-povrce', name: 'Voće i povrće', icon: '🥦', order: 1, keywords: ['pijaca'] },
  { id: 'hleb', name: 'Hleb i peciva', icon: '🍞', order: 2 },
  { id: 'mlecni', name: 'Mlečni proizvodi', icon: '🥛', order: 3, keywords: ['mlečno'] },
  { id: 'meso-riba', name: 'Meso i riba', icon: '🥩', order: 4 },
  { id: 'delikatesi', name: 'Delikatesi', icon: '🥓', order: 5 },
  { id: 'zitarice', name: 'Testenine i žitarice', icon: '🍝', order: 6 },
  { id: 'konzerve', name: 'Konzerve i tegle', icon: '🥫', order: 7 },
  { id: 'zacini-ulja', name: 'Začini i ulja', icon: '🧂', order: 8 },
  { id: 'slatkisi', name: 'Slatkiši i grickalice', icon: '🍫', order: 9, keywords: ['slatko', 'grickanje'] },
  { id: 'kafa-caj', name: 'Kafa i čaj', icon: '☕', order: 10 },
  {
    id: 'pice',
    name: 'Piće',
    icon: '🧃',
    order: 11,
    keywords: ['pića', 'sokovi'],
    topics: {
      alkohol: [
        'pivo',
        'vino',
        'vin',
        'rakij',
        'šljivov',
        'lozov',
        'kajsijev',
        'dunjev',
        'viljamov',
        'viski',
        'votk',
        'džin',
        'rum',
        'liker',
        'vinjak',
        'pelinkov',
        'šampanj',
        'penušav',
        'vermut',
        'aperitiv',
        'tekil',
        'konjak',
        'radler',
        'medovač',
      ],
    },
  },
  { id: 'smrznuto', name: 'Smrznuto', icon: '🧊', order: 12 },
  { id: 'hemija', name: 'Kućna hemija', icon: '🧽', order: 13, keywords: ['čišćenje', 'sredstva'] },
  { id: 'higijena', name: 'Lična higijena', icon: '🧴', order: 14, keywords: ['kozmetika', 'apoteka'] },
  {
    id: 'beba',
    name: 'Bebe',
    icon: '👶',
    order: 15,
    keywords: ['beba', 'bebi', 'dečje'],
    topics: {
      dohrana: [
        'kašic',
        'formul',
        'mleko',
        'žitaric',
        'keks',
        'čaj',
        'sok',
        'supa',
        'musli',
        'jogurt',
        'flips',
        'pire',
        'čokolino',
      ],
    },
  },
  { id: 'ostalo', name: 'Ostalo', icon: '🛒', order: 16, keywords: ['ljubimci'] },
];

const byId = new Map(CATEGORIES.map((c) => [c.id, c]));

export function getCategory(id: string): Category {
  return byId.get(id as CategoryId) ?? byId.get('ostalo')!;
}

export function isCategoryId(id: string): id is CategoryId {
  return byId.has(id as CategoryId);
}
