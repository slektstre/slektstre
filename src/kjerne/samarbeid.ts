// Fletting av to utgaver av samme tre, når to har arbeidet hver for seg. `base` er den siste felles utgaven.
// Det bare én har endret, tas med. Har begge endret det samme ulikt, avgjør et valg. Ingenting gjettes, og ingenting forsvinner uten at det er sagt fra.
import { fmtDate } from './datoer.ts';
import { arr } from './felles.ts';
import { eventOf, find } from './hendelser.ts';
import { clean, nextO } from './modell.ts';
import type { Answers, Clash, Ev, EventType, GDate, Holder, Id, Own, Person, Place, Raw, Share, Side, Together, Tree, Twin, Union } from './typer.ts';

const copy = <V>(v: V): V => v === undefined ? v : JSON.parse(JSON.stringify(v));
/** Teksten er lik når innholdet er likt, uansett rekkefølgen på feltene. */
const str = (v: unknown): string => JSON.stringify(v ?? null, (_, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a < b ? -1 : 1)) : x);
const eq = (a: unknown, b: unknown): boolean => str(a) === str(b);
const set = (l: Id[] | undefined): string => [...l || []].sort().join('|');
const keysOf = (...l: (object | undefined)[]): string[] => [...new Set(l.flatMap(o => Object.keys(o || {})))];

// ---------- Hendelser ----------
/** Hendelsene det bare er én av, og som årstallene hører til. */
const YEARS: Record<'p' | 'u', EventType[]> = { p: ['birth', 'death'], u: ['cohab', 'marr', 'div', 'anul'] };
/** Hendelser det vanligvis er én av i et liv. Har begge lagt inn hver sin, er det den samme. */
const LONE: EventType[] = ['bapt', 'conf', 'buri', 'single'];
const LIKE = ['v', 'place', 'date', 'note'] as const;

function yearly(o: Holder | undefined, t: EventType): Ev | undefined {
  const e = o && eventOf(o, t); if (!e) return undefined;
  return t === 'anul' && !e.date && o.divorced && !find(o, 'div') ? { ...e, date: { y: o.divorced } } : e;
}
/** Hvilken hendelse i S som er den samme som hver av dem i B. Hendelser har ikke id-er. */
function align(B: Ev[], S: Ev[]): Map<number, number> {
  const m = new Map<number, number>(), used = new Set<number>(), free = (t: EventType) => S.flatMap((e, i) => e.t === t && !used.has(i) ? [i] : []), left = () => B.flatMap((_, i) => m.has(i) ? [] : [i]), pair = (b: number, s: number) => { m.set(b, s); used.add(s); };
  for (const b of left()) { const s = free(B[b].t).find(i => eq(S[i], B[b])); if (s !== undefined) pair(b, s); }
  const near = left().flatMap(b => free(B[b].t).map(s => ({ b, s, n: LIKE.filter(k => B[b][k] && eq(B[b][k], S[s][k])).length }))).filter(x => x.n).sort((x, y) => y.n - x.n);
  for (const { b, s } of near) if (!m.has(b) && !used.has(s)) pair(b, s);
  for (const b of left()) { const s = free(B[b].t); if (s.length === 1 && left().filter(i => B[i].t === B[b].t).length === 1) pair(b, s[0]); }
  return m;
}
const onlyYear = (d?: GDate): boolean => !!d && Object.keys(d).join() === 'y';
/** Den nøyaktige av to datoer i samme år, når den andre bare er årstallet. */
const finer = (a?: GDate, b?: GDate): GDate | null => a && b && a.y === b.y ? onlyYear(a) ? b : onlyYear(b) ? a : null : null;
/** To nye hendelser som utfyller hverandre uten å si imot hverandre. */
const agree = (a: Ev, b: Ev): boolean => a.t === b.t && ['v', 'place'].some(k => a[k as 'v'] && a[k as 'v'] === b[k as 'v']) && LIKE.every(k => !a[k] || !b[k] || eq(a[k], b[k]) || k === 'date' && finer(a.date, b.date)) && (!a.rest || !b.rest || eq(a.rest, b.rest));

// ---------- Hvem som hører sammen ----------
/** Alle koblingene en person har. */
function links(T: Tree): Map<Id, Set<string>> {
  const m = new Map<Id, Set<string>>(), add = (p: Id, s: string) => { let l = m.get(p); if (!l) m.set(p, l = new Set()); l.add(s); };
  for (const [u, v] of Object.entries(T.unions)) { for (const c of v.children) { add(c, `barn|${u}`); for (const p of v.partners) add(p, `forelder|${c}`); } for (const p of v.partners) { add(p, `partner|${u}`); for (const q of v.partners) if (q !== p) add(p, `med|${q}`); } }
  for (const [q, P] of Object.entries(T.people)) for (const p of (P.altPar || []).flat()) add(p, `oppgitt|${q}`);
  return m;
}
const parents = (T: Tree): Map<Id, Id> => new Map(Object.entries(T.unions).flatMap(([u, v]) => v.children.map((c): [Id, Id] => [c, u])));
const swap = (l: Id[], a: Id, b: Id): Id[] => l.map(x => x === a ? b : x);
function rename(T: Tree, a: Id, b: Id): void {
  T.people = Object.fromEntries(Object.entries(T.people).map(([k, P]) => [k === a ? b : k, P]));
  for (const P of Object.values(T.people)) if (P.altPar) P.altPar = P.altPar.map(l => swap(l, a, b));
  for (const v of Object.values(T.unions)) { v.partners = swap(v.partners, a, b); v.children = swap(v.children, a, b); }
}
const renameUnion = (T: Tree, a: Id, b: Id): void => { T.unions = Object.fromEntries(Object.entries(T.unions).map(([k, v]) => [k === a ? b : k, v])); };
/** Tar en slettet person inn igjen i S, med koblingene fra B. Navnet og resten er som i B, så det den andre har endret, vinner. */
function restore(S: Tree, B: Tree, back: Id[]): void {
  for (const p of back) S.people[p] = copy(B.people[p]);
  const at = parents(S), gone = new Set(back);
  for (const [u, b] of Object.entries(B.unions)) {
    if (![...b.partners, ...b.children].some(p => gone.has(p))) continue;
    let v = S.unions[u];
    if (!v) {
      // `clean` førte vielsen på den som var igjen. Nå er paret tilbake.
      const F = clean({ people: B.people, unions: { [u]: { ...b, partners: b.partners.filter(p => S.people[p] && !gone.has(p)), children: [] } } });
      for (const p of b.partners) { const P = S.people[p]; if (!P?.ev || gone.has(p)) continue; const extra = arr(F.people[p].ev).filter(e => !B.people[p].ev?.some(x => eq(x, e))); P.ev = P.ev.filter(e => !extra.some(x => eq(x, e))); }
      v = S.unions[u] = { ...copy(b), partners: b.partners.filter(p => S.people[p]), children: [] };
      for (const c of b.children) if (S.people[c] && !at.has(c)) { v.children.push(c); at.set(c, u); }
      continue;
    }
    for (const p of b.partners) if (gone.has(p) && !v.partners.includes(p) && v.partners.length < 2) v.partners.push(p);
    for (const c of b.children) if (gone.has(c) && !at.has(c)) { v.children.push(c); at.set(c, u); }
  }
}
function drop(T: Tree, ids: Set<Id>): void {
  for (const p of ids) delete T.people[p];
  for (const v of Object.values(T.unions)) { v.partners = v.partners.filter(p => !ids.has(p)); v.children = v.children.filter(p => !ids.has(p)); }
}
/** Personene i en ring der noen er sin egen forfader, eller null. */
function ring(T: Tree): Id[] | null {
  const at = parents(T), done = new Set<Id>();
  for (const start of Object.keys(T.people)) {
    if (done.has(start)) continue; const path: Id[] = [], on = new Set<Id>(), st: { p: Id; next: Id[] }[] = [], go = (p: Id) => { path.push(p); on.add(p); st.push({ p, next: [...T.unions[at.get(p)!]?.partners || []] }); };
    for (go(start); st.length;) { const top = st[st.length - 1], q = top.next.pop(); if (q === undefined) { st.pop(); path.pop(); on.delete(top.p); done.add(top.p); } else if (on.has(q)) return path.slice(path.indexOf(q)); else if (!done.has(q)) go(q); }
  }
  return null;
}

// ---------- Personer som kan være lagt inn av begge ----------
function twins(B: Tree, M: Tree, N: Tree): Twin[] {
  const near = (T: Tree) => { const m = new Map<Id, Set<string>>(), add = (p: Id, s: string) => { let l = m.get(p); if (!l) m.set(p, l = new Set()); l.add(s); }; for (const v of Object.values(T.unions)) { for (const p of v.partners) { for (const c of v.children) { add(p, 'barn|' + c); add(c, 'forelder|' + p); } for (const q of v.partners) if (q !== p) add(p, 'partner|' + q); } for (const c of v.children) for (const d of v.children) if (c !== d) add(c, 'søsken|' + d); } return m; };
  const nm = near(M), nn = near(N), words = (s: string) => s.toLowerCase().split(/\s+/).filter(Boolean), fits = (a?: number | null, b?: number | null) => !a || !b || a === b, news = (T: Tree, O: Tree) => Object.keys(T.people).filter(p => !B.people[p] && !O.people[p]);
  const theirs = news(N, M);
  return news(M, N).flatMap(p => theirs.filter(q => {
    const a = M.people[p], b = N.people[q], x = words(a.name), y = words(b.name); if (a.sex && b.sex && a.sex !== b.sex) return false;
    if (x.length && x.join(' ') === y.join(' ') && fits(a.born, b.born) && fits(a.died, b.died)) return true;
    // Samme plass i slekten. Da holder det at fornavnet er likt eller mangler, også når årstallene er ulike.
    const s = nn.get(q); return !!s && [...nm.get(p) || []].some(k => s.has(k)) && (!x.length || !y.length || x[0] === y[0]);
  }).map(q => ({ mine: p, theirs: q })));
}

/**
 * Fletter `mine` og `theirs`, som begge bygger på `base`. Endrer ingen av dem.
 * `clashes` er det som krever et valg, og `twins` personer som kan være lagt inn av begge. Gi svarene i `answers` og kjør på nytt til `done` er sann.
 * Et svar kan gi nye spørsmål. Til alt er besvart, står det `mine` sier i `T`, og det den ene har slettet og den andre endret, beholdes.
 */
export function mergeTogether(base: Tree, mine: Tree, theirs: Tree, answers: Answers = {}): Together {
  let B = clean(copy(base)), M = clean(copy(mine)), N = clean(copy(theirs)); const clashes: Clash[] = [], picks = answers.pick || {};
  const who = (p: Id): string => { const P = M.people[p] || N.people[p] || B.people[p]; return P?.name || 'Uten navn'; }, names = (l?: Id[]): string => (l || []).map(who).join(' og ');
  /** Fører opp et valg, og svarer med det som er valgt, eller `keep` så lenge ingenting er valgt. */
  const ask = (c: Omit<Clash, 'pick'>, keep: Side = 'mine'): Side | 'both' => { let v: Side | 'both' | undefined = Object.hasOwn(picks, c.key) ? picks[c.key] : undefined; if (v === 'both' && !c.both) v = undefined; clashes.push({ ...c, ...(v ? { pick: v } : {}) }); return v ?? keep; };

  // Personer brukeren har sagt er den samme, får samme id.
  const pairs = twins(B, M, N), same = answers.same || {}, taken = new Set<Id>();
  for (const { mine: p, theirs: q } of pairs) if (same[q] === p && !taken.has(p) && !taken.has(q)) { rename(N, q, p); taken.add(p); taken.add(q); }
  const open = pairs.filter(x => !(x.theirs in same) && !taken.has(x.mine) && !taken.has(x.theirs));

  // Slettede personer. Har den andre endret dem eller knyttet noe til dem, må noen velge.
  {
    const lb = links(B), lm = links(M), ln = links(N), gone = new Set<Id>(), back: Record<Side, Id[]> = { mine: [], theirs: [] };
    for (const p of Object.keys(B.people)) {
      const m = M.people[p], n = N.people[p]; if (m && n) continue; if (!m && !n) { gone.add(p); continue; }
      const side: Side = m ? 'theirs' : 'mine', b = B.people[p], now = m || n, more = [...(m ? lm : ln).get(p) || []].some(s => !lb.get(p)?.has(s));
      if (!more && eq({ ...now, o: 0 }, { ...b, o: 0 })) { gone.add(p); continue; }
      const kept = more ? 'Endret, eller knyttet til flere' : 'Endret', v = ask({ key: `p|${p}|gone`, kind: 'p', id: p, what: 'gone', base: b.name, mine: m ? kept : 'Slettet', theirs: n ? kept : 'Slettet' }, m ? 'mine' : 'theirs');
      if (v === side) gone.add(p); else back[side].push(p);
    }
    restore(M, B, back.mine); restore(N, B, back.theirs); for (const T of [B, M, N]) drop(T, gone);
    B = clean(B); M = clean(M); N = clean(N);
  }

  // Par som begge har lagt inn, får samme id.
  {
    const fresh = (T: Tree, O: Tree) => Object.keys(T.unions).filter(u => !B.unions[u] && !O.unions[u]), of = (T: Tree, k: string) => Object.keys(T.unions).filter(u => T.unions[u].partners.length === 2 && set(T.unions[u].partners) === k);
    for (const [S, O] of [[N, M], [M, N]]) for (const u of fresh(S, O)) { const k = set(S.unions[u].partners), l = of(O, k); if (S.unions[u].partners.length === 2 && l.length === 1 && !S.unions[l[0]] && of(S, k).length === 1) renameUnion(S, u, l[0]); }
    // Et barn har bare ett foreldrepar. Har begge lagt inn foreldre, og den ene har alle den andre har, er det samme par.
    const at = parents(M), have = new Set(fresh(M, N));
    for (const u of fresh(N, M)) for (const c of N.unions[u].children) {
      const w = at.get(c); if (!w || !have.has(w) || B.people[c] && parents(B).has(c)) continue; const a = M.unions[w].partners, b = N.unions[u].partners, all = new Set([...a, ...b]);
      const joined = all.size === Math.max(a.length, b.length) || all.size === 2 && picks[`p|${c}|parents`] === 'both'; if (!joined) continue;
      if (all.size > Math.max(a.length, b.length)) clashes.push({ key: `p|${c}|parents`, kind: 'p', id: c, what: 'parents', base: '', mine: names(a), theirs: names(b), both: names([...all]), pick: 'both' });
      renameUnion(N, u, w); have.delete(w); break;
    }
  }

  const three = <V>(b: V, m: V, n: V, no: () => V): V => eq(m, n) || eq(b, n) ? m : eq(b, m) ? n : no();
  /** Ett felt. `show` er slik verdien vises for den som skal velge. */
  const field = <V>(at: Pick<Clash, 'key' | 'kind' | 'id' | 'what'>, b: V, m: V, n: V, show: (v: V) => string): V => three(b, m, n, () => ask({ ...at, base: show(b), mine: show(m), theirs: show(n) }) === 'theirs' ? n : m);
  const plain = (v: unknown): string => String(v ?? '');
  /** Lister der rekkefølgen ikke betyr noe. En kilde begge har rettet ulikt, blir stående i begge utgavene. */
  const list = <V>(b: V[] = [], m: V[] = [], n: V[] = []): V[] => { const sb = new Set(b.map(str)), sm = new Set(m.map(str)), sn = new Set(n.map(str)); return [...m.filter(x => !sb.has(str(x)) || sn.has(str(x))), ...n.filter(x => !sb.has(str(x)) && !sm.has(str(x)))]; };
  type At = { key: string; kind: 'p' | 'u'; id: Id; pre: string };
  const place = (p?: Place): string => p ? `${p.name ? p.name + ' ' : ''}(${p.lat}, ${p.lon})` : '';
  const own = (a: At, b?: Own, m?: Own, n?: Own): Own => Object.fromEntries(keysOf(m, n).flatMap(k => { const v = field({ key: `${a.key}|at|${k}`, kind: a.kind, id: a.id, what: a.pre + 'at' }, b?.[k], m?.[k], n?.[k], x => x ? `${k}: ${place(x)}` : ''); return v ? [[k, v]] : []; }));
  function note(a: At, b = '', m = '', n = '', max: number): string {
    return three(b, m, n, () => {
      // Den ene har alt den andre har skrevet.
      if (m.includes(n) && n.includes(b) && n) return m; if (n.includes(m) && m.includes(b) && m) return n;
      const both = !m || !n ? '' : b && m.startsWith(b) && n.startsWith(b) ? `${m}\n${n.slice(b.length).trim()}` : `${m}\n\n${n}`;
      const v = ask({ key: `${a.key}|note`, kind: a.kind, id: a.id, what: a.pre + 'note', base: b, mine: m, theirs: n, ...(both && both.length <= max ? { both } : {}) }); return v === 'both' ? both : v === 'theirs' ? n : m;
    });
  }
  const say = (e?: Ev): string => e ? [fmtDate(e.date), e.place, e.v, e.note].filter(Boolean).join(', ') || 'Ja' : 'Fjernet';
  function event(a: At, b: Ev | undefined, m: Ev | undefined, n: Ev | undefined): Ev | undefined {
    if (!m || !n) { if (!b) return m || n; if (!m && !n || eq(b, m || n)) return undefined; return ask({ key: a.key, kind: a.kind, id: a.id, what: a.pre.slice(0, -1), base: say(b), mine: say(m), theirs: say(n) }, m ? 'mine' : 'theirs') === 'theirs' ? n : m; }
    const at = (k: string) => ({ key: `${a.key}|${k}`, kind: a.kind, id: a.id, what: a.pre + k }), o: Raw = { t: m.t };
    o.date = (!b?.date || onlyYear(b.date)) && !eq(b?.date, m.date) && !eq(b?.date, n.date) && finer(m.date, n.date) || field(at('date'), b?.date, m.date, n.date, fmtDate);
    for (const k of ['place', 'v'] as const) o[k] = field(at(k), b?.[k], m[k], n[k], plain);
    o.note = note(a, b?.note, m.note, n.note, 4000); o.src = list(b?.src, m.src, n.src); o.img = list(b?.img, m.img, n.img); o.at = own(a, b?.at, m.at, n.at); o.rest = field(at('rest'), b?.rest, m.rest, n.rest, l => (l || []).join('\n'));
    return o;
  }
  function events(kind: 'p' | 'u', id: Id, b: Holder | undefined, m: Holder, n: Holder): Ev[] {
    const out: Ev[] = [], put = (e?: Ev) => { if (e) out.push(e); }, at = (t: EventType, i: string | number = ''): At => ({ key: `${kind}|${id}|${t}${i}`, kind, id, pre: `${t}.` });
    for (const t of YEARS[kind]) put(event(at(t), yearly(b, t), yearly(m, t), yearly(n, t)));
    const rest = (o?: Holder) => (o?.ev || []).filter(e => !YEARS[kind].includes(e.t)), lb = rest(b), lm = rest(m), ln = rest(n), am = align(lb, lm), an = align(lb, ln);
    lb.forEach((e, i) => put(event(at(e.t, i), e, lm[am.get(i) ?? -1], ln[an.get(i) ?? -1])));
    const left = (l: Ev[], a: Map<number, number>) => { const s = new Set(a.values()); return l.filter((_, i) => !s.has(i)); }, nm = left(lm, am), nn = left(ln, an);
    nm.forEach((e, i) => {
      const lone = LONE.includes(e.t) && [nm, nn].every(l => l.filter(x => x.t === e.t).length === 1); let j = nn.findIndex(x => eq(x, e)); if (j < 0) j = nn.findIndex(x => lone ? x.t === e.t : agree(e, x));
      put(j < 0 ? e : event(at(e.t, `ny${i}`), undefined, e, nn.splice(j, 1)[0]));
    });
    out.push(...nn); return out;
  }
  function owner(kind: 'p' | 'u', id: Id, b: Holder | undefined, m: Holder, n: Holder): Raw {
    const a: At = { key: `${kind}|${id}`, kind, id, pre: '' };
    return { ev: events(kind, id, b, m, n), src: list(b?.src, m.src, n.src), img: list(b?.img, m.img, n.img), note: note(a, b?.note, m.note, n.note, 10000), at: own(a, b?.at, m.at, n.at), ged: three(b?.ged, m.ged, n.ged, () => m.ged), rest: field({ ...a, key: `${a.key}|rest`, what: 'rest' }, b?.rest, m.rest, n.rest, l => (l || []).join('\n')) };
  }
  const SEX: Record<string, string> = { m: 'Mann', f: 'Kvinne', x: 'Annet' };
  function person(id: Id, b: Person | undefined, m: Person, n: Person): Raw {
    const at = (k: string) => ({ key: `p|${id}|${k}`, kind: 'p' as const, id, what: k }), name = field(at('name'), b?.name, m.name, n.name, plain) || '';
    // Navnet som ikke ble brukt, går ikke tapt av seg selv: det står i valget. Gårdsnavnene følger ordene i navnet.
    const loc = Object.fromEntries(keysOf(m.loc, n.loc).flatMap(w => { const k = field({ ...at('loc'), key: `p|${id}|loc|${w}` }, b?.loc?.[w], m.loc?.[w], n.loc?.[w], plain); return k ? [[w, k]] : []; }));
    return { name, o: m.o, sex: field(at('sex'), b?.sex, m.sex, n.sex, s => s ? SEX[s] : ''), aka: list(b?.aka, m.aka, n.aka), altPar: list(b?.altPar, m.altPar, n.altPar), loc, ...owner('p', id, b, m, n) };
  }

  // Slettede par. Barna følger valget hver for seg lenger nede.
  for (const u of Object.keys(B.unions)) {
    const m = M.unions[u], n = N.unions[u], now = m || n, b = B.unions[u]; if (m && n || !now) continue; const [S, O, side]: [Tree, Tree, Side] = m ? [N, M, 'theirs'] : [M, N, 'mine'];
    const bare = (v: Union) => ({ ...v, o: 0, children: 0, partners: set(v.partners) }), more = now.children.some(c => !b.children.includes(c));
    const kept = `${names(now.partners)}${more ? ', med flere barn' : ', endret'}`;
    if (!more && eq(bare(now), bare(b)) || ask({ key: `u|${u}|gone`, kind: 'u', id: u, what: 'gone', base: names(b.partners), mine: m ? kept : 'Løst', theirs: n ? kept : 'Løst' }, m ? 'mine' : 'theirs') === side) { delete O.unions[u]; continue; }
    const at = parents(S); S.unions[u] = { ...copy(b), children: b.children.filter(c => S.people[c] && !at.has(c)) };
  }

  const R: Raw = { name: field({ key: 't|name', kind: 't', what: 'tree' }, B.name, M.name, N.name, plain), people: {}, unions: {}, places: {} };
  for (const k of keysOf(M.places, N.places)) { const v = field({ key: `t|places|${k}`, kind: 't', what: 'kart' }, B.places?.[k], M.places?.[k], N.places?.[k], p => p ? `${k}: ${place(p)}` : ''); if (v) R.places[k] = v; }
  // Nye personer og par fra den andre kommer etter mine i rekkefølgen.
  const late: Raw[] = [];
  for (const p of keysOf(M.people, N.people)) { const b = B.people[p], m = M.people[p], n = N.people[p]; if (m && n) R.people[p] = eq({ ...m, o: 0 }, { ...n, o: 0 }) || eq({ ...b, o: 0 }, { ...n, o: 0 }) ? copy(m) : eq({ ...b, o: 0 }, { ...m, o: 0 }) ? { ...copy(n), o: m.o } : person(p, b, m, n); else { R.people[p] = copy(m || n); if (!m) late.push(R.people[p]); } }
  for (const u of keysOf(M.unions, N.unions)) {
    const b = B.unions[u], m = M.unions[u], n = N.unions[u]; if (!m || !n) { R.unions[u] = { ...copy(m || n), children: [] }; if (!m) late.push(R.unions[u]); continue; }
    const all = [...new Set([...m.partners, ...n.partners])], partners = !b && all.length <= 2 ? all : set(m.partners) === set(n.partners) ? m.partners : field({ key: `u|${u}|partners`, kind: 'u', id: u, what: 'partners' }, set(b?.partners), set(m.partners), set(n.partners), s => names(s.split('|').filter(Boolean))) === set(m.partners) ? m.partners : n.partners;
    R.unions[u] = { partners: [...partners], children: [], o: m.o, ...owner('u', u, b, m, n) };
  }
  late.sort((a, b) => a.o - b.o); let o = nextO(M); for (const x of late) x.o = o++;

  // Foreldrene velges per barn, så et barn aldri havner hos to par.
  const pb = parents(B), pm = parents(M), pn = parents(N), up = new Map<Id, Id | undefined>();
  for (const c of Object.keys(R.people)) {
    if (!M.people[c] || !N.people[c]) { up.set(c, (M.people[c] ? pm : pn).get(c)); continue; } const m = pm.get(c), n = pn.get(c), show = (T: Tree, u?: Id) => u ? names(T.unions[u].partners) : 'Ingen';
    up.set(c, three(pb.get(c), m, n, () => { const a = M.unions[m!]?.partners || [], b = N.unions[n!]?.partners || [], both = m && n && !pb.has(c) && !B.unions[m] && !B.unions[n] && a.length === 1 && b.length === 1 ? names([...a, ...b]) : ''; return ask({ key: `p|${c}|parents`, kind: 'p', id: c, what: 'parents', base: show(B, pb.get(c)), mine: show(M, m), theirs: show(N, n), ...(both ? { both } : {}) }) === 'theirs' ? n : m; }));
  }
  const order = (u: Id): Id[] => { const m = M.unions[u]?.children || [], n = N.unions[u]?.children || []; return eq(B.unions[u]?.children, m) ? [...n, ...m] : [...m, ...n]; };
  const seat = (): void => { for (const v of Object.values<Union>(R.unions)) v.children = []; const seen = new Set<Id>(); for (const u of Object.keys(R.unions)) for (const c of order(u)) if (up.get(c) === u && !seen.has(c)) { seen.add(c); R.unions[u].children.push(c); } };
  seat();
  // To endringer som er riktige hver for seg, kan til sammen gjøre noen til sin egen forfader. Da gjelder den enes koblinger rundt ringen.
  let take: Side | null = null;
  for (let l = ring(R); l; l = ring(R)) {
    take ??= ask({ key: 't|ring', kind: 't', what: 'ring', base: '', mine: `Mine koblinger for ${l.map(who).join(', ')}`, theirs: `Den andres koblinger for ${l.map(who).join(', ')}` }) === 'theirs' ? 'theirs' : 'mine';
    const [S, ps]: [Tree, Map<Id, Id>] = take === 'mine' ? [M, pm] : [N, pn]; let moved = false;
    for (const c of l) { const u = up.get(c)!, w = ps.get(c); if (u !== w) { up.set(c, w); moved = true; } else if (S.unions[u] && set(S.unions[u].partners) !== set(R.unions[u].partners)) { R.unions[u].partners = [...S.unions[u].partners]; moved = true; } }
    if (!moved) break; // Ringen fantes i utgaven fra før.
    seat();
  }
  return { T: clean(R), clashes, twins: open, done: !open.length && clashes.every(c => c.pick) };
}

/** Det som skiller to utgaver. Rekkefølgen ting ble lagt til i, teller ikke. */
export function compare(A: Tree, B: Tree): { added: Id[]; changed: Id[]; removed: Id[]; same: boolean } {
  const bare = (P?: Person) => ({ ...P, o: 0 }), pairs = (T: Tree) => Object.fromEntries(Object.entries(T.unions).map(([u, v]) => [u, { ...v, o: 0, partners: set(v.partners), children: set(v.children) }]));
  const added = Object.keys(B.people).filter(p => !A.people[p]), removed = Object.keys(A.people).filter(p => !B.people[p]), changed = Object.keys(A.people).filter(p => B.people[p] && !eq(bare(A.people[p]), bare(B.people[p])));
  return { added, changed, removed, same: !added.length && !removed.length && !changed.length && A.name === B.name && eq(pairs(A), pairs(B)) && eq(A.places || {}, B.places || {}) };
}
/**
 * Den siste felles utgaven av to trær som deles. `load` henter en utgave som er tatt vare på, eller null.
 * Har begge sendt til hverandre samtidig, kan det være flere. Da brukes den siste som alle dem bygger på, så ingen av valgene deres regnes som avgjort.
 */
export async function lastCommon(mine: Share, theirs: Share, load: (v: string) => Promise<Tree | null>): Promise<Tree | null> {
  // En utgave står alltid etter dem den bygger på.
  const tops: { v: string; T: Tree }[] = [], under = (v: string) => tops.some(t => t.T.share?.has.includes(v));
  for (const v of mine.has.filter(v => theirs.has.includes(v)).reverse()) { if (under(v)) continue; const T = await load(v); if (T) tops.push({ v, T }); }
  if (tops.length < 2) return tops[0]?.T || null;
  for (const v of mine.has.filter(v => tops.every(t => t.v !== v && t.T.share?.has.includes(v))).reverse()) { const T = await load(v); if (T) return T; }
  return null;
}
