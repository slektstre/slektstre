// Felt som lagres når de endres, i sidepanelet og i familietabellene.
import { fmtDate, parseDate } from '../kjerne/datoer.ts';
import { drop, ensure, eventOf, setDate, stillTogether, YEAR } from '../kjerne/hendelser.ts';
import type { EventType, GDate, Holder, Id, Raw, Union, YearKey } from '../kjerne/typer.ts';
import { change } from './endringer.ts';
import { lager } from './lager.ts';
import { moveSpot } from './opplysninger.ts';

export const HOW = 'Skriv for eksempel 1948, 24.3.1948, mars 1948, ca. 1948 eller før 1948.';
/** Tekst til dato. null betyr tomt felt. Kaster en melding når teksten ikke kan forstås. */
export function dateIn(s: string): GDate | null { s = (s || '').trim(); if (!s) return null; const d = parseDate(s); if (!d || d.raw && !/^(FROM|TO|BET) /i.test(d.raw)) throw HOW; return d; }
export const dateOf = (o: Holder, t: EventType): GDate | undefined => eventOf(o, t)?.date;
export const dateText = (o: Holder, t: EventType): string => fmtDate(dateOf(o, t));
/** Likt innhold gir lik tekst, uansett rekkefølge på feltene. */
export const canon = (v: unknown): string => JSON.stringify(v, (_, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(q => [q, x[q]])) : x);
/** Setter et valgfritt felt, eller fjerner det når det er tomt. */
export function fresh<T extends object, K extends keyof T>(o: T, k: K, v: T[K] | '' | null | undefined): void { if (Array.isArray(v) ? v.length : v) o[k] = v as T[K]; else delete o[k]; }

const DATES = ['born', 'died', 'together', 'married', 'divorced'], CHECKS = ['ex', 'dead', 'wed'];
/** Feltet på en person (`p`) eller et par (`u`). `t` er hendelsen et sted eller en dato (`date`) hører til. Datoer med eget årstall på personen eller paret har egne navn. */
export interface Where { p?: Id | null; u?: Id; f: YearKey | 'date' | 'name' | 'sex' | 'aka' | 'place' | 'ex' | 'dead' | 'wed'; t?: EventType }
const owner = ({ p, u }: Where): Raw => u ? lager.T?.unions[u] : p ? lager.T?.people[p] : undefined;

/**
 * Lagringen av et felt, eller null når ingenting er endret. Kaster en melding når en dato ikke kan forstås.
 * `years` er for felt som bare viser årstallet: samme årstall er da ingen endring, så datoen ikke går tapt.
 */
export function plan(w: Where, value: string | boolean, years = false): (() => void) | null {
  const { f, t } = w, o = owner(w); if (!lager.edit || !o) return null;
  let v: Raw = typeof value === 'string' ? value.trim() : value;
  if (DATES.includes(f)) {
    const code = f === 'divorced' ? (o.ev?.some((x: Raw) => x.t === 'anul') && !o.ev.some((x: Raw) => x.t === 'div') ? 'anul' : 'div') : Object.keys(YEAR).find(k => YEAR[k] === f) as EventType;
    v = dateIn(v); if (canon(v) === canon(dateOf(o, code) || null) || years && v?.y === o[f] && Object.keys(v).join() === 'y') return null;
  } else if (f === 'date') { v = dateIn(v); if (canon(v) === canon(dateOf(o, t!) || null)) return null;
  } else {
    if (f === 'aka') v = v.split(';').map((s: string) => s.trim()).filter(Boolean);
    const now = CHECKS.includes(f) ? !!o[f] : f === 'aka' ? o.aka || [] : f === 'place' ? eventOf(o, t!)?.place || '' : o[f] || ''; if (canon(v) === canon(now)) return null;
  }
  return () => { if (owner(w)) change(() => {
    const o = owner(w);
    if (DATES.includes(f)) setDate(o, f as YearKey, v);
    else if (f === 'ex' && !v) stillTogether(o as Union);
    else if (f === 'place' || f === 'date') { const e = ensure(o, t!); if (f === 'place') moveSpot(e, e.place, v); fresh(e, f, v); drop(o, t!); }
    else if ((f === 'dead' || f === 'wed') && !v) { delete o[f]; const k = f === 'dead' ? 'death' : 'marr'; if (o.ev) o.ev = o.ev.filter((x: Raw) => x.t !== k); }
    else if (f === 'name' || f === 'ex') o[f] = v; else fresh(o, f, v);
  }); };
}
