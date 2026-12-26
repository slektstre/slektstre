import { expect, it } from 'vitest';
import { clean } from '../../kjerne/modell.ts';
import { warnings } from '../varsler.ts';

const slekt = (a: object, c: object, u: object = {}) => clean({ name: 'x', people: { a: { name: 'Anna', o: 1, ...a }, b: { name: 'Bo', o: 2 }, c: { name: 'Cato', o: 3, ...c } }, unions: { u: { partners: ['a', 'b'], children: ['c'], o: 4, ...u } } });
it('varsler om årstall som ikke kan stemme', () => {
  expect(warnings(slekt({ born: 1900, died: 1890 }, {}), 'a')).toEqual(['Dødsåret er før fødselsåret.']);
  expect(warnings(slekt({ born: 1900 }, {}, { married: 1905 }), 'a')).toEqual(['Gift før fylte tolv år.']);
  expect(warnings(slekt({ born: 1900 }, { born: 1905 }), 'c')).toEqual(['Anna er født 1900, for sent til å være forelder.']);
});
it('gir usikre år rom', () => {
  expect(warnings(slekt({ born: 1900, died: 1970 }, { born: 1925 }, { married: 1922 }), 'a')).toEqual([]);
  expect(warnings(slekt({ ev: [{ t: 'birth', date: { y: 1900, q: 'ca' } }], died: 1895 }, {}), 'a')).toEqual([]);
});
