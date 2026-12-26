import type { Pt } from './felles.ts';

// ---------- Håndtegnet strek ----------
// Ujevnhetene er faste per frø (person eller par), så streken er den samme hver gang treet tegnes.
const dice = new Map<string, number[]>();
export function rnd(seed: string): number[] { // Åtte faste tilfeldige tall i [0, 1) for et frø.
  let r = dice.get(seed); if (r) return r;
  let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  r = Array.from({ length: 8 }, () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; });
  dice.set(seed, r); return r;
}
// Avvik på tvers av streken etter t piksler: rolig sving, og litt skjelving i enkelte partier.
function sway(r: number[], t: number): number { const s = Math.max(0, Math.sin(t / 70 + r[3] * 6.3) - .4); return (.6 + r[4]) * (1.2 * Math.sin(t / 52 + r[0] * 6.3) + .4 * Math.sin(t / 21 + r[1] * 6.3)) + s * .6 * Math.sin(t / 7 + r[2] * 6.3); }
export const dots = (x: number, y: number, X: number, Y: number): Pt[] => { const n = Math.hypot(X - x, Y - y), o: Pt[] = []; for (let t = 0; t < n; t += 9) o.push([x + (X - x) * t / n, y + (Y - y) * t / n]); o.push([X, Y]); return o; };
export const bend = (a: Pt, b: Pt, c: Pt, d: Pt): Pt[] => { const m = Math.max(10, Math.min(160, Math.round(Math.hypot(d[0] - a[0], d[1] - a[1]) / 9))); return Array.from({ length: m + 1 }, (_, i) => { const t = i / m, s = 1 - t; return [0, 1].map(k => s ** 3 * a[k] + 3 * s * s * t * b[k] + 3 * s * t * t * c[k] + t ** 3 * d[k]) as Pt; }); };
// Punkter langs en brukket linje der hvert hjørne er en myk bue.
export function soft(pts: Pt[], rad: number): Pt[] {
  const o: Pt[] = []; let p = pts[0];
  for (let i = 1; i < pts.length; i++) {
    const c = pts[i], q = pts[i + 1]; if (!q) { o.push(...dots(...p, ...c)); break; }
    const l = Math.hypot(c[0] - p[0], c[1] - p[1]) || 1, m = Math.hypot(q[0] - c[0], q[1] - c[1]) || 1, r = Math.min(rad, l * .9, m * (i < pts.length - 2 ? .5 : .9)), a = [0, 1].map(k => c[k] + (p[k] - c[k]) * r / l) as Pt, b = [0, 1].map(k => c[k] + (q[k] - c[k]) * r / m) as Pt;
    o.push(...dots(...p, ...a)); for (let j = 1; j < 6; j++) { const t = j / 6, s = 1 - t; o.push([0, 1].map(k => s * s * a[k] + 2 * s * t * c[k] + t * t * b[k]) as Pt); } p = b;
  }
  return o;
}
export function shaky(P: Pt[], seed: string, amp = 1): Pt[] { // Punktene med ujevnt håndlag.
  const r = rnd(seed); let t = 0;
  return P.map((p, i) => { const a = P[i - 1] || p, b = P[i + 1] || p, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; t += Math.hypot(p[0] - a[0], p[1] - a[1]); const w = sway(r, t) * amp * Math.min(1, t / 24); return [p[0] - (b[1] - a[1]) / l * w, p[1] + (b[0] - a[0]) / l * w]; });
}
export function curve(Q: Pt[]): string {
  const n = (v: number) => v.toFixed(1); let d = `M${n(Q[0][0])} ${n(Q[0][1])}`;
  for (let i = 1; i < Q.length - 1; i++) d += `Q${n(Q[i][0])} ${n(Q[i][1])} ${n((Q[i][0] + Q[i + 1][0]) / 2)} ${n((Q[i][1] + Q[i + 1][1]) / 2)}`;
  return d + `L${n(Q.at(-1)![0])} ${n(Q.at(-1)![1])}`;
}
export const ink = (P: Pt[], seed: string, amp?: number): string => curve(shaky(P, seed, amp));
// En gren som fylt form: tykk ved foreldrene og smal ved barnet. g < 1 er en gren som fortsatt gror, og da er tuppen spiss.
export function taper(P: Pt[], w: number, g = 1): string {
  if (P.length > 240) { const n = P.length / 160; P = Array.from({ length: 161 }, (_, i) => P[Math.min(P.length - 1, Math.round(i * n))]); } // Svært lange grener: færre punkter, ellers blir store slekter trege.
  const S = [0]; for (let i = 1; i < P.length; i++) S[i] = S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
  const full = S.at(-1)! || 1, end = full * g, Q: Pt[] = [], at: number[] = []; let i = 0;
  for (; i < P.length && S[i] < end; i++) { Q.push(P[i]); at.push(S[i]); }
  if (i < P.length) { const j = Math.max(1, i), f = (end - S[j - 1]) / (S[j] - S[j - 1] || 1); Q.push([0, 1].map(k => P[j - 1][k] + (P[j][k] - P[j - 1][k]) * f) as Pt); at.push(end); }
  if (Q.length < 2) return '';
  const A: Pt[] = [], B: Pt[] = [], soft = Math.min(1, (1 - g) * 8);
  Q.forEach((p, n) => {
    const a = Q[n - 1] || p, b = Q[n + 1] || p, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tip = 1 - (1 - Math.min(1, .15 + (end - at[n]) / 60)) * soft;
    const h = w * (.4 + 1.15 * (1 - at[n] / full) ** 1.15) / 2 * tip, x = -(b[1] - a[1]) / l * h, y = (b[0] - a[0]) / l * h; A.push([p[0] + x, p[1] + y]); B.push([p[0] - x, p[1] - y]);
  });
  return curve(A) + 'L' + curve(B.reverse()).slice(1) + 'Z';
}
export function ringPath(x: number, y: number, r: number, seed: string): string { // En runde som ikke treffer helt der den begynte.
  const v = rnd(seed), a0 = v[0] * 6.3, turn = 6.3 + .25 + v[1] * .5, n = Math.max(12, Math.round(r * 1.4)), e = r * .06;
  return ink(Array.from({ length: n + 1 }, (_, i) => { const a = a0 + turn * i / n, q = r + e * Math.sin(2 * a + v[2] * 6.3) + e * (2 * i / n - 1) * (v[3] < .5 ? 1.5 : -1.5); return [x + q * Math.cos(a), y + q * Math.sin(a)]; }), seed, r > 10 ? .3 : .12);
}
