import { ADD, adds } from '../flate/tekst.ts';
import { kinship, ties } from '../kjerne/slektskap.ts';
import { openDialog } from '../tilstand/dialog.ts';
import { tieAll, tieOne } from '../tilstand/koblinger.ts';
import { lager } from '../tilstand/lager.ts';
import { hideToast, toast } from '../tilstand/melding.ts';
import { $, T, esc, pair, tre } from './felles.ts';
import { camApply, glide, keepIn, room, settle } from './kamera.ts';
import { draw } from './tre.ts';
import { coupleOnLine, onLine, relatives, reveal } from './utsnitt.ts';
import { can } from './visning.ts';
import type { Id } from '../kjerne/typer.ts';
import type { Add } from '../tilstand/handlinger.ts';
import type { Duo } from '../tilstand/lager.ts';
import type { Pt } from './felles.ts';

/** Står personen i en av endene av veien? */
export const atEnd = (d: Duo, p: Id): boolean => 'ends' in d ? d.ends.has(p) : p === d.a || p === d.b;
/** Åpner grener på veien som er lukket eller utenfor utsnittet. */
function openWay(d: Duo): void {
  for (const l of d.lines) { const i = l.lastIndexOf('|'); lager.hid.down.delete(l.slice(0, i)); lager.hid.up.delete(l.slice(i + 1)); }
  if (lager.scope) d.people.forEach(x => lager.scope!.extra.add(x));
}

// {a, b, ...}, svaret fra Core.kinship. Da er ingen valgt (sel = null).
export function compare(p: Id): void {
  const old = lager.duo && 'a' in lager.duo ? lager.duo : null, a = old ? old.a : lager.duo ? null : lager.sel; if (old && (p === old.a || p === old.b)) return select(p === old.a ? old.b : old.a);
  if (!a || a === p) { select(p); return toast('Hold Shift og klikk på en person til for å se slektskapet.'); }
  const duo = kinship(T(), a, p); lager.duo = duo; lager.sel = null;
  // Grener på veien som er lukket eller utenfor utsnittet, åpnes.
  openWay(duo); hideToast(); inspect(); draw({ fit: duo.people });
}
/** Merker det valgte med farge: rett linje fra personen (eller fra den utsnittet er rundt), eller slektskapet og koblingene. */
export function duoMark(): void {
  const who = lager.duo ? null : lager.sel || lager.scope?.p, d = tre.line = who && T().people[who] ? relatives(who) : null;
  for (const [p, e] of tre.els) { e.classList.toggle('sc0', p === d?.p); e.classList.toggle('sc1', !!d && p !== d.p && onLine(d, p)); }
  const duo = lager.duo, ties = duo && 'ties' in duo ? duo : null; $('svg').classList.toggle('duo', !!duo);
  for (const [p, e] of tre.els) { e.classList.toggle('on', !!duo?.people.has(p)); e.classList.toggle('end', !!duo && atEnd(duo, p)); }
  $('ties').innerHTML = (ties?.ties || []).map((t, i) => 'ends' in ties! || i === ties!.at ? `<button data-tie="${i}" title="${esc(pair(t.u))}">${i + 1}</button>` : '').join(''); tiesPlace();
  for (const [u, e] of tre.linkEls) { const cpl = !!duo?.couples.has(u); e.cg?.classList.toggle('on', cpl); e.cg?.classList.toggle('lit', cpl || !!d && coupleOnLine(d, u));
    for (const k in e.kids) { const c = e.kids[k], on = !!duo?.lines.has(u + '|' + k), lit = on || !!d && onLine(d, k); c.classList.toggle('on', on); c.classList.toggle('lit', lit); if (lit && c.nextElementSibling?.classList.contains('kid')) c.parentNode!.insertBefore(c, c.parentNode!.querySelector(':scope > :not(.kid)')); } }
}
// ---------- Koblinger: par som var i slekt, eller der familiene var knyttet sammen fra før ----------
// duo med ties er listen fra Core.ties. Da er enten alle uthevet (ends = partnerne), eller bare den ene i at.
export function showTies(): void {
  const list = ties(T()); if (!list.length) return toast('Fant ingen par som var i slekt, eller der familiene var knyttet sammen fra før.');
  if (lager.sel) select(null, true); lager.hid = { up: new Set(), down: new Set() }; lager.scope = lager.start = null; const duo = tieAll(T(), list); lager.duo = duo; hideToast(); inspect(); draw({ fit: duo.people });
}
export function showTie(i: number): void {
  if (!lager.duo || !('ties' in lager.duo)) return; const duo = tieOne(lager.duo.ties, i); lager.duo = duo; openWay(duo);
  if (!tre.L.pos[duo.a]) { reveal(duo.a); draw(); } inspect(); $('insp').scrollTop = 0; draw({ fit: duo.people });
}
export function tiesPlace(): void { // Merkene har fast størrelse. De som ville dekket hverandre når treet er lite, stables oppover.
  const put: Pt[] = [], list = lager.duo && 'ties' in lager.duo ? lager.duo.ties : []; for (const b of $('ties').children as HTMLCollectionOf<HTMLElement>) {
    const g = tre.linkEls.get(list[+b.dataset.tie!]?.u)?.at; b.hidden = !g; if (!g) continue;
    const x = g.x * tre.cam.k + tre.cam.x; let y = g.y * tre.cam.k + tre.cam.y, q: Pt | undefined; while (q = put.find(q => Math.abs(q[0] - x) < 30 && Math.abs(q[1] - y) < 26)) y = q[1] - 26.5;
    put.push([x, y]); b.style.left = x + 'px'; b.style.top = y + 'px';
  }
}
document.addEventListener('click', e => { const b = (e.target as Element).closest<HTMLElement>('[data-tie]'); if (b) showTie(+b.dataset.tie!); });
// ---------- Valgt person ----------
export function select(p: Id | null, quiet = false): void {
  if (p && lager.scope && tre.L && lager.view === 'tree' && T().people[p] && !tre.L.pos[p]) { lager.scope.extra.add(p); lager.sel = p; draw(); }
  lager.duo = null; lager.sel = p; for (const [i, e] of tre.els) e.classList.toggle('sel', i === p);
  if (!quiet || !p) inspect();
  if (p && tre.cur[p] && lager.view === 'tree') { settle(); glide(keepIn(tre.cam, tre.cur[p])); } else camApply();
}
const addBtns = (p: Id): string => adds(T(), p).map(k => `<button data-add="${k}" data-p="${esc(p)}">${ADD[k]}</button>`).join('');
// Sidepanelet er i src/flate/Sidepanel.tsx og følger lageret av seg selv. Her merkes veien i treet, og knappene ved kortet byttes.
export function inspect(): void { if (lager.sel) lager.duo = null; duoMark(); $('acts').innerHTML = lager.sel ? addBtns(lager.sel) : ''; }
// Knappene ved kortet.
$('acts').addEventListener('click', e => { const d = (e.target as HTMLElement).dataset; if (d.add && can()) openDialog({ k: 'leggtil', kind: d.add as Add, p: d.p! }); });
export function goTo(p: Id): void { if (!T().people[p]) return; lager.sel = p; reveal(p); draw({ pivot: p }); inspect(); settle(); glide({ ...keepIn({ ...tre.cam, k: Math.max(tre.cam.k, .7), x: room().w / 2 - tre.cur[p].x * Math.max(tre.cam.k, .7), y: room().h / 2 - tre.cur[p].y * Math.max(tre.cam.k, .7) }, tre.cur[p]) }); }
