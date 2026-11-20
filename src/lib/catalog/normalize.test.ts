import { describe, expect, it } from 'vitest';
import { normalize, toDisplayName } from './normalize';

describe('normalize', () => {
  it('matches Latin with and without diacritics and Cyrillic', () => {
    const forms = ['Šargarepa', 'sargarepa', 'шаргарепа', 'ШАРГАРЕПА', '  Šargarepa  '];
    for (const f of forms) expect(normalize(f)).toBe('sargarepa');
  });

  it.each([
    ['Čokolada', 'cokolada'],
    ['ćevapi', 'cevapi'],
    ['Žito', 'zito'],
    ['đumbir', 'djumbir'],
    ['Đumbir', 'djumbir'],
    ['ђумбир', 'djumbir'],
    ['џем', 'dzem'],
    ['džem', 'dzem'],
    ['љуто', 'ljuto'],
    ['њоке', 'njoke'],
    ['ћуфте', 'cufte'],
    ['Кисела вода', 'kisela voda'],
    ['kisela   voda', 'kisela voda'],
    ['Pileće belo', 'pilece belo'],
    ['', ''],
  ])('%s -> %s', (input, expected) => {
    expect(normalize(input)).toBe(expected);
  });

  it('keeps digits and punctuation', () => {
    expect(normalize('Mleko 2,8%')).toBe('mleko 2,8%');
  });
});

describe('toDisplayName', () => {
  it('capitalizes the first letter and keeps diacritics', () => {
    expect(toDisplayName('  šargarepa  ')).toBe('Šargarepa');
    expect(toDisplayName('kisela   voda')).toBe('Kisela voda');
  });
});
