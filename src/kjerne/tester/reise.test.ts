import { expect, test } from 'vitest';
import { clean } from '../modell.ts';
import { journey, lifeOf } from '../reise.ts';
import { spots } from '../steder.ts';

const S = (s: string, i: number) => [s, { lat: 60 + i, lon: 5 }], places = Object.fromEntries('ABCDEFG'.split('').map(S)), navn = (s: { lat: number }) => 'ABCDEFG'[s.lat - 60];
const vei = (ev: object[], union: object = {}, p: object = {}) => { const T = clean({ people: { a: { name: 'A', ev, ...p }, b: { name: 'B' } }, unions: { u: { partners: ['a', 'b'], ...union } }, places }); return journey(T, 'a').map(navn).join(''); };
const y = (y: number, m?: number) => ({ date: { y, ...(m ? { m } : {}) } });

test('reisen følger årstallene', () => expect(vei([{ t: 'death', ...y(1870), place: 'D' }, { t: 'resi', ...y(1850), place: 'C' }, { t: 'birth', ...y(1800), place: 'A' }, { t: 'occu', v: 'Smed', ...y(1830), place: 'B' }])).toBe('ABCD'));
test('uten årstall følger den rekkefølgen i et liv', () => expect(vei([{ t: 'buri', place: 'F' }, { t: 'death', place: 'E' }, { t: 'conf', place: 'C' }, { t: 'bapt', place: 'B' }, { t: 'birth', place: 'A' }], { ev: [{ t: 'marr', place: 'D' }] })).toBe('ABCDEF'));
test('det som mangler år, flettes inn blant det som har', () => {
  expect(vei([{ t: 'birth', ...y(1800), place: 'A' }, { t: 'conf', place: 'B' }, { t: 'resi', ...y(1820), place: 'C' }, { t: 'resi', ...y(1860), place: 'E' }, { t: 'death', place: 'F' }], { ev: [{ t: 'marr', ...y(1825), place: 'D' }] })).toBe('ABCDEF');
  // Årstallene hjelper også når stedet ikke er kjent.
  expect(vei([{ t: 'conf', place: 'A' }, { t: 'occu', v: 'Smed', place: 'B' }, { t: 'resi', ...y(1860), place: 'C' }], { ev: [{ t: 'marr', place: 'D' }] }, { born: 1800, died: 1870 })).toBe('ACD');
});
test('yrke, bosted og annet uten årstall er ikke med', () => expect(vei([{ t: 'birth', ...y(1800), place: 'A' }, { t: 'occu', v: 'Smed', place: 'B' }, { t: 'resi', place: 'C' }, { t: 'farm', place: 'D' }, { t: 'event', v: 'Noe', place: 'E' }, { t: 'death', place: 'F' }])).toBe('AF'));
test('samme år: født først og begravet sist, ellers etter måned', () => expect(vei([{ t: 'buri', ...y(1800, 3), place: 'E' }, { t: 'death', ...y(1800), place: 'D' }, { t: 'bapt', ...y(1800, 1), place: 'B' }, { t: 'resi', ...y(1800, 2), place: 'C' }, { t: 'birth', ...y(1800), place: 'A' }])).toBe('ABCDE'));
test('hendelser på rad på samme sted er ett stopp, og man kan komme tilbake', () => {
  expect(vei([{ t: 'birth', ...y(1800), place: 'A' }, { t: 'bapt', ...y(1800), place: 'A' }, { t: 'resi', ...y(1820), place: 'B' }, { t: 'death', ...y(1870), place: 'A' }])).toBe('ABA');
});
test('ukjente steder, notater og gårdsnavn er ikke med, og utvalget gjelder', () => {
  expect(vei([{ t: 'birth', place: 'Ukjent', note: 'A' }, { t: 'death', place: 'B' }], {}, { name: 'Ola C', loc: { C: 'C' }, note: 'D' })).toBe('B');
  const T = clean({ people: { a: { ev: [{ t: 'birth', place: 'A' }, { t: 'death', place: 'B' }] } }, places }); expect(journey(T, 'a', t => t === 'death').map(navn)).toEqual(['B']); expect(lifeOf(T, 'a')).toHaveLength(2);
});
test('begge partnerne har vielsen med', () => { const T = clean({ people: { a: {}, b: {} }, unions: { u: { partners: ['a', 'b'], ev: [{ t: 'marr', ...y(1824), place: 'C' }] } }, places }); for (const p of ['a', 'b']) expect(journey(T, p)).toEqual([{ lat: 62, lon: 5, why: [{ t: 'marr', y: 1824 }] }]); });
test('et punkt valgt i notatet gjelder når stedfeltet ikke har noe', () => {
  const p = { lat: 65, lon: 5 }, q = { lat: 66, lon: 5 }, født = (e: object) => ({ t: 'birth', ...y(1800), place: 'Ukjent', note: 'Storgata 1, så Storgata 2', ...e }), bodd = { t: 'resi', ...y(1820), place: 'B' };
  expect(vei([bodd, født({ at: { 'Storgata 1': p } })])).toBe('FB');
  expect(vei([bodd, født({ place: 'A', at: { 'Storgata 1': p } })])).toBe('AB'); // Stedfeltet går foran.
  expect(vei([bodd, født({ at: { 'Storgata 1': p, 'Storgata 2': q } })])).toBe('B'); // Flere: ingen gjetning.
  // Kartet sier det samme som reisen: født der, ikke bare nevnt i et notat.
  expect(spots(clean({ people: { a: { ev: [født({ at: { 'Storgata 1': p } })] } } })).map(s => s.who.a)).toEqual([[{ t: 'birth', y: 1800 }]]);
});
