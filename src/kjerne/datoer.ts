// Datoer: tolking, norsk tekst og GEDCOM.
import { line, yearOf } from './felles.ts';
import type { GDate, Raw } from './typer.ts';
type Plain = GDate & { bad?: boolean };

// En dato er { y, m, d, q, y2, alt, unsure, raw }. Alt er valgfritt. raw finnes bare når teksten sier mer enn feltene.
export const MONTHS = ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'desember'], GEDM = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
export const MWORDS = MONTHS.map((m, i) => [m, ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'][i]]);
export const monthOf = (w: string): number => { w = w.toLowerCase(); const i = w.length < 3 ? -1 : MWORDS.findIndex(l => l.some(m => m.startsWith(w))); return i + 1; };
export const dayOk = (y: number | null, m: number, d: number): boolean => m >= 1 && m <= 12 && (!d || d >= 1 && d <= new Date(Date.UTC(y || 2000, m, 0)).getUTCDate());
export const anyYear = (s: unknown): number | null => { const m = String(s).match(/(?<!\d)(\d{3,4})(?![\d/]*\d)(?!\s*B\.?C)/i); return m ? yearOf(m[1]) : null; };
export function cleanDate(v: Raw): GDate | null {
  if (!v || typeof v !== 'object') return null; const o: GDate = {}, y = yearOf(v.y), m = +v.m, d = +v.d;
  if (y) o.y = y; if (Number.isInteger(m) && dayOk(y, m, 0)) { o.m = m; if (d && Number.isInteger(d) && dayOk(y, m, d)) o.d = d; } if (!y && !o.d) delete o.m;
  if (y && ['ca', 'før', 'etter'].includes(v.q)) o.q = v.q; if (y && v.q === 'mellom' && yearOf(v.y2)) { o.q = 'mellom'; o.y2 = yearOf(v.y2)!; }
  if (y && yearOf(v.alt)) o.alt = yearOf(v.alt)!; if (v.unsure || o.alt) o.unsure = true; if (v.raw) o.raw = line(v.raw, 200);
  return y || o.m || o.raw ? o : null;
}
// Leser datoer slik folk skriver dem, slik Brother's Keeper gjør det, og slik GEDCOM krever.
export function parseDate(s: unknown): GDate | null {
  const raw = String(s ?? '').replace(/@#D[^@]*@/g, '').replace(/\s+/g, ' ').trim(); if (!raw) return null;
  const lost = () => cleanDate({ y: anyYear(raw), raw }); let t = raw.toUpperCase(), m: RegExpMatchArray | null; const o: GDate = {};
  const plain = (t: string): Plain | null => {
    let m: RegExpMatchArray | null, y: string | number | undefined, a: string | number | undefined, b: string | number | undefined;
    if (m = t.match(/^(\d{3,4})$/)) return { y: +m[1] };
    if (m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)) [, y, b, a] = m;
    else if (m = t.match(/^(\d{1,2})[./ -]+(\d{1,2})[./ -]+(\d{3,4})$/)) [, a, b, y] = m;
    else if (m = t.match(/^(\d{1,2})[./](\d{1,2})\.?$/)) [, a, b] = m;
    else if ((m = t.match(/^(?:(\d{1,2})\.? ?)?([A-ZÆØÅ]{3,})\.? ?(\d{3,4})?$/)) && monthOf(m[2]) && (m[1] || m[3])) { a = m[1]; b = monthOf(m[2]); y = m[3]; }
    else return null;
    a = +a || 0; b = +b!; y = +y! || 0; if (!b && !a && y) return { y }; if (!dayOk(y, b, a) || !y && !a) return y ? { y, bad: true } : null;
    return { ...(y ? { y } : {}), m: b, ...(a ? { d: a } : {}) };
  };
  if (m = raw.match(/^INT (.+?) ?\((.*)\)$/i)) { // Vår egen utvidede form: INT 1780 (eller 1790, usikker)
    const base = plain(m[1].toUpperCase()); if (!base?.y) return lost(); const words = m[2].split(/, ?/); let x: RegExpMatchArray | null;
    for (const w of words) { if (w === 'usikker') base.unsure = true; else if (['ca', 'før', 'etter'].includes(w)) base.q = w as GDate['q']; else if (x = w.match(/^eller (\d{3,4})$/)) base.alt = +x[1]; else if (x = w.match(/^mellom \d+ og (\d{3,4})$/)) { base.q = 'mellom'; base.y2 = +x[1]; } else return cleanDate({ ...base, bad: 0, raw: m[2] }); }
    return cleanDate(base);
  }
  if (m = t.match(/^FROM (.+?)(?: TO (.+))?$/)) { const a = plain(m[1]), b = m[2] ? plain(m[2]) : null; return a?.y ? cleanDate({ y: a.y, m: a.m, d: a.d, ...(b?.y ? { q: 'mellom', y2: b.y } : { q: 'etter' }), raw }) : lost(); }
  if (m = t.match(/^TO (.+)$/)) { const a = plain(m[1]); return a?.y ? cleanDate({ ...a, q: 'før', raw }) : lost(); }
  if (m = t.match(/^(?:BET|BETWEEN|MELLOM) (.+?) (?:AND|OG) (.+)$/)) { const a = plain(m[1]), b = plain(m[2]); return a?.y && b?.y ? cleanDate({ ...a, q: 'mellom', y2: b.y, ...(a.m || b.m ? { raw } : {}) }) : lost(); }
  if (m = t.match(/^\(([^()]*[^()? ])\)$/)) { const a = parseDate(raw.slice(1, -1)); return a?.raw ? cleanDate({ ...a, raw: raw.slice(1, -1).trim() }) : a; }
  const take = (re: RegExp, k: 'q' | 'unsure', v: string | boolean) => { if (re.test(t)) { Object.assign(o, { [k]: v }); t = t.replace(re, '').trim(); } };
  const CA = 'CA|CIRKA|OMKR|OMKRING|OMTRENT|RUNDT|ABT|ABOUT|EST|CAL';
  if (m = t.match(/^(\d{4}) ?(?:\((\d{4}) ?\??\)|\/ ?(\d{4}|\d{2})|ELLER (\d{4}))\??$/)) { const a = m[2] || m[3] || m[4], y = +m[1]; let b = +a; if (a.length === 2) { b += y - y % 100; if (b < y) b += 100; } return cleanDate({ y, alt: b, unsure: true }); }
  take(new RegExp(`^(?:(?:${CA})(?=[. \\d])\\.?|~) ?`), 'q', 'ca'); take(new RegExp(` ?\\(?\\b(?:${CA})\\.?\\)?$`), 'q', 'ca');
  take(/^(?:(?:FØR|BEF|BEFORE)(?=[. \d])\.?|<) ?/, 'q', 'før'); take(/^(?:(?:ETT|ETTER|AFT|AFTER)(?=[. \d])\.?|>) ?/, 'q', 'etter'); take(/ ?(?:\(\?\)|\?)$/, 'unsure', true);
  if (!o.q && (m = t.match(/^(\d{4}) ?(?:-|–|\.) ?(\d{4})$/))) return cleanDate({ y: +m[1], q: 'mellom', y2: +m[2], ...o });
  const p = plain(t); if (!p) return lost(); const bad = p.bad; delete p.bad; return cleanDate({ ...p, ...o, ...(bad ? { raw } : {}) });
}
export const HOW = 'Skriv for eksempel 1948, 24.3.1948, mars 1948, ca. 1948 eller før 1948.';
/** Tekst til dato. null betyr tomt felt. Kaster en melding når teksten ikke kan forstås. */
export function dateIn(s: string): GDate | null { s = (s || '').trim(); if (!s) return null; const d = parseDate(s); if (!d || d.raw && !/^(FROM|TO|BET) /i.test(d.raw)) throw HOW; return d; }
// Norsk tekst. parseDate leser den tilbake til samme dato.
export function fmtDate(d: GDate | null | undefined): string {
  if (!d) return ''; if (d.raw) return d.raw; const day = [d.d && d.d + '.', d.m && MONTHS[d.m - 1], d.y].filter(Boolean).join(' ');
  const s = d.alt ? `${day} eller ${d.alt}` : d.q === 'mellom' ? `mellom ${day} og ${d.y2}` : (d.q ? (d.q === 'ca' ? 'ca. ' : d.q + ' ') : '') + day; return s + (d.unsure && !d.alt ? '?' : '');
}
export function gedDate(d: GDate): string {
  if (d.raw && /^(FROM|TO|BET) /i.test(d.raw)) return d.raw; if (d.raw) return d.y ? `INT ${d.y} (${d.raw})` : `(${d.raw})`;
  const day = [d.d, d.m && GEDM[d.m - 1], d.y].filter(Boolean).join(' '); if (!d.y) return `(${String(d.d).padStart(2, '0')}.${String(d.m).padStart(2, '0')})`;
  const plainQ = ({ ca: 'ABT ', før: 'BEF ', etter: 'AFT ' } as Record<string, string>)[d.q || ''] || '';
  if (d.unsure || d.q === 'mellom' && d.m) return `INT ${day} (${[d.q === 'mellom' ? `mellom ${d.y} og ${d.y2}` : d.q, d.alt && `eller ${d.alt}`, d.unsure && 'usikker'].filter(Boolean).join(', ')})`;
  return d.q === 'mellom' ? `BET ${d.y} AND ${d.y2}` : plainQ + day;
}
export const exact = (d: GDate | null | undefined): boolean => !!d && !!d.y && !d.q && !d.alt && !d.unsure && !d.raw;
export const same = (a: unknown, b: unknown): boolean => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
export type DateSpan = [number, number] | null;
/** Tidligste og seneste tidspunkt en dato kan bety, i dager. Slik gir usikre år ikke falske varsler. */
export function reach(d: GDate | null | undefined): DateSpan {
  if (!d?.y) return null; const day = (y: number, m: number, k: number) => y * 372 + (m - 1) * 31 + k, { y, m, d: k } = d; let a = day(y, m || 1, k || 1), b = day(y, m || 12, k || 31);
  if (d.q === 'ca') { a -= 3720; b += 3720; } if (d.q === 'før') a = -Infinity; if (d.q === 'etter') b = Infinity; if (d.y2) b = day(d.y2, 12, 31);
  if (d.alt) { a = Math.min(a, day(d.alt, 1, 1)); b = Math.max(b, day(d.alt, 12, 31)); } if (d.unsure && !d.alt) { a -= 1860; b += 1860; } return [a, b];
}
