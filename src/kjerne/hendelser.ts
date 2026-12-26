// Hendelser. Årstallene (born, died, married …) brukes av alt som tegner. Hendelsene har resten. sync holder dem like.
import { cleanDate } from './datoer.ts';
import { arr, line, put, text } from './felles.ts';
import { cleanOwn } from './steder.ts';
import type { Ev, EventType, GDate, Holder, Img, Person, Raw, Source, Union, YearKey } from './typer.ts';

export const YEAR: Record<string, YearKey> = { birth: 'born', death: 'died', marr: 'married', cohab: 'together', div: 'divorced', anul: 'divorced' };
export const PEV: EventType[] = ['birth', 'bapt', 'conf', 'occu', 'resi', 'farm', 'single', 'marr', 'event', 'death', 'buri'], UEV: EventType[] = ['cohab', 'marr', 'div', 'anul', 'event'], ONCE: EventType[] = ['birth', 'death', 'cohab', 'div', 'anul'];

export const cleanSrc = (l: Raw): Source[] => arr(l).slice(0, 50).map(s => { const o: Source = { title: line(s?.title, 300) || 'Uten tittel' }; put(o, 'page', line(s?.page, 200)); put(o, 'text', text(s?.text, 4000)); return o; });
export const IMG = /^[0-9a-f]{32}\.(jpg|png|webp|gif|avif)$/;
export const cleanImg = (l: Raw): Img[] => { const seen = new Set<string>(); return arr(l).slice(0, 100).filter(b => typeof b?.id === 'string' && IMG.test(b.id) && !seen.has(b.id) && seen.add(b.id)).map(b => { const o: Img = { id: b.id }; put(o, 'name', line(b.name, 200)); return o; }); };
export const cleanRest = (l: Raw): string[] => arr(l).slice(0, 500).filter(s => typeof s === 'string' && /^\d+ \S/.test(s)).map(s => s.replace(/[\r\n]+/g, ' ').slice(0, 1000));
const own = (o: Ev | Holder, at: Raw, place: string | undefined, ...texts: (string | undefined)[]): void => { if (!at) return; const l = cleanOwn(at, place, ...texts); if (Object.keys(l).length) o.at = l; };
export function cleanEv(l: Raw, kinds: EventType[]): Ev[] {
  const seen: Record<string, boolean> = {}, out: Ev[] = [];
  for (const e of arr(l).slice(0, 200)) {
    if (!e || !kinds.includes(e.t)) continue; if ((ONCE.includes(e.t) || e.t === 'marr' && kinds === UEV) && seen[e.t]) continue; seen[e.t] = true;
    const o: Ev = { t: e.t }; put(o, 'date', cleanDate(e.date)); put(o, 'place', line(e.place, 200)); put(o, 'v', line(e.v, 300)); put(o, 'note', text(e.note, 4000)); put(o, 'src', cleanSrc(e.src)); put(o, 'img', cleanImg(e.img)); own(o, e.at, o.place, o.v, o.note); put(o, 'rest', cleanRest(e.rest)); if ((o.t !== 'event' && o.t !== 'occu') || Object.keys(o).length > 1) out.push(o);
  }
  return out.sort((a, b) => kinds.indexOf(a.t) - kinds.indexOf(b.t));
}
export function extras(o: Holder, raw: Raw, kinds: EventType[]): Holder {
  put(o, 'ev', cleanEv(raw.ev, kinds)); put(o, 'src', cleanSrc(raw.src)); put(o, 'img', cleanImg(raw.img)); put(o, 'note', text(raw.note, 10000)); own(o, raw.at, undefined, o.note); put(o, 'ged', line(raw.ged, 40)); put(o, 'rest', cleanRest(raw.rest)); return sync(o, kinds);
}
export function sync(o: Holder, kinds: EventType[]): Holder {
  const done: Record<string, boolean> = {};
  for (const e of o.ev || []) { const f = kinds === PEV && e.t === 'marr' ? null : YEAR[e.t]; if (f && e.date && !done[f]) { o[f] = e.date.y ?? null; done[f] = true; } if (e.t === 'div' || e.t === 'anul') o.ex = true; }
  const has = (t: EventType) => o.ev?.some(e => e.t === t);
  if (kinds === PEV) { if (o.died) delete o.dead; else if (has('death')) o.dead = true; } else if (o.married) delete o.wed; else if (has('marr')) o.wed = true;
  // En hendelse som bare gjentar årstallet, trengs ikke.
  if (o.ev) { o.ev = o.ev.filter(e => !(YEAR[e.t] && e.t !== 'anul' && !(kinds === PEV && e.t === 'marr') && Object.keys(e).every(k => k === 't' || k === 'date' && Object.keys(e.date!).join() === 'y'))); if (!o.ev.length) delete o.ev; }
  return o;
}
// Hendelsen slik den skal vises, også når bare årstallet finnes.
export const find = (o: Holder, t: EventType): Ev | undefined => o.ev?.find(e => e.t === t);
export function eventOf(o: Holder, t: EventType): Ev | null { const e = find(o, t), y = o[YEAR[t]]; if (e) return e.date || !y || t === 'anul' ? e : { ...e, date: { y } }; if (t === 'anul' || !y) return t === 'death' && o.dead || t === 'marr' && o.wed || t === 'div' && o.ex && !find(o, 'anul') ? { t } : null; return t === 'div' && find(o, 'anul') ? null : { t, date: { y } }; }
// Hendelsen klar til å endres. Årstallet følger med inn.
export function ensure(o: Holder, t: EventType): Ev { let e = find(o, t); if (!e) (o.ev ??= []).push(e = { t }); if (!e.date && o[YEAR[t]] && t !== 'anul') e.date = { y: o[YEAR[t]]! }; return e; }
// Fjerner hendelsen når det ikke står noe i den lenger.
export const drop = (o: Holder, t: EventType): void => { const e = find(o, t); if (e && Object.keys(e).length < 2) o.ev = o.ev!.filter(x => x !== e); };
// Setter en dato på born, died, married, together eller divorced. Sted, notat og kilder på hendelsen beholdes.
export function setDate(o: Holder, f: YearKey, date: GDate | number | null | undefined): Holder {
  const ts = (Object.keys(YEAR) as EventType[]).filter(t => YEAR[t] === f), e = o.ev?.find(e => ts.includes(e.t)), v = cleanDate(typeof date === 'number' ? { y: date } : date);
  if (!v) { if (e) { delete e.date; if (Object.keys(e).length < 2) o.ev = o.ev!.filter(x => x !== e); } } else if (e) e.date = v; else if (Object.keys(v).join() !== 'y') (o.ev ??= []).push({ t: ts[0], date: v });
  o[f] = v?.y ?? null; if (f === 'divorced' && v) o.ex = true; return o;
}
export const stillTogether = (o: Union): void => { o.ex = false; o.divorced = null; if (o.ev) o.ev = o.ev.filter(e => e.t !== 'div' && e.t !== 'anul'); }; // Ikke skilt likevel.
export const isDead = (P: Person): boolean => !!(P.died || P.dead);
export const BOND: (keyof Union)[] = ['together', 'married', 'divorced', 'ex', 'wed', 'ev', 'src', 'img', 'at', 'note', 'ged', 'rest'];
// Det som gjelder selve partnerskapet: hentes ut ved flytting, og fjernes når koblingen brytes.
export const takeBond = (v: Union): Partial<Union> => { const o: Raw = {}; for (const k of BOND) if (k in v) { o[k] = v[k]; delete v[k]; } Object.assign(v, { together: null, married: null, divorced: null, ex: false }); return o; };
