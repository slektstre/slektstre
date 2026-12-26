import { expect, test } from 'vitest';
import { fmtDate, gedDate, parseDate } from '../datoer.ts';
import type { GDate } from '../typer.ts';

const DATOER: [string, GDate | null][] = [
  ['1780', { y: 1780 }], ['ca 1780', { y: 1780, q: 'ca' }], ['1780?', { y: 1780, unsure: true }], ['før 1800', { y: 1800, q: 'før' }], ['etter 3. mai 1799', { y: 1799, m: 5, d: 3, q: 'etter' }],
  ['12.3.1888', { y: 1888, m: 3, d: 12 }], ['1888-03-12', { y: 1888, m: 3, d: 12 }], ['mai 1800', { y: 1800, m: 5 }], ['31.12', { m: 12, d: 31 }],
  ['1780 eller 1790', { y: 1780, alt: 1790, unsure: true }], ['1780/81', { y: 1780, alt: 1781, unsure: true }], ['1700-1710', { y: 1700, q: 'mellom', y2: 1710 }], ['BET 1700 AND 1710', { y: 1700, q: 'mellom', y2: 1710 }],
  ['30. feb 1700', { y: 1700, raw: '30. feb 1700' }], ['ved juletider', { raw: 'ved juletider' }], ['', null],
];
test.each(DATOER)('leser «%s»', (s, d) => expect(parseDate(s)).toEqual(d));
test.each(DATOER.filter(([, d]) => d))('«%s» er den samme etter norsk tekst og GEDCOM', (_, d) => {
  expect(parseDate(fmtDate(d))).toEqual(d);
  expect(parseDate(gedDate(d!))).toEqual(d);
});
