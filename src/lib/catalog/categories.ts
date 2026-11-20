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
}

export const CATEGORIES: readonly Category[] = [
  { id: 'voce-povrce', name: 'Voće i povrće', icon: '🥦', order: 1 },
  { id: 'hleb', name: 'Hleb i peciva', icon: '🍞', order: 2 },
  { id: 'mlecni', name: 'Mlečni proizvodi', icon: '🥛', order: 3 },
  { id: 'meso-riba', name: 'Meso i riba', icon: '🥩', order: 4 },
  { id: 'delikatesi', name: 'Delikatesi', icon: '🥓', order: 5 },
  { id: 'zitarice', name: 'Testenine i žitarice', icon: '🍝', order: 6 },
  { id: 'konzerve', name: 'Konzerve i tegle', icon: '🥫', order: 7 },
  { id: 'zacini-ulja', name: 'Začini i ulja', icon: '🧂', order: 8 },
  { id: 'slatkisi', name: 'Slatkiši i grickalice', icon: '🍫', order: 9 },
  { id: 'kafa-caj', name: 'Kafa i čaj', icon: '☕', order: 10 },
  { id: 'pice', name: 'Piće', icon: '🧃', order: 11 },
  { id: 'smrznuto', name: 'Smrznuto', icon: '🧊', order: 12 },
  { id: 'hemija', name: 'Kućna hemija', icon: '🧽', order: 13 },
  { id: 'higijena', name: 'Lična higijena', icon: '🧴', order: 14 },
  { id: 'beba', name: 'Bebe', icon: '👶', order: 15 },
  { id: 'ostalo', name: 'Ostalo', icon: '🛒', order: 16 },
];

const byId = new Map(CATEGORIES.map((c) => [c.id, c]));

export function getCategory(id: string): Category {
  return byId.get(id as CategoryId) ?? byId.get('ostalo')!;
}

export function isCategoryId(id: string): id is CategoryId {
  return byId.has(id as CategoryId);
}
