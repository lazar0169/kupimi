export interface PurchaseRecord {
  normalizedName: string;
  name: string;
  purchasedAt: Date;
}

export interface Suggestion {
  normalizedName: string;
  name: string;
}

export interface Suggestions {
  due: Suggestion[];
  frequent: Suggestion[];
}

const MIN_PURCHASES_FOR_DUE = 3;

/**
 * "Vreme je za": last purchase + average interval <= now, with at least 3 purchases.
 * "Često kupujete": most purchased, excluding anything already due or on the list.
 */
export function computeSuggestions(
  purchases: readonly PurchaseRecord[],
  onList: ReadonlySet<string>,
  now: Date,
  limit = 6,
): Suggestions {
  const groups = new Map<string, PurchaseRecord[]>();
  for (const p of purchases) {
    if (onList.has(p.normalizedName)) continue;
    const g = groups.get(p.normalizedName);
    if (g) g.push(p);
    else groups.set(p.normalizedName, [p]);
  }

  const stats = [...groups.values()].map((g) => {
    const times = g.map((p) => p.purchasedAt.getTime()).sort((a, b) => a - b);
    const last = times[times.length - 1]!;
    const latest = g.reduce((a, b) => (b.purchasedAt > a.purchasedAt ? b : a));
    const avgInterval = times.length > 1 ? (last - times[0]!) / (times.length - 1) : Infinity;
    return {
      normalizedName: latest.normalizedName,
      name: latest.name,
      count: times.length,
      dueAt: last + avgInterval,
    };
  });

  const due = stats
    .filter((s) => s.count >= MIN_PURCHASES_FOR_DUE && s.dueAt <= now.getTime())
    .sort((a, b) => a.dueAt - b.dueAt)
    .slice(0, limit);
  const dueKeys = new Set(due.map((s) => s.normalizedName));
  const frequent = stats
    .filter((s) => !dueKeys.has(s.normalizedName))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'sr-Latn'))
    .slice(0, limit);

  const pick = ({ normalizedName, name }: Suggestion) => ({ normalizedName, name });
  return { due: due.map(pick), frequent: frequent.map(pick) };
}
