import { lager } from '../tilstand/lager.ts';
import { F, SCREEN, T, esc, nm, sideways, size, span, textWidth, tre } from './felles.ts';
import { ink, rnd } from './strek.ts';
import { documented } from '../flate/tekst.ts';
import type { Id } from '../kjerne/typer.ts';
import type { Colors, Pt } from './felles.ts';

// ---------- Tegning ----------
function cut(t: string, max: number): string { if (textWidth(t) <= max) return t; while (t && textWidth(t + '…') > max) t = t.slice(0, -1); return t + '…'; }
function wrap(s: string, max: number): string[] {
  const w = textWidth, out = [''];
  for (const t of s.split(/\s+/)) { const c = (out.at(-1)! + ' ' + t).trim(); if (w(c) <= max || !out.at(-1)) out[out.length - 1] = c; else out.push(t); }
  const r = out.slice(0, 2); if (out.length > 2) r[1] += ' ' + out.slice(2).join(' ');
  return r.map(t => cut(t, max));
}
// Kortet er én sammenhengende runde med myke hjørner og buede sider. Den skyter litt forbi der den begynte.
// Retningen fra kortet mot foreldrene. Der begynner streken, så den fortsetter fra grenen.
function entry(p: Id): Pt { const c = lager.fan && tre.L?.fan && !(tre.L.fan.flat && !tre.L.pos[p]?.g) && tre.L.fan.pos[p]; if (!c) return sideways() ? [-F(), 0] : [0, -F()]; const l = Math.hypot(c.x, c.y) || 1; return [-c.x / l, -c.y / l]; }
function boxPath(seed: string, [ex, ey]: Pt): string {
  const { W, H } = size(), r = rnd(seed), v = rnd(seed + '/'), x = W / 2 - 1, y = H / 2 - 1, P: Pt[] = [], N = 84, pw = (v: number, m: number) => Math.sign(v) * Math.abs(v / m) ** 2.6, a0 = Math.atan2(pw(ey, H), pw(ex, W)) - .3 + r[0] * .4, turn = 6.283 + .12 + r[1] * .3, side = r[2] < .5 ? 1 : -1;
  for (let i = 0; i <= N; i++) {
    const g = i / N, a = a0 + turn * g, c = Math.cos(a), s = Math.sin(a), e = 2 / (4.6 + r[3] * 1.6), slip = side * (g - .5) * 5; // Superellipse: buet hele veien rundt.
    P.push([Math.sign(c) * Math.abs(c) ** e * (x + slip) + s * (v[0] - .5) * 4, Math.sign(s) * Math.abs(s) ** e * (y + slip) + c * (v[1] - .5) * 4]);
  }
  return ink(P, seed, .5);
}
/** Tegneelementene er like for skjerm, SVG, PNG og PDF. `op` er synligheten til streken, `al` til hele elementet. */
interface Look { x: number; y: number; cls?: string; stroke?: string; sw?: number; dash?: string; op?: number; al?: number }
export type Shape = Look & (
  | { t: 'text'; s: string; size: number; w: number; fill: string; font?: string; anchor?: string }
  | { t: 'rect'; w: number; h: number; r?: number; fill: string }
  | { t: 'circle'; r: number; fill: string }
  | { t: 'path'; d: string; fill?: string });
/** Merkes kortet fordi personen har kilder, bilder eller nettadresser? */
export const marked = (p: Id): boolean => documented(T(), p, tre.L.ix.un[p]);
// Et lite ark med brettet hjørne, øverst til høyre. Det håndtegnede kortet har rundere hjørner, så der står det litt lenger inn.
function sheet(C: Colors): Shape {
  const { W, H } = size(), i = lager.hand ? 3 : 0;
  return { t: 'path', x: W / 2 - 15 - i, y: -H / 2 + 5 + i * .7, d: 'M1.5 0H5.5L9 3.5V9.5A1.5 1.5 0 0 1 7.5 11H1.5A1.5 1.5 0 0 1 0 9.5V1.5A1.5 1.5 0 0 1 1.5 0ZM5.5 0V3.5H9M2.5 6H6.5M2.5 8.3H5', fill: C.card, stroke: C.soft, sw: 1.1, cls: 'ark' };
}
// Kortet har bare navn og år, og et lite ark når det er noe mer å finne i panelet.
export function card(p: Id, C: Colors): Shape[] {
  const { W, H } = size(), low = sideways(), ark = marked(p), ls = low ? [cut(nm(p), W - (ark ? 40 : 16))] : wrap(nm(p), W - 16); // Det lave kortet har navnet på én linje.
  return [
    lager.hand ? { t: 'path', x: 0, y: 0, d: boxPath('k' + p, entry(p)), fill: C.card, stroke: C.bly, sw: 1.5, cls: 'bx' }
      : { t: 'rect', x: -W / 2, y: -H / 2, w: W, h: H, r: low ? 12 : 16, fill: C.card, stroke: C.line, sw: 1.5, cls: 'bx' },
    ...ls.map((s, i): Shape => ({ t: 'text', x: 0, y: low ? -3 : (ls.length > 1 ? -6 : 3) + i * 17, s, size: 14, w: 600, fill: C.ink })),
    { t: 'text', x: 0, y: H / 2 - (low ? 7 : 12), s: span(p), size: 13, w: 400, fill: C.soft, cls: 'yr' },
    ...(ark ? [sheet(C)] : [])];
}
// Kortet på skjermen er delt i ramme og tekst (ic er arket, eller tom), så tidslinjen kan tegne dem etter tur.
export const cardTags = (p: Id): string => { const E = card(p, SCREEN); return tag(E[0]) + `<g class="ic">${E.filter(e => e.cls === 'ark').map(e => `<title>Har kilder, bilder eller lenker</title>${tag(e)}`).join('')}</g><g class="tx">${E.filter(e => e.t === 'text').map(tag).join('')}</g>`; };
export const tag = (e: Shape): string => {
  const c = (e.cls === 'bx' ? ' pathLength="1"' : '') + (e.cls ? ` class="${e.cls}"` : '') + (e.stroke ? ` stroke="${e.stroke}" stroke-width="${e.sw}"` : '') + (e.dash ? ` stroke-dasharray="${e.dash}"` : '') + (e.op ? ` stroke-opacity="${e.op}"` : '') + ((e.al ?? 1) < 1 ? ` opacity="${e.al}"` : '');
  if (e.t === 'rect') return `<rect x="${e.x}" y="${e.y}" width="${e.w}" height="${e.h}" rx="${e.r || 0}" fill="${e.fill}"${c}/>`;
  if (e.t === 'circle') return `<circle cx="${e.x}" cy="${e.y}" r="${e.r}" fill="${e.fill}"${c}/>`;
  if (e.t === 'path') return `<path d="${e.d}" fill="${e.fill || 'none'}" stroke-linecap="round"${e.x || e.y ? ` transform="translate(${e.x} ${e.y})"` : ''}${c}/>`;
  return `<text x="${e.x}" y="${e.y}" text-anchor="${e.anchor || 'middle'}" font-size="${e.size}" font-weight="${e.w}"${e.font ? ` font-family="${e.font}"` : ''} fill="${e.fill}"${c}>${esc(e.s)}</text>`;
};
