import { H } from '../kjerne/felles.ts';
import { index } from '../kjerne/modell.ts';
import { layout, reach } from '../kjerne/plassering.ts';
import { lager } from '../tilstand/lager.ts';
import { toast } from '../tilstand/melding.ts';
import { $, T, rowAt, sideways, tre } from './felles.ts';
import { hiddenKids } from './linjer.ts';
import { draw } from './tre.ts';
import { inspect, select } from './valg.ts';
import type { Id } from '../kjerne/typer.ts';
import type { Direct } from './felles.ts';
import type { Scope } from '../tilstand/lager.ts';

// ---------- Utsnitt: et valgt antall ledd over og under en person eller et helt ledd ----------
// scope = {p} eller {gen}, pluss up, down, side (sidegrener, av fra start) og extra (det man selv åpner videre).
// Knappen og menyen er i src/flate/Utsnitt.tsx.
export function relatives(p: Id): Direct { // Avstand oppover og nedover i rett linje.
  const ix = index(T()), up: Record<Id, number> = { [p]: 0 }, down: Record<Id, number> = { [p]: 0 }, go = (d: Record<Id, number>, next: (x: Id) => Id[]) => { const st = [p]; while (st.length) { const x = st.shift()!; for (const y of next(x)) if (!(y in d)) { d[y] = d[x] + 1; st.push(y); } } };
  go(up, x => ix.par[x] ? T().unions[ix.par[x]].partners : []); go(down, x => ix.un[x].flatMap(u => T().unions[u].children)); return { p, ix, up, down };
}
/** Hører grenen til barnet k, eller linjen mellom partnerne i u, til den rette linjen? */
export const onLine = (d: Direct, k: Id): boolean => k in d.up || k in d.down;
export const coupleOnLine = (d: Direct, u: Id): boolean => { const { partners, children } = T().unions[u]; return partners.some(x => x in d.down) || children.some(k => k in d.up); };
export function scopeMax(): [number, number] { const s = lager.scope!; if (s.p) { const r = relatives(s.p); return [Math.max(...Object.values(r.up)), Math.max(...Object.values(r.down))]; } return [s.gen!, tre.maxGen - 1 - s.gen!]; }
export function scopeApply(): void {
  if (lager.scope && (lager.scope.p ? !T().people[lager.scope.p] : lager.scope.gen! >= tre.maxGen)) lager.scope = null;
  if (!lager.scope) { delete lager.hid.only; return; }
  const g = lager.scope.p ? tre.fullG[lager.scope.p] : lager.scope.gen!, s = new Set<Id>(), { up: over, down: under } = lager.scope, span = Object.keys(T().people).filter(x => tre.fullG[x] >= g - over && tre.fullG[x] <= g + under);
  if (!lager.scope.p) span.forEach(x => s.add(x));
  else if (lager.scope.side) reach(T(), index(T()), lager.scope.p, { up: new Set(), down: new Set(), only: new Set(span) }).forEach(x => s.add(x));
  else {
    const { ix, up, down } = relatives(lager.scope.p); for (const x in up) if (up[x] <= lager.scope.up) s.add(x);
    for (const x in down) if (down[x] <= lager.scope.down) { s.add(x); ix.un[x].forEach(u => T().unions[u].partners.forEach(y => s.add(y))); }
  }
  lager.scope.extra.forEach(x => T().people[x] && s.add(x)); lager.hid.only = s; lager.hid.gen = tre.fullG; lager.hid.px = tre.fullX;
}
export function setScope(v: Partial<Scope> | null): void {
  lager.hid = { up: new Set(), down: new Set() }; lager.start = null; lager.scope = v && { up: 1, down: 1, side: false, ...v, extra: new Set() };
  if (lager.scope) { const [a, b] = scopeMax(); lager.scope.up = Math.max(0, Math.min(lager.scope.up, a)); lager.scope.down = Math.max(0, Math.min(lager.scope.down, b)); scopeApply(); }
  if (lager.sel && lager.hid.only && !lager.hid.only.has(lager.sel)) select(null, true); draw({ fit: true }); inspect();
}
export function gens(): void {
  const g: number[] = []; for (const p in tre.L.pos) g[tre.L.pos[p].g] ??= tre.fullG[p];
  $('gens').innerHTML = g.map((n, r) => `<button data-gen="${n}" data-r="${r}" title="Vis et utsnitt rundt dette leddet"${lager.scope && !lager.scope.p && lager.scope.gen === n ? ' class="on"' : ''}>${n + 1}. ledd</button>`).join('');
}
export function gensPlace(): void {
  if (!tre.L) return; const { k, x, y } = tre.cam, side = sideways(), fan = lager.fan && tre.L.fan, gap = tre.L.rows.length > 1 ? Math.abs(rowAt(1) - rowAt(0)) * k : Infinity;
  for (const b of $('gens').children as HTMLCollectionOf<HTMLElement>) {
    const g = +b.dataset.r!, s = b.style, hide = (n: number) => { s.visibility = g % n ? 'hidden' : ''; }; s.transform = side ? 'translateX(-50%)' : '';
    if (fan) { s.left = -(fan.R[g] || fan.R[1] * .5 || 200) * k + x - 32 + 'px'; s.top = (H / 2 + 8) * k + y + 20 + 'px'; hide(Math.ceil(76 / (256 * k))); }
    else if (side) { s.left = rowAt(g) * k + x + 'px'; s.top = '10px'; hide(Math.ceil(80 / gap)); }
    else { s.left = ''; s.top = rowAt(g) * k + y + 'px'; hide(Math.ceil(36 / gap)); }
  }
}
$('gens').addEventListener('click', e => { const g = (e.target as HTMLElement).dataset.gen; if (g !== undefined) { e.stopPropagation(); setScope({ ...(lager.scope ? { up: lager.scope.up, down: lager.scope.down, side: lager.scope.side } : {}), gen: +g }); } });
// ---------- Åpne og lukke grener ----------
export function toggleDown(u: Id): void {
  const v = T().unions[u], pv = v.partners.find(p => tre.L.pos[p])!;
  if (hiddenKids(u)) { if (lager.scope) v.children.forEach(k => { const { extra } = lager.scope!; extra.add(k); tre.L.ix.un[k].forEach(w => T().unions[w].partners.forEach(x => extra.add(x))); }); lager.hid.down.delete(u); v.children.forEach(k => lager.hid.up.delete(k)); } else { lager.hid.down.add(u); lager.start = pv; }
  if (lager.sel && !reach(T(), tre.L.ix, pv, lager.hid).has(lager.sel)) select(null, true);
  draw({ pivot: pv });
}
export function toggleUp(p: Id): void { const pu = tre.L.ix.par[p]; if (!tre.L.pos[T().unions[pu].partners[0]]) { if (lager.scope) T().unions[pu].partners.forEach(x => lager.scope!.extra.add(x)); lager.hid.up.delete(p); lager.hid.down.delete(pu); } else { lager.hid.up.add(p); lager.start = p; } draw({ pivot: p }); }
function setLevels(n: number): void {
  lager.hid = { up: new Set(), down: new Set() }; lager.start = null; lager.scope = null;
  for (const u in T().unions) if (T().unions[u].children.length && Math.min(...T().unions[u].partners.map(p => tre.fullG[p])) >= n - 1) lager.hid.down.add(u);
  if (lager.sel && !layout(T(), lager.hid, null).pos[lager.sel]) select(null, true); draw({ fit: true });
}
export function reveal(p: Id): void {
  if (lager.scope && !lager.hid.only?.has(p)) { lager.scope = null; lager.hid = { up: new Set(), down: new Set() }; lager.start = p; return toast('Personen var utenfor utsnittet, så hele treet vises igjen.'); }
  if (tre.L?.pos[p]) return; const ix = index(T()), prev: Record<Id, [Id, Id?, Id?] | null> = { [p]: null }, st = [p], goal = Object.keys(tre.L?.pos || {}); let end: Id | null = null;
  while (st.length && !end) { const x = st.shift()!; if (goal.includes(x)) { end = x; break; } const go = (y: Id, u?: Id, k?: Id) => { if (!(y in prev)) { prev[y] = [x, u, k]; st.push(y); } }; const pu = ix.par[x]; if (pu) T().unions[pu].partners.forEach(y => go(y, pu, x)); ix.un[x].forEach(u => { T().unions[u].partners.forEach(y => go(y)); T().unions[u].children.forEach(c => go(c, u, c)); }); }
  while (end && prev[end]) { const [x, u, k] = prev[end]!; if (u) { lager.hid.down.delete(u); lager.hid.up.delete(k!); } end = x; }
  lager.start = p;
}
/** Hele treet, med alle grener åpne. */
export const showAll = (): void => lager.scope ? setScope(null) : setLevels(999);
