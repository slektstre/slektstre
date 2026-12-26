import { lager, panelOpen } from '../tilstand/lager.ts';
import { $, calm, sideways, size, tre } from './felles.ts';
import { target } from './linjer.ts';
import { isFull } from './tidslinje.ts';
import { place } from './tre.ts';
import { gensPlace } from './utsnitt.ts';
import { tiesPlace } from './valg.ts';
import type { Point } from '../kjerne/typer.ts';
import type { Cam, Spots } from './felles.ts';

// ---------- Kamera ----------
export function room(): { w: number; h: number } { const r = $('stage').getBoundingClientRect(), open = panelOpen(lager), side = open && innerWidth > 760; return { w: r.width - (side ? 340 : 0), h: r.height * (open && !side ? .48 : 1) - ($('time').hidden ? 76 : isFull() ? 96 : 190) }; }
export function box(q: Spots) { const v = Object.values(q), { W, H } = size(); return { a: Math.min(...v.map(p => p.x)) - W / 2, b: Math.max(...v.map(p => p.x)) + W / 2, c: Math.min(...v.map(p => p.y)) - H / 2, d: Math.max(...v.map(p => p.y)) + H / 2 }; }
export function fitCam(q: Spots, max = 1.15): Cam { // Knappene for leddene står til venstre, og øverst når treet er vannrett.
  const r = room(), b = box(q), side = sideways(), k = Math.max(.04, Math.min(max, (r.w - (side ? 60 : 150)) / (b.b - b.a), (r.h - (side ? 100 : 60)) / (b.d - b.c))); return { k, x: r.w / 2 + (side ? 0 : 34) - (b.a + b.b) / 2 * k, y: r.h / 2 + (side ? 28 : 8) - (b.c + b.d) / 2 * k };
}
export function keepIn(c: Cam, p: Point): Cam { const r = room(), { W, H } = size(), mx = sideways() ? Math.max(110, W / 2 * c.k + 16) : 110, x = p.x * c.k + c.x, y = p.y * c.k + c.y, my = H / 2 * c.k + 74; const cl = (v: number, a: number, b: number) => a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v)); return { ...c, x: c.x + cl(x, mx, r.w - mx) - x, y: c.y + cl(y, my, r.h - H / 2 * c.k - 10) - y }; }
// Korningen er tung å tegne. I store trær brukes glatt strek mens treet beveger seg, og når det er for lite til at kornet synes.
let still: ReturnType<typeof setTimeout>;
function calmLead(): void {
  clearTimeout(still); if (!lager.hand || tre.els.size <= 60) { $('svg').classList.remove('plain'); return; }
  $('svg').classList.add('plain'); still = setTimeout(() => { if (tre.cam.k > .28) $('svg').classList.remove('plain'); }, 220);
}
export function camApply(): void {
  calmLead();
  $('cam').setAttribute('transform', `translate(${tre.cam.x} ${tre.cam.y}) scale(${tre.cam.k})`); $('zp').textContent = Math.round(tre.cam.k * 100) + ' %';
  gensPlace(); tiesPlace(); const a = $('acts'), p = lager.sel && tre.cur[lager.sel];
  a.hidden = !p || !lager.edit || !$('time').hidden || lager.view !== 'tree'; if (!p) return;
  a.style.left = p.x * tre.cam.k + tre.cam.x + 'px'; a.style.top = (p.y - size().H / 2) * tre.cam.k + tre.cam.y - (sideways() ? 7 : 18) + 'px';
}
export function glide(c: Cam, ms = 350): void { cancelAnimationFrame(tre.anim); if (calm) { tre.cam = c; return camApply(); } const o = { ...tre.cam }, t0 = performance.now(), run = (t: number) => { const s = Math.min(1, Math.max(0, (t - t0) / ms)), e = 1 - (1 - s) ** 3; tre.cam = { x: o.x + (c.x - o.x) * e, y: o.y + (c.y - o.y) * e, k: o.k + (c.k - o.k) * e }; camApply(); if (s < 1) tre.anim = requestAnimationFrame(run); }; tre.anim = requestAnimationFrame(run); }
export function settle(): void { cancelAnimationFrame(tre.anim); if (tre.L) { const to = target(); if (Object.keys(to).some(p => tre.cur[p]?.x !== to[p].x || tre.cur[p]?.y !== to[p].y)) place(to); } }
export function zoom(f: number, x?: number, y?: number): Cam { const r = room(); x ??= r.w / 2; y ??= r.h / 2; const k = Math.max(.04, Math.min(3, tre.cam.k * f)); return { k, x: x - (x - tre.cam.x) * k / tre.cam.k, y: y - (y - tre.cam.y) * k / tre.cam.k }; }
