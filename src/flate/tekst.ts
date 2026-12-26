// Navn og år slik de vises i grensesnittet.
import { exact, fmtDate } from '../kjerne/datoer.ts';
import { eventOf, YEAR } from '../kjerne/hendelser.ts';
import { index } from '../kjerne/modell.ts';
import type { Add } from '../tilstand/handlinger.ts';
import type { EventType, Holder, Id, Tree, Union } from '../kjerne/typer.ts';

export const nm = (T: Tree, p: Id): string => T.people[p]?.name || 'Uten navn';
/** Årstallet slik det vises: usikre år merkes. † betyr død, men uten kjent år. */
export function yr(o: Holder, t: EventType, short = false): string {
  const d = eventOf(o, t)?.date, y = o[YEAR[t]];
  if (!y) return t === 'death' && o.dead ? '†' : '';
  if (!d || exact(d) || d.raw && !d.q) return `${y}`;
  return short || d.q === 'mellom' || d.alt || d.unsure && !d.q ? `${y}?` : `${d.q === 'ca' ? 'ca.' : d.q} ${y}`;
}
export const spans = (b: string, d: string): string => b ? (d ? `${b}–${d}` : `f. ${b}`) : d === '†' ? d : d ? `d. ${d}` : '';
/** Levetiden, i kortform når den lange tar for mye plass. */
export function span(T: Tree, p: Id): string {
  const P = T.people[p], s = spans(yr(P, 'birth'), yr(P, 'death')); return s.length > 20 ? spans(yr(P, 'birth', true), yr(P, 'death', true)) : s;
}
/** Deler teksten ved nettadressene: [tekst, adresse eller null]. Skilletegn etter adressen hører til setningen, også en parentes som ikke åpnes i den. */
export function webBits(s: string): [string, string | null][] {
  const out: [string, string | null][] = []; let at = 0;
  for (const m of s.matchAll(/(?<![\p{L}\p{N}@/.])(?:https?:\/\/|www\.)[^\s<>"«»]+/giu)) {
    let u = m[0];
    while (/[.,;:!?'’”*]$/.test(u) || u.endsWith(')') && u.split(')').length > u.split('(').length || u.endsWith(']') && !u.includes('[')) u = u.slice(0, -1);
    const href = /^www\./i.test(u) ? `https://${u}` : u; if (!URL.canParse(href)) continue;
    if (m.index > at) out.push([s.slice(at, m.index), null]);
    out.push([u, href]); at = m.index + u.length;
  }
  if (at < s.length) out.push([s.slice(at), null]);
  return out;
}
/** Har personen kilder, bilder eller nettadresser i et notat? Det som står på et par, gjelder begge. `un` er parene personen er med i. */
export function documented(T: Tree, p: Id, un: Id[]): boolean {
  const web = (s?: string) => !!s && webBits(s).some(b => b[1]), has = (o: Pick<Holder, 'src' | 'img' | 'note'> & { v?: string }) => !!(o.src?.length || o.img?.length) || web(o.note) || web(o.v);
  return [T.people[p], ...un.map(u => T.unions[u])].some(o => has(o) || o.ev?.some(has));
}
export interface Hit { p: Id; name: string; aka?: string; span: string }
/** Personer der navnet eller et alternativt navn inneholder teksten. */
export function search(T: Tree, text: string, max = 12): Hit[] {
  const q = text.trim().toLowerCase(), has = (s: string) => s.toLowerCase().includes(q), out: Hit[] = []; if (!q) return out;
  for (const p of Object.keys(T.people)) { const name = nm(T, p), aka = has(name) ? undefined : T.people[p].aka?.find(has); if (has(name) || aka) out.push({ p, name, aka, span: span(T, p) }); if (out.length === max) break; }
  return out;
}
export const pair = (T: Tree, u: Id): string => T.unions[u].partners.map(p => nm(T, p)).join(' og ');
export const EVN: Record<EventType, string> = { birth: 'Født', death: 'Død', bapt: 'Døpt', conf: 'Konfirmert', buri: 'Gravlagt', occu: 'Yrke', resi: 'Bosted', farm: 'Bruker av gård', single: 'Aldri gift', marr: 'Gift', event: 'Hendelse', cohab: 'Samboere', div: 'Skilt', anul: 'Annullert' };
export const ADD: Record<Add, string> = { partner: '+ Partner', child: '+ Barn', sibling: '+ Søsken', parent: '+ Foreldre' };
export function adds(T: Tree, p: Id): Add[] { const pu = index(T).par[p]; return ['partner', 'child', ...(pu ? ['sibling' as const] : []), ...(!pu || T.unions[pu].partners.length < 2 ? ['parent' as const] : [])]; }
export const initials = (s: string): string => { const w = s.trim().split(/\s+/).filter(Boolean); return ((w[0]?.[0] || '?') + (w.length > 1 ? w.at(-1)![0] : '')).toUpperCase(); };
/** Hva slutten på forholdet heter. «Skilt» passer bare for dem som har vært gift. */
export const parted = (v: Union): string => v.ev?.some(e => e.t === 'anul') ? 'Annullert' : v.together && !v.married && !v.wed ? 'Slutt' : 'Skilt';
/** Samboere, gift og skilt, med datoer. */
export function bond(v: Union): string[] {
  const marr = eventOf(v, 'marr'), out: string[] = [];
  if (v.together) out.push(`Samboere fra ${fmtDate(eventOf(v, 'cohab')?.date)}`);
  if (v.married || v.wed) out.push(['Gift', fmtDate(marr?.date)].filter(Boolean).join(' ') + (marr?.place ? `, ${marr.place}` : ''));
  if (v.ex) out.push(`${parted(v)}${v.divorced ? ' ' + v.divorced : ''}`);
  return out;
}
