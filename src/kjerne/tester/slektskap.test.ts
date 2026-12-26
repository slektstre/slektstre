import { expect, test } from 'vitest';
import { kinship, ties } from '../slektskap.ts';
import { times } from '../tid.ts';
import { berg, id, navn } from './hjelp.ts';

test.each([
  ['Pia Berg', 'Per Berg', 'Søsken', 'Pia Berg og Per Berg er søsken.'],
  ['Jon Berg', 'Pia Berg', 'Forelder og barn', 'Jon Berg er forelder til Pia Berg.'],
  ['Jon Berg', 'Eli Ek', 'Fetter/kusine', 'Jon Berg og Eli Ek er søskenbarn.'],
  ['Pia Berg', 'Liv Nes', 'Tremenninger', 'Pia Berg og Liv Nes er tremenninger.'],
  ['Pia Berg', 'Mona Berg', 'Fetter/kusine, ett ledd forskjøvet', 'Pia Berg er barn av en fetter/kusine til Mona Berg.'],
  ['Finn Lie', 'Sverre Vik', 'Felles etterkommere', 'Finn Lie og Sverre Vik er ikke i slekt med hverandre, men har etterkommere sammen.'],
])('%s og %s: %s', (a, b, title, text) => { const T = berg(); expect(kinship(T, id(T, a), id(T, b))).toMatchObject({ title, text }); });
test('kjent kjønn gir kjønnede ord', () => { const T = berg(), a = id(T, 'Eva Berg'), b = id(T, 'Jon Berg'); T.people[a].sex = 'f'; T.people[b].sex = 'm'; expect(kinship(T, a, b).title).toBe('Tante og nevø'); });
test('veien går om de felles forfedrene', () => { const T = berg(), k = kinship(T, id(T, 'Jon Berg'), id(T, 'Eli Ek')); expect(k.chain.map(c => navn(T, c))).toEqual([['Jon Berg'], ['Clara Berg'], ['Anna Berg', 'Birger Berg'], ['Eva Berg'], ['Eli Ek']]); expect(k.steps).toEqual(['up', 'up', 'down', 'down']); });
test('søskenbarn som gifter seg, er en kobling', () => {
  const T = berg(); expect(ties(T)).toEqual([]);
  T.unions.ny = { partners: [id(T, 'Kari Berg'), id(T, 'Lars Berg')], children: [], together: null, married: 2000, divorced: null, ex: false, o: 999 };
  expect(ties(T)).toMatchObject([{ u: 'ny', blood: true, year: 2000, kin: { title: 'Fetter/kusine' } }]);
});
test('manglende år anslås, og er merket som anslag', () => { const T = berg(), s = id(T, 'Barn Vik'), t = times(T); expect(t.missing).toContain(s); expect(t.est[s]).toBeGreaterThan(T.people[id(T, 'Stein Vik')].born!); });
