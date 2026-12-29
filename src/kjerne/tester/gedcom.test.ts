import { expect, test } from 'vitest';
import { applyMerge, matchGedcom, mergePlan } from '../fletting.ts';
import { readGedcom, toGedcom, unread } from '../gedcom.ts';
import { clean } from '../modell.ts';
import { placeOf, spots } from '../steder.ts';
import { berg, felt, id, tilfeldige } from './hjelp.ts';

const uten = (s: string) => s.replace(/@[IFKS]\d+@/g, '@');
test('import, eksport og ny import gir samme fil', () => { const a = toGedcom(readGedcom(felt(), 'felt').T), b = toGedcom(readGedcom(a, 'felt').T); expect(b).toBe(a); });
test('eksport og import av tilfeldige slekter beholder alle', () => { for (const T of [berg(), ...tilfeldige(20)]) { const N = readGedcom(toGedcom(T), T.name).T; expect(Object.values(N.people).map(p => [p.name, p.born, p.died])).toEqual(Object.values(T.people).map(p => [p.name, p.born, p.died])); expect(uten(toGedcom(N))).toBe(uten(toGedcom(T))); } });
test('ukjente linjer følger med ut igjen', () => { const { T, report } = readGedcom('0 HEAD\n0 @I1@ INDI\n1 NAME Ola /Vik/\n1 _RART noe\n2 _MER mer\n0 TRLR', 'x'); expect(report.rest).toHaveLength(1); expect(toGedcom(T)).toContain('1 _RART noe\r\n2 _MER mer'); });
test('interne linjer fra andre programmer vises ikke, men følger med ut igjen', () => {
  const inn = ['1 _UID 0A1B', '1 CHAN', '2 DATE 1 JAN 2001', '3 TIME 12:00'], T = readGedcom(['0 HEAD', '0 @I1@ INDI', '1 NAME Ola /Vik/', ...inn, '1 OBJE', '2 FILE foto.jpg', '0 TRLR'].join('\n'), 'x').T, P = Object.values(T.people)[0];
  expect(P.rest).toEqual([...inn, '1 OBJE', '2 FILE foto.jpg']); expect(unread(P.rest)).toEqual(['1 OBJE', '2 FILE foto.jpg']); expect(unread(inn)).toEqual([]); expect(unread()).toEqual([]);
  expect(toGedcom(T)).toContain(inn.join('\r\n'));
});
test('lange notater med linjeskift og alfakrøll overlever', () => { const note = `Første @ linje\n\n${'ord med mellomrom '.repeat(60).trim()}`, T = clean({ people: { a: { name: 'Ola Vik', note } } }); expect(Object.values(readGedcom(toGedcom(T), 'x').T.people)[0].note).toBe(note); });
test('steder på kartet og gårdsnavn overlever', () => {
  const T = clean({ places: { Vik: { lat: -60.5, lon: -5.25, name: 'Vik i dag', u: true } }, people: { a: { name: 'Ola Vik', loc: { Vik: 'Vik' }, ev: [{ t: 'birth', place: 'Vik' }] } } }), N = readGedcom(toGedcom(T), 'x').T;
  expect(placeOf(N, 'Vik')).toEqual(T.places!.Vik); expect(Object.values(N.people)[0].loc).toEqual({ Vik: 'Vik' }); expect(Object.values(spots(N)[0].who)[0].map(w => w.t).sort()).toEqual(['birth', 'gard']);
});

// Treet vinner alltid. Bare det som mangler, fylles inn.
const tre = () => readGedcom(felt(), 'felt').T;
test('å flette inn den samme filen endrer ingenting', () => { const T = tre(), G = tre(), plan = mergePlan(T, G, matchGedcom(T, G)); expect([plan.add, plan.diff, plan.unsure, plan.onlyFile]).toEqual([[], [], [], []]); expect(applyMerge(T, plan)).toEqual(T); });
test('det som mangler, fylles inn, og forskjeller krever et valg', () => {
  const T = berg(), G = berg(), a = id(T, 'Anna Berg'), b = id(T, 'Birger Berg'); T.people[b].ged = G.people[b].ged = '@I2@'; G.people[a].sex = 'f'; G.people[b].born = 1917;
  const plan = mergePlan(T, G, matchGedcom(T, G)), i = plan.diff.findIndex(d => d.id === b); expect(plan.diff[i]).toMatchObject({ tree: '1918', file: '1917' });
  expect(applyMerge(T, plan).people).toMatchObject({ [a]: { sex: 'f' }, [b]: { born: 1918 } }); expect(applyMerge(T, plan, { diff: new Set([i]) }).people[b].born).toBe(1917); expect(T.people[a].sex).toBeUndefined();
});
test('er det tvil om hvem noen er, gjettes det ikke', () => { const T = clean({ people: { a: { name: 'Ola Vik', born: 1800 }, b: { name: 'Ola Vik', born: 1800 } } }), G = clean({ people: { g: { name: 'Ola Vik', born: 1800 } } }), m = matchGedcom(T, G); expect(m.map).toEqual({}); expect(m.unsure).toEqual([{ g: 'g', c: ['a', 'b'] }]); });
test('konfirmasjon følger med i GEDCOM', () => {
  const T = clean({ name: 'x', people: { a: { name: 'Anna', ev: [{ t: 'conf', date: { y: 1915, m: 10, d: 5 }, place: 'Nes' }, { t: 'birth', place: 'Vik' }] } }, unions: {} }), g = toGedcom(T);
  expect(g).toMatch(/1 CONF\r?\n2 DATE 5 OCT 1915\r?\n2 PLAC Nes/); expect(Object.values(readGedcom(g, 'x').T.people)[0].ev?.map(e => e.t)).toEqual(['birth', 'conf']);
});
test('bilder ryddes, følger med i GEDCOM som filnavn, og flettes inn', () => {
  const a = 'a'.repeat(32) + '.jpg', b = 'b'.repeat(32) + '.png', T = clean({ name: 'x', people: { p: { name: 'Anna', born: 1900, img: [{ id: b }, { id: '../x.svg' }, null], ev: [{ t: 'conf', date: { y: 1915 }, img: [{ id: a, name: 'Kirkebok, side 4' }, { id: a }] }] } }, unions: {} });
  expect([T.people.p.img, T.people.p.ev]).toEqual([[{ id: b }], [{ t: 'conf', date: { y: 1915 }, img: [{ id: a, name: 'Kirkebok, side 4' }] }]]);
  const g = toGedcom(T), G = readGedcom(g, 'x').T, P = Object.values(G.people)[0]; expect([P.img, P.ev]).toEqual([T.people.p.img, T.people.p.ev]); expect(toGedcom(G)).toBe(g);
  const U = clean({ name: 'x', people: { p: { name: 'Anna', born: 1900, ev: [{ t: 'conf', date: { y: 1915 }, note: 'x' }] } }, unions: {} }), N = applyMerge(U, mergePlan(U, G, matchGedcom(U, G))); expect([N.people.p.img, N.people.p.ev![0].img]).toEqual([T.people.p.img, T.people.p.ev![0].img]);
  const andre = readGedcom('0 HEAD\n0 @I1@ INDI\n1 NAME Bo /Li/\n1 OBJE\n2 FILE foto.jpg\n0 TRLR', 'x').T; expect(Object.values(andre.people)[0].rest).toEqual(['1 OBJE', '2 FILE foto.jpg']);
});

test('samme stedsnavn kan ha egne punkter, som følger med i GEDCOM og flettes inn', () => {
  const by = { lat: 60.5, lon: 5.25, name: 'Lia' }, hus = { lat: 60.51, lon: 5.26, name: 'Huset i Lia' }, note = { lat: 60.52, lon: 5.27 };
  const T = clean({ places: { Lia: by }, people: {
    a: { name: 'Ola Vik', ev: [{ t: 'birth', date: { y: 1900 }, place: 'Lia', at: { Lia: hus, Borte: by } }], note: 'Leide i Lia.', at: { Lia: note } },
    b: { name: 'Kari Dal', ev: [{ t: 'birth', date: { y: 1902 }, place: 'Lia' }] },
  } });
  expect(T.people.a.ev![0].at).toEqual({ Lia: hus }); // Punkter for steder som ikke står der, ryddes bort.
  expect(placeOf(T, 'Lia', T.people.a.ev![0].at)).toEqual(hus); expect(placeOf(T, 'Lia', T.people.b.ev![0].at)).toEqual(by);
  expect(spots(T).map(s => [s.lat, Object.keys(s.who)])).toEqual([[60.51, ['a']], [60.52, ['a']], [60.5, ['b']]]);
  const G = readGedcom(toGedcom(T), 'x').T, [a, b] = Object.values(G.people);
  expect([a.ev![0].at, a.at, a.note, b.ev![0].at, G.places]).toEqual([{ Lia: hus }, { Lia: note }, 'Leide i Lia.', undefined, { Lia: by }]);
  expect(toGedcom(readGedcom(toGedcom(G), 'x').T)).toBe(toGedcom(G));
  const only = readGedcom(toGedcom(clean({ people: T.people })), 'x').T; expect([only.places, Object.values(only.people)[0].ev![0].at]).toEqual([undefined, { Lia: hus }]);
});
