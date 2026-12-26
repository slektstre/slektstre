import { expect, test } from 'vitest';
import { ensure, eventOf, isDead, setDate, takeBond } from '../hendelser.ts';
import { clean, kids, rekey } from '../modell.ts';
import { berg, navn } from './hjelp.ts';

const P = (o = {}) => clean({ people: { a: { name: 'A', ...o } } }).people.a;

test('clean tåler hva som helst', () => { for (const x of [null, undefined, 5, 'x', [], {}, { people: { a: null }, unions: { u: null } }]) expect(clean(x).unions).toEqual({}); });
test('clean kan gjentas uten at noe endres', () => { const T = berg(); expect(clean(T)).toEqual(T); });
test('et barn står i høyst én union, og aldri sammen med seg selv', () => {
  const T = clean({ people: { a: {}, b: {}, c: {} }, unions: { u: { partners: ['a', 'finnes ikke'], children: ['c', 'c', 'a'] }, v: { partners: ['b'], children: ['c'] } } });
  expect(T.unions).toHaveProperty('u'); expect(T.unions.u).toMatchObject({ partners: ['a'], children: ['c'] }); expect(T.unions).not.toHaveProperty('v');
});
test('en hendelse som bare gjentar årstallet, lagres ikke', () => { const p = P({ ev: [{ t: 'birth', date: { y: 1800 } }] }); expect(p.born).toBe(1800); expect(p.ev).toBeUndefined(); });
test('årstallet følger datoen, og stedet beholdes når datoen fjernes', () => {
  const p = P({ born: 1800 }); ensure(p, 'birth').place = 'Vik'; setDate(p, 'born', { y: 1801, m: 2 });
  expect(p.born).toBe(1801); expect(eventOf(p, 'birth')).toEqual({ t: 'birth', date: { y: 1801, m: 2 }, place: 'Vik' });
  setDate(p, 'born', null); expect(p.born).toBeNull(); expect(eventOf(p, 'birth')).toEqual({ t: 'birth', place: 'Vik' });
});
test('død uten kjent år', () => { expect(isDead(P({ dead: true }))).toBe(true); expect(isDead(P({ ev: [{ t: 'death', place: 'Vik' }] }))).toBe(true); expect(isDead(P())).toBe(false); });
test('takeBond tømmer paret og gir tilbake det som gjaldt det', () => {
  const u = berg().unions.u3, b = takeBond(u); expect(b).toMatchObject({ married: 1972, divorced: 1978, ex: true }); expect(u).toMatchObject({ married: null, divorced: null, ex: false }); expect(u.children).toHaveLength(1);
});
test('barn uten år beholder plassen etter den de ble lagt inn etter', () => {
  const T = clean({ people: { a: {}, b: { name: 'b', born: 1810 }, c: { name: 'c' }, d: { name: 'd', born: 1805 } }, unions: { u: { partners: ['a'], children: ['b', 'c', 'd'] } } });
  expect(navn(T, kids(T, 'u'))).toEqual(['d', 'b', 'c']);
});
test('rekey gir nye id-er og samme slekt', () => {
  const T = berg(), N = rekey(T); expect(Object.keys(N.people).some(p => p in T.people)).toBe(false);
  expect(Object.values(N.unions).map(u => navn(N, [...u.partners, ...u.children]))).toEqual(Object.values(T.unions).map(u => navn(T, [...u.partners, ...u.children])));
});
