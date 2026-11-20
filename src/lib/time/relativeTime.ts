const MONTHS = ['jan.', 'feb.', 'mar.', 'apr.', 'maj', 'jun', 'jul', 'avg.', 'sep.', 'okt.', 'nov.', 'dec.'];

const pad = (n: number) => String(n).padStart(2, '0');
const hhmm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** "upravo sada", "pre 5 min", "pre 2 h", "juče u 18:32", "12. nov. u 09:15". */
export function relativeTime(then: Date, now: Date): string {
  const minutes = Math.floor((now.getTime() - then.getTime()) / 60_000);
  if (minutes < 1) return 'upravo sada';
  if (minutes < 60) return `pre ${minutes} min`;
  if (dayStart(then) === dayStart(now)) return `pre ${Math.floor(minutes / 60)} h`;
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).getTime();
  if (dayStart(then) === yesterday) return `juče u ${hhmm(then)}`;
  const year = then.getFullYear() === now.getFullYear() ? '' : ` ${then.getFullYear()}.`;
  return `${then.getDate()}. ${MONTHS[then.getMonth()]}${year} u ${hhmm(then)}`;
}

export function clockTime(d: Date): string {
  return hhmm(d);
}
