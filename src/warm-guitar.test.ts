import { expect, it } from 'vitest';
import { warmGuitarCurve } from './warm-guitar';
it('rounds driven peaks smoothly without adding a DC offset', () => {
  for (const x of [.001, .1, .5, 1, 3]) {
    expect(warmGuitarCurve(-x)).toBeCloseTo(-warmGuitarCurve(x), 10);
    expect(Math.abs(warmGuitarCurve(x))).toBeLessThan(2 / 3);
    expect(warmGuitarCurve(x)).toBeGreaterThan(warmGuitarCurve(x / 2));
  }
  expect(warmGuitarCurve(0)).toBe(0);
  expect(warmGuitarCurve(.001)).toBeCloseTo(.001, 6);
});
