// Varsler om årstall som ikke kan stemme.
import { reach, type DateSpan } from '../kjerne/datoer.ts';
import { eventOf } from '../kjerne/hendelser.ts';
import { index } from '../kjerne/modell.ts';
import type { EventType, Holder, Id, Tree } from '../kjerne/typer.ts';
import { nm } from './tekst.ts';

export function warnings(T: Tree, p: Id): string[] {
  const P = T.people[p], ix = index(T), w: string[] = [], at = (o: Holder, t: EventType) => reach(eventOf(o, t)?.date), b = at(P, 'birth'), d = at(P, 'death'), before = (x: DateSpan, y: DateSpan) => !!x && !!y && x[1] < y[0];
  if (before(d, b)) w.push(P.died! < P.born! ? 'Dødsåret er før fødselsåret.' : 'Dødsdatoen er før fødselsdatoen.');
  for (const e of P.ev || []) { if (e.t === 'bapt' && before(reach(e.date), b)) w.push('Dåpen er før fødselen.'); if (e.t === 'conf' && before(reach(e.date), b)) w.push('Konfirmasjonen er før fødselen.'); if (e.t === 'buri' && before(reach(e.date), d || b)) w.push(`Begravelsen er før ${d ? 'dødsfallet' : 'fødselen'}.`); }
  for (const u of ix.un[p]) { const m = at(T.unions[u], 'marr'); if (b && m && m[1] - b[0] < 12 * 372) w.push('Gift før fylte tolv år.'); }
  if (b && ix.par[p]) for (const a of T.unions[ix.par[p]].partners) { const q = at(T.people[a], 'birth'); if (q && (b[1] - q[0]) / 372 < 12) w.push(`${nm(T, a)} er født ${T.people[a].born}, for sent til å være forelder.`); }
  return w;
}
