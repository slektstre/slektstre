import { describe, expect, it } from 'vitest';
import type { Pt } from '../felles.ts';
import { bend, curve, dots, ink, rnd, soft, taper } from '../strek.ts';

describe('streken', () => {
  const P: Pt[] = dots(0, 0, 100, 0);
  it('er den samme hver gang for samme frø, og ulik for ulike', () => { expect(rnd('a')).toEqual(rnd('a')); expect(rnd('a')).not.toEqual(rnd('b')); expect(ink(P, 'a')).toBe(ink(P, 'a')); expect(rnd('a').every(x => x >= 0 && x < 1)).toBe(true); });
  it('begynner og slutter der den skal', () => { for (const l of [P, bend([0, 0], [0, 50], [80, 50], [100, 0]), soft([[0, 0], [0, 50], [100, 50], [100, 0]], 14)]) { expect(l[0]).toEqual([0, 0]); expect(l.at(-1)).toEqual([100, 0]); } expect(curve(P)).toMatch(/^M0\.0 0\.0Q.*L100\.0 0\.0$/); });
  it('gror fra ingenting til hele grenen', () => { const langt = (g: number) => Math.max(...taper(P, 4, g).match(/-?[\d.]+ -?[\d.]+/g)!.map(s => +s.split(' ')[0])); expect(taper(P, 4, 0)).toBe(''); expect(langt(.5)).toBeCloseTo(50, 0); expect(langt(1)).toBeCloseTo(100, 0); });
});
