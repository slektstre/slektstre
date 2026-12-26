import { beforeEach, describe, expect, it, vi } from 'vitest';
import { connect } from '../endringer.ts';
import { HOW, plan, type Where } from '../felt.ts';
import { split, swapParents } from '../handlinger.ts';
import { lager, reset } from '../lager.ts';
import { clean } from '../../kjerne/modell.ts';

vi.useFakeTimers();
const lagre = (w: Where, v: string | boolean, years?: boolean) => { const run = plan(w, v, years); run?.(); return !!run; };
beforeEach(() => {
  reset(); connect({ draw() {} });
  lager.T = clean({ name: 'Prøve', people: {
    a: { name: 'Anna', ev: [{ t: 'birth', date: { y: 1900, m: 3, d: 24 }, place: 'Vika' }], o: 1 }, b: { name: 'Bo', o: 2 }, c: { name: 'Cato', altPar: [['d']], o: 3 }, d: { name: 'Dina', o: 4 },
  }, unions: { u: { partners: ['a', 'b'], children: ['c'], married: 1920, o: 5 } } });
  lager.ready = lager.edit = true; lager.tid = 't';
});

describe('plan', () => {
  it('lagrer bare det som er endret', () => {
    expect(lagre({ p: 'a', f: 'name' }, ' Anna ')).toBe(false); expect(lagre({ p: 'a', f: 'born' }, '24.3.1900')).toBe(false); expect(lagre({ p: 'a', f: 'place', t: 'birth' }, 'Vika')).toBe(false);
    expect(lagre({ p: 'b', f: 'aka' }, '')).toBe(false); expect(lagre({ p: 'b', f: 'sex' }, '')).toBe(false); expect(lagre({ u: 'u', f: 'ex' }, false)).toBe(false); expect(lager.past).toHaveLength(0);
  });
  it('holder på hele datoen når bare årstallet vises og er likt', () => { expect(lagre({ p: 'a', f: 'born' }, '1900', true)).toBe(false); expect(lagre({ p: 'a', f: 'born' }, '1900')).toBe(true); });
  it('sier fra om datoer som ikke kan forstås', () => { expect(() => plan({ p: 'a', f: 'born' }, 'i fjor en gang')).toThrow(HOW); });
  it('lagrer andre navn, kjønn og steder', () => {
    lagre({ p: 'b', f: 'aka' }, 'Bosse; ; Boss'); lagre({ p: 'b', f: 'sex' }, 'm'); lagre({ p: 'b', f: 'place', t: 'death' }, 'Nes');
    expect(lager.T!.people.b).toMatchObject({ aka: ['Bosse', 'Boss'], sex: 'm', ev: [{ t: 'death', place: 'Nes' }] }); lagre({ p: 'b', f: 'sex' }, ''); expect(lager.T!.people.b).not.toHaveProperty('sex');
  });
  it('setter og fjerner død uten år og skilt', () => {
    lagre({ p: 'b', f: 'dead' }, true); expect(lager.T!.people.b.dead).toBe(true); lagre({ p: 'b', f: 'dead' }, false); expect(lager.T!.people.b.dead).toBeUndefined();
    lagre({ u: 'u', f: 'divorced' }, '1930'); expect(lager.T!.unions.u).toMatchObject({ divorced: 1930, ex: true }); lagre({ u: 'u', f: 'ex' }, false); expect(lager.T!.unions.u).toMatchObject({ divorced: null, ex: false });
  });
  it('gjør ingenting i Bla, eller når personen er borte', () => { const run = plan({ p: 'b', f: 'name' }, 'Ny')!; lager.edit = false; expect(plan({ p: 'b', f: 'name' }, 'Ny')).toBe(null); delete lager.T!.people.b; run(); expect(lager.past).toHaveLength(0); });
});

describe('handlinger', () => {
  it('bytter til andre oppgitte foreldre, og husker de gamle', () => { swapParents('c', 0); const T = lager.T!; expect(Object.values(T.unions).find(v => v.children.includes('c'))!.partners).toEqual(['d']); expect(T.people.c.altPar).toEqual([['a', 'b']]); });
  it('nekter å gjøre en etterkommer til forelder', () => { lager.T!.people.a.altPar = [['c']]; swapParents('a', 0); expect([lager.past.length, lager.message?.text]).toEqual([0, 'De kan ikke være foreldre, for de er etterkommere.']); });
  it('løser et par', () => { split('u', 'a'); expect(lager.T!.unions.u).toMatchObject({ partners: ['a'], married: null, children: ['c'] }); });
});
