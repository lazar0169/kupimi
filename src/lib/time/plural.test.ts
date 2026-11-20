import { describe, expect, it } from 'vitest';
import { plural } from './plural';

describe('plural', () => {
  it.each([
    [1, 'stavka'],
    [2, 'stavke'],
    [4, 'stavke'],
    [5, 'stavki'],
    [11, 'stavki'],
    [12, 'stavki'],
    [14, 'stavki'],
    [21, 'stavka'],
    [22, 'stavke'],
    [0, 'stavki'],
  ])('%i -> %s', (n, expected) => {
    expect(plural(n, 'stavka', 'stavke', 'stavki')).toBe(expected);
  });
});
