import { parted } from '../flate/tekst.ts';
import { exact, fmtDate } from '../kjerne/datoer.ts';
import { other, since } from '../kjerne/modell.ts';
import { times } from '../kjerne/tid.ts';
import { dateOf } from '../tilstand/felt.ts';
import { lager } from '../tilstand/lager.ts';
import { hideToast, toast } from '../tilstand/melding.ts';
import { $, T, calm, nm, pair, sideways, size, span, tre } from './felles.ts';
import { box, camApply, glide, room, settle } from './kamera.ts';
import { taper } from './strek.ts';
import { draw } from './tre.ts';
import { select } from './valg.ts';
import { closeMenus } from './visning.ts';
import type { EventType, Holder, Id, Layout, Times } from '../kjerne/typer.ts';
import type { Cam, Pt } from './felles.ts';

// ---------- Tidslinje ----------
/** Fra `times`, og: hendelsene (år, slag, tekst, dag i året), første og siste år, og når grenen til hvert barn begynner å gro. */
interface Line extends Times { ev: [number, number, string, number?][]; a: number; b: number; sprout: Record<Id, number> }
export let tm: Line = null as unknown as Line;
let year = 0, playing = 0, last = 0, shown: number | null = null;
export function timeSetup(): boolean {
  tm = times(T()) as Line; const e: Line['ev'] = [], dt = (o: Holder, t: EventType) => { const d = dateOf(o, t); return d && exact(d) && d.d ? ` ${d.d}. ${fmtDate({ y: 1, m: d.m }).split(' ')[0]}` : ''; }, k = (o: Holder, t: EventType) => { const d = dateOf(o, t); return d?.m ? d.m * 32 + (d.d || 0) : 999; };
  for (const p in tre.L.pos) { if (tm.est[p]) e.push([tm.est[p], 0, `${nm(p)} blir født${dt(T().people[p], 'birth')}`, k(T().people[p], 'birth')]); if (T().people[p].died) e.push([T().people[p].died!, 3, `${nm(p)} dør${dt(T().people[p], 'death')}`, k(T().people[p], 'death')]); }
  for (const u in T().unions) { const v = T().unions[u]; if (!v.partners.every(p => tre.L.pos[p])) continue; if (v.together && v.together !== v.married) e.push([v.together, 1, `${pair(u)} blir samboere`]); if (v.married) e.push([v.married, 1, `${pair(u)} gifter seg${dt(v, 'marr')}`, k(v, 'marr')]); if (v.divorced) e.push([v.divorced, 2, `${pair(u)} ${parted(v) === 'Slutt' ? 'går fra hverandre' : 'skilles'}`]); }
  tm.ev = e.sort((a, b) => a[0] - b[0] || (a[3] || 999) - (b[3] || 999) || a[1] - b[1]); if (!e.length) return false;
  tm.a = e[0][0] - 1; tm.b = Math.max(e.at(-1)![0], ...Object.values(tm.un).filter((y): y is number => Number.isFinite(y))) + 1; const s = $<HTMLInputElement>('slide'); s.min = `${tm.a}`; s.max = `${tm.b}`;
  // Grenen til et barn gror i årene før fødselen, og er ferdig idet kortet dukker opp. lead = omtrent 1,4 sekunder i normal fart.
  const lead = pace() * 1.4; tm.sprout = {};
  for (const u in T().unions) {
    const v = T().unions[u], from = since(v), known = Number.isFinite(from), ready = Math.max(-Infinity, ...v.partners.map(p => tm.est[p] || -Infinity)); let first = Infinity;
    for (const k of v.children) { const b = tm.est[k]; if (!b) continue; let s = b - lead; if (v.partners.length > 1 && known) s = Math.min(Math.max(s, from), b - 1); tm.sprout[k] = Math.min(Math.max(s, ready), b - .5); first = Math.min(first, tm.sprout[k]); }
    if (!(known && v.partners.length > 1) && first < Infinity) tm.un[u] = Math.floor(Math.min(tm.un[u] ?? Infinity, first)); // Ukjent år for partnerskapet: foreldrene må være der før grenen gror.
  }
  $('ticks').innerHTML = [...new Set(e.map(x => x[0]))].map(y => `<i style="left:${(y - tm.a) / (tm.b - tm.a) * 100}%"></i>`).join('');
  const mi = tm.missing.filter(p => tre.L.pos[p]); $('miss').hidden = !mi.length; $('miss').textContent = mi.length ? `${mi.length} mangler fødselsår og vises på et anslått tidspunkt: ${mi.slice(0, 4).map(nm).join(', ')}${mi.length > 4 ? ' …' : ''}` : '';
  shown = null; year = Math.min(Math.max(year, tm.a), tm.b); applyYear(); return true;
}
export function timeOpen(): void { if (!Object.values(T().people).some(p => p.born)) return toast('Legg inn minst ett fødselsår for å bruke tidslinjen.'); select(null); settle(); lager.timeOn = true; $('time').hidden = false; $('svg').classList.add('tl'); year = 0; timeSetup(); year = tm.a; applyYear(); tre.cam = camAt(year); camApply(); play(true); }
// Fullskjerm: bare treet, avspillingsknappen og tidslinjen. Sier nettleseren nei til ekte fullskjerm, fyller avspillingen likevel hele vinduet.
export const isFull = (): boolean => document.body.classList.contains('full');
export function refit(): void { if (isFull() || !$('time').hidden) { if (!playing) glide(camAt(year)); else tre.follow = true; } }
export function setFull(on: boolean): void {
  if (on === isFull()) return; document.body.classList.toggle('full', on); closeMenus(); hideToast();
  $('tfull').textContent = on ? '✕' : 'Fullskjerm'; $('tfull').title = $('tfull').ariaLabel = on ? 'Avslutt fullskjerm (Esc)' : 'Vis avspillingen i fullskjerm';
  if (on) document.documentElement.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  $('play').focus({ preventScroll: true }); refit();
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) setFull(false); });
export function timeClose(quiet = false): void { if ($('time').hidden) return; setFull(false); play(false); lager.timeOn = false; $('time').hidden = true; $('svg').classList.remove('tl'); if (!quiet) draw({ fit: true }); }
// Inngiftede vises først når de blir partnere, senest når det første barnet kommer. Plassen deres står tom til da.
const joined = (p: Id, y: number): boolean => p === tre.L.root || (tre.L.ix.par[p] && !!tre.L.pos[T().unions[tre.L.ix.par[p]].partners[0]]) || tre.L.ix.un[p].some(u => (tm.un[u] ?? 0) <= y) || !tre.L.ix.un[p].length;
const pace = (): number => Math.max(2.5, (tm.b - tm.a) / 34); // År per sekund i normal fart.
function grow(): void {
  for (const e of tre.linkEls.values()) for (const k in e.kids) {
    const b = tm.est[k], s = tm.sprout[k], t = !b ? +(year >= tm.b) : calm ? +(year >= b) : Math.max(0, Math.min(1, (year - s) / (b - s))), g = t * t * (3 - 2 * t), c = e.kids[k];
    if (c.grown === g) continue; c.grown = g; c.style.visibility = g ? '' : 'hidden'; if (c.P) c.setAttribute('d', taper(c.P, c.w!, g));
  }
}
function applyYear(): void {
  grow(); const y = Math.floor(year); if (y === shown) return; shown = y; $('yr').textContent = `${y}`; $<HTMLInputElement>('slide').value = `${y}`;
  for (const [p, e] of tre.els) {
    const P = T().people[p], b = tm.est[p], on = (b ? b <= y : y >= tm.b) && joined(p, y), dead = P.died ? P.died <= y : P.dead && y >= tm.b, i = e.firstElementChild!;
    i.setAttribute('class', 'in' + (on ? '' : ' off') + (dead ? ' dead' : ''));
    e.querySelector('.yr')!.textContent = !on ? '' : dead ? span(p) : P.born ? `${y - P.born} år` : '';
  }
  for (const [u, e] of tre.linkEls) { const uy = tm.un[u]; e.cg?.classList.toggle('off', !((uy ?? 0) <= y && T().unions[u].partners.every(p => tm.est[p] <= y))); if (e.cpl) { const v = T().unions[u], ex = v.ex && (!v.divorced || v.divorced <= y); e.cpl.setAttribute('stroke-dasharray', ex ? '4 5' : 'none'); } }
  const now = tm.ev.filter(x => x[0] <= y).slice(-1)[0]; const same = now ? tm.ev.filter(x => x[0] === now[0]) : [];
  $('ev').textContent = same.length ? `${now[0]}: ${same.map(x => x[2]).slice(0, 3).join('. ')}${same.length > 3 ? ` og ${same.length - 3} til` : ''}` : '';
}
function play(on: boolean): void { cancelAnimationFrame(playing); playing = 0; $('play').textContent = on ? '❚❚' : '▶'; $('play').setAttribute('aria-label', on ? 'Pause' : 'Spill av'); if (!on) return; if (year >= tm.b) { year = tm.a; tre.cam = camAt(year); } tre.follow = true; last = performance.now(); playing = requestAnimationFrame(tick); }
// Kameraet i avspillingen: roten står stille midt på (nederst når treet vokser oppover, ellers øverst, og i siden når treet er vannrett), og bildet zoomer bare utover.
// Zoomen er et mykt snitt av det som trengs de neste AHEAD sekundene. Treet blir bare større, så alt som er synlig, får alltid plass.
const AHEAD = 6; 
/** Kamerabanen: roten (X, Y) står i (sx, sy), og `at` er zoomen (som logaritme) for hvert steg. */
let rail: { tm: Line; L: Layout; key: string; step: number; X: number; Y: number; sx: number; sy: number; at: number[] } | null = null;
function appears(p: Id): number {
  const b = tm.est[p]; if (!b) return tm.b; if (p === tre.L.root || !tre.L.ix.un[p].length || (tre.L.ix.par[p] && tre.L.pos[T().unions[tre.L.ix.par[p]].partners[0]])) return Math.min(b, tm.sprout[p] ?? Infinity);
  return Math.max(b, Math.min(...tre.L.ix.un[p].map(u => tm.un[u] ?? tm.b)));
}
function camAt(y: number): Cam {
  const r = room(), v = +$<HTMLSelectElement>('speed').value, key = [r.w, r.h, v].join();
  if (rail?.tm !== tm || rail.L !== tre.L || rail.key !== key) {
    const step = pace() * v / 10, n = Math.ceil((tm.b - tm.a) / step) + 1, root = tre.L.root!, mate = tre.L.ix.un[root].map(u => other(T(), u, root)).find(p => p && tre.cur[p]), c = tre.cur[root], m = mate ? tre.cur[mate] : c;
    const X = (c.x + m.x) / 2, Y = (c.y + m.y) / 2, b = box(tre.cur), pad = 26, side = sideways(), { W, H } = size(), mx = 1.15;
    // Fast plass for roten i retningen treet vokser, valgt slik at hele treet får mest mulig plass til slutt. På tvers står den midt på.
    const high = r.h - 2 * pad, edge = Math.min(high / 2, H / 2 * mx), spot = pad + Math.max(edge, Math.min(high - edge, high * (Y - b.c) / (b.d - b.c)));
    // Et vannrett tre er ofte høyt og smalt. Da står det midt på når alt er med.
    const end = Math.min(mx, (r.h / 2 - pad) / (Math.max(b.d - Y, Y - b.c) + 6), (r.w - 2 * pad) / (b.b - b.a)), sx = side ? Math.max(pad + W / 2 * mx, Math.min(r.w - pad - W / 2 * mx, r.w / 2 + (X - (b.a + b.b) / 2) * end)) : r.w / 2, sy = side ? r.h / 2 : spot;
    const mid = (len: number, size: number, d: number) => (len / 2 - pad) / (Math.abs(d) + size / 2 + 6), grows = (len: number, size: number, s: number, d: number) => Math.min((s - pad) / Math.max(1, size / 2 - d), (len - pad - s) / Math.max(1, size / 2 + d));
    const fits = (p: Id) => { const dx = tre.cur[p].x - X, dy = tre.cur[p].y - Y; return side ? Math.min(mx, mid(r.h, H, dy), grows(r.w, W, sx, dx)) : Math.min(mx, mid(r.w, W, dx), grows(r.h, H, sy, dy)); };
    const P = Object.keys(tre.L.pos).map((p): Pt => [appears(p), Math.log(fits(p))]).sort((a, b) => a[0] - b[0]), need: number[] = []; let i = 0, k = Math.log(mx);
    for (let j = 0; j < n; j++) { for (; i < P.length && (P[i][0] <= tm.a + j * step || j === n - 1); i++) k = Math.min(k, P[i][1]); need.push(k); }
    const N = AHEAD * 10, w = Array.from({ length: N + 1 }, (_, j) => 1 - Math.cos((j + .5) / (N + 1) * 2 * Math.PI)), sum = w.reduce((a, b) => a + b);
    rail = { tm, L: tre.L, key, step, X, Y, sx, sy, at: need.map((_, j) => w.reduce((s, f, q) => s + f * need[Math.min(n - 1, j + q)], 0) / sum) };
  }
  const t = Math.max(0, Math.min(rail.at.length - 1, (y - tm.a) / rail.step)), i = Math.floor(t), a = rail.at[i], k = Math.exp(a + (rail.at[Math.min(i + 1, rail.at.length - 1)] - a) * (t - i));
  return { k, x: rail.sx - rail.X * k, y: rail.sy - rail.Y * k };
}
function tick(t: number): void {
  const dt = Math.min(.1, Math.max(0, (t - last) / 1000)); last = t; year = Math.min(tm.b, year + dt * pace() * +$<HTMLSelectElement>('speed').value); applyYear();
  if (tre.follow) { const c = camAt(year), s = calm ? 1 : 1 - Math.exp(-dt * 3); tre.cam = { x: tre.cam.x + (c.x - tre.cam.x) * s, y: tre.cam.y + (c.y - tre.cam.y) * s, k: tre.cam.k + (c.k - tre.cam.k) * s }; camApply(); }
  if (year >= tm.b) { play(false); return; } playing = requestAnimationFrame(tick);
}
const pen = (): void => $('svg').style.setProperty('--tv', `${1 / +$<HTMLSelectElement>('speed').value}`); $('speed').addEventListener('change', pen); pen();
$('play').onclick = () => play(!playing); $('tfull').onclick = () => setFull(!isFull()); $('tclose').onclick = () => timeClose();
$('slide').addEventListener('input', e => { play(false); year = +(e.target as HTMLInputElement).value; applyYear(); });
