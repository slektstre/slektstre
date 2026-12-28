import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { berg, id, navn } from '../../kjerne/tester/hjelp.ts';
import type { Tree } from '../../kjerne/typer.ts';
import { kinship, ties } from '../../kjerne/slektskap.ts';
import { addTree, change, claimTree, connect, deleteTree, flush, follow, loadTrees, openTree, redo, refresh, start, undo, unsaved } from '../endringer.ts';
import { tieAll } from '../koblinger.ts';
import { lager, reset, store } from '../lager.ts';

let disk: Record<string, string>, full: boolean, tegnet: number;
beforeEach(() => {
  vi.useFakeTimers(); disk = {}; full = false; tegnet = 0;
  vi.stubGlobal('localStorage', { getItem: (k: string) => disk[k] ?? null, setItem(k: string, v: string) { if (full && k === 'slekt.local') throw Error('fullt'); disk[k] = v; } });
  reset(); loadTrees(); connect({ draw: () => { tegnet++; }, opened: () => {} });
});
afterEach(() => { full = false; vi.runAllTimers(); vi.unstubAllGlobals(); vi.useRealTimers(); });
const lagret = () => Object.values(JSON.parse(disk['slekt.local'] || '{}')) as { name: string; people: object }[];
const T = () => lager.T!;

test('en endring tegnes, kan angres og gjøres om', () => {
  lager.edit = true; addTree(berg()); const a = id(T(), 'Anna Berg'), før = structuredClone(T()); tegnet = 0;
  change(() => { T().people[a].born = 1900; }); expect([T().people[a].born, tegnet, lager.past.length]).toEqual([1900, 1, 1]);
  undo(); expect(T()).toEqual(før); expect([lager.past.length, lager.future.length]).toEqual([0, 1]);
  redo(); expect(T().people[a].born).toBe(1900); undo(); change(() => { T().name = 'Ny'; }); expect(lager.future).toEqual([]);
});
test('angring er sperret i Bla', () => { addTree(berg()); change(() => { T().name = 'Ny'; }); undo(); expect(T().name).toBe('Ny'); });
test('hver endring gir et nytt tre, så de som følger med, får vite det', () => { addTree(berg()); const sett: unknown[] = [], stopp = store.subscribe((s, o) => { if (s.T !== o.T) sett.push(s.T); }); change(() => { T().name = 'Ny'; }); stopp(); expect(sett).toHaveLength(1); });
test('historikken har et tak', () => { addTree(berg()); for (let i = 0; i < 120; i++) change(() => { T().name = 'n' + i; }); expect(lager.past).toHaveLength(100); });
test('valg og lukkede grener som forsvinner, glemmes', () => {
  addTree(berg()); lager.sel = lager.focus = 'g1'; lager.hid.up.add('g1'); lager.hid.down.add('u6'); change(() => { delete T().people.g1; delete T().unions.u6; });
  expect([lager.sel, lager.focus, lager.hid.up.size, lager.hid.down.size]).toEqual([null, null, 0, 0]);
});
test('slektskapet regnes ut på nytt, og forsvinner med personen', () => {
  addTree(berg()); lager.duo = kinship(T(), 'g1', 'g2'); change(() => { T().people.g1.name = 'Ny Berg'; }); expect(lager.duo).toMatchObject({ text: 'Ny Berg og Per Berg er søsken.' });
  change(() => { delete T().people.g1; }); expect(lager.duo).toBeNull();
});
test('koblingene følger med når treet endres', () => {
  const B = berg(); B.unions.ny = { partners: [id(B, 'Kari Berg'), id(B, 'Lars Berg')], children: [], together: null, married: 2000, divorced: null, ex: false, o: 999 }; addTree(B);
  lager.duo = tieAll(T(), ties(T())); change(() => { T().name = 'x'; }); expect(navn(T(), (lager.duo as unknown as { ends: Set<string> }).ends)).toEqual(['Kari Berg', 'Lars Berg']);
  change(() => { delete T().unions.ny; }); expect(lager.duo).toBeNull();
});
test('lagrer litt etter siste endring', () => { addTree(berg()); expect([lager.status, unsaved(), lagret()]).toEqual(['Lagrer …', true, []]); vi.advanceTimersByTime(600); expect([lager.status, unsaved(), lagret().length]).toEqual(['Lagret i denne nettleseren', false, 1]); });
test('bytte av tre lagrer det forrige først', () => { addTree(berg()); const a = lager.tid; change(() => { T().name = 'Endret'; }); addTree({ name: 'To', people: {}, unions: {} }); expect(lagret().map(t => t.name)).toEqual(['Endret', 'To']); expect(lager.past).toEqual([]); openTree(a); expect(T().name).toBe('Endret'); });
test('fullt lager sier fra, prøver igjen, og beholder endringen', () => {
  addTree(berg()); full = true; vi.advanceTimersByTime(600); expect([lager.status, unsaved(), lager.message?.text]).toEqual(['Ikke lagret', true, expect.stringContaining('ble ikke lagret')]);
  full = false; vi.advanceTimersByTime(8000); expect([lager.status, lagret().length]).toEqual(['Lagret i denne nettleseren', 1]);
});
test('sletting gjelder bare det åpne treet, og ikke når lagringen feiler', () => {
  addTree(berg()); flush(); addTree({ name: 'To', people: {}, unions: {} }); flush(); full = true; deleteTree(); expect(Object.keys(lager.trees)).toHaveLength(2);
  full = false; deleteTree(); expect([T().name, lagret().map(t => t.name)]).toEqual(['Familien Berg', ['Familien Berg']]);
});
test('innstillinger og åpent tre huskes til neste gang', () => {
  addTree(berg()); flush(); const tid = lager.tid; lager.fan = true; lager.edit = true; lager.view = 'fam'; reset(); expect([lager.fan, lager.edit, lager.view, lager.T]).toEqual([true, true, 'fam', null]);
  disk['slekt.tree'] = tid!; loadTrees(); expect([lager.tid, T().name]).toEqual([tid, 'Familien Berg']);
});
test('det første tomme treet får en plass når det tas i bruk', () => { expect(lager.tid).toBeNull(); claimTree(); change(() => { T().people.a = { name: 'A', born: null, died: null, o: 1 }; }); flush(); expect(lagret()).toMatchObject([{ name: 'Mitt slektstre' }]); });

describe('med trærne på disken', () => {
  let filer: Record<string, { tree: Tree; rev: string }>, slettet: string[], nede: boolean, n: number, hentet: number; const tre = (name: string): Tree => ({ name, people: {}, unions: {} }), navnene = () => Object.values(filer).map(f => f.tree.name).sort();
  const svar = (status: number, b: unknown = '') => ({ status, ok: status < 300, json: async () => structuredClone(b), text: async () => String(b) }), vent = (ms = 600) => vi.advanceTimersByTimeAsync(ms);
  beforeEach(() => {
    filer = {}; slettet = []; nede = false; n = hentet = 0;
    vi.stubGlobal('fetch', async (url: string, o?: { method: string; body?: string; headers: { 'If-Match': string } }) => {
      if (nede) throw TypeError('nede'); const id = url.split('data/')[1]; if (id === 'merke') return svar(200, Object.entries(filer).map(([k, f]) => k + f.rev).join()); if (!o) { hentet++;  return svar(200, { trees: filer, deleted: slettet }); }
      if ((filer[id]?.rev || '') !== o.headers['If-Match']) return svar(412); if (o.method === 'DELETE') { delete filer[id]; slettet.push(id); return svar(204); }
      const { format: _f, version: _v, ...tree } = JSON.parse(o.body!); filer[id] = { tree, rev: 'r' + ++n }; return svar(200, filer[id].rev);
    });
  });
  test('lagrer på disken, og er ulagret til det er gjort', async () => { await start(); addTree(tre('A')); expect([lager.status, unsaved()]).toEqual(['Lagrer …', true]); flush(); expect(unsaved()).toBe(true); await vent(); expect([lager.status, unsaved(), navnene()]).toEqual(['Lagret på disken', false, ['A']]); });
  test('trærne i nettleseren flyttes til disken', async () => { addTree(tre('Gammelt')); flush(); await start(); await vent(); expect([navnene(), lager.status]).toEqual([['Gammelt'], 'Lagret på disken']); });
  test('disken gjelder foran kopien i nettleseren', async () => { await start(); addTree(tre('A')); await vent(); const id = lager.tid!; filer[id] = { tree: tre('Nyere'), rev: 'x' }; await start(); expect([T().name, unsaved()]).toEqual(['Nyere', false]); });
  test('en endring som aldri kom til disken, tas igjen neste gang', async () => { await start(); addTree(tre('A')); await vent(); nede = true; change(() => { T().name = 'B'; }); await vent(); expect([lager.status, unsaved(), navnene()]).toEqual(['Ikke lagret', true, ['A']]); nede = false; await start(); expect(T().name).toBe('B'); await vent(); expect([navnene(), unsaved()]).toEqual([['B'], false]); });
  test('prøver igjen av seg selv', async () => { await start(); addTree(tre('A')); nede = true; await vent(); nede = false; await vent(9000); expect([navnene(), lager.status]).toEqual([['A'], 'Lagret på disken']); });
  test('er begge endret, beholdes begge', async () => {
    await start(); addTree(tre('A')); await vent(); const id = lager.tid!; filer[id] = { tree: tre('Deres'), rev: 'x' }; change(() => { T().name = 'Mitt'; }); await vent(2000); expect([navnene(), T().name, unsaved()]).toEqual([['Deres', 'Mitt (kopi)'], 'Mitt (kopi)', false]);
    nede = true; change(() => { T().name = 'Mitt 2'; }); await vent(); nede = false; filer[lager.tid!] = { tree: tre('Deres 2'), rev: 'y' }; await start(); await vent(); expect(navnene()).toEqual(['Deres', 'Deres 2', 'Mitt 2 (kopi)']);
  });
  test('slettes på disken, og kommer ikke igjen fra kopien', async () => { await start(); addTree(tre('A')); addTree(tre('B')); await vent(); const kopi = disk['slekt.local']; await deleteTree(); expect([navnene(), T().name]).toEqual([['A'], 'A']); disk['slekt.local'] = kopi; await start(); await vent(); expect([navnene(), Object.keys(lager.trees)]).toEqual([['A'], [lager.tid]]); });
  test('en fil som er blitt borte, lagres på nytt', async () => { await start(); addTree(tre('A')); await vent(); filer = {}; await start(); await vent(); expect(navnene()).toEqual(['A']); });
  test('fullt lager i nettleseren hindrer ikke disken', async () => { await start(); full = true; addTree(tre('A')); await vent(); expect([navnene(), lager.status]).toEqual([['A'], 'Lagret på disken']); });
  test('svarer ikke disken, brukes kopien til den er tilbake', async () => { addTree(tre('A')); flush(); nede = true; const p = start(); await vent(2000); await p; expect([T().name, lager.status, unsaved()]).toEqual(['A', 'Ikke lagret', true]); nede = false; await vent(9000); expect([navnene(), unsaved()]).toEqual([['A'], false]); });
  test('endringer utenfra beholder valget og kan angres', async () => {
    lager.edit = true; await start(); addTree(berg()); await vent(); const id = lager.tid!, ny = structuredClone(T()); ny.people.g1.name = 'Fra AI'; lager.sel = 'g1'; filer[id] = { tree: ny, rev: 'ai' }; await follow();
    expect([T().people.g1.name, lager.sel, lager.past.length, lager.message?.undo]).toEqual(['Fra AI', 'g1', 1, true]); undo(); await vent(); expect([T().people.g1.name, filer[id].tree.people.g1.name, Object.keys(filer).length]).toEqual(['Pia Berg', 'Pia Berg', 1]);
  });
  test('trærne hentes bare når noe er nytt, og ikke mens noe er ulagret', async () => {
    await start(); addTree(tre('A')); await vent(); await follow(); const før = hentet; await follow(); await follow(); expect(hentet).toBe(før);
    filer[lager.tid!] = { tree: tre('B'), rev: 'b' }; lager.dialog = { n: 1 } as never; await follow(); expect(T().name).toBe('A'); lager.dialog = null; await follow(); expect([T().name, hentet]).toEqual(['B', før + 1]); nede = true; await follow(); expect(T().name).toBe('B');
  });
  test('det første treet åpnes av seg selv, og et slettet lukkes', async () => { await start(); expect(lager.tid).toBeNull(); filer.t1 = { tree: tre('Fra AI'), rev: '1' }; await follow(); expect([lager.tid, T().name]).toEqual(['t1', 'Fra AI']); delete filer.t1; await follow(); expect(lager.tid).toBeNull(); });
  test('hentes på nytt når det er endret i et annet vindu', async () => { await start(); addTree(tre('A')); await vent(); filer[lager.tid!] = { tree: tre('Ny'), rev: 'x' }; change(() => { T().name = 'Min'; }); await refresh(); expect(T().name).toBe('Min'); undo(); await vent(3000); filer[lager.tid!] = { tree: tre('Nyest'), rev: 'z' }; await refresh(); expect(T().name).toBe('Nyest'); });
});
