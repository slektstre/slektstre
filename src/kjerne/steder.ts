// Steder på kartet.
import { line, put } from './felles.ts';
import type { Ev, Holder, Id, Own, Place, Raw, Spot, Tree, Why } from './typer.ts';

// places: {stedet slik det er skrevet: {lat, lon, name: stedet i dag, u: usikkert}}. Et sted som ikke er funnet, står ikke der.
export function cleanPlaces(raw: Raw): Record<string, Place> {
  const o: Record<string, Place> = {}; for (const [k, v] of Object.entries<Raw>(raw && typeof raw === 'object' ? raw : {}).slice(0, 5000)) { const s = line(k, 200), n = (x: unknown) => typeof x === 'number' && Number.isFinite(x); if (!s || !n(v?.lat) || !n(v.lon) || Math.abs(v.lat) > 90 || Math.abs(v.lon) > 180) continue; o[s] = { lat: +v.lat.toFixed(6), lon: +v.lon.toFixed(6) }; put(o[s], 'name', line(v.name, 200)); if (v.u) o[s].u = true; } return o;
}
/** Punktet for et sted. `own` er de egne punktene til hendelsen eller notatet stedet står i, for samme navn kan være et tettsted for noen og et bestemt hus for andre. */
export const placeOf = (T: Tree, s: string | undefined, own?: Own): Place | null => { s = line(s, 200); if (s && own && Object.hasOwn(own, s)) return own[s]; return s && T.places && Object.hasOwn(T.places, s) ? T.places[s] : null; };
/** Skrivemåten til stedet der hendelsen skjedde. Har ikke stedfeltet noe punkt, gjelder det ene punktet som er valgt for hendelsen i kartet, for eksempel en adresse i notatet. Er det flere, vet vi ikke hvilket. */
export function whereOf(T: Tree, e: Ev): string | undefined { const l = Object.keys(e.at || {}); return !placeOf(T, e.place, e.at) && l.length === 1 ? l[0] : e.place; }
// Deler en tekst i biter [tekst, sted eller null]. words er {ord i teksten: sted}. Bare hele ord regnes, og de lengste går foran.
export function placeBits<V>(s: string | undefined, words: Record<string, V | null>): [string, V | null][] {
  const l = Object.keys(words).filter(w => words[w]).sort((a, b) => b.length - a.length); if (!s || !l.length) return [[s || '', null]];
  const re = new RegExp(`(?<![\\p{L}\\p{N}])(${l.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\p{L}\\p{N}])`, 'gu'); return s.split(re).map((x, i): [string, V | null] => [x, i % 2 ? words[x] : null]).filter(([x]) => x);
}
/** Notatet eller teksten med stedene som er kjent. */
export const textBits = (T: Tree, s: string, own?: Own): [string, Place | null][] => placeBits(s, own ? { ...T.places, ...own } : T.places || {});
/** Beholder bare punktene for steder som fortsatt står der. */
export function cleanOwn(raw: Raw, place: string | undefined, ...texts: (string | undefined)[]): Own {
  const l = cleanPlaces(raw); return Object.fromEntries(Object.entries(l).filter(([k]) => k === place || texts.some(s => placeBits(s, { [k]: true }).some(b => b[1]))));
}
/** Rettes stedet til noe som inneholder det gamle, som «Lindås» til «Lindås skole», følger det egne punktet med. */
export const moveSpot = (e: { at?: Own }, old: string | undefined, now: string): void => { if (old && now && old !== now && e.at?.[old] && (now.includes(old) || old.includes(now))) { e.at[now] = e.at[old]; delete e.at[old]; } };
export const nameBits = (T: Tree, p: Id): [string, Place | null][] => { const P = T.people[p]; return placeBits(P.name, Object.fromEntries(Object.entries(P.loc || {}).map(([w, k]) => [w, placeOf(T, k)]))); };

// Alle steder med kjent plassering, ett per punkt: {lat, lon, name, u, as: [skrivemåter], who: {person: [{t: hendelse, 'gard' eller 'notat', y, v}]}}.
// Det som hører til et par, gjelder begge partnerne.
export function spots(T: Tree): Spot[] {
  const at: Record<string, Spot> = {}, all = T.places || {};
  const add = (k: string | undefined, ps: Id[], why: Why, own?: Own) => { const m = placeOf(T, k, own); if (!m) return; const id = `${m.lat},${m.lon}`, s = at[id] ??= { lat: m.lat, lon: m.lon, name: m.name || '', u: true, as: [], who: {} }; k = line(k, 200); if (!s.as.includes(k)) s.as.push(k); if (!m.u) s.u = false; if (!s.name && m.name) s.name = m.name; for (const p of ps) { const l = s.who[p] ??= []; if (!l.some(w => w.t === why.t && w.y === why.y && w.v === why.v)) l.push(why); } };
  const keys = (o: object) => Object.fromEntries(Object.keys(o).map(k => [k, k])), byKey = keys(all), text = (s: string | undefined, ps: Id[], own?: Own, not?: string) => { if (s) for (const [, k] of placeBits(s, own ? { ...byKey, ...keys(own) } : byKey)) if (k && k !== not) add(k, ps, { t: 'notat' }, own); };
  const walk = (o: Holder, ps: Id[]) => { for (const e of o.ev || []) { const k = whereOf(T, e), not = k === e.place ? undefined : k; add(k, ps, { t: e.t, ...(e.date?.y ? { y: e.date.y } : {}), ...(e.v ? { v: e.v } : {}) }, e.at); text(e.v, ps, e.at, not); text(e.note, ps, e.at, not); } text(o.note, ps, o.at); };
  for (const [p, P] of Object.entries(T.people)) { walk(P, [p]); for (const k of Object.values(P.loc || {})) add(k, [p], { t: 'gard' }); }
  for (const v of Object.values(T.unions)) walk(v, v.partners); return Object.values(at);
}
