// Veien gjennom livet på kartet: stedene til en person i den rekkefølgen personen var der.
import { eventOf, YEAR } from './hendelser.ts';
import { placeOf, whereOf } from './steder.ts';
import type { Ev, EventType, Holder, Id, Stop, Tree, Why } from './typer.ts';

/** Rekkefølgen i et liv. EARLY og LATE har en fast plass i det, og kan være med uten årstall. */
const LIFE: EventType[] = ['birth', 'bapt', 'conf', 'occu', 'resi', 'farm', 'single', 'cohab', 'marr', 'div', 'anul', 'event', 'death', 'buri'];
const EARLY: EventType[] = ['birth', 'bapt', 'conf'], LATE: EventType[] = ['cohab', 'marr', 'div', 'anul', 'death', 'buri'];
const rank = (e: Ev) => LIFE.indexOf(e.t);
// Innenfor samme år kommer fødselen først, og død og begravelse sist, også når bare noen av dem har dag og måned.
const key = (e: Ev) => [e.date!.y!, e.t === 'birth' ? 0 : e.t === 'death' ? 2 : e.t === 'buri' ? 3 : 1, e.date!.m ?? (e.t === 'bapt' ? 0 : 6), e.date!.d ?? 0, rank(e)];
const before = (a: Ev, b: Ev) => { const x = key(a), y = key(b), i = x.findIndex((v, i) => v !== y[i]); return i < 0 ? 0 : x[i] - y[i]; };

/** Hendelsene i livet i rekkefølge, også dem uten sted, for årstallene deres hjelper dem som mangler. Yrke, bosted og annet uten årstall kan ha vært når som helst, og er ikke med. */
export function lifeOf(T: Tree, p: Id): Ev[] {
  const list = (o: Holder, own: EventType[]) => [...(o.ev || []).filter(e => !own.includes(e.t)), ...own.map(t => eventOf(o, t)).filter(e => !!e)];
  const all = [...list(T.people[p], ['birth', 'death']), ...Object.values(T.unions).filter(v => v.partners.includes(p)).sort((a, b) => a.o - b.o).flatMap(v => list(v, Object.keys(YEAR).filter(t => t !== 'birth' && t !== 'death') as EventType[]))];
  const out = all.filter(e => e.date?.y).sort(before);
  // Dåp og konfirmasjon uten år følger rett etter det som kommer før dem i livet. Vielse, skilsmisse og død står foran neste av dem.
  for (const e of all.filter(e => !e.date?.y && (EARLY.includes(e.t) || LATE.includes(e.t))).sort((a, b) => rank(a) - rank(b))) {
    const r = rank(e), i = EARLY.includes(e.t) ? out.findLastIndex(x => EARLY.includes(x.t) && rank(x) <= r) + 1 : out.findIndex(x => LATE.includes(x.t) && rank(x) > r);
    out.splice(i < 0 ? out.length : i, 0, e);
  }
  return out;
}
/** Stoppene på kartet. Flere hendelser på rad på samme sted er ett stopp. Gårdsnavn og steder nevnt i notater har ingen tid, og er ikke med. */
export function journey(T: Tree, p: Id, ok: (t: EventType) => boolean = () => true): Stop[] {
  const out: Stop[] = [];
  for (const e of lifeOf(T, p)) {
    const m = ok(e.t) && placeOf(T, whereOf(T, e), e.at), last = out.at(-1); if (!m) continue;
    const why: Why = { t: e.t, ...(e.date?.y ? { y: e.date.y } : {}), ...(e.v ? { v: e.v } : {}) };
    if (last && last.lat === m.lat && last.lon === m.lon) last.why.push(why); else out.push({ lat: m.lat, lon: m.lon, why: [why] });
  }
  return out;
}
