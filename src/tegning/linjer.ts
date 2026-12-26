import { H, STEP, W } from '../kjerne/felles.ts';
import { couples, unionX } from '../kjerne/plassering.ts';
import { fan, fanNeed, rings, STEM } from '../kjerne/vifte.ts';
import { lager } from '../tilstand/lager.ts';
import { DENSE, F, T, rowAt, sideways, size, tre } from './felles.ts';
import { bend, dots, ink, rnd, shaky, soft } from './strek.ts';
import type { Id, Point } from '../kjerne/typer.ts';
import type { Colors, Geo, Pt, Spots } from './felles.ts';
import type { Shape } from './kort.ts';

// ---------- Vifte ----------
const polar = (p: Point): Pt => [Math.atan2(p.x, -p.y), Math.hypot(p.x, p.y)], cart = (t: number, r: number): Pt => [r * Math.sin(t), -r * Math.cos(t)];
const rim = (t: number): number => Math.min(W / 2 / Math.abs(Math.sin(t) || 1e-9), H / 2 / Math.abs(Math.cos(t) || 1e-9)); // Fra midten av kortet til kanten i retning t.
const reachOut = (t: number): number => Math.abs(Math.cos(t)) * H / 2 + Math.abs(Math.sin(t)) * W / 2;
/** Håndtegnet strek er litt tynnere. */
export const thin = (w: number): number => lager.hand ? +(w * .72).toFixed(2) : w;
// Punktet der linjen fra kortet c mot p forlater kortet.
const brim = (c: Point, p: Point): Pt => { const t = Math.atan2(p.x - c.x, c.y - p.y), [x, y] = cart(t, Math.min(rim(t) - 3, Math.hypot(p.x - c.x, p.y - c.y))); return [c.x + x, c.y + y]; };
const wavy = (P: Pt[], seed: string): Pt[] => lager.hand ? shaky(P, seed) : P;
const draft = (P: Pt[], seed: string, amp: number): string => ink(P, seed, lager.hand ? amp : 0);
export const limb = (u: Id): number => { const g = unionX(T(), u, tre.L.pos)?.g || 0; return thin(lager.fan ? 2.2 + Math.max(0, 4.6 - 1.7 * g) : 2.2); }; // Grenene er tykkest nærmest roten.
function geoFan(u: Id, q: Spots): Geo | null {
  const v = T().unions[u], [a, b] = v.partners.map(p => q[p]).filter(Boolean), o = { kids: [] } as unknown as Geo; if (!a) return null;
  const inf = unionX(T(), u, tre.L.pos)!, flat = tre.L.fan!.flat && !inf.g; let x: number, y: number, t: number, len = 0; // (x, y) = punktet barna går ut fra, i retning t.
  if (!b) { t = flat ? 0 : polar(a)[0]; const e = rim(t); [x, y] = [a.x + Math.sin(t) * e, a.y - Math.cos(t) * e]; len = reachOut(t) + STEM - e; }
  else if (inf.skew) { x = (a.x + b.x) / 2; y = (a.y + b.y) / 2; t = polar({ x, y })[0]; len = 30; o.cpl = draft(dots(...brim(a, b), ...brim(b, a)), 'c' + u, 1); }
  else {
    const [l, r] = (flat ? a.x < b.x : polar(a)[0] < polar(b)[0]) ? [a, b] : [b, a], lift = (tre.L.far[u] || 0) % 3 * 5;
    if (inf.far && flat) { x = r.x - STEP / 2; y = r.y; t = 0; const e = y - H / 2 - 8 - lift; o.cpl = draft(soft([[l.x, l.y - H / 2 + 4], [l.x, e], [x, e], [x, y], [r.x - W / 2 + 3, y]], 20), 'c' + u, .6); }
    else if (inf.far) {
      const [tl, rl] = polar(l), [tr, rr] = polar(r), e = Math.max(rl, rr) + 92 + lift; t = tr - Math.asin(Math.min(1, fanNeed(tr) / 2 / rr)); [x, y] = cart(t, rr);
      const n = Math.max(2, Math.ceil(Math.abs(t - tl) * e / 24)), arc = Array.from({ length: n + 1 }, (_, i) => cart(tl + (t - tl) * i / n, e));
      o.cpl = draft([...dots(...cart(tl, rl + rim(tl) - 4), ...arc[0]).slice(0, -1), ...arc, ...dots(...arc[n], x, y).slice(1), ...dots(x, y, ...brim(r, { x, y })).slice(1)], 'c' + u, .6);
    }
    else { x = (l.x + r.x) / 2; y = (l.y + r.y) / 2; t = flat ? 0 : polar({ x, y })[0]; o.cpl = draft(dots(...brim(l, r), ...brim(r, l)), 'c' + u, .4); }
    len = flat ? H / 2 + 20 : reachOut(t) + STEM;
  }
  if (tre.L.fan!.ring && !flat) { // Partnerne kan ha ulik radius: stammen går forbi den ytterste, men ikke forbi det nærmeste barnet.
    const r = polar({ x, y })[1], near = Math.min(Infinity, ...v.children.filter(k => q[k]).map(k => { const [s, d] = polar(q[k]); return d - rim(s); }));
    if (b) len = Math.max(polar(a)[1], polar(b)[1]) + reachOut(t) + STEM - r; len = Math.max(8, Math.min(len, near - r - 46));
  }
  const [X, Y] = [x + Math.sin(t) * len, y - Math.cos(t) * len]; // Her deler stammen seg.
  Object.assign(o, { x, y, tx: X, ty: Y, ring: !!b && !inf.skew });
  const [t0, r0] = polar({ x: X, y: Y });
  if (!lager.hid.down.has(u)) for (const k of v.children) {
    const c = q[k]; if (!c || lager.hid.up.has(k)) continue;
    // Buen tegnes i vinkel og radius, så den holder seg mellom to ledd og ikke går over kort.
    const [t1, rc] = polar(c), r1 = rc - rim(t1) + 4, h = r1 - r0, m = Math.max(60, (r0 + r1) / 2), w = rnd('b' + k), z = lager.hand ? .56 + w[2] * .16 : .62;
    const P = h > 20 ? bend([t0 * m, r0], [t0 * m, r0 + h * z], [t1 * m, r1 - h * z], [t1 * m, r1]).map(([s, r]) => cart(s / m, r)) : dots(X, Y, c.x, c.y);
    o.kids.push({ k, P: wavy([...dots(x, y, X, Y).slice(0, -1), ...P], 's' + u) });
  }
  return o;
}
// En ring for hvert tiår, med årstallet under enden av buen.
export function yearRings(C: Colors): Shape[] {
  const { base, s, y0, y1 } = tre.L.fan!.ring!, E: Shape[] = [], every = s * 10 < 60 ? 20 : 10;
  for (let y = Math.ceil(y0 / every) * every; y <= y1 + 4; y += every) {
    const r = base + (y - y0) * s, big = y % 50 === 0, n = Math.max(24, Math.round(r / 18)), P = Array.from({ length: n + 1 }, (_, i) => cart(-1.5 + 3 * i / n, r));
    E.push({ t: 'path', x: 0, y: 0, d: lager.hand ? ink(P, 'ring' + y, 1.4) : `M${P[0]}A${r} ${r} 0 0 1 ${P[n]}`, stroke: lager.hand ? C.bly : C.line, sw: big ? 2.2 : 1.1, op: lager.hand ? .45 : 1 });
    for (const k of [-1, 1]) E.push({ t: 'text', x: k * r, y: -Math.cos(1.5) * r + 24, s: String(y), size: 15, w: big ? 600 : 400, fill: C.soft });
  }
  return E;
}
export const fanBand = (r: number, w: number): string => { const [x, y] = cart(-1.5, r), [X, Y] = cart(1.5, r); return `<path d="M${x} ${y}A${r} ${r} 0 0 1 ${X} ${Y}" fill="none" stroke="var(--band)" stroke-width="${w}"/>`; };
/**
 * Linjene i et vannrett tre, der x går fra ledd til ledd og y langs søsknene. En linje går ut fra kanten av hver forelder,
 * og de møtes i et felles punkt mellom kolonnene. Der står knappen som lukker grenen, og derfra går linjene til barna.
 */
const MEET = 30;
function geoSide(u: Id, q: Spots): Geo | null {
  const v = T().unions[u], f = F(), [a, b] = v.partners.map(p => q[p]).filter(Boolean); if (!a) return null;
  const inf = unionX(T(), u, tre.L.pos)!, D = size().W / 2, half = STEP * DENSE / 2, o = { kids: [] } as unknown as Geo;
  const deep = b && (b.x - a.x) * f > 0 ? b : a, edge = deep.x + f * D, X = edge + f * MEET; let Y = a.y; // Punktet der linjene møtes.
  const line = (P: Pt[], n: number) => ink(P, 'c' + u + n, lager.hand ? .5 : 0), into = (c: Point) => bend([c.x + f * D, c.y], [c.x + f * (D + MEET * .7), c.y], [X - f * MEET * .7, Y], [X, Y]);
  // Forbi kortene som står mellom de to: langs kolonnen, tett på kortene.
  const past = (c: Point, dir: number) => { const out = c.x + f * (D + 6 + (tre.L.far[u] || 0) % 3 * 5), y = c.y + dir * 8; return soft([[c.x + f * D, y], [out, y], [out, Y], [X, Y]], 8); };
  if (b && inf.skew) { // Partnere i ulike ledd: linjen fra den ene går gjennom mellomrommet ved siden av den andre.
    const far = deep === a ? b : a, id = v.partners.find(p => q[p] === deep)!, dir = Math.sign(far.y - deep.y) || 1;
    const taken = (d: number) => tre.L.ix.un[id].some(w => w !== u && T().unions[w].partners.some(p => p !== id && q[p] && Math.abs(q[p].x - deep.x) < 1 && (q[p].y - deep.y) * d > 0));
    const d = taken(dir) && !taken(-dir) ? -dir : dir; Y = deep.y + d * half; o.cpl = line(past(far, Math.sign(Y - far.y) || 1), 0) + line(into(deep), 1);
  } else if (b) {
    const [l, r] = a.y < b.y ? [a, b] : [b, a]; Y = inf.far ? r.y - half : (l.y + r.y) / 2;
    o.cpl = line(inf.far ? past(l, 1) : into(l), 0) + line(into(r), 1);
  }
  // Par uten barn har ingen knapp i punktet, og får ringen der.
  o.ring = !!b && !v.children.length; o.tx = X; o.ty = o.y = Y; o.x = o.ring ? X : edge + f * 4;
  // Alle grenene følger den samme stammen ut fra punktet og svinger likt av fra den, så de ser ut som én linje til de sprer seg.
  const kin = lager.hid.down.has(u) ? [] : v.children.filter(k => q[k] && !lager.hid.up.has(k)), lane = tre.L.lane[u] || 0, bus = X + f * (36 + lane * 14);
  const R = Math.max(6, Math.min(14, ...kin.map(k => Math.abs(q[k].y - Y) / 2).filter(d => d >= 6))), S = bus - f * (lager.hand ? 18 : R), stem = dots(b ? X : edge, Y, S, Y); // Er den ene forelderen ukjent, går stammen rett ut fra kortet.
  for (const k of kin) {
    const c = q[k], e = c.x - f * D, dy = Math.abs(c.y - Y); let P: Pt[];
    if (lager.hand) { const r = rnd('b' + k), h = Math.abs(e - S); P = bend([S, Y], [S + f * h * (.5 + r[2] * .16), Y], [e - f * h * (.5 + r[3] * .16), c.y], [e + f * 4, c.y]); }
    else if (tre.L.pos[k].g !== inf.g + 1) P = bend([S, Y], [S + f * 90, Y], [e - f * 90, c.y], [e, c.y]);
    else if (dy < 1) P = dots(S, Y, e, c.y);
    else if (dy < 12) P = [...bend([S, Y], [bus, Y], [bus, c.y], [bus + f * R, c.y]), ...dots(bus + f * R, c.y, e, c.y).slice(1)];
    else P = soft([[S - f, Y], [bus, Y], [bus, c.y], [e, c.y]], R).slice(1);
    P = [...stem.slice(0, -1), ...P]; o.kids.push({ k, P: lager.hand ? shaky(P, 's' + u) : P });
  }
  return o;
}
// Linjene for et par, gitt posisjoner q (y er allerede speilet når de eldste står nederst).
export function geo(u: Id, q: Spots): Geo | null {
  if (lager.fan && tre.L.fan) return geoFan(u, q);
  if (sideways()) return geoSide(u, q);
  const v = T().unions[u], f = F(), [a, b] = v.partners.map(p => q[p]).filter(Boolean), o = { kids: [] } as unknown as Geo;
  if (!a) return null;
  const inf = unionX(T(), u, tre.L.pos)!; let x: number, y: number;
  if (!b) { x = a.x; y = a.y + f * H / 2; }
  else if (inf.skew) { x = (a.x + b.x) / 2; y = (a.y + b.y) / 2; o.cpl = lager.hand ? ink(bend([a.x, a.y], [(a.x + b.x) / 2, a.y], [(a.x + b.x) / 2, b.y], [b.x, b.y]), 'c' + u) : `M${a.x} ${a.y}L${b.x} ${b.y}`; }
  else {
    const l = a.x < b.x ? a : b, r = l === a ? b : a; y = r.y;
    if (inf.far) { const e = r.y + f * (H / 2 + 6 + (tre.L.far[u] || 0) % 3 * 5); x = r.x - STEP / 2; o.cpl = lager.hand ? ink(soft([[l.x - 14, l.y + f * (H / 2 - 4)], [l.x, e], [x, e], [x, y], [r.x - W / 2 + 3, y]], 22), 'c' + u, .6) : `M${l.x} ${l.y + f * H / 2}V${e}H${x}V${y}H${r.x - W / 2}`; }
    else { x = (l.x + r.x) / 2; const j = (rnd('c' + u)[7] < .5 ? -1 : 1) * (3 + rnd('c' + u)[6] * 4); o.cpl = lager.hand ? ink(bend([l.x + W / 2 - 4, l.y - j], [x, l.y - j * 2.6], [x, l.y + j * 2.6], [r.x - W / 2 + 4, l.y + j]), 'c' + u, .4) : `M${l.x + W / 2} ${l.y}H${r.x - W / 2}`; }
  }
  o.x = o.tx = x; o.y = y; const row = (b ? y : a.y);
  o.ty = row + f * (H / 2 + 17); o.ring = !!b && !inf.skew;
  if (!lager.hid.down.has(u)) for (const k of v.children) {
    const c = q[k]; if (!c || lager.hid.up.has(k)) continue;
    const e = c.y - f * H / 2, bus = row + f * (H / 2 + 44 + (tre.L.lane[u] || 0) * 14), dx = c.x - x, r = Math.min(14, Math.abs(dx) / 2);
    let P: Pt[]; // Håndtegnet: felles stamme, og så én lang bue til hvert barn. Søsken deler frø, så stammen faller sammen.
    if (lager.hand) {
      const v = rnd('b' + k), y0 = row + f * (H / 2 + 20), h = Math.abs(e - y0), lane = Math.min(3, tre.L.lane[u] || 0) * h * .09, sw = Math.abs(dx) < 28 ? (v[0] < .5 ? -1 : 1) * (7 + v[1] * 7) : 0;
      P = shaky([...dots(x, y, x, y0).slice(0, -1), ...bend([x, y0], [x + sw, y0 + f * (h * (.62 + v[2] * .16) + lane)], [c.x - sw, e - f * (h * (.62 + v[3] * .16) - lane)], [c.x, e + f * 4])], 's' + u);
    }
    else if (tre.L.pos[k].g !== inf.g + 1) P = bend([x, y], [x, y + f * 120], [c.x, e - f * 120], [c.x, e]);
    else if (Math.abs(dx) < 1) P = dots(x, y, c.x, e);
    else if (Math.abs(dx) < 28) P = [...dots(x, y, x, bus - f * 14).slice(0, -1), ...bend([x, bus - f * 14], [x, bus], [c.x, bus], [c.x, bus + f * 14]), ...dots(c.x, bus + f * 14, c.x, e).slice(1)];
    else P = soft([[x, y], [x, bus], [c.x, bus], [c.x, e]], r);
    o.kids.push({ k, P });
  }
  return o;
}
/** Et svakt felt bak partnere som står sammen, så de skiller seg fra søsknene. Viften har ikke slike, for der står ikke kortene på linje. */
export const pairs = (): Id[][] => lager.fan ? [] : couples(T(), tre.L);
export function pairBox(l: Id[], q: Spots): { x: number; y: number; w: number; h: number } {
  const { W, H } = size(), m = sideways() ? [7, 4] : [8, 8], xs = l.map(p => q[p].x), ys = l.map(p => q[p].y), x = Math.min(...xs) - W / 2 - m[0], y = Math.min(...ys) - H / 2 - m[1];
  return { x, y, w: Math.max(...xs) + W / 2 + m[0] - x, h: Math.max(...ys) + H / 2 + m[1] - y };
}
export const hiddenKids = (u: Id): number => T().unions[u].children.filter(k => !tre.L.pos[k]).length;
export const target = (): Spots => { if (lager.fan) { tre.L.fan ??= lager.ring ? rings(T(), tre.L) : fan(tre.L); return Object.fromEntries(Object.entries(tre.L.fan.pos).map(([p, v]) => [p, { ...v }])); } const q: Spots = {}; for (const p in tre.L.pos) { const { x, g } = tre.L.pos[p]; q[p] = sideways() ? { x: rowAt(g), y: x * DENSE } : { x, y: rowAt(g) }; } return q; };
// Knappen for foreldre står på kanten av kortet, i retning foreldrene.
export const upAt = (p: Id, c: Point): string => { if (!lager.fan || (tre.L.fan!.flat && !tre.L.pos[p].g)) return sideways() ? `${-F() * size().W / 2} 0` : `0 ${-F() * H / 2}`; const t = polar(c)[0], e = rim(t); return `${-Math.sin(t) * e} ${Math.cos(t) * e}`; };
