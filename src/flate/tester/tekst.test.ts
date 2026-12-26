import { describe, expect, it } from 'vitest';
import { clean } from '../../kjerne/modell.ts';
import { nm, search, span, spans } from '../tekst.ts';

const T = clean({ name: 'Prøve', people: {
  a: { name: 'Anna Prøve', born: 1901, died: 1980, aka: ['Annie Testmo'], o: 1 }, b: { name: 'Bo Prøve', dead: true, o: 2 },
  c: { name: '', born: 1950, o: 3 }, d: { name: 'Dag Prøve', ev: [{ t: 'birth', date: { y: 1870, q: 'ca' } }], o: 4 },
}, unions: {} })!;

describe('tekst', () => {
  it('viser levetiden', () => { expect(['a', 'b', 'c', 'd'].map(p => span(T, p))).toEqual(['1901–1980', '†', 'f. 1950', 'f. ca. 1870']); expect(spans('', '1900')).toBe('d. 1900'); });
  it('har et navn til dem uten', () => expect(nm(T, 'c')).toBe('Uten navn'));
  it('søker uten hensyn til store bokstaver', () => expect(search(T, ' PRØVE ').map(h => h.p)).toEqual(['a', 'b', 'd']));
  it('finner andre navn, og sier hvilket', () => expect(search(T, 'testmo')).toEqual([{ p: 'a', name: 'Anna Prøve', aka: 'Annie Testmo', span: '1901–1980' }]));
  it('stopper ved taket, og svarer ikke på tomt søk', () => { expect(search(T, 'prøve', 2)).toHaveLength(2); expect(search(T, '  ')).toEqual([]); });
});
