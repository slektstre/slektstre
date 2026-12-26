// Fletting av en GEDCOM-fil inn i treet.
import { fmtDate, same } from './datoer.ts';
import { uid } from './felles.ts';
import { ensure, eventOf } from './hendelser.ts';
import { clean, index, nextO, other } from './modell.ts';
import { placeOf } from './steder.ts';
import type { Change, Diff, Ev, EventType, GDate, Id, Img, Index, Info, Match, Op, Own, Person, Plan, Raw, Source, Tree, Union } from './typer.ts';
type Near = { par: Id[]; sib: Id[]; sp: Id[]; kid: Id[] };

// Kobler personene i filen (G) med dem i treet (T). Gjetter aldri: er det tvil, havner personen i unsure.
export function matchGedcom(T: Tree, G: Tree): Match {
  const M: Record<Id, Id> = {}, taken: Record<Id, Id> = {}, ts = Object.keys(T.people), gs = Object.keys(G.people), sig = (P: Person) => [P.name, P.born, P.died].join('|'), pair = (g: Id, t: Id) => { M[g] = t; taken[t] = g; }, free = (l: Id[]) => l.filter(t => !taken[t]);
  const byGed: Record<string, Id[]> = {}; ts.forEach(t => { const k = T.people[t].ged; if (k) (byGed[k] ??= []).push(t); });
  for (const g of gs) { const a = G.people[g], l = byGed[a.ged!]; if (l?.length !== 1) continue; const b = T.people[l[0]]; if (!taken[l[0]] && (a.name === b.name || a.born && a.born === b.born || a.died && a.died === b.died)) pair(g, l[0]); }
  const group = (X: Tree, l: Id[]) => { const m = new Map<string, Id[]>(); l.forEach(p => { const s = sig(X.people[p]); m.has(s) ? m.get(s)!.push(p) : m.set(s, [p]); }); return m; };
  const a = group(G, gs), b = group(T, ts); for (const [s, l] of a) if (l.length === 1 && b.get(s)?.length === 1 && !M[l[0]] && !taken[b.get(s)![0]]) pair(l[0], b.get(s)![0]);
  const iG = index(G), iT = index(T), near = (X: Tree, ix: Index, p: Id): Near => ({ par: ix.par[p] ? X.unions[ix.par[p]].partners : [], sib: ix.par[p] ? X.unions[ix.par[p]].children.filter(x => x !== p) : [], sp: ix.un[p].map(u => other(X, u, p)).filter(x => x !== undefined), kid: ix.un[p].flatMap(u => X.unions[u].children) });
  const nT: Record<Id, Near> = {}, nG: Record<Id, Near> = {}, years = (p: Id, q: Id) => G.people[p].born === T.people[q].born && G.people[p].died === T.people[q].died;
  const fits = (g: Id, loose = false) => { const n = nG[g] ??= near(G, iG, g); return free(ts).filter(t => { if (loose ? T.people[t].name !== G.people[g].name : !years(g, t)) return false; const m = nT[t] ??= near(T, iT, t); let hit = 0; for (const k of Object.keys(n) as (keyof Near)[]) for (const x of n[k]) if (M[x]) { if (!m[k].includes(M[x])) return false; hit++; } return hit > 0; }); };
  // En person kobles bare når valget er entydig fra begge sider.
  const only = (g: Id, l: Id[]) => { const n = l.filter(t => T.people[t].name === G.people[g].name); return n.length === 1 ? n[0] : !n.length && l.length === 1 ? l[0] : null; };
  for (let go = true; go;) { go = false; const want: Record<Id, Id[]> = {}; for (const g of gs) if (!M[g]) { const t = only(g, fits(g)); if (t) (want[t] ??= []).push(g); } for (const t in want) { const n = want[t].filter(g => G.people[g].name === T.people[t].name), g = want[t].length === 1 ? want[t][0] : n.length === 1 ? n[0] : null; if (g) { pair(g, t); go = true; } } }
  // Helt like søsken uten egen familie: rekkefølgen spiller ingen rolle.
  const bare = (P: Person) => { const { o, ged, ...r } = P; return JSON.stringify(r); }, twins: Record<string, Id[]> = {}; for (const g of gs) if (!M[g] && iG.par[g] && !iG.un[g].length) (twins[iG.par[g] + bare(G.people[g])] ??= []).push(g);
  for (const l of Object.values(twins)) { if (l.length < 2) continue; const c = fits(l[0]).filter(t => T.people[t].name === G.people[l[0]].name && !iT.un[t].length); if (c.length === l.length && new Set(c.map(t => bare(T.people[t]))).size === 1 && l.every(g => fits(g).length >= l.length)) l.forEach((g, i) => pair(g, c[i])); }
  // Samme navn og familie, men andre årstall, er trolig en rettelse. Da må brukeren velge, ellers kunne personen blitt lagt inn dobbelt.
  const unsure: Match['unsure'] = [], onlyFile: Id[] = []; for (const g of gs) if (!M[g]) { const c = [...new Set([...fits(g), ...fits(g, true), ...free(ts).filter(t => sig(T.people[t]) === sig(G.people[g]))])]; c.length ? unsure.push({ g, c }) : onlyFile.push(g); }
  return { map: M, unsure, onlyFile, onlyTree: ts.filter(t => !taken[t]) };
}
// Hva flettingen vil gjøre. Endrer ingenting. add fyller hull, diff krever et valg.
export function mergePlan(T: Tree, G: Tree, match: Match): Plan {
  const M = match.map, add: Change[] = [], diff: Diff[] = [], info: Info[] = [], opt: Record<string, 'unions' | 'people'> = { u: 'unions', p: 'people' };
  const simple = (d?: GDate | null) => !d || Object.keys(d).join() === 'y';
  function owner(kind: 'p' | 'u', gid: Id, tid: Id): void {
    const a = G[opt[kind]][gid] as Person & Union, b = T[opt[kind]][tid] as Person & Union, base = { kind, id: tid }, plus = (what: string, op: Op) => add.push({ ...base, what, op }), ask = (what: string, tree: string, file: string, op: Op) => diff.push({ ...base, what, tree, file, op });
    const date = (what: string, t: EventType, i: number | null, x?: GDate, y?: GDate) => { if (!x || same(x, y)) return; const op: Op = { k: 'ev', t, i, key: 'date', v: x }; if (!y) return plus(what, op); if ((x.y ?? null) !== (y.y ?? null)) return ask(what, fmtDate(y), fmtDate(x), op); if (simple(x)) return; simple(y) ? plus(what, op) : ask(what, fmtDate(y), fmtDate(x), op); };
    const fields = (t: EventType, i: number | null, x: Ev, y: Ev | null) => { date(t + '.date', t, i, x.date, y?.date); const spot = points(x, y); if (spot) plus(`${t}.at`, { k: 'ev', t, i, key: 'at', v: spot }); for (const k of ['place', 'v', 'note'] as const) if (x[k] && x[k] !== y?.[k]) { const op: Op = { k: 'ev', t, i, key: k, v: x[k] }; y?.[k] ? ask(`${t}.${k}`, y[k]!, x[k]!, op) : plus(`${t}.${k}`, op); } for (const k of ['src', 'img', 'rest'] as const) { const n = ((x[k] || []) as (Source | Img | string)[]).filter(s => !((y?.[k] || []) as (Source | Img | string)[]).some(q => same(q, s))); if (n.length) plus(`${t}.${k}`, { k: 'ev', t, i, key: k, list: n }); } };
    // Egne punkter på kartet fylles bare inn der stedet ikke har noe punkt i treet.
    const points = (x: { at?: Own }, y?: { at?: Own } | null) => { const n = Object.entries(x.at || {}).filter(([k]) => !placeOf(T, k, y?.at)); return n.length ? { ...y?.at, ...Object.fromEntries(n) } : null; };
    if (kind === 'p') {
      if (a.name && a.name !== b.name) b.name ? ask('name', b.name, a.name, { k: 'set', key: 'name', v: a.name }) : plus('name', { k: 'set', key: 'name', v: a.name });
      if (a.sex && a.sex !== b.sex) b.sex ? ask('sex', b.sex, a.sex, { k: 'set', key: 'sex', v: a.sex }) : plus('sex', { k: 'set', key: 'sex', v: a.sex });
      for (const [w, k] of Object.entries(a.loc || {})) if (!b.loc?.[w] && b.name.includes(w)) plus('loc', { k: 'loc', key: w, v: k });
      const n = (a.aka || []).filter(s => s !== b.name && !(b.aka || []).includes(s)); if (n.length) plus('aka', { k: 'list', key: 'aka', list: n });
      for (const l of a.altPar || []) { const m = l.map(x => M[x]).filter(Boolean); if (m.length === l.length && !(b.altPar || []).some(q => same([...q].sort(), [...m].sort()))) plus('altPar', { k: 'list', key: 'altPar', list: [m] }); }
    }
    const once: EventType[] = kind === 'p' ? ['birth', 'death'] : ['cohab', 'marr'];
    for (const t of once) { const x = eventOf(a, t), y = eventOf(b, t); if (!x) continue; if (!y && Object.keys(x).length === 1) { plus(t === 'death' ? 'dead' : 'wed', { k: 'set', key: t === 'death' ? 'dead' : 'wed', v: true }); continue; } fields(t, null, x, y); }
    if (kind === 'u') for (const t of ['div', 'anul'] as const) { const x = eventOf(a, t); if (!x) continue; const y = eventOf(b, t); if (y) fields(t, null, x, y); else ask(t, b.ex ? 'Ikke lenger sammen' : 'Sammen', `${t === 'anul' ? 'Annullert' : 'Skilt'} ${fmtDate(x.date)}`.trim(), { k: 'push', v: x }); }
    const used = new Set<number>(), mine = b.ev || [];
    for (const x of a.ev || []) {
      if (once.includes(x.t) || x.t === 'div' || x.t === 'anul') continue; const l = mine.map((e, i): [Ev, number] => [e, i]).filter(([e, i]) => e.t === x.t && !used.has(i));
      const hit = l.find(([e]) => same(e, x)) || l.find(([e]) => x.t === 'single' || x.v && e.v === x.v || x.place && e.place === x.place || x.date && same(e.date, x.date)); if (!hit) { plus(x.t, { k: 'push', v: x }); continue; } used.add(hit[1]); fields(x.t, hit[1], x, hit[0]);
    }
    if (a.note && a.note !== b.note && !b.note?.includes(a.note)) plus('note', { k: 'note', v: a.note }); for (const k of ['src', 'img', 'rest'] as const) { const n = ((a[k] || []) as (Source | Img | string)[]).filter(s => !((b[k] || []) as (Source | Img | string)[]).some(q => same(q, s))); if (n.length) plus(k, { k: 'list', key: k, list: n }); }
    const spot = points(a, b); if (spot) plus('at', { k: 'set', key: 'at', v: spot });
    if (a.ged && a.ged !== b.ged) add.push({ ...base, what: 'ged', quiet: true, op: { k: 'set', key: 'ged', v: a.ged } });
  }
  for (const k in G.places || {}) if (!placeOf(T, k)) add.push({ kind: 't', what: 'kart', op: { k: 'place', key: k, v: G.places![k] } });
  for (const g in M) owner('p', g, M[g]);
  const key = (l: Id[]) => [...l].sort().join('|'), tu: Record<string, Id[]> = {}, iG = index(G), iT = index(T); for (const u in T.unions) (tu[key(T.unions[u].partners)] ??= []).push(u);
  for (const u in G.unions) { const l = G.unions[u].partners.map(p => M[p]); if (l.some(p => !p)) continue; const t = tu[key(l)]; if (t?.length === 1) owner('u', u, t[0]); else info.push({ what: 'pair', ids: l }); }
  for (const g in M) { const a = iG.par[g] && G.unions[iG.par[g]].partners.map(p => M[p]), t = M[g], b = iT.par[t] && T.unions[iT.par[t]].partners; if (a && a.every(Boolean) && key(a) !== key(b || [])) info.push({ what: 'parents', id: t, tree: b || [], file: a }); }
  return { add, diff, info, onlyFile: match.onlyFile, unsure: match.unsure, onlyTree: match.onlyTree };
}
// Norske navn på det mergePlan fører opp.
export const WHAT: Record<string, string> = { parents: 'foreldre', partners: 'partnere', gone: 'slettet', ring: 'sin egen forfader', tree: 'navnet på treet', birth: 'fødsel', death: 'død', name: 'navn', sex: 'kjønn', aka: 'alternative navn', altPar: 'andre oppgitte foreldre', kart: 'steder på kartet', loc: 'gårdsnavn på kartet', dead: 'død uten år', wed: 'gift uten år', marr: 'vielse uten kjent ektefelle', bapt: 'dåp', conf: 'konfirmasjon', buri: 'begravelse', occu: 'yrke', resi: 'bosted', farm: 'bruker av gård', single: 'aldri gift', event: 'andre hendelser', div: 'skilsmisse', anul: 'annullering', cohab: 'samboerskap', note: 'notat', img: 'bilder', at: 'punkt på kartet', src: 'kilder', rest: 'ukjente linjer' };
for (const [t, n] of Object.entries({ birth: 'fødsel', death: 'død', bapt: 'dåp', conf: 'konfirmasjon', buri: 'begravelse', occu: 'yrke', resi: 'bosted', farm: 'gård', event: 'hendelse', marr: 'vielse', cohab: 'samboerskap', div: 'skilsmisse', anul: 'annullering', single: 'aldri gift' })) for (const [k, m] of Object.entries({ date: 'dato', place: 'sted', v: 'beskrivelse', note: 'merknad', src: 'kilde', img: 'bilde', at: 'punkt på kartet', rest: 'ukjente linjer' })) WHAT[`${t}.${k}`] = `${n}, ${m}`;
// Et nytt tre med tilleggene, avvikene som er valgt (indekser i choices.diff), og personer som bare finnes i filen (choices.people).
export function applyMerge(T: Tree, plan: Plan, choices: { diff?: Set<number>; people?: Set<Id> } = {}, G: Tree | null = null, map: Record<Id, Id> = {}): Tree {
  const N: Tree = JSON.parse(JSON.stringify(T)), opt: Record<string, 'unions' | 'people'> = { u: 'unions', p: 'people' }, copy = <V>(v: V): V => JSON.parse(JSON.stringify(v));
  const run = ({ kind, id, op }: Change) => {
    if (op.k === 'place') { (N.places ??= {})[op.key!] ??= copy(op.v); return; }
    const o: Raw = N[opt[kind]][id!]; if (!o) return; const v = 'v' in op ? copy(op.v) : null;
    if (op.k === 'set') o[op.key!] = v; if (op.k === 'loc') (o.loc ??= {})[op.key!] = v; if (op.k === 'note') o.note = [o.note, v].filter(Boolean).join('\n'); if (op.k === 'list') (o[op.key!] ??= []).push(...copy(op.list!)); if (op.k === 'push') { (o.ev ??= []).push(v); if (['div', 'anul'].includes(v.t)) o.ex = true; }
    if (op.k === 'ev') { const e = op.i === null ? ensure(o, op.t!) : o.ev[op.i!]; if (op.list) (e[op.key!] ??= []).push(...copy(op.list)); else e[op.key!] = v; }
  };
  plan.add.forEach(run); plan.diff.forEach((d, i) => { if (choices.diff?.has(i)) run(d); });
  if (G && choices.people?.size) {
    const m = { ...map }, at = (p: Id) => m[p]; for (const g of choices.people) { const id = m[g] = uid('p'); const { altPar, ...r } = copy(G.people[g]); N.people[id] = { ...r, o: nextO(N) }; }
    const key = (l: Id[]) => [...l].sort().join('|'), par = new Set(Object.values(N.unions).flatMap(u => u.children));
    for (const v of Object.values(G.unions)) { if (![...v.partners, ...v.children].some(p => choices.people!.has(p))) continue; const l = v.partners.map(at); if (l.some(p => !p)) continue; let u = Object.keys(N.unions).find(u => key(N.unions[u].partners) === key(l)); if (!u) { u = uid('u'); N.unions[u] = { ...copy(v), partners: l, children: [], o: nextO(N) }; } for (const c of v.children.map(at)) if (c && !par.has(c)) { N.unions[u].children.push(c); par.add(c); } }
  }
  return clean(N);
}
