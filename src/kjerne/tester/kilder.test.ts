import { expect, test } from 'vitest';
import { leads, searchName, type LeadKind } from '../kilder.ts';
import { towns } from '../kommuner.ts';
import { clean } from '../modell.ts';
import { tilfeldige } from './hjelp.ts';

const koder = (s: string) => towns(s).map(t => t.code), NÅ = 2026;
const tre = (p: object = {}, u: object = {}) => clean({ people: {
  a: { name: 'Anna Olsdatter Vik', sex: 'f', born: 1880, died: 1950, ev: [{ t: 'birth', date: { y: 1880 }, place: 'Vik, Lindås' }], ...p },
  f: { name: 'Ole Hansen Vik', sex: 'm' }, m: { name: 'Kari Larsdatter', sex: 'f' }, g: { name: 'Per Moe', sex: 'm', born: 1878, died: 1940 }, c: { name: 'Lars Moe', born: 1905, died: 1970 },
}, unions: { u: { partners: ['a', 'g'], children: ['c'], married: 1903, ...u }, v: { partners: ['f', 'm'], children: ['a'] } } });
const finn = (T: ReturnType<typeof tre>, p: string, k: LeadKind) => leads(T, p, NÅ).list.filter(l => l.kind === k), sok = (u: string) => new URL(u).searchParams;

test('kommunen finnes fra stedet', () => {
  expect(koder('Lindås')).toEqual(['1263']); expect(koder('Vik, Lindås')).toEqual(['1263']); expect(koder('Vik i Lindås')).toEqual(['1263']); expect(koder('Lindaas sogn')).toEqual(['1263']);
  expect(koder('Kristiania')).toEqual(['0301']); expect(koder('Fredrikshald')).toEqual(['0101']); expect(koder('En ukjent grend')).toEqual([]); expect(koder('')).toEqual([]);
});
test('samme navn flere steder: fylket avgjør, ellers tas alle med', () => { expect(koder('Nes')).toHaveLength(5); expect(koder('Nes, Buskerud')).toEqual(['0616']); expect(koder('Nes, Akershus')).toEqual(['0236']); });
test('navnet søkes med farsnavnet, uansett endelse', () => {
  expect(searchName('Anna Olsdatter Vik')).toEqual({ first: 'Ann*', last: 'Ols*', father: 'Ol*' }); expect(searchName('Ole Hansen')).toEqual({ first: 'Ole', last: 'Hans*', father: 'Han*' });
  expect(searchName('Per Johannessen').last).toBe('Johannes*'); expect(searchName('Nils Olsson').last).toBe('Ols*'); expect(searchName('Per Moe')).toEqual({ first: 'Per', last: 'Moe', father: '' }); expect(searchName('')).toEqual({ first: '', last: '', father: '' });
});
test('dåpen søkes med faren, for barnet står ofte uten etternavn', () => {
  const [l] = finn(tre(), 'a', 'bapt'), q = sok(l.url);
  expect([l.from, l.to, l.towns, l.why]).toEqual([1880, 1881, ['Lindås'], 'parentsBorn']);
  expect([...q]).toEqual([['roles[]', 'barn'], ['firstname', 'Ann*'], ['related_first_name', 'Ole'], ['related_roles[]', 'far'], ['event_year_from', '1880'], ['event_year_to', '1881'], ['m[]', '1263']]);
  expect(sok(l.wide!).has('m[]')).toBe(false); expect([...sok(l.scan!)]).toEqual([['from', '1880'], ['to', '1881'], ['m[]', '1263'], ['lt[]', 'dp']]);
});
test('uten kjente foreldre brukes farsnavnet, og dåpen oppgir dem', () => { const T = tre(); delete T.unions.v; const [l] = finn(T, 'a', 'bapt'); expect([l.why, sok(l.url).get('related_first_name')]).toEqual(['parents', 'Ol*']); });
test('mangler fødselsåret, foreslås dåpen til et barn', () => {
  const l = finn(tre({ born: null, ev: [] }), 'a', 'bapt').find(l => l.why === 'ownBorn')!; expect([l.who, l.from, l.to]).toEqual(['c', 1905, 1906]); expect(sok(l.url).get('firstname')).toBe('Lars');
});
test('folketellingene er de som faller i livet', () => expect(finn(tre(), 'a', 'census').map(l => l.from)).toEqual([1885, 1891, 1900, 1910, 1920]));
test('vigsel og begravelse følger årstallene som er kjent', () => {
  const T = tre(), [v] = finn(T, 'a', 'marr'), [g] = finn(T, 'g', 'buri'); expect([v.from, v.to, v.union, sok(v.url).get('related_first_name'), sok(v.url).get('roles[]')]).toEqual([1903, 1903, 'u', 'Per', 'brud']); expect([g.from, g.to]).toEqual([1940, 1941]);
  expect(finn(T, 'a', 'buri')).toEqual([]); // 1950 er sperret i 80 år.
});
test('det som har kilde, står sist', () => { const l = leads(tre({ ev: [{ t: 'birth', date: { y: 1880 }, place: 'Lindås', src: [{ title: 'Kirkebok' }] }] }), 'a', NÅ).list; expect([l[0].have, l.at(-1)!.have, l.at(-1)!.kind]).toEqual([false, true, 'bapt']); });
test('ingen forslag for dem som kan være i live, mangler år eller er for unge', () => {
  const T = clean({ people: { a: { name: 'Ida Moe', born: 1950 }, b: { name: 'Ukjent Moe' }, c: { name: 'Per Moe', born: 1960, died: 1990 } }, unions: {} });
  expect(['a', 'b', 'c'].map(p => leads(T, p, NÅ).none)).toEqual(['alive', 'year', 'closed']);
});
test('tilfeldige slekter gir alltid gyldige søk', () => { for (const T of tilfeldige(15)) for (const p of Object.keys(T.people)) for (const l of leads(T, p, NÅ).list) { expect(l.from).toBeLessThanOrEqual(l.to); expect(l.to).toBeLessThanOrEqual(NÅ); expect(new URL(l.url).host).toBe('www.digitalarkivet.no'); } });
