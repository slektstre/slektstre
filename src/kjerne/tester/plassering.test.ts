import { describe, expect, test } from 'vitest';
import { H, STEP, W } from '../felles.ts';
import { couples, layout, NONE } from '../plassering.ts';
import type { Point, Tree } from '../typer.ts';
import { fan, rings } from '../vifte.ts';
import { berg, tilfeldige } from './hjelp.ts';

const krasj = (pos: Record<string, Point>, mx = 0, my = 0) => {
  const l = Object.entries(pos), ut: string[] = [];
  l.forEach(([a, p], i) => { for (const [b, q] of l.slice(i + 1)) if (Math.abs(p.x - q.x) < W + mx && Math.abs(p.y - q.y) < H + my) ut.push(`${a} og ${b}`); });
  return ut;
};
const slekter: [string, Tree][] = [['Berg', berg()], ...tilfeldige(60).map((T, i): [string, Tree] => [`tilfeldig ${i}`, T])];

describe.each(slekter)('%s', (_, T) => {
  const L = layout(T, NONE, null);
  test('alle er med, og ingen kort overlapper', () => { expect(Object.keys(L.pos).sort()).toEqual(Object.keys(T.people).sort()); expect(krasj(L.pos, 5)).toEqual([]); });
  test('samme slekt gir samme tre', () => expect(layout(structuredClone(T), NONE, null).pos).toEqual(L.pos));
  test('vifte og årringer uten overlapp', () => { expect(krasj(fan(L).pos)).toEqual([]); expect(krasj(rings(T, L).pos)).toEqual([]); });
});
// Gjelder ikke når noen gifter seg på tvers av leddene, slik de gjør i de tilfeldige slektene.
test('barn står i leddet under foreldrene', () => { const T = berg(), { pos } = layout(T, NONE, null); for (const u of Object.values(T.unions)) for (const k of u.children) for (const p of u.partners) expect(pos[k].g).toBe(pos[p].g + 1); });
// Partnere er sjelden like gamle, så i årringene står de i ulik avstand fra roten. Fremmede kort skal likevel aldri stå mellom dem.
test('årringer: ingen andre står på streken mellom to partnere', () => {
  let s = 11; const R = () => (s = s * 16807 % 2147483647) / 2147483647, feil: string[] = [];
  tilfeldige(25).forEach((T, i) => {
    for (const P of Object.values(T.people)) P.born! += Math.round((R() - .5) * 20);
    const L = layout(T, NONE, null), { pos } = rings(T, L); expect(krasj(pos)).toEqual([]);
    for (const { partners: [a, b] } of Object.values(T.unions)) {
      if (!b || L.pos[a].g !== L.pos[b].g || Math.abs(Math.abs(L.pos[a].x - L.pos[b].x) - STEP) > 1) continue;
      for (const p in pos) if (p !== a && p !== b) for (let k = 0; k <= 40; k++) if (Math.abs(pos[a].x + (pos[b].x - pos[a].x) * k / 40 - pos[p].x) < W / 2 && Math.abs(pos[a].y + (pos[b].y - pos[a].y) * k / 40 - pos[p].y) < H / 2) { feil.push(`${i}: ${p} mellom ${a} og ${b}`); break; }
    }
  });
  expect(feil).toEqual([]);
});
test('lukkede grener og utsnitt tegner bare dem som skal være med', () => {
  const T = berg(), alle = layout(T, NONE, null), only = new Set(['c', 'f', 'k0']);
  expect(Object.keys(layout(T, { up: new Set(), down: new Set(['u1']) }, 'a').pos).sort()).toEqual(['a', 'b']);
  const px = Object.fromEntries(Object.entries(alle.pos).map(([p, q]) => [p, q.x])), gen = Object.fromEntries(Object.entries(alle.pos).map(([p, q]) => [p, q.g]));
  expect(Object.keys(layout(T, { up: new Set(), down: new Set(), only, px, gen }, null).pos).sort()).toEqual([...only].sort());
});

test('feltene bak parene har bare partnere som står ved siden av hverandre', () => {
  for (const T of [berg(), ...tilfeldige(20)]) {
    const L = layout(T, NONE, null), l = couples(T, L), seen = l.flat(); expect(new Set(seen).size).toBe(seen.length);
    for (const run of l) {
      expect(run.length).toBeGreaterThan(1); const xs = run.map(p => L.pos[p].x), g = L.pos[run[0]].g;
      expect(Object.keys(L.pos).filter(p => L.pos[p].g === g && L.pos[p].x >= xs[0] && L.pos[p].x <= xs.at(-1)!).sort()).toEqual([...run].sort());
      for (const p of run) expect(Object.values(T.unions).some(v => v.partners.includes(p) && v.partners.length > 1)).toBe(true);
    }
  }
});
// Søsken skal stå samlet, også når noen andre har kommet imellom. Slekt nummer 2 og 26 hadde før mange korts tomrom mellom to av dem.
test('ingen store tomrom mellom søsken', () => {
  const tom = tilfeldige(27).map(T => {
    const { pos } = layout(T, NONE, null), rows: Record<number, number[]> = {}; let sum = 0; for (const p in pos) (rows[pos[p].g] ??= []).push(pos[p].x);
    for (const u of Object.values(T.unions)) { const xs = u.children.map(k => pos[k].x), r = xs.length > 1 ? rows[pos[u.children[0]].g].filter(x => x >= Math.min(...xs) && x <= Math.max(...xs)).sort((a, b) => a - b) : []; r.forEach((x, i) => { if (i) sum += Math.max(0, x - r[i - 1] - STEP); }); }
    return sum;
  });
  expect(tom[2]).toBeLessThan(3000); expect(tom[26]).toBeLessThan(1000); // Var 48 700 og 10 500.
});
