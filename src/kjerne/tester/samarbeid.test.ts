import { describe, expect, test } from 'vitest';
import { setDate } from '../hendelser.ts';
import { clean, index, rekey } from '../modell.ts';
import { layout, NONE } from '../plassering.ts';
import { lastCommon, mergeTogether } from '../samarbeid.ts';
import type { Answers, Raw, Tree } from '../typer.ts';
import { berg, tilfeldige } from './hjelp.ts';

const kopi = <V>(v: V): V => JSON.parse(JSON.stringify(v));
const START = (): Tree => clean({ name: 'Tre', people: {
  far: { name: 'Ola Berg', born: 1850 }, mor: { name: 'Kari Li', born: 1855 }, a: { name: 'Anna Berg', born: 1880, ev: [{ t: 'occu', v: 'Lærer', date: { y: 1900 } }] }, b: { name: 'Bernt Berg', born: 1882, note: 'Bodde i byen.' }, c: { name: 'Carl Dal', born: 1879 },
}, unions: { u: { partners: ['far', 'mor'], children: ['a', 'b'], married: 1878 }, v: { partners: ['a', 'c'], married: 1905 } } });
type Endre = (T: Raw) => void;
const utgave = (B: Tree, f: Endre): Tree => { const T = kopi(B); f(T); return clean(T); };
const flett = (f: Endre, g: Endre, svar: Answers = {}, B = START()) => mergeTogether(B, utgave(B, f), utgave(B, g), svar);
const par = (T: Tree) => Object.values(T.unions).map(u => [[...u.partners].sort().join('+'), [...u.children].sort().join()].join(':')).sort();
const spm = (r: { clashes: { key: string }[] }) => r.clashes.map(c => c.key);

describe('opplysninger', () => {
  test('det bare én har endret, tas med', () => {
    const r = flett(T => { T.people.a.name = 'Anna Dal'; }, T => { T.people.b.died = 1950; T.people.b.note = ''; });
    expect(r.done).toBe(true); expect(r.T.people.a.name).toBe('Anna Dal'); expect(r.T.people.b.died).toBe(1950); expect(r.T.people.b.note).toBeUndefined();
  });
  test('ulike felt på samme person tas med fra begge', () => {
    const r = flett(T => { setDate(T.people.a, 'born', { y: 1880, m: 3, d: 2 }); T.people.a.src = [{ title: 'Kirkebok' }]; }, T => { T.people.a.ev.push({ t: 'birth', place: 'Bergen' }); T.people.a.sex = 'f'; T.people.a.src = [{ title: 'Folketelling' }]; });
    expect(r.done).toBe(true); expect(r.T.people.a).toMatchObject({ born: 1880, sex: 'f' }); expect(r.T.people.a.ev![0]).toEqual({ t: 'birth', date: { y: 1880, m: 3, d: 2 }, place: 'Bergen' }); expect(r.T.people.a.src!.map(s => s.title)).toEqual(['Kirkebok', 'Folketelling']);
  });
  test('den samme endringen fra begge er ikke en konflikt', () => expect(flett(T => { T.people.a.died = 1960; }, T => { T.people.a.died = 1960; })).toMatchObject({ done: true, clashes: [] }));
  test('samme felt endret ulikt krever et valg', () => {
    const f: Endre = T => { T.people.a.died = 1960; }, g: Endre = T => { T.people.a.died = 1961; }, r = flett(f, g);
    expect(r.done).toBe(false); expect(r.clashes).toEqual([{ key: 'p|a|death|date', kind: 'p', id: 'a', what: 'death.date', base: '', mine: '1960', theirs: '1961' }]); expect(r.T.people.a.died).toBe(1960);
    const s = flett(f, g, { pick: { 'p|a|death|date': 'theirs' } }); expect(s.done).toBe(true); expect(s.T.people.a.died).toBe(1961);
  });
  test('hel dato går foran bare årstallet', () => { const r = flett(T => { T.people.a.died = 1960; }, T => { setDate(T.people.a, 'died', { y: 1960, m: 5, d: 1 }); }); expect(r.done).toBe(true); expect(r.T.people.a.ev!.find(e => e.t === 'death')!.date).toEqual({ y: 1960, m: 5, d: 1 }); });
  test('notater som begge har skrevet i, kan beholdes begge to', () => {
    const f: Endre = T => { T.people.b.note += '\nVar fisker.'; }, g: Endre = T => { T.people.b.note += '\nReiste til Amerika.'; }, r = flett(f, g);
    expect(spm(r)).toEqual(['p|b|note']); expect(flett(f, g, { pick: { 'p|b|note': 'both' } }).T.people.b.note).toBe('Bodde i byen.\nVar fisker.\nReiste til Amerika.');
  });
  test('hendelser: nye tas med, og samme dåp blir ikke to', () => {
    const r = flett(T => { T.people.a.ev.push({ t: 'resi', place: 'Bergen' }, { t: 'bapt', date: { y: 1880 } }); }, T => { T.people.a.ev.push({ t: 'resi', place: 'Voss' }, { t: 'bapt', place: 'Voss' }); });
    expect(r.done).toBe(true); expect(r.T.people.a.ev).toEqual([{ t: 'bapt', date: { y: 1880 }, place: 'Voss' }, { t: 'occu', v: 'Lærer', date: { y: 1900 } }, { t: 'resi', place: 'Bergen' }, { t: 'resi', place: 'Voss' }]);
  });
  test('en hendelse én har slettet og den andre endret, krever et valg og beholdes så lenge', () => {
    const f: Endre = T => { T.people.a.ev = []; }, g: Endre = T => { T.people.a.ev[0].place = 'Voss'; }, r = flett(f, g);
    expect(spm(r)).toEqual(['p|a|occu0']); expect(r.T.people.a.ev).toHaveLength(1); expect(flett(f, g, { pick: { 'p|a|occu0': 'mine' } }).T.people.a.ev).toBeUndefined();
  });
  test('vielsen og punktene på kartet', () => {
    const r = flett(T => { T.unions.v.ev = [{ t: 'marr', place: 'Voss' }]; T.places = { Voss: { lat: 60, lon: 6 } }; }, T => { T.unions.v.married = 1906; T.places = { Bergen: { lat: 60, lon: 5 } }; });
    expect(r.done).toBe(true); expect(r.T.unions.v).toMatchObject({ married: 1906, ev: [{ t: 'marr', place: 'Voss' }] }); expect(Object.keys(r.T.places!)).toEqual(['Voss', 'Bergen']);
  });
});

describe('hvem som finnes', () => {
  const ny = (id: string, name: string, u: string, born: number | null = null): Endre => T => { T.people[id] = { name, born }; T.unions[u].children.push(id); };
  test('nye barn fra begge i samme par', () => { const r = flett(ny('x', 'Xenia', 'v'), ny('y', 'Yngve', 'v')); expect(r).toMatchObject({ done: true, twins: [] }); expect(r.T.unions.v.children).toEqual(['x', 'y']); });
  test('en uendret person som er slettet, blir borte', () => { const r = flett(T => { delete T.people.b; }, T => { T.people.a.died = 1960; }); expect(r.done).toBe(true); expect(r.T.people.b).toBeUndefined(); expect(r.T.unions.u.children).toEqual(['a']); });
  test('slettet av én og endret av den andre', () => {
    const f: Endre = T => { delete T.people.b; }, g: Endre = T => { T.people.b.died = 1950; }, r = flett(f, g);
    expect(spm(r)).toEqual(['p|b|gone']); expect(r.T.people.b.died).toBe(1950); expect(r.T.unions.u.children).toEqual(['a', 'b']);
    expect(flett(f, g, { pick: { 'p|b|gone': 'mine' } }).T.people.b).toBeUndefined(); expect(flett(g, f, { pick: { 'p|b|gone': 'mine' } }).T.people.b.died).toBe(1950);
  });
  test('slettet av én mens den andre la til et barn', () => {
    const f: Endre = T => { delete T.people.c; }, g = ny('x', 'Xenia', 'v'), r = flett(f, g);
    expect(spm(r)).toEqual(['p|c|gone']); expect(par(r.T)).toContain('a+c:x'); expect(r.T.unions.v.married).toBe(1905); expect(r.T.people.a.ev).toHaveLength(1);
    expect(par(flett(f, g, { pick: { 'p|c|gone': 'mine' } }).T)).toContain('a:x');
  });
  test('et løst par den andre har endret', () => {
    const f: Endre = T => { delete T.unions.v; }, g: Endre = T => { T.unions.v.married = 1906; };
    expect(spm(flett(f, g))).toEqual(['u|v|gone']); expect(flett(f, g).T.unions.v.married).toBe(1906); expect(flett(f, g, { pick: { 'u|v|gone': 'mine' } }).T.unions.v).toBeUndefined(); expect(flett(f, () => {}).T.unions.v).toBeUndefined();
  });
  test('samme person lagt inn av begge', () => {
    const f: Endre = T => { T.people.x = { name: 'Olga Berg', born: 1820 }; T.unions.w1 = { partners: ['x'], children: ['far'] }; }, g: Endre = T => { T.people.y = { name: 'Olga Berg', died: 1890 }; T.unions.w2 = { partners: ['y'], children: ['far'] }; }, r = flett(f, g);
    expect(r.twins).toEqual([{ mine: 'x', theirs: 'y' }]); expect(r.done).toBe(false);
    const s = flett(f, g, { same: { y: 'x' } }); expect(s).toMatchObject({ done: true, clashes: [], twins: [] }); expect(s.T.people.x).toMatchObject({ born: 1820, died: 1890 }); expect(s.T.people.y).toBeUndefined(); expect(par(s.T)).toContain('x:far');
    const n = flett(f, g, { same: { y: null } }); expect(n.twins).toEqual([]); expect(spm(n)).toEqual(['p|far|parents']);
  });
  test('samme plass i slekten og samme fornavn, men ulikt årstall', () => expect(flett(ny('x', 'Xenia', 'v', 1910), ny('y', 'Xenia Dal', 'v', 1911)).twins).toHaveLength(1));
  test('samme navn med ulike årstall et annet sted i slekten er ikke den samme', () => expect(flett(ny('x', 'Ola Berg', 'v', 1910), ny('y', 'Ola Berg', 'u', 1884)).twins).toEqual([]));
  test('samme par lagt inn av begge blir ett', () => { const r = flett(T => { T.unions.m = { partners: ['b', 'c'], married: 1910 }; }, T => { T.unions.n = { partners: ['c', 'b'], ev: [{ t: 'marr', place: 'Voss' }] }; }); expect(r.done).toBe(true); expect(par(r.T).filter(s => s === 'b+c:')).toHaveLength(1); expect(r.T.unions.m).toMatchObject({ married: 1910, ev: [{ t: 'marr', place: 'Voss' }] }); });
  test('den ene la inn faren og den andre moren', () => {
    const f: Endre = T => { T.people.x = { name: 'Per Dal' }; T.unions.m = { partners: ['x'], children: ['c'] }; }, g: Endre = T => { T.people.y = { name: 'Siri Dal' }; T.unions.n = { partners: ['y'], children: ['c'] }; }, r = flett(f, g);
    expect(r.clashes).toMatchObject([{ key: 'p|c|parents', both: 'Per Dal og Siri Dal' }]); const s = flett(f, g, { pick: { 'p|c|parents': 'both' } }); expect(s.done).toBe(true); expect(par(s.T)).toContain('x+y:c');
  });
  test('barnet får aldri to foreldrepar', () => {
    const til = (id: string): Endre => T => { T.people[id] = { name: id }; T.unions.u.children = ['a']; T.unions['w' + id] = { partners: [id, 'c'], children: ['b'] }; }, r = flett(til('x'), til('y'));
    expect(spm(r)).toEqual(['p|b|parents']); expect(par(r.T)).toContain('c+x:b'); expect(par(flett(til('x'), til('y'), { pick: { 'p|b|parents': 'theirs' } }).T)).toContain('c+y:b');
  });
  test('ingen blir sin egen forfader', () => {
    const B = clean({ people: { a: { name: 'A' }, b: { name: 'B' } } }), f: Endre = T => { T.unions.m = { partners: ['a'], children: ['b'] }; }, g: Endre = T => { T.unions.n = { partners: ['b'], children: ['a'] }; };
    expect(spm(flett(f, g, {}, B))).toEqual(['t|ring']); expect(par(flett(f, g, {}, B).T)).toEqual(['a:b']); expect(par(flett(f, g, { pick: { 't|ring': 'theirs' } }, B).T)).toEqual(['b:a']);
  });
});

describe('tilfeldige endringer', () => {
  let s = 11; const R = () => (s = s * 16807 % 2147483647) / 2147483647, en = <V>(l: V[]): V => l[Math.floor(R() * l.length)];
  /** Noen tilfeldige endringer av det slaget man gjør i programmet. */
  const rediger = (B: Tree, merke: string, antall: number): Tree => {
    let T = kopi(B);
    for (let i = 0; i < antall; i++) {
      const ps = Object.keys(T.people), us = Object.keys(T.unions), p = en(ps), P = T.people[p], u = en(us), id = `${merke}${i}`, r = Math.floor(R() * 10); if (ps.length < 4 || !us.length) break;
      if (r === 0) P.name = id; else if (r === 1) setDate(P, 'died', 1900 + Math.floor(R() * 50)); else if (r === 2) (P.ev ??= []).push({ t: 'resi', place: id }); else if (r === 3) P.note = `${P.note || ''}\n${id}`;
      else if (r === 4) delete T.people[p]; else if (r === 5) delete T.unions[u];
      else if (r === 6) { T.people[id] = { name: id, born: null, died: null, o: 9000 + i }; T.unions[u].children.push(id); }
      else if (r === 7) { T.people[id] = { name: id, born: null, died: null, o: 9000 + i }; T.unions['u' + id] = { partners: [p, id], children: [], together: null, married: 1900, divorced: null, ex: false, o: 9000 + i }; }
      else if (r === 8) setDate(T.unions[u], 'married', 1900 + Math.floor(R() * 50));
      else if (!index(T).par[p]) { T.people[id] = { name: id, born: null, died: null, o: 9000 + i }; T.unions['u' + id] = { partners: [id], children: [p], together: null, married: null, divorced: null, ex: false, o: 9000 + i }; }
      T = clean(T);
    }
    return T;
  };
  /** Innholdet, uten rekkefølgen ting ble lagt til. */
  const innhold = (T: Tree) => { const uten = (o: object) => Object.entries(o).map(([k, v]) => { const { o: _, ...r } = v as Raw; return [k, { ...r, ...(r.children ? { children: [...r.children].sort(), partners: [...r.partners].sort() } : {}), ...(r.ev ? { ev: r.ev.map((e: Raw) => JSON.stringify(e)).sort() } : {}) }]; }).sort((a, b) => a[0] < b[0] ? -1 : 1); return { p: uten(T.people), u: uten(T.unions) }; };

  test('uten endringer fra den ene er svaret den andres utgave', () => { for (const B of [berg(), ...tilfeldige(40)]) { const M = rediger(B, 'm', 8); for (const r of [mergeTogether(B, M, B), mergeTogether(B, B, M), mergeTogether(B, M, M)]) { expect(r).toMatchObject({ done: true, clashes: [] }); expect(innhold(r.T)).toEqual(innhold(M)); } } });
  test('ingen forsvinner, ingenting overskrives i det stille, og treet kan tegnes', () => {
    let valg = 0;
    for (const B of tilfeldige(100, 23)) {
      const M = rediger(B, 'm', 14), N = rediger(B, 'n', 14), før = JSON.stringify([B, M, N]), kjent = JSON.stringify(B), r = mergeTogether(B, M, N), tekst = JSON.stringify([r.T, r.clashes]); valg += r.clashes.length;
      expect(JSON.stringify([B, M, N])).toBe(før);
      for (const p of Object.keys({ ...M.people, ...N.people })) { const slettet = B.people[p] && (!M.people[p] || !N.people[p]); if (!slettet && !r.T.people[p]) throw Error(`${p} er borte`); }
      // Alt den ene har skrevet, står i treet eller i et valg, om ikke personen ble slettet av den samme.
      for (const T of [M, N]) for (const [p, P] of Object.entries(T.people)) if (r.T.people[p]) for (const x of [P.name, ...(P.ev || []).map(e => e.place), ...(P.note || '').split('\n')]) if (x && /^[mn]\d/.test(x) && !kjent.includes(`"${x}"`) && !tekst.includes(x)) throw Error(`${x} er borte`);
      const barn = Object.values(r.T.unions).flatMap(u => u.children); expect(new Set(barn).size).toBe(barn.length); expect(clean(kopi(r.T))).toEqual(r.T); layout(r.T, NONE, null);
      // Alle spørsmålene kan besvares, og da betyr det ikke noe hvem som fletter.
      const svar = (side: 'mine' | 'theirs', a: Tree, b: Tree) => { const pick: Answers['pick'] = {}, same: Answers['same'] = {}; let x = mergeTogether(B, a, b); for (let i = 0; !x.done && i < 20; i++) { x.clashes.forEach(c => pick[c.key] ??= side); x.twins.forEach(t => same[t.theirs] = null); x = mergeTogether(B, a, b, { pick, same }); } expect(x.done).toBe(true); return x.T; };
      expect(innhold(svar('mine', M, N))).toEqual(innhold(svar('theirs', N, M)));
    }
    expect(valg).toBeGreaterThan(100);
  }, 30_000);
});

describe('den siste felles utgaven', () => {
  const v = (id: string, ...has: string[]): [string, Tree] => [id, clean({ name: id, share: { id: 's', has: [...has, id] } })], S = (...has: string[]) => ({ id: 's', has });
  const finn = async (a: string[], b: string[], l: [string, Tree][]) => (await lastCommon(S(...a), S(...b), async x => Object.fromEntries(l)[x] || null))?.name;
  test('den nyeste begge har', async () => expect(await finn(['v1', 'v2', 'v3'], ['v1', 'v2', 'v4'], [v('v1'), v('v2', 'v1'), v('v3', 'v1', 'v2')])).toBe('v2'));
  test('har begge sendt samtidig, brukes den de begge bygger på', async () => expect(await finn(['v1', 'v2', 'v3', 'v4'], ['v1', 'v3', 'v2', 'v5'], [v('v1'), v('v2', 'v1'), v('v3', 'v1')])).toBe('v1'));
  test('ingen felles', async () => expect(await finn(['v1'], ['v9'], [v('v1')])).toBeUndefined());
  test('`share` følger treet, men ikke en vanlig kopi', () => { const T = clean({ ...START(), share: { id: 's', has: ['v1', 'v1', 'x y'] } }); expect(T.share).toEqual({ id: 's', has: ['v1'] }); expect(rekey(T).share).toBeUndefined(); });
});
