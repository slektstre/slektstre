import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clean, index } from '../../kjerne/modell.ts';
import { toGedcom } from '../../kjerne/gedcom.ts';
import { connect } from '../endringer.ts';
import { readMerge, merge, type Merge } from '../flett.ts';
import { addRelative, readPerson, removePerson } from '../handlinger.ts';
import { lager, reset } from '../lager.ts';
import { plan } from '../felt.ts';
import { removeEvent, saveEvent, saveFarm, saveNote, savePlace } from '../opplysninger.ts';

vi.useFakeTimers();
const T = () => lager.T!, navn = (l: string[]) => l.map(p => T().people[p].name), ny = (name: string) => readPerson({ name, born: '', died: '' });
beforeEach(() => {
  reset(); connect({ draw() {} });
  lager.T = clean({ name: 'Prøve', people: { a: { name: 'Anna Vik', born: 1900, o: 1 }, b: { name: 'Bo', o: 2 }, c: { name: 'Cato Vik', o: 3 } }, unions: { u: { partners: ['a', 'b'], children: ['c'], o: 4 } } });
  lager.ready = lager.edit = true; lager.tid = 't';
});

describe('nye personer', () => {
  it('leser navn og datoer', () => { expect(readPerson({ name: ' Eva ', born: 'ca. 1900', died: '1950', sex: 'f' })).toMatchObject({ name: 'Eva', born: 1900, died: 1950, sex: 'f' }); expect(() => readPerson({ name: 'x', born: '1950', died: '1900' })).toThrow('Dødsåret er før fødselsåret.'); });
  it('legger til barn i paret, og for bare den ene', () => {
    const r = addRelative({ kind: 'child', p: 'a', un: 'u', who: ny('D') }); expect([r.un, navn(T().unions.u.children)]).toEqual(['u', ['Cato Vik', 'D']]);
    const s = addRelative({ kind: 'child', p: 'a', un: '', who: ny('E') }); expect(T().unions[s.un!]).toMatchObject({ partners: ['a'], children: [s.made] });
  });
  it('gir partner, også som forelder til barn uten medforelder', () => {
    const { un } = addRelative({ kind: 'child', p: 'c', un: '', who: ny('K') }), { made } = addRelative({ kind: 'partner', p: 'c', join: un, who: ny('P'), married: { y: 1950 } });
    expect(T().unions[un!]).toMatchObject({ partners: ['c', made], married: 1950 }); expect(Object.keys(T().unions)).toHaveLength(2);
  });
  it('gir en eller to foreldre, og fyller på den andre', () => {
    addRelative({ kind: 'parent', p: 'b', who: ny('Mor') }); const u = index(T()).par.b; expect(navn(T().unions[u].partners)).toEqual(['Mor']); addRelative({ kind: 'parent', p: 'b', who: ny('Far') }); expect(navn(T().unions[u].partners)).toEqual(['Mor', 'Far']);
    addRelative({ kind: 'parent', p: 'a', who: ny('M'), other: ny('F') }); expect(navn(T().unions[index(T()).par.a].partners)).toEqual(['M', 'F']);
  });
  it('sletter, og kan angres', () => { removePerson('b'); expect(T().people.b).toBeUndefined(); expect(T().unions.u.children).toEqual(['c']); expect(lager.past).toHaveLength(1); });
});

describe('opplysninger', () => {
  const tom = { date: null, place: '', note: '', src: [] };
  it('krever det typen trenger', () => { expect(() => saveEvent({ p: 'a' }, null, { ...tom, t: 'occu', v: '' }, [])).toThrow('Skriv yrket.'); expect(() => saveEvent({ p: 'a' }, null, { ...tom, t: 'bapt' }, [])).toThrow('Fyll inn'); expect(lager.past).toHaveLength(0); });
  it('lagrer, endrer og fjerner', () => {
    saveEvent({ p: 'a' }, null, { ...tom, t: 'occu', v: 'Smed', note: 'x' }, []); const i = T().people.a.ev!.findIndex(e => e.t === 'occu'); expect(T().people.a.ev![i]).toEqual({ t: 'occu', v: 'Smed', note: 'x' });
    plan({ p: 'a', f: 'born' }, '1901')!(); plan({ p: 'a', f: 'place', t: 'birth' }, 'Nes')!(); expect(T().people.a).toMatchObject({ born: 1901 }); removeEvent({ p: 'a' }, T().people.a.ev!.findIndex(e => e.t === 'occu')); expect(T().people.a.ev).toEqual([{ t: 'birth', date: { y: 1901 }, place: 'Nes' }]);
  });
  it('lagrer notatet til en hendelse, og etterlater ingen tom hendelse', () => {
    const n = lager.past.length; saveNote({ p: 'b' }, '', [], [], 'death'); expect([T().people.b.dead, lager.past.length]).toEqual([undefined, n]);
    saveNote({ p: 'b' }, 'Med søskenbarna.', [{ title: 'Kirkebok' }], [], 'conf'); expect(T().people.b.ev).toEqual([{ t: 'conf', note: 'Med søskenbarna.', src: [{ title: 'Kirkebok' }] }]);
    plan({ p: 'b', f: 'date', t: 'conf' }, '5.10.1915')!(); expect(T().people.b.ev![0].date).toEqual({ y: 1915, m: 10, d: 5 }); saveNote({ p: 'b' }, '', [], [], 'conf'); plan({ p: 'b', f: 'date', t: 'conf' }, '')!(); expect(T().people.b.ev).toBeUndefined();
  });
  it('setter og opphever annullering', () => { saveEvent({ u: 'u' }, null, { ...tom, t: 'anul', date: { y: 1930 } }, []); expect(T().unions.u).toMatchObject({ divorced: 1930, ex: true }); removeEvent({ u: 'u' }, 0); expect(T().unions.u).toMatchObject({ divorced: null, ex: false }); });
  it('lagrer bare punkter som fortsatt er i teksten', () => { saveNote({ p: 'a' }, 'Bodde i Nes.', [], [{ text: 'Nes', lat: 60, lon: 10 }, { text: 'Vik', lat: 61, lon: 11 }]); expect([T().people.a.at, T().places]).toEqual([{ Nes: { lat: 60, lon: 10 } }, undefined]); });
  it('setter sted for en hendelse', () => { savePlace({ p: 'b' }, 'death', { text: 'Nes', lat: 60, lon: 10, u: true }); expect([T().people.b.ev, T().places]).toEqual([[{ t: 'death', place: 'Nes', at: { Nes: { lat: 60, lon: 10, u: true } } }], undefined]); });
  it('gir bare alle med stedet det samme punktet når man ber om det', () => {
    const hus = { text: 'Nes', lat: 60, lon: 10 }, by = { text: 'Nes', lat: 61, lon: 11 }, ev = (p: string) => T().people[p].ev!.find(e => e.t === 'death')!;
    savePlace({ p: 'a' }, 'death', hus); savePlace({ p: 'b' }, 'death', { ...by, all: true }); expect([ev('a').at, ev('b').at, T().places]).toEqual([{ Nes: { lat: 60, lon: 10 } }, undefined, { Nes: { lat: 61, lon: 11 } }]);
    savePlace({ p: 'a' }, 'death', { ...hus, remove: true }); expect([ev('a').place, ev('a').at, T().places]).toEqual(['Nes', undefined, { Nes: { lat: 61, lon: 11 } }]);
  });
  it('gir ulike gårder med samme navn hver sin plass', () => { saveFarm(['a'], { text: 'Vik', name: 'Vik gård', lat: 60, lon: 10 }); saveFarm(['c'], { text: 'Vik', name: 'Vik gård', lat: 61, lon: 11 }); expect([T().people.a.loc, T().people.c.loc]).toEqual([{ Vik: 'Vik gård' }, { Vik: 'Vik gård (2)' }]); });
});

describe('fletting', () => {
  let m: Merge; const none = { diff: new Set<number>(), people: new Set<string>(), same: {} };
  beforeEach(() => {
    const fil = structuredClone(lager.T!); fil.people.a.note = 'Fra filen'; fil.people.x = { name: 'Ny Person', born: 1700, died: null, o: 9 };
    m = readMerge(toGedcom(clean(fil))) as Merge;
  });
  it('sier fra når det ikke er noe å flette', () => { expect(readMerge('tull')).toBe('Fant ingen personer i filen. Den må være GEDCOM.'); expect(readMerge(toGedcom(lager.T!))).toBe('Treet har allerede alt som står i filen.'); });
  it('endrer ingenting når kopien ikke ble lagret', async () => {
    const før = JSON.stringify(lager.T); for (const b of [() => false, () => { throw 0; }, async () => false]) expect(await merge(m, none, b)).toContain('ingenting er flettet'); expect([JSON.stringify(lager.T), lager.past.length]).toEqual([før, 0]);
  });
  it('fyller inn det som mangler, etter kopien', async () => { const kopi = vi.fn(() => true), før = lager.T; expect(await merge(m, none, kopi)).toBe(null); expect(kopi).toHaveBeenCalledExactlyOnceWith(før); expect(T().people.a).toMatchObject({ note: 'Fra filen' }); expect(Object.keys(T().people)).toHaveLength(3); });
  it('legger bare til personer som er valgt', async () => { await merge(m, { ...none, people: new Set(m.plan.onlyFile) }, () => true); expect(Object.values(T().people).map(p => p.name)).toContain('Ny Person'); });
  it('stopper når treet er endret, også mens kopien lagres', async () => { expect(await merge(m, none, () => { removePerson('b'); return true; })).toContain('Treet er endret'); expect(await merge(m, none, () => true)).toContain('Treet er endret'); expect(T().people.a.note).toBeUndefined(); });
  it('nekter å gjøre to personer til den samme', async () => { const kopi = vi.fn(() => true); expect(await merge(m, { ...none, same: { [m.plan.onlyFile[0]]: 'a' } }, kopi)).toContain('kan ikke være samme person'); expect(kopi).not.toHaveBeenCalled(); });
});
