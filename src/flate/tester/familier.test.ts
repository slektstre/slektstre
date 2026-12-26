import { describe, expect, it } from 'vitest';
import { clean } from '../../kjerne/modell.ts';
import { bond, initials } from '../tekst.ts';

const par = (o: object) => clean({ name: '', people: { a: { name: 'A' }, b: { name: 'B' } }, unions: { u: { partners: ['a', 'b'], children: [], ...o } } }).unions.u;
describe('teksten om paret', () => {
  it('er tom uten opplysninger', () => { expect(bond(par({}))).toEqual([]); });
  it('viser samboere, vielse med sted og skilsmisse', () => {
    expect(bond(par({ together: 1939, ex: true, divorced: 1950, ev: [{ t: 'marr', date: { y: 1941, m: 6, d: 12 }, place: 'Vika' }] }))).toEqual(['Samboere fra 1939', '12. juni 1941, Vika'].map((s, i) => i ? 'Gift ' + s : s).concat('Skilt 1950'));
  });
  it('skiller skilt, slutt og annullert, og gift uten år', () => {
    expect(bond(par({ together: 1990, ex: true }))).toEqual(['Samboere fra 1990', 'Slutt']); expect(bond(par({ wed: true }))).toEqual(['Gift']);
    expect(bond(par({ married: 1930, ex: true, divorced: 1931, ev: [{ t: 'anul', date: { y: 1931 } }] })).at(-1)).toMatch(/^Annullert/);
  });
});
describe('initialer', () => { it('tar første og siste navn', () => { expect(['Anna Marie Vik', 'bo', '', '  '].map(initials)).toEqual(['AV', 'B', '?', '?']); }); });
