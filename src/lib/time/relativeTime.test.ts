import { describe, expect, it } from 'vitest';
import { relativeTime } from './relativeTime';

const now = new Date(2026, 10, 20, 15, 30);
const at = (y: number, m: number, d: number, h: number, min: number) => new Date(y, m, d, h, min);

describe('relativeTime', () => {
  it.each([
    [at(2026, 10, 20, 15, 30), 'upravo sada'],
    [new Date(now.getTime() - 59_000), 'upravo sada'],
    [at(2026, 10, 20, 15, 25), 'pre 5 min'],
    [at(2026, 10, 20, 14, 31), 'pre 59 min'],
    [at(2026, 10, 20, 13, 30), 'pre 2 h'],
    [at(2026, 10, 20, 0, 5), 'pre 15 h'],
    [at(2026, 10, 19, 18, 32), 'juče u 18:32'],
    [at(2026, 10, 18, 9, 15), '18. nov. u 09:15'],
    [at(2026, 4, 3, 7, 0), '3. maj u 07:00'],
    [at(2025, 10, 12, 9, 15), '12. nov. 2025. u 09:15'],
  ])('%s', (then, expected) => {
    expect(relativeTime(then, now)).toBe(expected);
  });

  it('uses minutes across midnight before falling back to "juče"', () => {
    const justAfterMidnight = at(2026, 10, 21, 0, 10);
    expect(relativeTime(at(2026, 10, 20, 23, 50), justAfterMidnight)).toBe('pre 20 min');
    expect(relativeTime(at(2026, 10, 20, 22, 0), justAfterMidnight)).toBe('juče u 22:00');
  });

  it('treats a slightly future timestamp (clock skew) as now', () => {
    expect(relativeTime(new Date(now.getTime() + 30_000), now)).toBe('upravo sada');
  });
});
