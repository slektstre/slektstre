// Redigering av et tre med en liste av endringer, slik en AI gjør det gjennom `server/mcp.ts`.
// Alt eller ingenting: kaster en melding når noe ikke går, og treet man ga inn, røres aldri.
import { dateIn, reach } from './datoer.ts';
import { uid } from './felles.ts';
import { drop, ensure, PEV, setDate, stillTogether, takeBond, UEV, YEAR } from './hendelser.ts';
import { clean, index, nextO } from './modell.ts';
import { moveSpot } from './steder.ts';
import type { Ev, EventType, Holder, Id, Person, Source, Tree, Union } from './typer.ts';

type Text = string | null;
/** Felt som mangler, endres ikke. null tømmer feltet. `sources` erstatter kildene, og `add_sources` legger til. */
interface Notes { note?: Text; sources?: Source[]; add_sources?: Source[] }
interface PersonFields extends Notes { sex?: Person['sex'] | null; born?: Text; born_place?: Text; died?: Text; died_place?: Text; dead?: boolean; also_known_as?: string[] }
interface FamilyFields extends Notes { together?: Text; married?: Text; married_place?: Text; divorced?: Text; ended?: boolean }
/** En endring. `ref` er et midlertidig navn på noe nytt, som senere endringer i samme liste kan bruke som id. */
export type Edit =
  | { op: 'add_person'; ref?: string; name: string; parents?: Id[] } & PersonFields
  | { op: 'update_person'; person: Id; name?: string } & PersonFields
  | { op: 'remove_person'; person: Id }
  | { op: 'set_parents'; person: Id; parents: Id[] }
  | { op: 'add_family'; ref?: string; partners: Id[]; children?: Id[] } & FamilyFields
  | { op: 'update_family'; family: Id; add_partner?: Id } & FamilyFields
  | { op: 'split_family'; family: Id; keep_children_with: Id }
  | { op: 'set_event'; person?: Id; family?: Id; type: EventType; nr?: number; date?: Text; place?: Text; value?: Text } & Notes
  | { op: 'remove_event'; person?: Id; family?: Id; nr: number }
  | { op: 'set_place'; place: string; lat: number; lon: number; name?: string; uncertain?: boolean }
  | { op: 'rename_tree'; name: string };

export interface Edited { T: Tree; refs: Record<string, Id>; /** Personene som er lagt til eller endret, uten dem som er slettet. */ touched: Id[] }

/** Hendelsene det kan være flere av. De andre finnes høyst én gang, og endres når de finnes fra før. */
const many = (t: EventType, person: boolean): boolean => ['occu', 'resi', 'farm', 'event'].includes(t) || t === 'marr' && person;
const key = (l: Id[]): string => [...l].sort().join('|');

/** Er noen sin egen forfader? Gir en av dem, ellers null. */
export function loop(T: Tree): Id | null {
  const { par } = index(T), done = new Set<Id>(), now = new Set<Id>();
  for (const from of Object.keys(T.people)) {
    const st: [Id, boolean][] = [[from, false]];
    while (st.length) {
      const [p, back] = st.pop()!; if (back) { now.delete(p); done.add(p); continue; }
      if (now.has(p)) return p; if (done.has(p)) continue;
      now.add(p); st.push([p, true]); if (par[p]) for (const q of T.unions[par[p]].partners) st.push([q, false]);
    }
  }
  return null;
}

export function edit(was: Tree, edits: Edit[]): Edited {
  const T = structuredClone(was), refs: Record<string, Id> = {}, touched = new Set<Id>(), made: Id[] = [];
  // Numrene på hendelsene gjelder slik treet var før listen, uansett hva som legges til og fjernes underveis.
  const before = new Map<object, Ev[]>(); for (const o of [...Object.values(T.people), ...Object.values(T.unions)]) before.set(o, [...(o.ev || [])]);
  const real = (x: Id): Id => Object.hasOwn(refs, x) ? refs[x] : x;
  const person = (x: Id): Id => { const p = real(x); if (!Object.hasOwn(T.people, p)) throw `Fant ingen person med id «${x}».`; touched.add(p); return p; };
  const family = (x: Id): Id => { const u = real(x); if (!Object.hasOwn(T.unions, u)) throw `Fant ingen familie med id «${x}».`; T.unions[u].partners.forEach(p => touched.add(p)); return u; };
  const name = (ref: string | undefined, id: Id): void => { if (!ref) return; if (Object.hasOwn(refs, ref) || Object.hasOwn(T.people, ref) || Object.hasOwn(T.unions, ref)) throw `Navnet «${ref}» er brukt fra før. Velg et annet i ref.`; refs[ref] = id; };
  const title = (p: Id): string => T.people[p].name || 'Uten navn';
  const opt = <O extends object, K extends keyof O>(o: O, k: K, v: O[K] | null | undefined): void => { if (v === undefined) return; if (v === null || v === '' || Array.isArray(v) && !v.length) delete o[k]; else o[k] = v; };
  const notes = (o: Ev | Holder, e: Notes): void => { opt(o, 'note', e.note); opt(o, 'src', e.sources); if (e.add_sources?.length) o.src = [...(o.src || []), ...e.add_sources]; };
  const place = (o: Holder, t: EventType, v: Text | undefined): void => { if (v === undefined) return; const e = ensure(o, t); moveSpot(e, e.place, v || ''); opt(e, 'place', v); drop(o, t); };
  const forget = (o: Holder, t: EventType): void => { if (o.ev) o.ev = o.ev.filter(e => e.t !== t); };

  const mkU = (partners: Id[], children: Id[] = []): Id => { const id = uid('u'); T.unions[id] = { partners, children, together: null, married: null, divorced: null, ex: false, o: nextO(T) }; made.push(id); return id; };
  function setParents(c: Id, list: Id[]): void {
    const ps = list.map(person), old = index(T).par[c], uns = T.unions;
    if (ps.length > 2 || new Set(ps).size < ps.length) throw 'En person kan ha én eller to ulike foreldre.'; if (ps.includes(c)) throw `${title(c)} kan ikke være sin egen forelder.`;
    if (old && key(uns[old].partners) === key(ps)) return;
    let u = ps.length ? Object.keys(uns).find(u => key(uns[u].partners) === key(ps)) : undefined;
    // En ny forelder nummer to går inn i familien som finnes, når ingen søsken blir berørt.
    if (!u && old && ps.length === 2 && uns[old].children.length === 1 && uns[old].partners.every(p => ps.includes(p))) { uns[old].partners = ps; return; }
    if (old) uns[old].children = uns[old].children.filter(x => x !== c);
    if (ps.length) uns[u ??= mkU(ps)].children.push(c);
  }
  function fillPerson(p: Id, e: PersonFields): void {
    const P = T.people[p]; opt(P, 'sex', e.sex); if (e.also_known_as) opt(P, 'aka', e.also_known_as);
    if (e.born !== undefined) setDate(P, 'born', dateIn(e.born || '')); if (e.died !== undefined) setDate(P, 'died', dateIn(e.died || ''));
    if (e.dead) P.dead = true; else if (e.dead === false) { if (P.died) throw `${title(p)} har et dødsår. Fjern det med died: null.`; delete P.dead; forget(P, 'death'); }
    place(P, 'birth', e.born_place); if (e.died_place) P.dead = true; place(P, 'death', e.died_place); notes(P, e);
  }
  function fillFamily(u: Id, e: FamilyFields): void {
    const v = T.unions[u]; if (e.ended === false) stillTogether(v);
    for (const k of ['together', 'married', 'divorced'] as const) if (e[k] !== undefined) setDate(v, k, dateIn(e[k] || ''));
    if (e.married_place) v.wed = true; place(v, 'marr', e.married_place); if (e.ended) v.ex = true; notes(v, e);
  }
  function pairFree(ps: Id[]): void { const u = Object.keys(T.unions).find(u => !T.unions[u].ex && key(T.unions[u].partners) === key(ps)); if (u) throw `${ps.map(title).join(' og ')} er alt en familie (${u}). Bruk update_family.`; }
  const holder = (e: { person?: Id; family?: Id }): Holder => { if (!e.person === !e.family) throw 'Oppgi enten person eller family.'; return e.person ? T.people[person(e.person)] : T.unions[family(e.family!)]; };
  const numbered = (o: Holder, nr: number): Ev => { const e = before.get(o)?.[nr]; if (!e || !o.ev?.includes(e)) throw `Fant ingen hendelse nummer ${nr}.`; return e; };

  function setEvent(e: Extract<Edit, { op: 'set_event' }>): void {
    const o = holder(e), P = !!e.person, t = e.type; if (!(P ? PEV : UEV).includes(t)) throw `Hendelsen «${t}» kan ikke stå på en ${P ? 'person' : 'familie'}.`;
    const several = many(t, P), dated = !several && t !== 'anul' && t in YEAR, date = e.date === undefined ? undefined : dateIn(e.date || '');
    let x: Ev;
    if (e.nr !== undefined) { x = numbered(o, e.nr); if (x.t !== t) throw `Hendelse nummer ${e.nr} er av typen «${x.t}», ikke «${t}».`; }
    else if (several) (o.ev ??= []).push(x = { t }); else x = ensure(o, t);
    moveSpot(x, x.place, e.place || ''); opt(x, 'place', e.place); opt(x, 'v', e.value); notes(x, e); if (date !== undefined) opt(x, 'date', date);
    if ((t === 'occu' || t === 'event') && !x.v) throw t === 'occu' ? 'Skriv yrket i value.' : 'Skriv hva som skjedde i value.';
    if (Object.keys(x).length < 2 && ['birth', 'cohab', 'bapt', 'buri', 'resi', 'farm', 'anul'].includes(t)) throw 'Hendelsen er tom. Fyll inn dato, sted, value eller note.';
    if (dated && date !== undefined) o[YEAR[t]] = date?.y ?? null;
    if (t === 'anul') Object.assign(o, { divorced: x.date?.y ?? null, ex: true });
    if (t === 'div') o.ex = true; if (t === 'death' && !o.died) o.dead = true; if (t === 'marr' && !P && !o.married) o.wed = true;
  }
  function removeEvent(e: Extract<Edit, { op: 'remove_event' }>): void {
    const o = holder(e), x = numbered(o, e.nr), P = !!e.person; o.ev = o.ev!.filter(y => y !== x);
    if (x.t === 'div' || x.t === 'anul') stillTogether(o as Union);
    else if (YEAR[x.t] && !many(x.t, P)) { o[YEAR[x.t]] = null; if (x.t === 'death') delete o.dead; if (x.t === 'marr') delete o.wed; }
  }

  const run = (e: Edit): void => {
    switch (e.op) {
      case 'add_person': {
        if (!e.name.trim()) throw 'Personen må ha et navn.'; const id = uid('p'); T.people[id] = { name: e.name.trim(), born: null, died: null, o: nextO(T) }; touched.add(id);
        fillPerson(id, e); if (e.parents?.length) setParents(id, e.parents); name(e.ref, id); return;
      }
      case 'update_person': { const p = person(e.person); if (e.name !== undefined) { if (!e.name.trim()) throw 'Navnet kan ikke være tomt.'; T.people[p].name = e.name.trim(); } return fillPerson(p, e); }
      case 'remove_person': {
        const p = person(e.person); delete T.people[p]; touched.delete(p);
        for (const v of Object.values(T.unions)) { v.partners = v.partners.filter(x => x !== p); v.children = v.children.filter(x => x !== p); }
        for (const [u, v] of Object.entries(T.unions)) if (!v.partners.length) delete T.unions[u]; return;
      }
      case 'set_parents': return setParents(person(e.person), e.parents);
      case 'add_family': {
        const ps = e.partners.map(person); if (!ps.length || ps.length > 2 || new Set(ps).size < ps.length) throw 'En familie har én eller to ulike partnere.'; pairFree(ps);
        const u = mkU(ps); for (const c of (e.children || []).map(person)) { if (index(T).par[c]) throw `${title(c)} har foreldre fra før. Bruk set_parents for å bytte.`; if (ps.includes(c)) throw `${title(c)} kan ikke være både partner og barn.`; T.unions[u].children.push(c); }
        fillFamily(u, e); name(e.ref, u); return;
      }
      case 'update_family': {
        const u = family(e.family), v = T.unions[u];
        if (e.add_partner) { const p = person(e.add_partner); if (v.partners.length > 1) throw 'Familien har to partnere fra før.'; if (v.partners.includes(p) || v.children.includes(p)) throw `${title(p)} er med i familien fra før.`; pairFree([...v.partners, p]); v.partners.push(p); }
        return fillFamily(u, e);
      }
      case 'split_family': { const v = T.unions[family(e.family)], k = person(e.keep_children_with); if (!v.partners.includes(k)) throw `${title(k)} er ikke partner i familien.`; v.partners = [k]; takeBond(v); return; }
      case 'set_event': return setEvent(e);
      case 'remove_event': return removeEvent(e);
      case 'set_place': (T.places ??= {})[e.place.replace(/\s+/g, ' ').trim()] = { lat: e.lat, lon: e.lon, ...(e.name ? { name: e.name } : {}), ...(e.uncertain ? { u: true } : {}) }; return;
      case 'rename_tree': if (!e.name.trim()) throw 'Treet må ha et navn.'; T.name = e.name.trim();
    }
  };
  edits.forEach((e, i) => { try { run(e); } catch (x) { if (typeof x !== 'string') throw x; throw `Endring ${i + 1} (${e.op}): ${x}`; } });

  const N = clean(T), ring = loop(N);
  for (const u of made) if (T.unions[u] && !N.unions[u] && !(T.unions[u].partners.length < 2 && !Object.values(refs).includes(u))) throw `Familien til ${T.unions[u].partners.map(title).join(' og ')} trenger to partnere eller minst ett barn.`;
  if (ring && !loop(was)) throw `${N.people[ring].name || 'Uten navn'} ville blitt sin egen forfader. Kontroller foreldrene.`;
  return { T: N, refs, touched: [...touched].filter(p => N.people[p]) };
}

/** Par av personer som kan være den samme: likt navn, og fødselsår som ikke utelukker det. `only` begrenser til dem. */
export function alike(T: Tree, only?: Id[]): [Id, Id][] {
  const by: Record<string, Id[]> = {}, out: [Id, Id][] = [], want = only && new Set(only), born = (p: Id) => reach(T.people[p].ev?.find(e => e.t === 'birth')?.date || (T.people[p].born ? { y: T.people[p].born! } : null));
  for (const [p, P] of Object.entries(T.people)) { const k = P.name.toLowerCase().replace(/\s+/g, ' ').trim(); if (k) (by['=' + k] ??= []).push(p); }
  for (const l of Object.values(by)) l.forEach((a, i) => l.slice(i + 1).forEach(b => { if (want && !want.has(a) && !want.has(b)) return; const x = born(a), y = born(b); if (!x || !y || x[0] <= y[1] && y[0] <= x[1]) out.push([a, b]); }));
  return out;
}
