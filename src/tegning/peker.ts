// Mus, fingre og taster i treet: flytte og zoome utsnittet, og klikk på kort og grener. Selve kortene kan ikke flyttes.
import { lager } from '../tilstand/lager.ts';
import { $, tre } from './felles.ts';
import { camApply, settle, zoom } from './kamera.ts';
import { setScope, toggleDown, toggleUp } from './utsnitt.ts';
import { compare, select } from './valg.ts';
import type { Point } from '../kjerne/typer.ts';

const ptr = new Map<number, Point>(); let moved = 0, hit: Element;
$('svg').addEventListener('wheel', e => { e.preventDefault(); settle(); tre.follow = false; const r = $('svg').getBoundingClientRect(); tre.cam = zoom(Math.exp(-e.deltaY * (e.deltaMode ? .05 : e.ctrlKey ? .01 : .0016)), e.clientX - r.left, e.clientY - r.top); camApply(); }, { passive: false });
$('svg').addEventListener('pointerdown', e => { if (e.button) return; settle(); if (!ptr.size) { moved = 0; hit = e.target as Element; } ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); $('svg').setPointerCapture(e.pointerId); });
$('svg').addEventListener('pointermove', e => {
  const o = ptr.get(e.pointerId); if (!o) return;
  const n = { x: e.clientX, y: e.clientY }, r = $('svg').getBoundingClientRect();
  if (ptr.size === 1) { moved += Math.abs(n.x - o.x) + Math.abs(n.y - o.y); if (moved > 5) { tre.follow = false; $('svg').classList.add('drag'); tre.cam.x += n.x - o.x; tre.cam.y += n.y - o.y; camApply(); } }
  else { const q = [...ptr].find(([i]) => i !== e.pointerId)![1], d = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y) || 1; moved = 99; tre.follow = false; tre.cam = zoom(d(n, q) / d(o, q), (n.x + q.x) / 2 - r.left, (n.y + q.y) / 2 - r.top); tre.cam.x += (n.x - o.x) / 2; tre.cam.y += (n.y - o.y) / 2; camApply(); }
  ptr.set(e.pointerId, n);
});
const drop = (e: PointerEvent): void => { if (!ptr.delete(e.pointerId)) return; $('svg').classList.remove('drag'); if (e.type === 'pointerup' && !ptr.size && moved <= 5) tap(hit, e.shiftKey, e.ctrlKey || e.metaKey); };
$('svg').addEventListener('pointerup', drop); $('svg').addEventListener('pointercancel', drop);
$('svg').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(e.target as Element, e.shiftKey, e.ctrlKey || e.metaKey); } });
function tap(t: Element, shift: boolean, ctrl: boolean): void {
  const u = t.closest<SVGElement>('[data-dn]')?.dataset.dn, p = t.closest<SVGElement>('[data-up]')?.dataset.up, n = t.closest<SVGElement>('[data-p]')?.dataset.p;
  if (u) toggleDown(u); else if (p) toggleUp(p); else if (ctrl && n && $('time').hidden) { setScope({ ...(lager.scope ? { up: lager.scope.up, down: lager.scope.down, side: lager.scope.side } : {}), p: n }); select(n); } // Ctrl+klikk: utsnittet flyttes til denne personen.
  else if (shift && n && $('time').hidden) compare(n); else select(n || null);
}
