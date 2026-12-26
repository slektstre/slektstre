// Vifte og årringer.
import { H, STEP, W } from './felles.ts';
import { couples } from './plassering.ts';
import { times } from './tid.ts';
import type { Fan, Id, Layout, Point, Tree } from './typer.ts';

// Vifte: samme rekkefølge som i radene, men hvert ledd ligger på en bue rundt stamforeldrene nederst.
// Vinkel 0 er rett opp. Kortene står alltid rett, så avstanden de trenger, avhenger av hvor på buen de er.
export const FGAP = 28, FHALF = 1.3, FLIM = 1.4;
export const fanNeed = (a: number): number => Math.min((W + FGAP) / Math.abs(Math.cos(a) || 1e-9), (H + FGAP) / Math.abs(Math.sin(a) || 1e-9));
export function fan(L: Layout): Fan {
  const rows = L.rows.map((): Id[] => []), ids = Object.keys(L.pos), pos: Record<Id, Point> = {}, R: number[] = [];
  ids.forEach(p => rows[L.pos[p].g].push(p)); rows.forEach(r => r.sort((a, b) => L.pos[a].x - L.pos[b].x));
  const xs = ids.map(p => L.pos[p].x), lo = Math.min(...xs), hi = Math.max(...xs), mid = (lo + hi) / 2, unit = Math.max((hi - lo) / 2 / FHALF, 330);
  const flat = rows[0].length <= 4;
  // Vinkler nærmest mulig de ønskede, uten at naboer overlapper. null = det er ikke plass på denne radien.
  function spread(want: number[], r: number): number[] | null {
    const n = want.length; let at = want.slice();
    for (let round = 0; round < 4; round++) {
      const cum = [0]; for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + 2 * Math.asin(Math.min(1, fanNeed((at[i] + at[i - 1]) / 2) / 2 / r));
      const st: { s: number; n: number }[] = []; want.forEach((w, i) => { let b = { s: w - cum[i], n: 1 }; while (st.length && st.at(-1)!.s / st.at(-1)!.n > b.s / b.n) { const q = st.pop()!; b = { s: b.s + q.s, n: b.n + q.n }; } st.push(b); });
      let i = 0; const nx: number[] = []; for (const b of st) for (let k = 0; k < b.n; k++) nx.push(b.s / b.n + cum[i++]);
      const over = Math.max(0, nx[n - 1] - FLIM), under = Math.max(0, -FLIM - nx[0]); at = nx.map(v => v - over + under);
    }
    const ok = (a: number, b: number) => 2 * r * Math.sin((b - a) / 2) >= fanNeed((a + b) / 2);
    let m = 0; at.forEach((v, i) => { if (Math.abs(v) < Math.abs(at[m])) m = i; });
    for (let i = m + 1; i < n; i++) while (!ok(at[i - 1], at[i])) if ((at[i] += .002) > FLIM) return null;
    for (let i = m - 1; i >= 0; i--) while (!ok(at[i], at[i + 1])) if ((at[i] -= .002) < -FLIM) return null;
    return at;
  }
  rows.forEach((row, g) => {
    if (!g && flat) { R[0] = 0; const m = (L.pos[row[0]].x + L.pos[row.at(-1)!].x) / 2; row.forEach((p, i) => pos[p] = { x: row.length > 1 && L.pos[row.at(-1)!].x - L.pos[row[0]].x > STEP * row.length ? (i - (row.length - 1) / 2) * STEP : L.pos[p].x - m, y: 0 }); return; }
    const want = row.map(p => Math.max(-FHALF, Math.min(FHALF, (L.pos[p].x - mid) / unit)));
    for (let r = g ? R[g - 1] + (g === 1 && flat ? 300 : 256) : 180; ; r *= 1.04) {
      const at = spread(want, r); if (!at) continue;
      const q = at.map(a => ({ x: r * Math.sin(a), y: -r * Math.cos(a) }));
      if (g === 1 && flat && q.some(k => rows[0].some(p => Math.abs(k.x - pos[p].x) < W + 40 && Math.abs(k.y) < H + 40))) continue;
      R[g] = r; row.forEach((p, i) => pos[p] = q[i]); break;
    }
  });
  return { pos, R, flat };
}

/** Kort som flyttes sammen: retning, avstander og det de dekker, som [x, y, halv bredde, halv høyde]. */
interface Unit { ps: Id[]; r: number[]; want: number; t: number; m: number; ok: boolean; near: number; B: [number, number, number, number][]; lines: { at: number[]; kids: boolean }[]; a: number; b: number; c: number; d: number }
const apart = (a: Point, b: Point): boolean => Math.abs(a.x - b.x) >= W + 20 || Math.abs(a.y - b.y) >= H + 20;
/** Går streken fra a til b klar av kortet c? */
const clear = (a: Point, b: Point, c: Point): boolean => { for (let k = 1; k < 12; k++) if (Math.abs(a.x + (b.x - a.x) * k / 12 - c.x) < W / 2 + 6 && Math.abs(a.y + (b.y - a.y) * k / 12 - c.y) < H / 2 + 6) return false; return true; };
/** Hvor langt stammen går forbi kortet før den deler seg. */
export const STEM = 18;
// Årringer: vifte der avstanden fra roten følger fødselsåret, r = base + (år - y0) * s. Bare vinkelen kan justeres for å unngå overlapp.
export function rings(T: Tree, L: Layout): Fan {
  const lv = fan(L), est = times(T).est, ids = Object.keys(L.pos), flat = lv.flat, pos: Record<Id, Point> = {}, year: Record<Id, number> = {};
  const known = ids.filter(p => est[p]), g0 = known.length ? Math.min(...known.map(p => est[p] - L.pos[p].g * 28)) : 1900;
  ids.forEach(p => year[p] = est[p] || g0 + L.pos[p].g * 28);
  const root = ids.filter(p => flat && !L.pos[p].g), rest = ids.filter(p => !root.includes(p)), y0 = Math.min(...ids.map(p => year[p])), y1 = Math.max(...ids.map(p => year[p]));
  root.forEach(p => pos[p] = lv.pos[p]);
  const xs = ids.map(p => L.pos[p].x), lo = Math.min(...xs), hi = Math.max(...xs), mid = (lo + hi) / 2, span = Math.max((hi - lo) / 2 / FHALF, 330);
  let base = root.length ? Math.max(...root.map(p => Math.abs(pos[p].x))) + W + 24 : 200, s = Math.max(10, (lv.R.at(-1)! - base) / Math.max(30, y1 - y0));
  // Partnere som står sammen, flyttes som én enhet, ellers kan fremmede kort bli stående mellom dem. Streken mellom dem og stammen til barna trenger også plass.
  const unit = new Map<Id, Unit>(), N: Unit[] = [], stem = STEM + 11;
  for (const run of [...couples(T, L), ...rest.map(p => [p])]) {
    if (run.some(p => unit.has(p) || root.includes(p))) continue;
    const u: Unit = { ps: run, r: run.map(() => 0), want: run.reduce((s, p) => s + (L.pos[p].x - mid) / span, 0) / run.length, t: 0, m: 0, ok: true, near: 0, B: [], lines: [], a: 0, b: 0, c: 0, d: 0 }; N.push(u); run.forEach(p => unit.set(p, u));
  }
  for (const v of Object.values(T.unions)) {
    const ps = v.partners.filter(p => L.pos[p]), u = unit.get(ps[0]); if (!u || ps.some(p => unit.get(p) !== u)) continue;
    const at = ps.map(p => u.ps.indexOf(p)).sort((a, b) => a - b), kids = v.children.some(k => L.pos[k] && L.ix.par[k]); if (at.length > 1 ? at[1] - at[0] === 1 : kids) u.lines.push({ at, kids });
  }
  /** Regner ut plassene til kortene i en enhet, og hva den dekker. */
  const put = (u: Unit) => {
    const at = [0], C: Point[] = [], spot = (i: number) => { const t = u.t + at[i] - u.m; return { x: u.r[i] * Math.sin(t), y: -u.r[i] * Math.cos(t) }; }; u.B.length = 0; C[0] = spot(0); u.ok = true;
    for (let i = 1; i < u.ps.length; i++) { // Så tett som i viften, men aldri så tett at kort i enheten møtes, eller dekker streken mellom to andre.
      let d = 2 * Math.asin(Math.min(1, fanNeed(u.t + at[i - 1] - u.m) / 2 / Math.min(u.r[i - 1], u.r[i])));
      for (let n = 0; ; n++, d *= 1.04) { if (n === 60) { u.ok = false; break; } at[i] = at[i - 1] + d; C[i] = spot(i); if (C.every((c, j) => j === i || apart(c, C[i]) && (j === i - 1 || clear(C[i - 1], C[i], c) && clear(c, C[j + 1], C[i])))) break; }
    }
    // Midten av enheten følger med fra forrige runde, så vinklene blir de samme som avstandene ble regnet ut for.
    const m = at[at.length - 1] / 2; if (Math.abs(m - u.m) * Math.max(...u.r) > 4) u.ok = false; u.m = m; for (const c of C) u.B.push([c.x, c.y, W / 2, H / 2]);
    for (const { at: [i, j], kids } of u.lines) {
      const p = u.B[i], q = u.B[j ?? i], x = (p[0] + q[0]) / 2, y = (p[1] + q[1]) / 2, len = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.ceil(len / 30);
      for (let k = 1; k < n; k++) u.B.push([p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n, 3, 3]);
      if (!kids) continue; const t = Math.atan2(x, -y), r0 = Math.hypot(x, y), r1 = Math.max(u.r[i], u.r[j ?? i]) + Math.abs(Math.cos(t)) * H / 2 + Math.abs(Math.sin(t)) * W / 2 + stem;
      for (let r = r1 - 11; r > r0; r -= 30) u.B.push([r * Math.sin(t), -r * Math.cos(t), 8, 8]);
    }
    u.a = u.c = Infinity; u.b = u.d = -Infinity; for (const [x, y, w, h] of u.B) { u.a = Math.min(u.a, x - w); u.b = Math.max(u.b, x + w); u.c = Math.min(u.c, y - h); u.d = Math.max(u.d, y + h); }
  };
  for (let grow = 0; grow < 60 && N.length; grow++, s *= 1.08, base *= 1.04) {
    for (const u of N) { u.t = u.want; u.r = u.ps.map(p => base + (year[p] - y0) * s); u.near = Math.min(...u.r); u.m = (u.ps.length - 1) / 2 * STEP / u.near; }
    let left = 1;
    for (let round = 0; round < 140 && left; round++) {
      N.forEach(put); left = N.filter(u => !u.ok).length; N.sort((p, q) => p.a - q.a);
      for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length && N[j].a < N[i].b + 24; j++) {
        const p = N[i], q = N[j]; if (q.c > p.d + 24 || p.c > q.d + 24) continue;
        let d = 0; const t = (p.t + q.t) / 2, c = Math.max(.05, Math.abs(Math.cos(t))), e = Math.max(.05, Math.abs(Math.sin(t)));
        for (const A of p.B) for (const B of q.B) {
          const card = +(A[2] > 9) + +(B[2] > 9); if (!card) continue; const g = card > 1 ? 24 : 12;
          const ox = A[2] + B[2] + g - Math.abs(A[0] - B[0]), oy = A[3] + B[3] + g - Math.abs(A[1] - B[1]); if (ox <= 0 || oy <= 0) continue;
          if (ox > 8 && oy > 8) left++;
          d = Math.max(d, Math.min(ox / c, oy / e));
        }
        if (!d) continue; d = d / Math.min(p.near, q.near) * .3 + .0005;
        const k = p.want < q.want || p.want === q.want && p.ps[0] < q.ps[0] ? 1 : -1; // Rekkefølgen fra raden holdes.
        p.t -= d * k; q.t += d * k;
      }
      for (const u of N) u.t = Math.max(-FLIM, Math.min(FLIM, u.t));
    }
    for (const u of N) { put(u); u.ps.forEach((p, i) => pos[p] = { x: u.B[i][0], y: u.B[i][1] }); }
    if (!left) break;
  }
  return { pos, R: lv.R, flat, ring: { base, s, y0, y1 } };
}
