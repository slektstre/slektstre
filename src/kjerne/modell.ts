// Datamodellen: rydding, rekkefølge og hvem som hører til hvem.
import { same } from './datoer.ts';
import { arr, line, put, uid, yearOf } from './felles.ts';
import { cleanEv, eventOf, extras, PEV, UEV } from './hendelser.ts';
import { cleanPlaces, placeOf } from './steder.ts';
import type { Id, Index, Person, Raw, Tree, Union } from './typer.ts';

// Rydder data fra lager eller fil, slik at resten av koden kan stole på dem.
export function clean(raw: Raw): Tree {
  const T: Tree = { name: String(raw?.name || 'Slektstre').slice(0, 120), people: {}, unions: {} }; const places = cleanPlaces(raw?.places); if (Object.keys(places).length) T.places = places;
  const s = raw?.share, ok = (x: Raw) => typeof x === 'string' && /^[a-z0-9]{1,40}$/.test(x); if (s && ok(s.id) && arr(s.has).some(ok)) T.share = { id: s.id, has: [...new Set<string>(arr(s.has).filter(ok))] };
  let o = 0;
  for (const [id, p] of Object.entries<Raw>(raw?.people || {})) {
    const P: Person = T.people[id] = { name: String(p?.name || '').slice(0, 200), born: yearOf(p?.born), died: yearOf(p?.died), o: +p?.o || ++o }; if (!p) continue;
    if (['m', 'f', 'x'].includes(p.sex)) P.sex = p.sex; put(P, 'aka', [...new Set<string>(arr(p.aka).map(s => line(s, 200)))].filter(s => s && s !== P.name).slice(0, 20)); extras(P, p, PEV); if (p.dead && !P.died) P.dead = true;
    const loc = Object.entries<Raw>(p.loc && typeof p.loc === 'object' ? p.loc : {}).filter(([w, k]) => w && w.length <= 200 && typeof k === 'string' && placeOf(T, k)).slice(0, 10); if (loc.length) P.loc = Object.fromEntries(loc);
  }
  for (const [id, p] of Object.entries<Raw>(raw?.people || {})) put(T.people[id], 'altPar', arr(p?.altPar).map(l => [...new Set<Id>(arr(l))].filter(x => T.people[x] && x !== id).slice(0, 2)).filter(l => l.length));
  const taken = new Set<Id>();
  for (const [id, u] of Object.entries<Raw>(raw?.unions || {})) {
    const partners = [...new Set<Id>(u?.partners || [])].filter(x => T.people[x]).slice(0, 2);
    if (!partners.length) continue;
    const children = [...new Set<Id>(u?.children || [])].filter(x => T.people[x] && !taken.has(x) && !partners.includes(x));
    const v: Union = { partners, children, together: yearOf(u.together), married: yearOf(u.married), divorced: yearOf(u.divorced), ex: !!(u.ex || u.divorced), o: +u.o || ++o };
    extras(v, u, UEV); if (u.wed && !v.married) v.wed = true;
    if (partners.length < 2 && !children.length) { // Ingen å tegne paret sammen med. Vielsen føres på personen.
      const e = eventOf(v, 'marr'), P = T.people[partners[0]]; if (e) { const m = { ...e }; put(m, 'note', [e.note, v.note].filter(Boolean).join('\n')); put(m, 'src', [...(e.src || []), ...(v.src || [])]); put(m, 'img', [...(e.img || []), ...(v.img || [])]); if (v.at) m.at = { ...v.at, ...e.at }; if (!P.ev?.some(x => same(x, m))) { P.ev = cleanEv([...(P.ev || []), m], PEV); } } continue;
    }
    children.forEach(x => taken.add(x)); T.unions[id] = v;
  }
  return T;
}
// Året et partnerskap begynte: samboere eller gift, det som kom først.
export const since = (v: Union): number => Math.min(v.together || Infinity, v.married || Infinity);
export const nextO = (T: Tree): number => 1 + Math.max(0, ...Object.values(T.people).map(p => p.o), ...Object.values(T.unions).map(u => u.o));

// Barn i fødselsrekkefølge. De uten år beholder plassen etter den de ble lagt inn etter.
export function kids(T: Tree, u: Id): Id[] {
  let last = -Infinity;
  return T.unions[u].children.map((id, i) => { const b = T.people[id].born; if (b) last = b; return { id, i, k: b || last }; })
    .sort((a, b) => a.k === b.k ? a.i - b.i : a.k - b.k).map(x => x.id);
}
export function index(T: Tree): Index {
  const par: Record<Id, Id> = {}, un: Record<Id, Id[]> = {};
  for (const id in T.people) un[id] = [];
  for (const [u, v] of Object.entries(T.unions)) { v.partners.forEach(p => un[p].push(u)); v.children.forEach(c => par[c] = u); }
  const key = (u: Id) => Number.isFinite(since(T.unions[u])) ? since(T.unions[u]) : Math.min(9999, ...T.unions[u].children.map(c => T.people[c].born || 9999));
  for (const id in un) un[id].sort((a, b) => key(a) - key(b) || T.unions[a].o - T.unions[b].o);
  return { par, un };
}
export const other = (T: Tree, u: Id, p: Id): Id | undefined => T.unions[u].partners.find(x => x !== p);
export function descendants(T: Tree, ix: Index, p: Id, out = new Set<Id>()): Set<Id> {
  const st = [p];
  while (st.length) for (const u of ix.un[st.pop()!]) for (const c of T.unions[u].children) if (!out.has(c)) { out.add(c); st.push(c); }
  return out;
}

// Nye id-er, så en importert fil aldri kan kollidere med noe som finnes.
export function rekey(raw: Raw): Tree {
  const T = clean(raw), m: Record<Id, Id> = {}, R: Tree = { name: T.name, people: {}, unions: {} }; if (T.places) R.places = T.places;
  for (const p in T.people) R.people[m[p] = uid('p')] = T.people[p];
  for (const p in R.people) if (R.people[p].altPar) R.people[p].altPar = R.people[p].altPar!.map(l => l.map(x => m[x]));
  for (const u in T.unions) { const v = T.unions[u]; R.unions[uid('u')] = { ...v, partners: v.partners.map(p => m[p]), children: v.children.map(p => m[p]) }; }
  return R;
}
