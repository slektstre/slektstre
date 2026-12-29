// GEDCOM: skriving og lesing.
import { gedDate, parseDate, same } from './datoer.ts';
import { line, put, uid } from './felles.ts';
import { eventOf, IMG, ONCE, PEV, UEV } from './hendelser.ts';
import { clean, index, kids } from './modell.ts';
import { placeOf } from './steder.ts';
import type { Ev, EventType, Holder, Id, Img, Own, Person, Place, Source, Tree, Union, Report } from './typer.ts';
type GedNode = { tag: string; val: string; id: string; kids: GedNode[] };
// En post under innlesing har alltid id-en fra filen og en liste med hendelser. famc er familiene barnet er ført i.
type Draft<T> = T & { ged: string; ev: Ev[]; famc?: string[] };

// Steder i GEDCOM: MAP under stedet, som andre programmer leser, og notatet «Kart: …» med stedet i dag. Gårdsnavn i personnavn står i et notat på personen,
// og steder som ikke brukes av noen hendelse, i et notat i HEAD. Formen er «Kart: ord = stedet i dag, N60.5 E5.25 (antatt) [nøkkel]».
export const deg = (x: number, a: string, b: string) => `${x < 0 ? b : a}${Math.abs(x)}`, unDeg = (s: string, neg: string): number | null => { const m = String(s).trim().match(/^([NSEW])?(-?\d+(?:\.\d+)?)$/i); return m ? +m[2] * (m[1]?.toUpperCase() === neg ? -1 : 1) || 0 : null; };
export const autoKey = (m: Place) => (m.name || '') + (m.u ? ' (trolig)' : '');
export const mapNote = (w: string, k: string, m: Place) => `Kart: ${w} = ${m.name || ''}, ${deg(m.lat, 'N', 'S')} ${deg(m.lon, 'E', 'W')}${m.u ? ' (antatt)' : ''}${k === autoKey(m) ? '' : ` [${k}]`}`;
const HERE = 'Kart her: ';
export function readMapNote(s: string): { w: string; key: string; v: Place } | null { const m = s.match(/^Kart: (.+?) = (.*), ([NS][\d.]+) ([EW][\d.]+)( \(antatt\))?(?: \[(.+)\])?$/), lat = m && unDeg(m[3], 'S'), lon = m && unDeg(m[4], 'W'); if (!m || lat === null || lon === null) return null; const v: Place = { lat: lat!, lon: lon! }; put(v, 'name', m[2]); if (m[5]) v.u = true; return { w: m[1], key: m[6] || autoKey(v), v }; }
// Det andre programmer fører for sin egen del: id-er, og når posten ble laget og endret. Det sier ingenting om personen.
const INTERNAL = /^(_?UID|CHAN|_?CREA|RIN)$/;
/** Linjene i `rest` som kan være verdt å vise. Linjene under en intern linje hører til den. */
export function unread(rest: string[] = []): string[] {
  let under = Infinity;
  return rest.filter(l => { const [n, tag] = l.trim().split(/\s+/), d = +n; if (d > under) return false; under = INTERNAL.test(tag) ? d : Infinity; return under === Infinity; });
}
export function toGedcom(T: Tree): string {
  const pid: Record<Id, string> = {}, fid: Record<Id, string> = {}, L = ['0 HEAD', '1 SOUR SLEKTSTRE', '1 GEDC', '2 VERS 5.5.1', '2 FORM LINEAGE-LINKED', '1 CHAR UTF-8', '1 SUBM @S1@'], ix = index(T), books = new Map<string, string>(), more: { f: string; partners: Id[]; kid: Id | null; ev?: Ev }[] = [], altIn: Record<string, string[]> = {}, altOf: Record<Id, string[]> = {};
  Object.keys(T.people).forEach((p, i) => pid[p] = `@I${i + 1}@`);
  Object.keys(T.unions).forEach((u, i) => fid[u] = `@F${i + 1}@`);
  const at = (s: string) => s.replace(/@/g, '@@'), nameOf = (s: string) => { const w = at(s.replace(/\//g, ' ')).trim().split(/\s+/).filter(Boolean), last = w.length > 1 ? w.pop() : ''; return `${w.join(' ')} /${last}/`; };
  // Lange verdier deles med CONC, linjeskift med CONT. Delingen skjer aldri ved et mellomrom, for det kan gå tapt.
  const add = (n: number, tag: string, val = '') => String(val).split('\n').forEach((s, i) => { let first = true; do { let k = Math.min(200, s.length); while (k > 1 && k < s.length && (/\s/.test(s[k]) || /\s/.test(s[k - 1]))) k--; const part = at(s.slice(0, k)); s = s.slice(k); L.push(`${first ? (i ? n + 1 : n) : n + 1} ${first ? (i ? 'CONT' : tag) : 'CONC'}${part ? ' ' + part : ''}`); first = false; } while (s); });
  const srcs = (n: number, l?: Source[]) => (l || []).forEach(s => { if (!books.has(s.title)) books.set(s.title, `@K${books.size + 1}@`); L.push(`${n} SOUR ${books.get(s.title)}`); if (s.page) add(n + 1, 'PAGE', s.page); if (s.text) { L.push(`${n + 1} DATA`); add(n + 2, 'TEXT', s.text); } });
  // GEDCOM kan ikke ha bildene i seg, bare filnavnet. Leses filen inn igjen her, finnes de fortsatt i nettleseren.
  const imgs = (n: number, l?: Img[]) => (l || []).forEach(b => { L.push(`${n} OBJE`, `${n + 1} FILE bilder/${b.id}`, `${n + 2} FORM ${b.id.split('.')[1]}`); if (b.name) add(n + 2, 'TITL', b.name); });
  const own = (e: Ev) => !!e.place && !!e.at && Object.hasOwn(e.at, e.place);
  // Egne punkter for steder i et notat. Punktet for selve stedet står i PLAC.
  const owns = (n: number, o: { at?: Own; place?: string }) => Object.entries(o.at || {}).forEach(([k, m]) => { if (k !== o.place) add(n, 'NOTE', mapNote(k, autoKey(m), m).replace('Kart: ', HERE)); });
  const used = new Set([...Object.values(T.people), ...Object.values(T.unions)].flatMap(o => [...(o.ev || []).filter(e => !own(e)).map(e => e.place), ...Object.values((o as Person).loc || {})])), free = Object.entries(T.places || {}).filter(([k]) => !used.has(k)); if (free.length) add(1, 'NOTE', free.map(([k, m]) => mapNote(k, autoKey(m), m)).join('\n'));
  const TAG: Record<string, string> = { birth: 'BIRT', bapt: 'BAPM', conf: 'CONF', death: 'DEAT', buri: 'BURI', resi: 'RESI', occu: 'OCCU', marr: 'MARR', div: 'DIV', anul: 'ANUL' }, TYPE: Record<string, string> = { farm: 'Bruker', single: 'Aldri gift', cohab: 'Samboere' };
  const event = (e: Ev) => {
    const tag = TAG[e.t] || 'EVEN', bare = !e.date && !e.place && !e.note && !e.src && !e.img && !e.rest; add(1, tag, e.t === 'occu' ? e.v : bare && !['EVEN', 'RESI'].includes(tag) ? 'Y' : '');
    if (tag === 'EVEN') add(2, 'TYPE', TYPE[e.t] || e.v || 'Hendelse'); if (e.date) L.push(`2 DATE ${at(gedDate(e.date))}`); if (e.place) { add(2, 'PLAC', e.place); const m = placeOf(T, e.place, e.at); if (m) { L.push('3 MAP', `4 LATI ${deg(m.lat, 'N', 'S')}`, `4 LONG ${deg(m.lon, 'E', 'W')}`); if (m.name || m.u || own(e)) add(3, 'NOTE', `Kart: ${m.name || ''}${m.u ? ' (antatt)' : ''}${own(e) ? ' (eget punkt)' : ''}`); } }
    if (e.v && (TYPE[e.t] || TAG[e.t] && e.t !== 'occu')) add(2, 'NOTE', e.v); if (e.note) add(2, 'NOTE', e.note); srcs(2, e.src); imgs(2, e.img); owns(2, e); if (e.rest) L.push(...e.rest);
  };
  const events = (o: Holder, kinds: EventType[]) => kinds.forEach(t => { if (ONCE.includes(t) || t === 'marr' && kinds === UEV) { const e = eventOf(o, t); if (e) event(e); } else o.ev?.filter(e => e.t === t).forEach(event); });
  const tail = (o: Holder) => { if (o.note) add(1, 'NOTE', o.note); srcs(1, o.src); imgs(1, o.img); owns(1, o); if (o.rest) L.push(...o.rest); };
  // Flere foreldrepar og vielser uten kjent ektefelle trenger egne familier. Familien barnet hører til, står først hos barnet.
  const extra = (partners: Id[], kid: Id | null, ev?: Ev) => { const f = `@F${Object.keys(fid).length + more.length + 1}@`; more.push({ f, partners, kid, ev }); partners.forEach(p => (altOf[p] ??= []).push(f)); return f; };
  for (const [p, P] of Object.entries(T.people)) {
    for (const l of P.altPar || []) { const u = Object.keys(T.unions).find(u => same([...T.unions[u].partners].sort(), [...l].sort())); if (u) (altIn[u] ??= []).push(p); (altIn['p' + p] ??= []).push(u ? fid[u] : extra(l, p)); }
    for (const e of P.ev || []) if (e.t === 'marr') extra([p], null, e);
  }
  for (const [p, v] of Object.entries(T.people)) {
    L.push(`0 ${pid[p]} INDI`, `1 NAME ${nameOf(v.name)}`); (v.aka || []).forEach(a => L.push(`1 NAME ${nameOf(a)}`, '2 TYPE aka')); if (v.sex) L.push(`1 SEX ${v.sex.toUpperCase()}`);
    events(v, PEV.filter(t => t !== 'marr')); tail(v); for (const [w, k] of Object.entries(v.loc || {})) add(1, 'NOTE', mapNote(w, k, placeOf(T, k)!));
    if (ix.par[p]) L.push(`1 FAMC ${fid[ix.par[p]]}`); (altIn['p' + p] || []).forEach(f => L.push(`1 FAMC ${f}`));
    ix.un[p].forEach(u => L.push(`1 FAMS ${fid[u]}`)); (altOf[p] || []).forEach(f => L.push(`1 FAMS ${f}`));
  }
  const pair = (l: Id[]) => { const s = l.map(p => T.people[p].sex), wife = l.length < 2 ? (s[0] === 'f' ? 0 : -1) : s[0] === 'f' && s[1] !== 'f' || s[1] === 'm' && s[0] !== 'm' ? 0 : 1; l.forEach((p, i) => L.push(`1 ${i === wife ? 'WIFE' : 'HUSB'} ${pid[p]}`)); };
  for (const [u, v] of Object.entries(T.unions)) { L.push(`0 ${fid[u]} FAM`); pair(v.partners); [...kids(T, u), ...(altIn[u] || [])].forEach(c => L.push(`1 CHIL ${pid[c]}`)); events(v, UEV); tail(v); }
  for (const { f, partners, kid, ev } of more) { L.push(`0 ${f} FAM`); pair(partners); if (kid) L.push(`1 CHIL ${pid[kid]}`); if (ev) event(ev); }
  for (const [t, id] of books) { L.push(`0 ${id} SOUR`); add(1, 'TITL', t); }
  L.push('0 @S1@ SUBM', '1 NAME Slektstre', '0 TRLR');
  return L.join('\r\n') + '\r\n';
}
// Linjene som et tre av { tag, val, id, kids }.
export function gedNodes(txt: string): { list: GedNode[]; bad: number } {
  const root: GedNode = { tag: '', val: '', id: '', kids: [] }, st = [root]; let bad = 0;
  for (const l of txt.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/)) {
    if (!l.trim()) continue; const m = l.match(/^\s*(\d+)\s+(?:(@[^@\s][^@]*@)\s+)?([A-Za-z0-9_]+)(?: (.*))?$/), up = st.at(-1)!;
    if (!m) { if (up !== root) up.val += '\n' + l; bad++; continue; }
    const n = Math.min(+m[1], st.length - 1), par = st[n], val = m[4] || '';
    if (m[3] === 'CONC' || m[3] === 'CONT') { par.val += (m[3] === 'CONT' ? '\n' : '') + val; continue; }
    const e: GedNode = { tag: m[3], val, id: m[2] || '', kids: [] }; par.kids.push(e); st.length = n + 1; st.push(e);
  }
  const un = (e: GedNode): void => { if (!/^@[^@\s][^@]*@$/.test(e.val)) e.val = e.val.replace(/@@/g, '@'); e.kids.forEach(un); }; root.kids.forEach(un); return { list: root.kids, bad };
}
export const isRef = (s: string) => /^@[^@\s][^@]*@$/.test(s);
export function readGedcom(txt: string, name: string): { T: Tree; report: Report } {
  const { list, bad } = gedNodes(txt), P: Record<Id, Draft<Person>> = {}, U: Record<Id, Draft<Union>> = {}, map: Record<string, Id> = {}, recs: Record<string, GedNode> = {}; let o = 0;
  const R: Report = { count: {}, turned: [], rest: [], warn: [], bad, people: 0, unions: 0 }, id = (x: string, k: string) => map[k + x] ??= uid(k), note = (rule: string, who: string, s: string) => R.turned.push({ rule, who, text: s }), hit = (t: string) => R.count[t] = (R.count[t] || 0) + 1;
  const head = list.find(e => e.tag === 'HEAD'), bk = head?.kids.some(e => e.tag === 'SOUR' && /^BROSKEEP/i.test(e.val.trim()));
  list.forEach(e => { if (e.id) recs[e.id] = e; });
  const kid = (e: GedNode, t: string) => e.kids.find(k => k.tag === t), val = (e: GedNode, t: string) => kid(e, t)?.val.trim() || '', flat = (e: GedNode): string => [e.tag + (e.val ? ': ' + e.val : ''), ...e.kids.map(flat)].join('; ');
  const lines = (e: GedNode, n: number): string[] => [`${n} ${e.tag}${e.val ? ' ' + e.val.replace(/@/g, '@@').replace(/\n/g, ' ') : ''}`, ...e.kids.flatMap(k => lines(k, n + 1))], refs = (e: GedNode): boolean => isRef(e.val) || e.kids.some(refs);
  const noteOf = (e: GedNode) => isRef(e.val.trim()) ? recs[e.val.trim()]?.val || '' : e.val, join = (o: { note?: string }, s: string) => { if (s) o.note = [o.note, s].filter(Boolean).join('\n'); };
  const srcOf = (e: GedNode): Source => { const r = isRef(e.val.trim()) ? recs[e.val.trim()] : null, d = r ? ['AUTH', 'TITL', 'PUBL'].map(t => val(r, t)).filter(Boolean).join(', ') : e.val, known = ['PAGE', 'TEXT', 'DATA', 'NOTE'], x = kid(e, 'DATA'); return { title: d || '', page: val(e, 'PAGE'), text: [val(e, 'TEXT'), x && val(x, 'TEXT'), kid(e, 'NOTE') && noteOf(kid(e, 'NOTE')!), ...(r ? [val(r, 'TEXT')] : []), ...e.kids.filter(k => !known.includes(k.tag)).map(flat), ...(x ? x.kids.filter(k => k.tag !== 'TEXT').map(flat) : [])].filter(Boolean).join('\n') }; };
  // Det programmet ikke kjenner, følger med uendret. Pekere kan ikke det, for id-ene er nye ved neste eksport. De blir til et notat.
  const imgOf = (e: GedNode): Img | null => { const f = e.tag === 'OBJE' ? kid(e, 'FILE') : undefined, id = f?.val.trim().match(/^bilder\/(.+)$/)?.[1]; return f && id && IMG.test(id) ? { id, name: val(f, 'TITL') } : null; }, pic = (o: { img?: Img[] }, e: GedNode) => { const b = imgOf(e); if (b) (o.img ??= []).push(b); return !!b; };
  const keep = (rec: Draft<Person | Union>, to: { note?: string; rest?: string[] }, e: GedNode, n: number) => { R.rest.push({ who: rec.ged, line: lines(e, n)[0] }); if (refs(e)) { const nm = (s: string) => recs[s]?.tag === 'INDI' ? val(recs[s], 'NAME').replace(/\//g, '').trim() : s; join(to, flat(e).replace(/@[^@\s][^@]*@/g, nm)); } else (to.rest ??= []).push(...lines(e, n)); };
  // Koordinatene hører til stedsnavnet. Er de oppgitt ulikt for samme navn, gjelder de første, og resten følger med uendret.
  const places: Record<string, Place> = {}, addPlace = (k: string, v: Place) => { k = line(k, 200); if (!k || Math.abs(v.lat) > 90 || Math.abs(v.lon) > 180) return false; const p = Object.hasOwn(places, k) ? places[k] : null; if (!p) { places[k] = v; hit('kart'); } return !p || same(p, v); };
  function placeKids(rec: Draft<Person | Union>, v: Ev, k: GedNode): void {
    const map = kid(k, 'MAP'), lat = map && unDeg(val(map, 'LATI'), 'S'), lon = map && unDeg(val(map, 'LONG'), 'W'), n = map && k.kids.find(x => x.tag === 'NOTE' && /^Kart: /.test(x.val)), m = n?.val.match(/^Kart: (.*?)( \(antatt\))?( \(eget punkt\))?$/); let ok = false;
    if (map && lat !== null && lon !== null && map.kids.length === 2) { const x: Place = { lat: lat!, lon: lon! }; put(x, 'name', m?.[1]?.trim()); if (m?.[2]) x.u = true; const k = line(v.place, 200); ok = !m?.[3] && addPlace(k, x); if (!ok && k && Math.abs(x.lat) <= 90 && Math.abs(x.lon) <= 180) { (v.at ??= {})[k] = x; ok = true; } } // Samme navn med et annet punkt: det gjelder bare her.
    k.kids.forEach(x => { if (!(ok && (x === map || x === n))) keep(rec, v, x, 3); });
  }
  const here = (o: { at?: Own }, s: string) => { const m = s.startsWith(HERE) ? readMapNote('Kart: ' + s.slice(HERE.length).trim()) : null; if (m) (o.at ??= {})[m.w] = m.v; return !!m; };
  const mapped = (r: Draft<Person> | null, s: string) => { const m = readMapNote(s.trim()); if (!m || r && !r.name.includes(m.w) || !addPlace(r ? m.key : m.w, m.v)) return false; if (r) (r.loc ??= {})[m.w] = line(m.key, 200); return true; };
  for (const n of head?.kids || []) if (n.tag === 'NOTE') n.val.split('\n').forEach(s => mapped(null, s));
  function event(rec: Draft<Person | Union>, e: GedNode, t: EventType): Ev {
    const v: Ev = { t }; hit(t); let type = '';
    for (const k of e.kids) { const s = k.val.trim(); if (k.tag === 'DATE') { const d = parseDate(s); if (v.date) join(v, 'Annen dato: ' + s); else if (d) { v.date = d; if (d.raw) R.warn.push({ who: rec.ged, text: `Datoen «${s}» er bare delvis tolket.` }); } } else if (k.tag === 'PLAC' && !v.place) { v.place = s; placeKids(rec, v, k); } else if (k.tag === 'NOTE') { if (!here(v, noteOf(k))) join(v, noteOf(k)); } else if (k.tag === 'SOUR') (v.src ??= []).push(srcOf(k)); else if (pic(v, k)) continue; else if (k.tag === 'TYPE' && !type) type = s; else keep(rec, v, k, 2); }
    const x = e.val.trim(); if (t === 'occu') { v.v = x; if (type) join(v, type); } else if (t === 'event') v.v = [type, x === 'Y' ? '' : x].filter(Boolean).join(': '); else { if (type) v.v = type; if (x && x !== 'Y') join(v, x); }
    if (bk && v.place) broskeep(rec, v, e.tag); return v;
  }
  // Brother's Keeper: stedfeltet er brukt til mer enn steder, og dåpsfeltet til mer enn dåp.
  function broskeep(rec: Draft<Person | Union>, v: Ev, tag: string): void {
    const s = v.place!, d = v.date, out = (rule: string, f?: () => void) => { note(rule, rec.ged, s); delete v.place; f?.(); }; let m: RegExpMatchArray | null;
    if (s === '?') return out('Sted «?» er utelatt');
    if (tag === 'EVEN') return out('Stedfeltet beskriver hendelsen', () => v.v = [v.v, s].filter(Boolean).join(': '));
    if (d?.y && /^\(?ca\.?\)?$/i.test(s)) return out('«ca.» i stedfeltet gjelder datoen', () => d.q = 'ca');
    if (d?.y && (m = s.match(/^\((\d{4}) ?\?\)$/)) && +m[1] !== d.y) return out('Annet mulig år i stedfeltet', () => { d.alt = +m![1]; d.unsure = true; });
    if (/^\([\d ?]*\?\)$/.test(s)) return out('Tvil om datoen i stedfeltet', () => { if (d) d.unsure = true; join(v, s); });
    if (/^(straks|like|kort|rett) (etter|før)\b/i.test(s) || tag === 'MARR' && /^\(.*\)$/.test(s)) return out('Merknad i stedfeltet', () => join(v, s));
  }
  function person(e: GedNode): void {
    const r: Draft<Person> = P[id(e.id, 'p')] = { name: '', born: null, died: null, o: ++o, ged: e.id, ev: [] };
    for (const k of e.kids) {
      const s = k.val.trim(), t = ({ BIRT: 'birth', DEAT: 'death', BAPM: 'bapt', CHR: 'bapt', CONF: 'conf', BURI: 'buri', OCCU: 'occu', RESI: 'resi', EVEN: 'event', _NMAR: 'single' } as Record<string, EventType>)[k.tag];
      if (k.tag === 'NAME') { const n = line(s.replace(/\//g, ' ') || [val(k, 'GIVN'), val(k, 'SURN')].join(' '), 200), aka = (l: string) => l && l !== r.name && (r.aka ??= []).push(l); if (!r.name) r.name = n; else { aka(n); hit('aka'); } k.kids.forEach(x => { if (x.tag === '_AKAN' || x.tag === 'NICK') { aka(line(x.val.replace(/\//g, ' '), 200)); hit('aka'); } else if (x.tag === 'SOUR') (r.src ??= []).push(srcOf(x)); else if (x.tag === 'NOTE') join(r, noteOf(x)); else if (x.tag === 'TYPE' && /^aka$/i.test(x.val) || ['GIVN', 'SURN'].includes(x.tag) && n.includes(line(x.val, 200))) return; else join(r, flat(x)); }); }
      else if (k.tag === 'SEX') { const x = ({ M: 'm', F: 'f', K: 'f', X: 'x', N: 'x' } as Record<string, Person['sex']>)[s.toUpperCase()]; if (x) { r.sex = x; hit('sex'); } }
      else if (k.tag === 'REFN') { hit('src'); (r.src ??= []).push({ title: s }); k.kids.forEach(x => keep(r, r, x, 2)); } else if (k.tag === 'SOUR') { hit('src'); (r.src ??= []).push(srcOf(k)); } else if (k.tag === 'NOTE') { if (here(r, noteOf(k)) || mapped(r, noteOf(k))) continue; hit('note'); join(r, noteOf(k)); }
      else if (pic(r, k)) continue;
      else if (k.tag === 'FAMC') (r.famc ??= []).push(s); else if (k.tag === 'FAMS') continue;
      else if (t && s === 'N' && t !== 'occu') continue;
      else if (t) {
        let tt: EventType = t; const type = val(k, 'TYPE'), pl = val(k, 'PLAC');
        if (t === 'event') tt = type === 'Bruker' ? 'farm' : type === 'Aldri gift' ? 'single' : t;
        if (bk && k.tag === 'CHR') { if (/^bruker$/i.test(pl)) tt = 'farm'; else if (!val(k, 'DATE') && pl && !/kirke|kyrkje|kapell|domkirke/i.test(pl)) tt = /^(av|fra) /i.test(pl) ? 'event' : 'resi'; }
        const v = event(r, k, tt); if (tt !== t && t === 'event') delete v.v;
        if (bk && k.tag === 'CHR' && tt !== 'bapt') { note({ farm: '«Bruker» i dåpsfeltet: bruker av gård', event: 'Opphav i dåpsfeltet', resi: 'Sted i dåpsfeltet: bosted ved dåpen' }[tt as 'farm' | 'event' | 'resi'], r.ged, pl); if (tt === 'farm') delete v.place; if (tt === 'event') { v.v = pl; delete v.place; } if (tt === 'resi') join(v, 'Ved dåpen'); }
        if ((tt === 'birth' || tt === 'death') && r.ev.some(x => x.t === tt)) { v.v = tt === 'birth' ? 'Født (annen opplysning)' : 'Død (annen opplysning)'; v.t = 'event'; }
        r.ev.push(v);
      } else keep(r, r, k, 1);
    }
  }
  function family(e: GedNode): void {
    const r: Draft<Union> = U[id(e.id, 'u')] = { partners: [], children: [], together: null, married: null, divorced: null, ex: false, o: ++o, ged: e.id, ev: [] };
    for (const k of e.kids) {
      const s = k.val.trim(), t = ({ MARR: 'marr', DIV: 'div', ANUL: 'anul', EVEN: 'event' } as Record<string, EventType>)[k.tag];
      if (k.tag === 'HUSB' || k.tag === 'WIFE') r.partners.push(id(s, 'p')); else if (k.tag === 'CHIL') r.children.push(id(s, 'p')); else if (t && s === 'N') continue;
      else if (t) { const co = t === 'event' && /sambo|cohabit|living together|common.law/i.test(val(k, 'TYPE')), tt: EventType = co ? 'cohab' : t, v = event(r, k, tt); if (co && v.v === 'Samboere') delete v.v; if (tt !== 'event' && r.ev.some(x => x.t === tt)) { v.v = ({ marr: 'Gift', div: 'Skilt', anul: 'Annullert', cohab: 'Samboere' } as Record<string, string>)[tt] + ' (annen opplysning)'; v.t = 'event'; } if (tt === 'div') r.ex = true; r.ev.push(v); }
      else if (k.tag === 'NOTE') { if (here(r, noteOf(k))) continue; hit('note'); join(r, noteOf(k)); } else if (k.tag === 'SOUR') { hit('src'); (r.src ??= []).push(srcOf(k)); } else if (!pic(r, k)) keep(r, r, k, 1);
    }
  }
  for (const e of list) { if (e.tag === 'INDI' && e.id) person(e); else if (e.tag === 'FAM' && e.id) family(e); else if (!['HEAD', 'TRLR', 'SUBM', 'SUBN', 'SOUR', 'NOTE'].includes(e.tag)) R.warn.push({ who: e.id, text: `${e.tag} støttes ikke og er ikke tatt med.` }); }
  // Barn med flere foreldrepar hører til det som står først hos barnet. De andre blir med som opplysning.
  const homes: Record<Id, Id[]> = {}; for (const u in U) for (const c of new Set(U[u].children)) (homes[c] ??= []).push(u);
  for (const c in homes) if (homes[c].length > 1 && P[c]) { const main = (P[c].famc || []).map(f => map['u' + f]).find(u => homes[c].includes(u)) || homes[c][0]; for (const u of homes[c]) if (u !== main) { U[u].children = U[u].children.filter(x => x !== c); (P[c].altPar ??= []).push(U[u].partners); hit('altPar'); R.warn.push({ who: P[c].ged, text: 'Flere foreldrepar. Det første er brukt.' }); } }
  if (bad) R.warn.push({ who: '', text: `${bad} linjer var ikke gyldig GEDCOM.` });
  for (const p in P) delete P[p].famc; const T = clean({ name, people: P, unions: U, places }); R.people = Object.keys(T.people).length; R.unions = Object.keys(T.unions).length; return { T, report: R };
}
export const fromGedcom = (txt: string, name: string): Tree => readGedcom(txt, name).T;
