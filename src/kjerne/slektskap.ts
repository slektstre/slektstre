// Slektskap mellom to personer, koblinger mellom familier og andelen av arven.
import { index, kids, other, since } from './modell.ts';
import { times } from './tid.ts';
import type { Id, Kin, Person, Tie, Tree } from './typer.ts';
type Sex = Person['sex'];
type Next = (x: Id) => Id[];
type Walk = { d: Record<Id, number>; from: Record<Id, Id[]> };
type Path = { people: Set<Id>; lines: Set<string>; chain: Id[][]; top?: Id[]; up?: boolean };
type Meet = Path & { i: number; j: number; up: boolean; top: Id[]; both: Id[]; half: boolean; more: boolean };

// i og j er antall ledd fra hver av dem opp til nærmeste felles stamforelder. Kjønnet (s) velger ord. Er det ukjent, brukes nøytrale ord.
export const tipp = (n: number, s: string) => 'tipp'.repeat(Math.max(0, n)) + s, by = (s: Sex, m: string, f: string, x: string) => s === 'm' ? m : s === 'f' ? f : x;
export const elder = (n: number, s: Sex) => { const w = by(s, 'far', 'mor', 'forelder'); return ['', w, 'beste' + w][n] ?? tipp(n - 3, 'olde' + w); };
export const younger = (n: number, s: Sex) => ['', by(s, 'sønn', 'datter', 'barn'), 'barnebarn'][n] ?? tipp(n - 3, 'oldebarn');
export const twice = (n: number, s: Sex, m: string, f: string) => { const w = (b: string) => ['', '', b, 'grand' + b][n] ?? tipp(n - 4, 'olde' + b); return by(s, w(m), w(f), w(m) + '/' + w(f)); };
export const aunt = (n: number, s: Sex) => twice(n, s, 'onkel', 'tante'), nephew = (n: number, s: Sex) => twice(n, s, 'nevø', 'niese');
export const cousin = (n: number) => n === 2 ? 'fetter/kusine' : (['', '', '', 'tre', 'fire', 'fem', 'seks', 'sju', 'åtte', 'ni', 'ti', 'elleve', 'tolv'][n] ?? n + '-') + 'menning';
export const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
export const both = (a: Sex, b: Sex, mm: string, ff: string, mf: string, x: string) => a === 'm' && b === 'm' ? mm : a === 'f' && b === 'f' ? ff : 'mf'.includes(a || '-') && 'mf'.includes(b || '-') ? mf : x;
export const siblings = (half: boolean, a: Sex, b: Sex) => (half ? 'halv' : '') + both(a, b, 'brødre', 'søstre', 'søsken', 'søsken');
export function kinTitle(i: number, j: number, half: boolean, a: Sex, b: Sex): string {
  if (i > j) [i, j, a, b] = [j, i, b, a];
  if (!i) return `${cap(elder(j, a))} og ${younger(j, b)}`;
  if (i === 1) return j === 1 ? cap(siblings(half, a, b)) : `${cap(aunt(j, a))} og ${nephew(j, b)}`;
  if (i === 2 && j === 2) return both(a, b, 'Fettere', 'Kusiner', 'Fetter og kusine', 'Fetter/kusine');
  return i === j ? cap(cousin(i)) + 'er' : `${cap(cousin(i))}, ${['', 'ett', 'to', 'tre', 'fire', 'fem'][j - i] ?? j - i} ledd forskjøvet`;
}
export function kinText(A: string, B: string, i: number, j: number, half: boolean, a: Sex, b: Sex): string {
  if (i === j) return `${A} og ${B} er ${i === 1 ? siblings(half, a, b) : i === 2 ? 'søskenbarn' : cousin(i) + 'er'}.`;
  if (i > j) [A, B, i, j, a, b] = [B, A, j, i, b, a];
  return i < 2 ? `${A} er ${i ? aunt(j, a) : elder(j, a)} til ${B}.` : `${B} er ${younger(j - i, b)} av en ${cousin(i)} til ${A}.`;
}
export function kinship(T: Tree, a: Id, b: Id): Kin {
  const sx = (p: Id): Sex => T.people[p].sex, ix = index(T), name = (p: Id) => T.people[p].name || 'Uten navn', key = (u: Id, k: Id) => u + '|' + k;
  const ups = (x: Id): Id[] => ix.par[x] ? T.unions[ix.par[x]].partners : [], downs = (x: Id): Id[] => ix.un[x].flatMap(u => kids(T, u));
  // Alle korteste veier fra p, oppover eller nedover. from = hvem man kom fra.
  const walk = (p: Id, next: Next): Walk => { const d: Record<Id, number> = { [p]: 0 }, from: Record<Id, Id[]> = { [p]: [] }, st = [p]; for (let h = 0; h < st.length; h++) { const x = st[h]; for (const y of next(x)) { if (!(y in d)) { d[y] = d[x] + 1; from[y] = []; st.push(y); } if (d[y] === d[x] + 1 && !from[y].includes(x)) from[y].push(x); } } return { d, from }; };
  // Følger veiene fra punktene de møtes i, tilbake til a og b.
  function meet(x: Id, y: Id, next: Next, up: boolean): Meet | null {
    const X = walk(x, next), Y = walk(y, next), both = Object.keys(X.d).filter(p => p in Y.d); if (!both.length) return null;
    const m = Math.min(...both.map(p => X.d[p] + Y.d[p])), near = both.filter(p => X.d[p] + Y.d[p] === m), lop = (p: Id) => Math.abs(X.d[p] - Y.d[p]), l = Math.min(...near.map(lop)), i = X.d[near.find(p => lop(p) === l)!];
    const top = near.filter(p => X.d[p] === i), people = new Set(top), lines = new Set<string>();
    for (const W of [X, Y]) { const st = [...top]; while (st.length) { const q = st.pop()!; for (const r of W.from[q]) { lines.add(up ? key(ix.par[r], r) : key(ix.par[q], q)); if (!people.has(r)) { people.add(r); st.push(r); } } } }
    const chain = (W: Walk, q: Id) => { const o: Id[][] = []; while (W.from[q].length) o.push([q = W.from[q][0]]); return o; };
    return { i, j: m - i, up, half: false, more: false, top, people, lines, both, chain: [...chain(X, top[0]).reverse(), top, ...chain(Y, top[0])] };
  }
  const blood = (x: Id, y: Id): Meet | null => {
    const r = meet(x, y, ups, true); if (!r) return null;
    if (r.i && r.j) { const k = r.chain.findIndex(c => c === r.top); r.half = ix.par[r.chain[k - 1][0]] !== ix.par[r.chain[k + 1][0]]; }
    const over = new Set(r.top); for (const p of over) ups(p).forEach(q => over.add(q)); r.more = !!(r.i && r.j) && r.both.some(p => !over.has(p)); return r;
  };
  // Retningen på hvert steg, og toppunktet: der veien snur, hos felles forfedre eller felles etterkommere.
  const turn = (r: Path) => { const n = r.top ? r.chain.indexOf(r.top) : -1, inner = n > 0 && n < r.chain.length - 1, many = n >= 0 && r.top!.length > 1; return { top: n, topName: !inner ? '' : r.up ? (many ? 'Felles forfedre' : 'Felles stamforelder') : many ? 'Felles etterkommere' : 'Felles etterkommer',
    steps: r.chain.slice(1).map((c, k) => { const p = r.chain[k]; return p.some(x => c.some(y => ups(x).includes(y))) ? 'up' : p.some(x => c.some(y => ups(y).includes(x))) ? 'down' : 'pair'; }) }; };
  const out = (title: string, text: string, r: Path, notes: string[] = [], pairs: Id[] = []): Kin => ({ ...turn(r), a, b, title, text, notes: notes.filter(Boolean), people: new Set([a, b, ...r.people]), lines: r.lines, couples: new Set([...pairs, ...[...r.lines].map(l => l.slice(0, l.lastIndexOf('|')))]), chain: r.chain });
  const list = (ps: Id[]) => ps.map(name).join(ps.length > 2 ? ', ' : ' og ');
  const A = name(a), B = name(b), none: Path = { people: new Set(), lines: new Set(), chain: [[a], [b]] };
  const wed = ix.un[a].find(u => T.unions[u].partners.includes(b)), r = blood(a, b);
  const bloodNotes = (r: Meet) => [r.i && r.j ? `Nærmeste felles forfedre: ${list(r.top)}.` : '', r.half && r.i + r.j > 2 ? 'Halvt slektskap: bare den ene av stamforeldrene er felles.' : '', r.more ? 'De er også i slekt på en annen måte, lenger bak.' : ''];
  if (wed) {
    const v = T.unions[wed], ex = v.ex ? 'Tidligere ' : '', w = v.married || v.wed ? 'ektefeller' : v.together ? 'samboere' : 'partnere', s = ex.toLowerCase() + w;
    return r ? out(cap(s), `${A} og ${B} er ${s}. ${kinText(A, B, r.i, r.j, r.half, sx(a), sx(b))}`, r, bloodNotes(r), [wed]) : out(cap(s), `${A} og ${B} er ${s}.`, none, [v.children.length ? `Barn: ${list(kids(T, wed))}.` : ''], [wed]);
  }
  if (r) return out(kinTitle(r.i, r.j, r.half, sx(a), sx(b)), kinText(A, B, r.i, r.j, r.half, sx(a), sx(b)), r, bloodNotes(r));
  // Ikke i blodslekt: slektskap gjennom ett partnerskap, og eventuelle felles etterkommere.
  let law: { x: Id; y: Id; s: Id; u: Id; q: Meet } | null = null;
  for (const [x, y] of [[a, b], [b, a]]) for (const u of ix.un[x]) { const s = other(T, u, x), q = s && blood(s, y); if (q && (!law || q.i + q.j < law.q.i + law.q.j)) law = { x, y, s, u, q }; }
  const d = meet(a, b, downs, false), shared = !d ? '' : `Felles ${d.top.length > 1 ? 'etterkommere' : 'etterkommer'}: ${list(d.top)}. ${A} er ${elder(d.i, sx(a))} og ${B} er ${elder(d.j, sx(b))}.`;
  if (law) {
    const { x, y, s, u, q } = law, X = name(x), Y = name(y), at = q.i * 10 + q.j, via = `${X} ${T.unions[u].ex ? 'var' : 'er'} partneren til ${name(s)}.`, far = ![10, 11, 1].includes(at);
    const [title, text] = at === 10 ? [`Sviger${elder(1, sx(y))} og sviger${younger(1, sx(x))}`, `${Y} er sviger${elder(1, sx(y))} til ${X}.`] : at === 11 ? ((w: string) => [cap(w), `${X} og ${Y} er ${w}.`])(both(sx(x), sx(y), 'svogere', 'svigerinner', 'svoger og svigerinne', 'svoger/svigerinne')) : at === 1 ? [`Ste${elder(1, sx(x))} og ste${younger(1, sx(y))}`, `${X} er ste${elder(1, sx(x))} til ${Y}.`] : ['Inngiftet slekt', via + ' ' + kinText(name(s), Y, q.i, q.j, q.half, sx(s), sx(y))];
    const back = x === a ? [[x], ...q.chain] : [...q.chain.slice().reverse(), [x]];
    return d ? out(title, text, d, [far ? '' : via, shared]) : out(title, text, { ...q, chain: back }, [far ? '' : via], [u]);
  }
  if (d) return out(d.top.length > 1 ? 'Felles etterkommere' : 'Felles etterkommer', `${A} og ${B} er ikke i slekt med hverandre, men har etterkommere sammen.`, d, [shared]);
  const prev: Record<Id, [Id, string | null, Id?] | null> = { [a]: null }, st = [a], pairs: Id[] = [], path: Path = { people: new Set(), lines: new Set(), chain: [] };
  for (let h = 0; h < st.length && !(b in prev); h++) {
    const x = st[h], go = (y: Id, line: string | null, u?: Id) => { if (!(y in prev)) { prev[y] = [x, line, u]; st.push(y); } };
    ups(x).forEach(y => go(y, key(ix.par[x], x))); for (const u of ix.un[x]) { kids(T, u).forEach(k => go(k, key(u, k))); T.unions[u].partners.forEach(y => go(y, null, u)); }
  }
  if (!(b in prev)) return out('Ingen kjent kobling', `${A} og ${B} henger ikke sammen i treet.`, { ...none, chain: [] });
  for (let x: Id | undefined = b; x; x = prev[x]?.[0]) { path.people.add(x); path.chain.unshift([x]); const [, line, u] = prev[x] || []; if (line) path.lines.add(line); if (u) pairs.push(u); }
  return out('Knyttet gjennom partnerskap', `${A} og ${B} er ikke i slekt, men familiene deres er knyttet sammen.`, path, [], pairs);
}

// Koblinger: par som var i slekt, eller der familiene var knyttet sammen fra før. Svaret er kinship uten forholdet selv.
// Parene legges til i tidsrekkefølge. Henger de to alt sammen når turen kommer, er det en kobling, så hver ring i treet gir ett par.
export function ties(T: Tree): Tie[] {
  const ix = index(T), un = times(T).un, at: Record<Id, number> = {}, root: Record<Id, Id> = {}, find = (x: Id): Id => { while ((root[x] ??= x) !== x) x = root[x] = root[root[x]] ?? root[x]; return x; };
  const when = (u: Id): number => { if (u in at) return at[u]; at[u] = un[u] ?? 0; for (const p of T.unions[u].partners) if (ix.par[p]) at[u] = Math.max(at[u], when(ix.par[p]) + 1); return at[u]; }; // Aldri før foreldrene, selv om årstallene spriker.
  const over = (p: Id) => { const s = new Set([p]); for (const x of s) if (ix.par[x]) T.unions[ix.par[x]].partners.forEach(y => s.add(y)); return s; };
  const out: Tie[] = [], past: Tree['unions'] = {};
  for (const u of Object.keys(T.unions).sort((a, b) => when(a) - when(b) || T.unions[a].o - T.unions[b].o)) {
    const v = T.unions[u], [a, b] = v.partners, again = b && ix.un[a].some(w => w in past && T.unions[w].partners.includes(b));
    if (b && !again) {
      const A = over(a), blood = [...over(b)].some(x => A.has(x));
      if (blood || find(a) === find(b)) {
        const same = (w: Id) => T.unions[w].partners.includes(a) && T.unions[w].partners.includes(b), use = blood ? Object.fromEntries(Object.entries(T.unions).filter(([w]) => !same(w))) : { ...past };
        out.push({ u, blood, year: Number.isFinite(since(v)) ? since(v) : null, kin: kinship({ ...T, unions: use }, a, b) });
      }
    }
    past[u] = v; [...v.partners, ...v.children].forEach(x => root[find(x)] = find(a));
  }
  return out.sort((x, y) => +y.blood - +x.blood);
}
