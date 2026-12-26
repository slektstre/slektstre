// Rekkefølgen i radene og høyden på søskenlinjene: færrest mulig kryssende linjer.
import { coupleX, SG, STEP, W } from './felles.ts';
import { kids } from './modell.ts';
import type { Hidden, Id, Tree } from './typer.ts';
type Spot2 = { x: number; g: number };
type Node = { p: Id; x: number; i: number; at: Atom };
type Atom = { ps: Node[]; g: number; id: number; link: Atom[]; j: number; x: number };
type Family = { a: Node; b?: Node; ks: Node[] };
// En rad med klynger. n er antall personer, og sep er minste avstand fra venstre kant.
interface Row extends Array<Atom> { n?: number; sep?: number[] }
type Track = { u: Id; g: number; x: number; ks: number[]; a: number; b: number };

// Rydder rekkefølgen i radene: færrest mulig kryssende linjer, og søsken samlet. Trær som alt er ryddige, røres ikke.
// En «klynge» er en person med partnerne ved siden av seg. Den flyttes og snus samlet.
// Svaret huskes, for treet tegnes mye oftere enn slekten endres.
export const memo = new Map<string, number[]>();
export function untangle(T: Tree, hid: Hidden, pos: Record<Id, Spot2>, ids: Id[]): void {
  const key = JSON.stringify([ids.map(p => [p, pos[p].x, pos[p].g]), Object.keys(T.unions).map(u => [T.unions[u].partners, hid.down.has(u) ? 0 : kids(T, u).filter(k => !hid.up.has(k))])]);
  let xs = memo.get(key);
  if (!xs) { sortOut(T, hid, pos, ids); xs = ids.map(p => pos[p].x); if (memo.size > 15) memo.delete(memo.keys().next().value!); memo.set(key, xs); }
  ids.forEach((p, i) => pos[p].x = xs![i]);
}
export function sortOut(T: Tree, hid: Hidden, pos: Record<Id, Spot2>, ids: Id[]): void {
  const N: Record<Id, Node> = {}, rows: Node[][] = []; for (const p of ids) (rows[pos[p].g] ??= []).push(N[p] = { p, x: pos[p].x, i: 0, at: null! });
  if (rows.length < 2 || ids.length < 5) return;
  const G = rows.length, mates: Record<Id, Set<Id>> = {}, ups = rows.map((): Family[] => []), fars = rows.map((): [Node, Node][] => []), sibs = rows.map((): Node[][] => []), atoms: Atom[] = [];
  for (const u in T.unions) { const [a, b] = T.unions[u].partners; if (N[a] && N[b]) { (mates[a] ??= new Set()).add(b); (mates[b] ??= new Set()).add(a); } }
  const wed = (a: Id, b: Id, seen = new Set([a])) => { const st = [a]; while (st.length) for (const m of mates[st.pop()!] || []) { if (m === b) return true; if (!seen.has(m)) { seen.add(m); st.push(m); } } return false; };
  let R: Row[] = rows.map((row, g) => {
    const out: Atom[] = []; row.sort((a, b) => a.x - b.x);
    row.forEach((n, i) => { const q = row[i - 1]; if (q && Math.abs(n.x - q.x - STEP) < 1 && wed(q.p, n.p)) q.at.ps.push(n); else { out.push({ ps: [n], g, id: atoms.length, link: [], j: 0, x: 0 }); atoms.push(out.at(-1)!); } n.at = out.at(-1)!; });
    return out;
  });
  const links: [Atom, Atom][] = [];
  for (const u in T.unions) {
    const [a, b] = T.unions[u].partners.map(p => N[p]).filter(Boolean); if (!a || (b && b.at.g !== a.at.g)) continue;
    const g = a.at.g; if (b && b.at !== a.at) { fars[g].push([a, b]); a.at.link.push(b.at); b.at.link.push(a.at); }
    const ks = hid.down.has(u) ? [] : kids(T, u).filter(k => N[k] && !hid.up.has(k) && N[k].at.g === g + 1).map(k => N[k]); if (!ks.length) continue;
    ups[g].push({ a, b, ks }); if (ks.length > 1) sibs[g + 1].push(ks);
    const P = (b && b.i > a.i ? b : a).at; for (const k of ks) { P.link.push(k.at); k.at.link.push(P); links.push([P, k.at]); }
  }
  // Kostnad: kryssinger og fremmede klynger mellom søsken teller mest, så lange parlinjer og fødselsrekkefølge, til slutt avstand.
  let budget = 3e6;
  const number = (row: Row) => { let i = 0; row.forEach((A, j) => { A.j = j; for (const n of A.ps) n.i = i++; }); row.n = i; };
  const M = Math.max(...rows.map(r => r.length)) + 2, E = new Int32Array(ids.length), tree = new Int32Array(M);
  const gap = (Q: Row[], g: number) => {
    const n = Q[g].n!, m = Q[g + 1].n!; let c = 0, e = 0;
    for (const { a, b, ks } of ups[g]) { const x = !b ? a.i : Math.abs(a.i - b.i) === 1 ? (a.i + b.i) / 2 : Math.max(a.i, b.i) - .5; for (const k of ks) { E[e++] = 2 * x * M + k.i; c += .01 * Math.abs((x + .5) / n - (k.i + .5) / m); } }
    // Kryssinger = barn som står til høyre for et barn av et par lenger til høyre. Telles med et Fenwick-tre.
    const V = E.subarray(0, e).sort(); tree.fill(0, 0, m + 1); budget -= e + 5;
    for (let i = 0; i < e; i++) { const k = V[i] % M; let left = 0; for (let j = k + 1; j; j -= j & -j) left += tree[j]; c += i - left; for (let j = k + 1; j <= m; j += j & -j) tree[j]++; }
    return c;
  };
  const inner = (Q: Row[], g: number) => {
    let c = 0;
    for (const ks of sibs[g]) {
      const js = new Set(ks.map(k => k.at.j)); c += Math.max(...js) - Math.min(...js) + 1 - js.size;
      for (let i = 1; i < ks.length; i++) for (let j = 0; j < i; j++) if (ks[j].i > ks[i].i) c += .03;
    }
    for (const [a, b] of fars[g]) c += .3 * (Math.abs(a.at.j - b.at.j) - 1);
    return c;
  };
  const cost = (Q: Row[]) => { let c = 0; Q.forEach(number); for (let g = 0; g < G; g++) c += inner(Q, g) + (g < G - 1 ? gap(Q, g) : 0); return c; };
  const flip = (A: Atom) => { A.ps.reverse(); };
  const start = cost(R); let best = start;
  if (start < .9) return;
  // Alt som henger sammen med A uten å gå gjennom B. null når grenene også møtes et annet sted.
  const side = (A: Atom, B: Atom) => { const s = new Set([A]), st = [A]; while (st.length) { const q = st.pop()!; for (const n of q.link) { if (q === A && n === B) continue; if (n === B) return null; if (!s.has(n)) { s.add(n); st.push(n); } } } return s; };
  const parts: { s: Set<Atom>; a: Atom; b: Atom }[] = []; for (const [P, k] of links) for (const [a, b] of [[P, k], [k, P]]) { const s = side(a, b); if (s) parts.push({ s, a, b }); }
  parts.sort((p, q) => p.s.size - q.s.size);
  // Setter grenen inn igjen rad for rad, utover fra festepunktet, der den koster minst.
  function insert(rest: Row[], part: Row[], g0: number): Row[] {
    const Q: Row[] = rest.map(r => r.slice()), todo = new Set(part.map((r, g) => r.length ? g : -1).filter(g => g >= 0)); Q.forEach(number);
    for (const g of [...todo].sort((a, b) => Math.abs(a - g0) - Math.abs(b - g0))) {
      let bc = Infinity, bq: Row | null = null; todo.delete(g);
      for (let i = 0; i <= rest[g].length; i++) {
        const row = [...rest[g].slice(0, i), ...part[g], ...rest[g].slice(i)]; Q[g] = row; number(row); budget -= row.length;
        const c = inner(Q, g) + (g && !todo.has(g - 1) ? gap(Q, g - 1) : 0) + (g < G - 1 && !todo.has(g + 1) ? gap(Q, g + 1 - 1) : 0);
        if (c < bc - 1e-9) { bc = c; bq = row; }
      }
      Q[g] = bq!; number(bq!);
    }
    return Q;
  }
  const take = (Q: Row[]) => { const c = cost(Q); if (c < best - 1e-6) { best = c; R = Q; return true; } return false; };
  // Klyngene som er med i en kryssing, eller som skiller søsken. De prøves først, så store trær ikke bruker tid på det som er ryddig.
  const trouble = () => {
    const hot = new Set<Atom>(); cost(R);
    for (let g = 0; g < G; g++) {
      const E: [number, number, Atom, Atom][] = []; for (const { a, b, ks } of ups[g]) { const n = b && b.i > a.i ? b : a; for (const k of ks) E.push([!b ? a.i : Math.abs(a.i - b.i) === 1 ? (a.i + b.i) / 2 : n.i - .5, k.i, n.at, k.at]); }
      for (let i = 1; i < E.length; i++) for (let j = 0; j < i; j++) if ((E[j][0] - E[i][0]) * (E[j][1] - E[i][1]) < 0) for (const e of [E[i], E[j]]) hot.add(e[2]).add(e[3]);
      for (const ks of sibs[g]) { const js = new Set(ks.map(k => k.at.j)), hi = Math.max(...js), lo = Math.min(...js); if (hi - lo + 1 > js.size) for (let j = lo; j <= hi; j++) hot.add(R[g][j]); }
    }
    return hot;
  };
  for (let round = 0, go = true, all = false; (go || !all) && round < 40 && budget > 0; round++) {
    all = !go; go = false; const hot = all ? null : trouble();
    for (const { s, a, b } of parts) {
      if (budget < 0 || best < .5) break;
      if (hot && !hot.has(a) && !hot.has(b)) continue;
      const rest = R.map(r => r.filter(A => !s.has(A))), part = R.map(r => r.filter(A => s.has(A)));
      for (const turned of [false, true]) {
        if (turned) { part.forEach(r => r.reverse()); s.forEach(flip); }
        const inPlace = R.map((r, g) => { let i = 0; return r.map(A => s.has(A) ? part[g][i++] : A); });
        if ((turned && take(inPlace)) || take(insert(rest, part, a.g)) || take(rest.map((r, g) => [...part[g], ...r])) || take(rest.map((r, g) => [...r, ...part[g]]))) { go = true; break; }
        if (turned) s.forEach(flip);
      }
    }
    for (const A of atoms) {
      if (budget < 0) break;
      if (hot && !hot.has(A)) continue;
      if (A.ps.length > 1) { flip(A); if (take(R)) go = true; else flip(A); }
      const g = A.g, row = R[g].filter(B => B !== A), i0 = R[g].indexOf(A);
      for (let i = 0; i <= row.length; i++) if (i !== i0) { const Q = R.slice(); Q[g] = [...row.slice(0, i), A, ...row.slice(i)]; if (take(Q)) { go = true; break; } }
    }
  }
  cost(R); if (best > start - .5) return;

  // Vannrett plassering for den nye rekkefølgen: foreldre midt over barna, uten at noe overlapper.
  const wide = (A: Atom) => (A.ps.length - 1) * STEP, off = (n: Node) => n.at.ps.indexOf(n) * STEP;
  for (const row of R) { let x = 0; row.sep = row.map((A, i) => i ? x += wide(row[i - 1]) + W + SG : 0); const m = (x + wide(row.at(-1)!)) / 2; row.forEach((A, i) => A.x = row.sep![i] - m); }
  const X = (n: Node) => n.at.x + off(n), pt = ({ a, b }: Family) => b ? coupleX(X(a), X(b)) : X(a), mid = (ks: Node[]) => { const xs = ks.map(X); return (Math.min(...xs) + Math.max(...xs)) / 2; };
  const settle = (g: number) => {
    const row = R[g], sep = row.sep!, w = new Map(row.map((A): [Atom, number[]] => [A, [A.x * .02, .02]])), pull = (A: Atom, x: number, k: number) => { const q = w.get(A)!; q[0] += x * k; q[1] += k; };
    for (const f of ups[g]) { const d = mid(f.ks) - pt(f); for (const A of new Set([f.a.at, (f.b || f.a).at])) pull(A, A.x + d, 1); }
    if (g) for (const f of ups[g - 1]) {
      const at = [...new Set(f.ks.map(k => k.at))].sort((a, b) => a.j - b.j), s = (k: Node) => sep[k.at.j] + off(k), xs = f.ks.map(s), m = (Math.min(...xs) + Math.max(...xs)) / 2, c = pt(f);
      for (const A of at) pull(A, c + sep[A.j] - m, .5);
    }
    // Trekker alle fra første til siste søsken sammen, så ingen blir stående igjen langt unna når noen andre er imellom.
    if (g) for (const f of ups[g - 1]) { const js = f.ks.map(k => k.at.j), lo = Math.min(...js), hi = Math.max(...js); if (hi > lo) { let s = 0; for (let j = lo; j <= hi; j++) s += row[j].x - sep[j]; s /= hi - lo + 1; for (let j = lo; j <= hi; j++) pull(row[j], s + sep[j], 2); } }
    const st: { s: number; k: number; n: number }[] = []; row.forEach((A, i) => { const [s, k] = w.get(A)!; let b = { s: s - sep[i] * k, k, n: 1 }; while (st.length && st.at(-1)!.s / st.at(-1)!.k > b.s / b.k) { const q = st.pop()!; b = { s: b.s + q.s, k: b.k + q.k, n: b.n + q.n }; } st.push(b); });
    let i = 0; for (const b of st) for (let n = 0; n < b.n; n++) { row[i].x = b.s / b.k + sep[i]; i++; }
  };
  for (let n = 0; n < 60; n++) { for (let g = 0; g < G; g++) settle(g); for (let g = G - 1; g >= 0; g--) settle(g); }
  for (const p of ids) pos[p].x = X(N[p]);
}
// Høyden på søskenlinjene: linjer som overlapper, får hvert sitt spor, i den rekkefølgen som gir færrest kryssinger.
export function tracks(list: Track[]): { lane: Record<Id, number>; count: Record<number, number> } {
  const lane: Record<Id, number> = {}, over = (p: Track, q: Track) => p.a < q.b + 14 && q.a < p.b + 14, inn = (x: number, s: Track) => x > s.a + 1 && x < s.b - 1;
  const hits = (p: Track, q: Track) => (inn(q.x, p) ? 1 : 0) + p.ks.filter(x => inn(x, q)).length; // p ligger nærmest foreldrene
  const byG: Record<string, Track[]> = {}; for (const s of list) if (s.b - s.a < 1) lane[s.u] = 0; else (byG[s.g] ??= []).push(s);
  const count: Record<string, number> = {};
  for (const g in byG) {
    const L = byG[g];
    for (let go = true, n = 0; go && n < 30; n++) {
      go = false;
      for (let i = 0; i < L.length; i++) {
        let c = 0, bc = -1e-9, bj = i;
        for (let j = i - 1; j >= 0; j--) { if (over(L[i], L[j])) c += hits(L[i], L[j]) - hits(L[j], L[i]); if (c < bc) { bc = c; bj = j; } }
        c = 0; for (let j = i + 1; j < L.length; j++) { if (over(L[i], L[j])) c += hits(L[j], L[i]) - hits(L[i], L[j]); if (c < bc) { bc = c; bj = j; } }
        if (bj !== i) { L.splice(bj, 0, L.splice(i, 1)[0]); go = true; }
      }
    }
    L.forEach((s, i) => { let n = 0; for (let j = 0; j < i; j++) if (over(s, L[j])) n = Math.max(n, lane[L[j].u] + 1); lane[s.u] = n; count[g] = Math.max(count[g] || 1, n + 1); });
  }
  return { lane, count };
}
