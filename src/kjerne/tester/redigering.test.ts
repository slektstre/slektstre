import { describe, expect, it } from 'vitest';
import { fmtDate } from '../datoer.ts';
import { eventOf } from '../hendelser.ts';
import { clean, index } from '../modell.ts';
import { alike, edit, loop, type Edit } from '../redigering.ts';
import type { Tree } from '../typer.ts';
import { berg, id, navn, tilfeldige } from './hjelp.ts';

const tomt = (): Tree => clean({ name: 'Prøve' });
const familie: Edit[] = [
  { op: 'add_person', ref: 'far', name: 'Ola Vik', born: '24.3.1901', born_place: 'Vika', sex: 'm' }, { op: 'add_person', ref: 'mor', name: 'Kari Moe', died: 'ca. 1980' },
  { op: 'add_family', ref: 'par', partners: ['far', 'mor'], married: '12.6.1925', married_place: 'Moen' }, { op: 'add_person', ref: 'per', name: 'Per Vik', born: '1927', parents: ['mor', 'far'] },
];
const lag = () => { const r = edit(tomt(), familie); return { ...r, r: r.refs }; };

describe('edit', () => {
  it('bygger en familie i én omgang', () => {
    const { T, r, touched } = lag(), v = T.unions[r.par]; expect(Object.keys(T.unions)).toEqual([r.par]); expect(v.children).toEqual([r.per]); expect(touched).toHaveLength(3);
    expect([T.people[r.far].born, fmtDate(eventOf(T.people[r.far], 'birth')?.date), eventOf(T.people[r.far], 'birth')?.place]).toEqual([1901, '24. mars 1901', 'Vika']); expect([v.married, eventOf(v, 'marr')?.place, T.people[r.mor].died]).toEqual([1925, 'Moen', 1980]);
  });
  it('lagrer alt eller ingenting, og rører ikke treet man ga inn', () => {
    const T = berg(), før = JSON.stringify(T); edit(T, [{ op: 'update_person', person: 'a', name: 'Ny', note: 'x' }, { op: 'remove_person', person: 'b' }]); expect(JSON.stringify(T)).toBe(før);
    expect(() => edit(T, [{ op: 'update_person', person: 'a', name: 'Ny' }, { op: 'remove_person', person: 'finnes-ikke' }])).toThrow('Endring 2 (remove_person): Fant ingen person'); expect(JSON.stringify(T)).toBe(før);
  });
  it('gir det samme treet når det ryddes igjen', () => { const { T } = lag(); expect(clean(JSON.parse(JSON.stringify(T)))).toEqual(T); });
  it('lar det som ikke er nevnt, stå', () => { const { T, r } = lag(), N = edit(T, [{ op: 'update_person', person: r.far, name: 'Ola A. Vik' }]).T.people[r.far]; expect(N).toEqual({ ...T.people[r.far], name: 'Ola A. Vik' }); });
  it('tømmer felt med null', () => { const { T, r } = lag(), P = edit(T, [{ op: 'update_person', person: r.far, born: null, born_place: null, sex: null }]).T.people[r.far]; expect(P).toEqual({ name: 'Ola Vik', born: null, died: null, o: P.o }); });
  it('stopper det som ikke går', () => {
    const { T, r } = lag(), feil = (e: Edit) => { try { edit(T, [e]); return ''; } catch (x) { return x; } };
    expect(feil({ op: 'set_parents', person: r.far, parents: [r.per] })).toMatch('sin egen forfader'); expect(feil({ op: 'set_parents', person: r.far, parents: [r.far] })).toMatch('sin egen forelder');
    expect(feil({ op: 'add_family', partners: [r.mor, r.far] })).toMatch('alt en familie'); expect(feil({ op: 'add_family', ref: 'x', partners: [r.per] })).toMatch('trenger to partnere'); expect(feil({ op: 'add_family', partners: [r.far], children: [r.far] })).toMatch('både partner og barn');
    expect(feil({ op: 'update_person', person: r.far, born: 'i fjor en gang' })).toMatch('Skriv for eksempel'); expect(feil({ op: 'set_event', person: r.far, type: 'div' })).toMatch('kan ikke stå på en person'); expect(feil({ op: 'set_event', person: r.far, type: 'occu' })).toMatch('Skriv yrket'); expect(feil({ op: 'add_person', ref: r.far, name: 'X' })).toMatch('brukt fra før');
    expect(feil({ op: 'update_person', person: '__proto__', name: 'X' })).toMatch('Fant ingen person');
  });
  it('bytter foreldre uten å flytte søsken', () => {
    let { T, r } = lag(); const a = edit(T, [{ op: 'add_person', ref: 'liv', name: 'Liv Vik', parents: [r.far, r.mor] }, { op: 'add_person', ref: 'ny', name: 'Ny Far' }, { op: 'set_parents', person: 'liv', parents: ['ny', r.mor] }]); T = a.T;
    expect(T.unions[r.par].children).toEqual([r.per]); expect(navn(T, T.unions[index(T).par[a.refs.liv]].partners)).toEqual(['Ny Far', 'Kari Moe']);
    T = edit(T, [{ op: 'set_parents', person: a.refs.liv, parents: [] }]).T; expect(index(T).par[a.refs.liv]).toBeUndefined();
  });
  it('lar en ny forelder gå inn i familien som finnes', () => {
    const a = edit(tomt(), [{ op: 'add_person', ref: 'mor', name: 'Mor' }, { op: 'add_person', ref: 'barn', name: 'Barn', parents: ['mor'] }]), u = index(a.T).par[a.refs.barn], b = edit(a.T, [{ op: 'add_person', ref: 'far', name: 'Far' }, { op: 'set_parents', person: a.refs.barn, parents: [a.refs.mor, 'far'] }]);
    expect(Object.keys(b.T.unions)).toEqual([u]); expect(b.T.unions[u].partners).toHaveLength(2);
    const c = edit(a.T, [{ op: 'add_person', ref: 'far', name: 'Far' }, { op: 'update_family', family: u, add_partner: 'far' }]); expect(c.T.unions[u].partners).toHaveLength(2);
  });
  it('endrer og fjerner hendelser etter numrene fra før listen', () => {
    const { T, r } = lag(), p = r.per, a = edit(T, [{ op: 'set_event', person: p, type: 'occu', value: 'Fisker' }, { op: 'set_event', person: p, type: 'occu', value: 'Smed', date: '1950' }, { op: 'set_event', person: p, type: 'bapt', place: 'Moen' }]).T, ev = a.people[p].ev!, nr = (v: string) => ev.findIndex(e => e.v === v);
    expect(ev.map(e => e.t)).toEqual(['bapt', 'occu', 'occu']); const b = edit(a, [{ op: 'remove_event', person: p, nr: nr('Fisker') }, { op: 'set_event', person: p, type: 'occu', nr: nr('Smed'), place: 'Vika' }, { op: 'set_event', person: p, type: 'bapt', date: '1927' }]).T.people[p].ev;
    expect(b).toEqual([{ t: 'bapt', date: { y: 1927 }, place: 'Moen' }, { t: 'occu', date: { y: 1950 }, place: 'Vika', v: 'Smed' }]);
  });
  it('holder hendelser og årstall like', () => {
    const { T, r } = lag(); let N = edit(T, [{ op: 'set_event', person: r.far, type: 'death', place: 'Vika' }]).T; expect([N.people[r.far].dead, N.people[r.far].died]).toEqual([true, null]);
    N = edit(N, [{ op: 'set_event', person: r.far, type: 'death', date: '3.4.1970' }]).T; expect([N.people[r.far].dead, N.people[r.far].died, eventOf(N.people[r.far], 'death')?.place]).toEqual([undefined, 1970, 'Vika']);
    N = edit(N, [{ op: 'set_event', person: r.far, type: 'death', date: null }]).T; expect(N.people[r.far].died).toBeNull();
    N = edit(N, [{ op: 'remove_event', person: r.far, nr: N.people[r.far].ev!.findIndex(e => e.t === 'birth') }]).T; expect([N.people[r.far].born, eventOf(N.people[r.far], 'birth')]).toEqual([null, null]);
    N = edit(N, [{ op: 'set_event', family: r.par, type: 'div', date: '1940' }]).T; expect([N.unions[r.par].divorced, N.unions[r.par].ex]).toEqual([1940, true]); N = edit(N, [{ op: 'update_family', family: r.par, ended: false }]).T; expect([N.unions[r.par].divorced, N.unions[r.par].ex]).toEqual([null, false]);
  });
  it('legger til og erstatter kilder', () => {
    const { T, r } = lag(), a = edit(T, [{ op: 'update_person', person: r.far, sources: [{ title: 'A' }] }, { op: 'update_person', person: r.far, add_sources: [{ title: 'B', page: '7' }] }]).T; expect(a.people[r.far].src).toEqual([{ title: 'A' }, { title: 'B', page: '7' }]);
    expect(edit(a, [{ op: 'update_person', person: r.far, sources: [] }]).T.people[r.far].src).toBeUndefined();
  });
  it('sletter en person, og beholder barna hos den andre', () => { const { T, r } = lag(), N = edit(T, [{ op: 'remove_person', person: r.far }]).T; expect(N.unions[r.par]).toMatchObject({ partners: [r.mor], children: [r.per] }); expect(Object.keys(edit(N, [{ op: 'remove_person', person: r.mor }]).T.unions)).toEqual([]); });
  it('deler et par', () => { const T = berg(), a = id(T, 'Anna Berg'), u = index(T).un[a][0], N = edit(T, [{ op: 'split_family', family: u, keep_children_with: a }]).T; expect(N.unions[u].partners).toEqual([a]); expect(N.unions[u].children).toEqual(T.unions[u].children); });
  it('setter steder på kartet og navn på treet', () => { const { T } = lag(), N = edit(T, [{ op: 'set_place', place: 'Vika', lat: 60, lon: 5, uncertain: true }, { op: 'rename_tree', name: 'Vik' }]).T; expect([N.places, N.name]).toEqual([{ Vika: { lat: 60, lon: 5, u: true } }, 'Vik']); });
});
it('loop finner bare ekte ringer', () => { for (const T of tilfeldige(30)) expect(loop(T)).toBeNull(); const T = clean({ people: { a: {}, b: {} }, unions: { u: { partners: ['a'], children: ['b'] }, v: { partners: ['b'], children: ['a'] } } }); expect(loop(T)).not.toBeNull(); });
it('alike finner like navn når årene kan stemme', () => { const T = clean({ people: { a: { name: 'Ola Vik', born: 1900 }, b: { name: 'ola  vik' }, c: { name: 'Ola Vik', born: 1950 } } }); expect(alike(T)).toEqual([['a', 'b'], ['b', 'c']]); expect(alike(T, ['a'])).toEqual([['a', 'b']]); });
