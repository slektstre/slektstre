// Kilder i Digitalarkivet som passer til en person, og ferdig utfylte søk etter dem. Regner bare på treet og henter ingenting fra nettet.
// Digitalarkivet har ikke noe API, og robots.txt stenger ute KI-roboter. Derfor åpner brukeren lenkene selv.
import { eventOf, find, isDead } from './hendelser.ts';
import { index, other } from './modell.ts';
import { towns, type Town } from './kommuner.ts';
import { times } from './tid.ts';
import type { Ev, Holder, Id, Tree, Union } from './typer.ts';

export type LeadKind = 'bapt' | 'conf' | 'marr' | 'buri' | 'census' | 'emig';
/** Et forslag. `url` søker i avskriftene, `wide` det samme i hele landet, og `scan` finner de skannede bøkene. */
export interface Lead { kind: LeadKind; who: Id; union?: Id; from: number; to: number; towns: string[]; url: string; wide?: string; scan?: string; /** En kilde er alt lagt inn. */ have: boolean; why?: 'parents' | 'parentsBorn' | 'ownBorn' | 'partner' }
/** `none` sier hvorfor det ikke er noen forslag: personen kan være i live, mangler årstall, eller kildene er ikke åpnet ennå. */
export interface Leads { list: Lead[]; none?: 'alive' | 'year' | 'closed'; guess: boolean }

const SITE = 'https://www.digitalarkivet.no', LIST = { bapt: 'dp', conf: 'kf', marr: 'vi', buri: 'gr' } as const;
/** Folketellingene som kan søkes i, med numrene i søket. 1870 og 1885 gjelder bare byene. */
const CENSUS: Record<number, number> = { 1801: 13, 1865: 7, 1870: 6, 1875: 5, 1885: 4, 1891: 3, 1900: 2, 1910: 19, 1920: 18 };
export const TOWNS_ONLY = [1870, 1885];
/** Siste åpne år. Dåp er sperret i 100 år (åpent til og med 1929), konfirmasjon i 86, vigsel i 82 (åpent til og med 1949) og begravelse i 80. */
const OPEN = { bapt: (now: number) => Math.max(1929, now - 101), conf: (now: number) => now - 87, marr: (now: number) => Math.max(1949, now - 83), buri: (now: number) => now - 81 };
/** Fra skjemaet i 1877 har dåpen fødselsårene til foreldrene. */
const PARENTS_BORN = 1877;

type Query = Record<string, string | number | string[] | undefined>;
const link = (path: string, q: Query): string => {
  const s = new URLSearchParams(); for (const [k, v] of Object.entries(q)) for (const x of Array.isArray(v) ? v : [v]) if (x) s.append(k, `${x}`);
  return `${SITE}${path}?${s}`;
};
const PATRONYM = /(sen|søn|sønn|son|datter|dotter|dtr)\.?$/i;
/** Navnet slik det bør søkes etter. Hansen og Hansdatter blir begge Hans*, og Anna blir Ann*, som også finner Anne. Farsnavnet går foran gårdsnavnet, for det er det som oftest står i kirkeboken. */
export function searchName(name: string): { first: string; last: string; father: string } {
  const w = name.replace(/\(.*?\)|["«»?*]/g, ' ').split(/\s+/).filter(x => /\p{L}{2}/u.test(x)), first = w[0] || '', rest = w.slice(1), pat = rest.find(x => PATRONYM.test(x) && x.replace(PATRONYM, '').length > 1);
  const cut = first.replace(/[ae]$/i, ''), stem = pat?.replace(PATRONYM, '').replace(/s$/i, '');
  return { first: cut !== first && cut.length > 2 ? cut + '*' : first, last: stem ? stem + 's*' : rest.at(-1) || '', father: stem ? stem + '*' : '' };
}

type Span = [number, number];
/** Årene en dato kan gjelde. */
function when(o: Holder, t: Ev['t']): Span | null {
  const d = eventOf(o, t)?.date; if (!d?.y) return null; if (d.q === 'mellom') return [d.y, d.y2!];
  const y = d.y, alt = d.alt ?? y; return d.q === 'før' ? [y - 10, y] : d.q === 'etter' ? [y, y + 10] : d.q === 'ca' || d.unsure ? [Math.min(y, alt) - 5, Math.max(y, alt) + 5] : [y, y];
}
const bornIn = (T: Tree, p: Id, est: Record<Id, number>): Span | null => { const P = T.people[p], b = when(P, 'birth') || when(P, 'bapt'); return b || (est[p] ? [est[p] - 12, est[p] + 12] : null); };
const uniq = (l: Town[]): Town[] => [...new Map(l.map(t => [t.code, t])).values()].slice(0, 8);

export function leads(T: Tree, p: Id, now: number): Leads {
  const P = T.people[p], ix = index(T), est = times(T).est, b = bornIn(T, p, est), guess = !when(P, 'birth');
  if (!b) return { list: [], none: 'year', guess };
  if (!isDead(P) && !find(P, 'buri') && b[1] > now - 100) return { list: [], none: 'alive', guess };
  const us = ix.un[p].filter(u => other(T, u, p)), kids = ix.un[p].flatMap(u => T.unions[u].children), out: Lead[] = [];
  const at = (e: Ev | null | undefined): Town[] => { if (!e?.place) return []; const l = towns(e.place); return l.length ? l : towns((e.at?.[e.place] || T.places?.[e.place])?.name); };
  const near = (q: Id): Town[] => uniq([...T.people[q].ev || [], ...ix.un[q].flatMap(u => T.unions[u].ev || [])].flatMap(at));
  const home = uniq([...near(p), ...kids.flatMap(c => [find(T.people[c], 'birth'), find(T.people[c], 'bapt')].flatMap(at))]);
  /** Kommunen til hendelsene, og ellers alle vi vet at personen har hørt til. */
  const nearest = (...l: (Ev | undefined)[]): Town[] => { const t = uniq(l.flatMap(at)); return t.length ? t : home; };
  const end = when(P, 'death') || when(P, 'buri'), last = Math.min(end?.[1] ?? b[1] + 100, now), sex = (m: string, f: string) => P.sex === 'm' ? [m] : P.sex === 'f' ? [f] : [m, f];
  const add = (kind: LeadKind, [from, to]: Span, where: Town[], q: Query, more: Partial<Lead> = {}) => {
    const k = kind in LIST ? kind as keyof typeof LIST : null; if (k) to = Math.min(to, OPEN[k](now)); if (from > to) return;
    const years = kind === 'census' ? {} : { event_year_from: from, event_year_to: to }, m = where.map(t => t.code), all = link('/search/persons/advanced', { ...q, ...years });
    out.push({ kind, who: p, from, to, towns: where.map(t => t.name), url: m.length ? link('/search/persons/advanced', { ...q, ...years, 'm[]': m }) : all, have: false, ...(m.length ? { wide: all } : {}),
      ...(k && m.length ? { scan: link('/search/sources', { from, to, 'm[]': m, 'lt[]': LIST[k] }) } : {}), ...more });
  };
  const cited = (o: Holder, ...ts: Ev['t'][]) => ts.some(t => o.ev?.some(e => e.t === t && (e.src || e.img)));
  /** Dåpen. Barnet står ofte uten etternavn, så det er forelderen som skiller det fra andre. */
  const bapt = (c: Id, y: Span, why?: Lead['why']) => {
    const C = T.people[c], n = searchName(C.name), done = when(C, 'bapt'), par = ix.par[c] ? T.unions[ix.par[c]].partners : [], named = par.filter(x => searchName(T.people[x].name).first);
    const mum = named.find(x => T.people[x].sex === 'f'), dad = named.find(x => T.people[x].sex === 'm') || named.find(x => x !== mum), who = dad || mum, own = uniq([find(C, 'bapt'), find(C, 'birth')].flatMap(at));
    const kin = who ? { related_first_name: searchName(T.people[who].name).first, 'related_roles[]': who === mum ? 'mor' : T.people[who].sex === 'm' ? 'far' : undefined } : n.father && y[1] < 1900 ? { related_first_name: n.father, 'related_roles[]': 'far' } : { lastname: n.last };
    if (n.first) add('bapt', done || [y[0], y[1] + 1], own.length ? own : c === p ? home : uniq([...near(c), ...home]), { 'roles[]': 'barn', firstname: n.first, ...kin }, { who: c, have: cited(C, 'bapt', 'birth'), why });
  };
  const n = searchName(P.name), me = { firstname: n.first, lastname: n.last }, pu = ix.par[p], single = !pu || T.unions[pu].partners.length < 2;
  const mine = pu ? T.unions[pu].partners : [], unborn = mine.some(x => !T.people[x].born) && b[1] >= PARENTS_BORN;
  bapt(p, b, single ? 'parents' : unborn ? 'parentsBorn' : undefined);
  // Mangler fødselsåret, står det i dåpen til barna.
  if (guess) { const c = kids.filter(c => { const y = bornIn(T, c, est); return y && y[1] >= PARENTS_BORN && y[1] <= now - 100; })[0], y = c && bornIn(T, c, est); if (y) bapt(c, [Math.max(y[0], PARENTS_BORN), y[1]], 'ownBorn'); }
  if (!n.first || !n.last) return { list: out, ...(out.length ? {} : { none: 'closed' as const }), guess };

  if (last >= b[0] + 13) add('conf', when(P, 'conf') || [b[0] + 13, Math.min(b[1] + 20, last)], nearest(find(P, 'conf'), find(P, 'birth')), { 'roles[]': 'konfirmant', ...me }, { have: cited(P, 'conf') });
  const wed = (u: Id | null) => {
    const v: Union | null = u ? T.unions[u] : null, q = u && other(T, u, p), first = v ? Math.min(...v.children.map(c => bornIn(T, c, est)?.[1] ?? Infinity)) : Infinity, y = when(v || P, 'marr');
    if (y || last >= b[0] + 17) add('marr', y || [b[0] + 17, Math.min(last, b[1] + 60, first + 5)], nearest(find(v || P, 'marr')), { 'roles[]': sex('brudgom', 'brud'), ...me, ...(q ? { related_first_name: searchName(T.people[q].name).first } : {}) }, { ...(u ? { union: u } : { why: 'partner' }), have: cited(v || P, 'marr') });
  };
  if (us.length) us.forEach(wed); else if (!find(P, 'single')) wed(null);
  const grave = uniq([find(P, 'buri'), find(P, 'death')].flatMap(at));
  add('buri', end ? [end[0], end[1] + 1] : [b[0], last], grave.length ? grave : home, { 'roles[]': 'avdød', ...me }, { have: cited(P, 'buri', 'death') });
  for (const y of Object.keys(CENSUS).map(Number)) if (y >= b[0] && y <= last) {
    const slack = guess ? 0 : 3; add('census', [y, y], home, { 'jt[]': `${CENSUS[y]}`, ...me, birth_year_from: b[0] - slack, birth_year_to: b[1] + slack });
  }
  // Utvandrerprotokollene begynner i 1867. De er ordnet etter havnen og ikke hjemstedet, så stedet er ikke med.
  if (!grave.length && !end) add('emig', [Math.max(b[0], 1867), Math.min(last, 1930)], [], { 'sc[]': 'em', ...me, birth_year_from: b[0] - 3, birth_year_to: b[1] + 3 });
  // Det som mangler kilde, står først.
  out.sort((x, y) => +x.have - +y.have);
  return { list: out, ...(out.length ? {} : { none: 'closed' as const }), guess };
}
