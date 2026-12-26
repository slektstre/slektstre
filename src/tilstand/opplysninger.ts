// Hendelser, notater, kilder og steder på personer og par.
import { drop, ensure, find, stillTogether } from '../kjerne/hendelser.ts';
import { placeBits, placeOf } from '../kjerne/steder.ts';
import type { Ev, EventType, GDate, Id, Img, Own, Person, Place, Source, Union } from '../kjerne/typer.ts';
import { change } from './endringer.ts';
import { canon, fresh } from './felt.ts';
import { lager } from './lager.ts';

/** En person eller et par. */
export interface Owner { p?: Id; u?: Id }
export const ownerOf = (d: Owner): Person | Union | undefined => d.u ? lager.T?.unions[d.u] : d.p ? lager.T?.people[d.p] : undefined;

/** Et punkt valgt i kartet for stedet `text`, eller fjernet. `all`: gjelder alle med gårdsnavnet, eller alle steder som er skrevet slik. Ellers bare den ene hendelsen eller notatet. */
export interface Picked { text: string; lat: number; lon: number; name?: string; u?: boolean; remove?: boolean; all?: boolean }
const toPlace = (r: Picked): Place => ({ lat: r.lat, lon: r.lon, ...(r.name ? { name: r.name } : {}), ...(r.u ? { u: true } : {}) });
type Spotted = { at?: Own };
const setSpot = (r: Picked, o?: Spotted): void => {
  const T = lager.T!; if (o?.at) delete o.at[r.text]; // Et felles punkt skal også gjelde her.
  if (!r.all) { if (o && !r.remove) (o.at ??= {})[r.text] = toPlace(r); return; }
  if (r.remove) delete T.places?.[r.text]; else (T.places ??= {})[r.text] = toPlace(r);
};
// Punkter som er valgt i en dialog, lagres bare når stedet fortsatt står i teksten.
const setSpots = (o: Spotted, pend: Picked[], places: string[], notes: string[]): void => pend.forEach(r => { if (places.some(s => s.replace(/\s+/g, ' ') === r.text) || notes.some(s => placeBits(s, { [r.text]: r }).some(b => b[1]))) setSpot(r, o); });
/** Rettes stedet til noe som inneholder det gamle, som «Lindås» til «Lindås skole», følger det egne punktet med. */
export const moveSpot = (e: Spotted, old: string | undefined, now: string): void => { if (old && now && old !== now && e.at?.[old] && (now.includes(old) || old.includes(now))) { e.at[now] = e.at[old]; delete e.at[old]; } };

/** v er undefined når typen ikke har noen beskrivelse. */
export interface EventText { t: EventType; v?: string; date: GDate | null; place: string; note: string; src: Source[]; img?: Img[] }
/** i: plassen i `ev`, eller null for en ny. Kaster en melding når noe mangler. */
export function saveEvent(d: Owner, i: number | null, { t, v, date, place, note, src, img }: EventText, pend: Picked[]): void {
  if ((t === 'occu' || t === 'event') && !v) throw t === 'occu' ? 'Skriv yrket.' : 'Skriv hva som skjedde.';
  if (['bapt', 'buri', 'resi', 'anul'].includes(t) && !date && !place && !note && !img?.length) throw 'Fyll inn dato, sted eller merknad.';
  if (ownerOf(d)) change(() => {
    const o = ownerOf(d)!; let x: Ev;
    if (i === null) (o.ev ??= []).push(x = { t }); else x = o.ev![i];
    moveSpot(x, x.place, place); setSpots(x, pend, [place], [note, v || '']);
    if (v !== undefined) fresh(x, 'v', v); fresh(x, 'place', place); fresh(x, 'note', note); fresh(x, 'src', src); if (img) fresh(x, 'img', img);
    fresh(x, 'date', date); if (t === 'anul') Object.assign(o, { divorced: date?.y ?? null, ex: true });
  });
}
export function removeEvent(d: Owner, i: number): void { change(() => { const o = ownerOf(d)!, [x] = o.ev!.splice(i, 1); if (x.t === 'div' || x.t === 'anul') stillTogether(o as Union); }); }
/** Notatet, kildene og bildene til personen eller paret, eller til hendelsen `t`. Uten `img` står bildene urørt. */
export function saveNote(d: Owner, note: string, src: Source[], pend: Picked[], t?: EventType, img?: Img[]): void {
  const was = ownerOf(d); if (!was || t && !note && !src.length && !img?.length && !find(was, t)) return;
  change(() => { const o = ownerOf(d)!, x = t ? ensure(o, t) : o; setSpots(x, pend, [], [note]); fresh(x, 'note', note); fresh(x, 'src', src); if (img) fresh(x, 'img', img); if (t) drop(o, t); });
}
/** Setter stedet og punktet for en hendelse. */
export function savePlace(d: Owner, t: EventType, r: Picked): void { if (ownerOf(d)) change(() => { const o = ownerOf(d)!, e = r.remove ? find(o, t) : ensure(o, t); if (e && !r.remove) e.place = r.text; setSpot(r, e); }); }
/** Knytter et gårdsnavn i navnet til et punkt. Samme navn kan være ulike gårder, så punktet hører til personene. */
export function saveFarm(who: Id[], r: Picked): void {
  change(() => {
    const T = lager.T!; if (r.remove) { for (const q of who) if (T.people[q].loc) delete T.people[q].loc[r.text]; return; }
    const v = toPlace(r), base = (r.name || r.text) + (r.u ? ' (trolig)' : ''); let k = base; for (let i = 2; T.places?.[k] && canon(T.places[k]) !== canon(v); i++) k = `${base} (${i})`;
    (T.places ??= {})[k] = v; for (const q of who) (T.people[q].loc ??= {})[r.text] = k;
  });
}
/** Punktet for et sted, med det som er valgt i dialogen, men ikke lagret ennå. */
export const spotAt = (s: string, pend: Picked[], own?: Own): Place | null => { const r = pend.findLast(r => r.text === s); return r ? r.remove ? null : r : placeOf(lager.T!, s, own); };
