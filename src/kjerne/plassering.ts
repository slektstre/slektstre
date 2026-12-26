// Plassering av treet i rader.
import { coupleX, H, SG, STEP, W } from './felles.ts';
import { descendants, index, kids, other } from './modell.ts';
import { tracks, untangle } from './rekkefolge.ts';
import type { Hidden, Id, Index, Layout, Piece, Tree, UnionPoint } from './typer.ts';

// Alle som henger sammen med start. hid = lukkede grener; null betyr hele slekten.
export function reach(T: Tree, ix: Index, start: Id, hid: Hidden | null): Set<Id> {
  const seen = new Set([start]), st = [start], add = (x: Id) => { if (!seen.has(x) && !(hid?.only && !hid.only.has(x))) { seen.add(x); st.push(x); } };
  while (st.length) {
    const p = st.pop()!, pu = ix.par[p];
    if (pu && !(hid && (hid.up.has(p) || hid.down.has(pu)))) T.unions[pu].partners.forEach(add);
    for (const u of ix.un[p]) {
      T.unions[u].partners.forEach(add);
      if (!(hid && hid.down.has(u))) T.unions[u].children.forEach(c => { if (!(hid && hid.up.has(c))) add(c); });
    }
  }
  return seen;
}
// Øverste stamforelder: den uten foreldre som har flest etterkommere.
export function anchor(T: Tree, ix: Index, set: Set<Id>, hid: Hidden | null): Id {
  let best: Id | null = null, bs = -1;
  for (const p of set) {
    const pu = ix.par[p];
    if (pu && T.unions[pu].partners.some(x => set.has(x)) && !(hid && (hid.up.has(p) || hid.down.has(pu)))) continue;
    const s = descendants(T, ix, p).size;
    if (s > bs || (s === bs && T.people[p].o < T.people[best!].o)) { best = p; bs = s; }
  }
  return best ?? [...set][0];
}

// En blokk er en ferdig plassert del av treet, med ytterkant for hver generasjon.
export class Block {
  rows: Record<string, { id: Id; x: number }[]> = {}; lo: Record<string, number> = {}; hi: Record<string, number> = {};
  put(id: Id, x: number, g: number | string): void { (this.rows[g] ??= []).push({ id, x }); this.lo[g] = Math.min(this.lo[g] ?? Infinity, x - W / 2); this.hi[g] = Math.max(this.hi[g] ?? -Infinity, x + W / 2); }
  x(id: Id): number | undefined { for (const g in this.rows) for (const n of this.rows[g]) if (n.id === id) return n.x; return undefined; }
  shift(d: number): this { if (d) for (const g in this.rows) { this.rows[g].forEach(n => n.x += d); this.lo[g] += d; this.hi[g] += d; } return this; }
  add(b: Block): this { for (const g in b.rows) b.rows[g].forEach(n => this.put(n.id, n.x, g)); return this; }
  get empty(): boolean { return !Object.keys(this.rows).length; }
}
export function packRight(A: Block, b: Block, gap = SG): number { let d = -Infinity; for (const g in b.lo) if (g in A.hi) d = Math.max(d, A.hi[g] + gap - b.lo[g]); return d === -Infinity ? 0 : d; }
export function packLeft(A: Block, b: Block, gap = SG): number { let d = Infinity; for (const g in b.hi) if (g in A.lo) d = Math.min(d, A.lo[g] - gap - b.hi[g]); return d === Infinity ? 0 : d; }
// Nærmeste ledige forskyvning for B, slik at ingen kort i A og B overlapper.
export function avoid(A: Block, B: Block, want: number): number {
  const m = W + SG - .01, bad: [number, number][] = [];
  for (const g in B.rows) for (const a of A.rows[g] || []) for (const b of B.rows[g]) bad.push([a.x - b.x - m, a.x - b.x + m]);
  bad.sort((p, q) => p[0] - q[0]);
  let cur: [number, number] | null = null;
  for (const r of [...bad, [Infinity, Infinity] as [number, number]]) {
    if (cur && r[0] < cur[1]) { cur[1] = Math.max(cur[1], r[1]); continue; }
    if (cur && want > cur[0] && want < cur[1]) return want - cur[0] < cur[1] - want ? cur[0] : cur[1];
    cur = [...r];
  }
  return want;
}

export function layout(T: Tree, hid: Hidden, start: Id | null): Layout {
  const ix = index(T), pos: Layout['pos'] = {}, pieces: Piece[] = [], left = new Set(Object.keys(T.people));
  const order = Object.keys(T.people).sort((a, b) => T.people[a].o - T.people[b].o);
  if (start && T.people[start]) order.unshift(start);
  // hid.only = et utsnitt: bare disse personene tegnes, også når de ikke henger sammen med hverandre.
  const only = hid.only || null, open = only && { up: new Set<Id>(), down: new Set<Id>(), only };
  for (const p of order) {
    if (!left.has(p) || (only && !only.has(p))) continue;
    const whole = reach(T, ix, p, open); whole.forEach(x => left.delete(x));
    const s = start && whole.has(start) ? start : anchor(T, ix, whole, null);
    const vis = reach(T, ix, s, hid);
    pieces.push({ whole, vis, root: anchor(T, ix, vis, hid) });
  }
  pieces.sort((a, b) => only ? (hid.px![a.root] ?? 0) - (hid.px![b.root] ?? 0) : b.whole.size - a.whole.size);

  let shiftX: number | null = null;
  for (const pc of pieces) {
    const seen = new Set<Id>(), uSeen = new Set<Id>(), vis = pc.vis;
    const kidsOf = (u: Id) => hid.down.has(u) ? [] : kids(T, u).filter(k => vis.has(k) && !hid.up.has(k));
    const mid = (xs: number[]) => (Math.min(...xs) + Math.max(...xs)) / 2;

    function person(p: Id, g: number, pre?: Id): Block {
      seen.add(p);
      // Raden: personen, partnerne, og partnernes egne andre partnere videre utover.
      const row = new Block(), at: Record<Id, number> = { [p]: 0 }, side: Record<Id, number> = { [p]: -1 }, pts: { u: Id; pt: number }[] = [], queue = [p]; let l = 0, r = 0;
      row.put(p, 0, g);
      while (queue.length) {
        const q = queue.shift()!, us = ix.un[q].filter(u => (q === p && u === pre) || !uSeen.has(u));
        us.forEach(u => uSeen.add(u));
        const free = (u: Id) => { const s = other(T, u, q); return s && vis.has(s) && !seen.has(s); }, withS = us.filter(free);
        for (const u of us) {
          const s = other(T, u, q)!;
          if (free(u)) {
            const left = u === withS[0] && (q === p ? withS.length > 1 : l > 0 && at[q] === -l * STEP);
            seen.add(s); at[s] = left ? -(++l) * STEP : ++r * STEP; side[s] = left ? -1 : 1; row.put(s, at[s], g); queue.push(s);
          }
          pts.push({ u, pt: s in at ? coupleX(at[q], at[s]) : at[q] });
        }
      }
      pts.sort((a, b) => a.pt - b.pt);
      const groups: { G: Block; pt: number; c: number }[] = [];
      for (const { u, pt } of pts) {
        if (u === pre) continue;
        const G = new Block(), ks: Id[] = [];
        for (const k of kidsOf(u)) {
          if (seen.has(k)) continue;
          const b = person(k, g + 1);
          if (!G.empty) b.shift(packRight(G, b));
          G.add(b); ks.push(k);
        }
        if (ks.length) groups.push({ G, pt, c: mid(ks.map(k => G.x(k)!)) });
      }
      const K = new Block(); let off = 0;
      for (const q of groups) {
        const d = K.empty ? 0 : Math.max(packRight(K, q.G, SG + 14), groups[0].c - groups[0].pt + q.pt - q.c);
        q.G.shift(d); q.c += d; K.add(q.G); off += (q.pt - q.c) / groups.length;
      }
      if (groups.length) { K.shift(off); row.shift(avoid(K, row, 0)); }
      const B = K.add(row);
      for (const s in at) up(B, s, g, side[s]);
      return B;
    }
    // Foreldre og søsken til en som er kommet inn «fra siden» (inngiftede).
    function up(B: Block, s: Id, g: number, side: number): void {
      const pu = ix.par[s];
      if (!pu || uSeen.has(pu) || hid.up.has(s) || hid.down.has(pu)) return;
      const F = T.unions[pu].partners.find(x => !seen.has(x) && vis.has(x));
      if (!F) return;
      uSeen.add(pu);
      const sib = kidsOf(pu); if (side < 0) sib.reverse();
      const placed = [s];
      for (const k of sib) {
        if (seen.has(k)) continue;
        const b = person(k, g); b.shift(side < 0 ? packLeft(B, b) : packRight(B, b)); B.add(b); placed.push(k);
      }
      const P = person(F, g - 1, pu), M = other(T, pu, F);
      const px = M && P.x(M) !== undefined ? coupleX(P.x(F)!, P.x(M)!) : P.x(F)!;
      const want = mid(placed.map(k => B.x(k)!)) - px;
      P.shift(avoid(B, P, want)); B.add(P);
    }
    const B = person(pc.root, 0), base = Math.min(...Object.keys(B.rows).map(Number)), q: Record<Id, { x: number; g: number }> = {};
    for (const g in B.rows) for (const n of B.rows[g]) q[n.id] = { x: n.x, g: +g - base };
    untangle(T, hid, q, Object.keys(q));
    for (const g in B.rows) { B.rows[g].forEach(n => n.x = q[n.id].x); const xs = B.rows[g].map(n => n.x); B.lo[g] = Math.min(...xs) - W / 2; B.hi[g] = Math.max(...xs) + W / 2; }
    const lo = Math.min(...Object.values(B.lo)), hi = Math.max(...Object.values(B.hi)), top = only ? -(hid.gen![pc.root] ?? 0) : base;
    const d: number = shiftX === null ? 0 : shiftX + 90 - lo;
    for (const g in B.rows) for (const n of B.rows[g]) pos[n.id] = { x: n.x + d, g: +g - top, y: 0 };
    shiftX = hi + d;
  }

  if (only) { const m = Math.min(...Object.values(pos).map(p => p.g)); for (const id in pos) pos[id].g -= m; }
  // Søskenlinjer som ville ligget oppå hverandre, får hvert sitt spor.
  const far: Record<Id, number> = {}, fn: Record<string, number> = {};
  for (const u in T.unions) { const q = unionX(T, u, pos); if (q?.far) far[u] = fn[q.g] = (fn[q.g] ?? -1) + 1; }
  const list = Object.keys(T.unions).map(u => {
    const pt = unionX(T, u, pos); if (!pt) return null;
    const ks = hid.down.has(u) ? [] : T.unions[u].children.filter(k => pos[k] && !hid.up.has(k) && pos[k].g === pt.g + 1);
    if (!ks.length) return null;
    const xs = [pt.x, ...ks.map(k => pos[k].x)];
    return { u, g: pt.g, x: pt.x, ks: xs.slice(1), a: Math.min(...xs), b: Math.max(...xs) };
  }).filter(x => x !== null).sort((p, q) => p.a - q.a), { lane, count } = tracks(list);
  const maxG = Math.max(0, ...Object.values(pos).map(p => p.g)), y = [0];
  for (let g = 0; g < maxG; g++) y[g + 1] = y[g] + H + 88 + Math.max(0, (count[g] || 1) - 1) * 14;
  for (const id in pos) pos[id].y = y[pos[id].g];
  return { ix, pos, lane, far, rows: y, root: pieces[0]?.root, pieces };
}
export function unionX(T: Tree, u: Id, pos: Record<Id, { x: number; g: number }>): UnionPoint | null {
  const [a, b] = T.unions[u].partners.map(p => pos[p]).filter(Boolean);
  if (!a) return null;
  if (!b) return { x: a.x, g: a.g, solo: true };
  if (a.g !== b.g) return { x: (a.x + b.x) / 2, g: Math.max(a.g, b.g), skew: true };
  const l = a.x < b.x ? a : b, r = l === a ? b : a;
  return Math.abs(r.x - l.x - STEP) < 1 ? { x: (l.x + r.x) / 2, g: a.g } : { x: r.x - STEP / 2, g: a.g, far: true };
}

// Generasjonsnummer for hele slekten, uavhengig av hva som er lukket.
export const NONE: Hidden = { up: new Set(), down: new Set() };
export const full = (T: Tree): Layout => layout(T, NONE, null);

/** Partnere som står ved siden av hverandre, samlet fra venstre mot høyre. Har noen flere partnere, blir alle med så lenge ingen andre står imellom. */
export function couples(T: Tree, L: Pick<Layout, 'pos'>): Id[][] {
  const root: Record<Id, Id> = {}, top = (p: Id): Id => { while (root[p]) p = root[p]; return p; }, rows: Id[][] = [], out: Id[][] = [];
  for (const { partners: [a, b] } of Object.values(T.unions)) if (b && L.pos[a] && L.pos[b] && L.pos[a].g === L.pos[b].g && top(a) !== top(b)) root[top(a)] = top(b);
  for (const p in L.pos) (rows[L.pos[p].g] ??= []).push(p);
  for (const row of rows) { let run: Id[] = []; for (const p of (row || []).sort((a, b) => L.pos[a].x - L.pos[b].x)) if (run.length && top(run[0]) === top(p)) run.push(p); else { if (run.length > 1) out.push(run); run = [p]; } if (run.length > 1) out.push(run); }
  return out;
}
