// Alt som endrer treet: endring, angring, bytte av tre og lagring på disken og i nettleseren.
import { uid } from '../kjerne/felles.ts';
import { clean } from '../kjerne/modell.ts';
import { kinship, ties } from '../kjerne/slektskap.ts';
import type { Id, Share, Tree } from '../kjerne/typer.ts';
import { Conflict, diskMark, dropTree, putTree, readDisk, type Disk } from './disk.ts';
import { tieAll, tieOne } from './koblinger.ts';
import { lager, noneHidden, store, type Duo } from './lager.ts';
import { toast } from './melding.ts';
import { pref } from './pref.ts';

/** Hvordan treet tegnes etterpå. `pivot` står i ro, og `fit` viser alt eller bare disse. `whole` viser alt når hele treet var synlig og ingen er valgt. */
export interface DrawOptions { pivot?: Id | null; fit?: boolean | Set<Id>; from?: Id | null; whole?: boolean }

// Det lageret trenger fra grensesnittet. tegning/tre.ts kobler det til.
const ui = {
  draw(_opt: DrawOptions): void {},
  /** Et annet tre er satt inn, men ikke tegnet ennå. */
  opened(): void {},
};
export const connect = (o: Partial<typeof ui>): void => { Object.assign(ui, o); };

const STEPS = 100, MAX = 2_000_000, WAIT = 500, RETRY = 8000;
// dirty: det åpne treet er endret, men ikke tatt vare på noe sted. waiting: trærne som ligger i nettleseren, men ikke på disken ennå.
let dirty = false, timer: ReturnType<typeof setTimeout> | undefined, failed = false;
const waiting = new Set<string>();
/** Utgaven av hvert tre på disken. Null når programmet kjører uten serverdelen, og bare lagrer i nettleseren. */
let revs: Record<string, string> | null = null;
export const onDisk = (): boolean => !!revs;
/** Finnes det endringer som ikke er lagret? */
export const unsaved = (): boolean => dirty || waiting.size > 0;

// ---------- Endring og angring ----------
// Rydder treet etter en endring, og glemmer valg og lukkede grener som ikke finnes lenger.
function tidy(raw: Tree): void {
  const T = clean(raw), { hid, sel, focus, duo } = store.getState();
  hid.up.forEach(p => { if (!T.people[p]) hid.up.delete(p); }); hid.down.forEach(u => { if (!T.unions[u]) hid.down.delete(u); });
  store.setState({ T, sel: sel && T.people[sel] ? sel : null, focus: focus && T.people[focus] ? focus : null, duo: again(T, duo) });
}
// Den samme uthevingen, regnet ut på nytt.
function again(T: Tree, duo: Duo | null): Duo | null {
  if (!duo) return null;
  if (!('ties' in duo)) return T.people[duo.a] && T.people[duo.b] ? kinship(T, duo.a, duo.b) : null;
  const l = ties(T), i = 'ends' in duo ? -1 : l.findIndex(t => t.u === duo.ties[duo.at].u);
  return !l.length ? null : i < 0 ? tieAll(T, l) : tieOne(l, i);
}

export function change(fn: () => void, opt: DrawOptions = {}): void {
  if (!lager.ready || !lager.T) return toast('Vent til slektstreet er hentet.');
  const before = JSON.stringify(lager.T); fn();
  store.setState(s => ({ past: [...s.past, before].slice(-STEPS), future: [] })); tidy(lager.T); ui.draw(opt); save();
}
function hop(from: 'past' | 'future', to: 'past' | 'future'): void {
  const s = store.getState(), next = s[from].at(-1); if (!next || !s.ready || !s.edit) return;
  store.setState({ [from]: s[from].slice(0, -1), [to]: [...s[to], JSON.stringify(s.T)] }); tidy(JSON.parse(next)); ui.draw({}); save();
}
export const undo = (): void => hop('past', 'future');
export const redo = (): void => hop('future', 'past');

/** Fører opp at treet er sendt. Det gjelder også utgavene man kan angre til: å angre etterpå er en ny endring av det som er sendt. */
export function markShared(share: Share): void {
  const on = (s: string) => JSON.stringify({ ...JSON.parse(s), share }); store.setState(s => ({ T: { ...s.T!, share }, past: s.past.map(on), future: s.future.map(on) })); save();
}

// ---------- Trærne ----------
export function openTree(id: string | null): void {
  if (dirty) flush();
  store.setState(s => ({ tid: id, T: clean((id && s.trees[id]) || { name: 'Mitt slektstre' }), past: [], future: [], hid: noneHidden(), scope: null, start: null, sel: null, focus: null, duo: null }));
  ui.opened(); ui.draw({ fit: true });
}
export function addTree(t: Tree): void { const id = uid('t'); store.setState(s => ({ trees: { ...s.trees, [id]: t } })); openTree(id); save(); }
/** Gir det tomme treet man ser når ingenting er lagret, en plass, så det kan endres. */
export function claimTree(): void { if (lager.tid || !lager.T) return; store.setState({ tid: uid('t'), T: { ...lager.T, name: 'Mitt slektstre' } }); }
export async function deleteTree(): Promise<void> {
  const id = lager.tid ?? '', { [id]: _, ...rest } = lager.trees, no = () => toast('Treet ble ikke slettet. Prøv igjen.');
  if (revs) {
    clearTimeout(timer); await sending; clearTimeout(timer);
    try { if (revs[id]) await dropTree(id, revs[id]); } catch (e) { later(WAIT); return e instanceof Conflict ? toast('Treet er endret i et annet vindu, og ble ikke slettet. Last siden på nytt.') : no(); }
    delete revs[id]; waiting.delete(id);
  } else try { write(rest); } catch { return no(); }
  clearTimeout(timer); dirty = false; lager.trees = rest; if (revs) mirror(); openTree(Object.keys(rest)[0] || null); show(); if (unsaved()) later(WAIT);
}
const parse = <V>(k: string, d: V): V => { try { return JSON.parse(pref.get(k, '')) || d; } catch { return d; } };
/** Navnet på utgaven vi tar vare på når det samme treet er endret to steder. */
const copyOf = (T: Tree): Tree => ({ ...T, name: `${T.name.slice(0, 112)} (kopi)` });
/**
 * Åpner treet som var åpent sist. Med trærne fra disken er det de som gjelder, og kopien i nettleseren brukes bare til det som aldri kom dit.
 * Uten `disk` gjelder nettleseren, og `offline` betyr at disken finnes, men ikke svarte.
 */
export function loadTrees(disk: Disk | null = null, offline = false): void {
  const local = parse<Record<string, Tree>>('local', {}), old = parse<Record<string, string>>('rev', {}), wait = parse<string[]>('vent', []); let trees = local, forks = 0;
  waiting.clear(); dirty = failed = false; revs = null;
  if (disk) {
    revs = {}; trees = {}; for (const [id, d] of Object.entries(disk.trees)) { trees[id] = d.tree; revs[id] = d.rev; }
    for (const [id, t] of Object.entries(local)) {
      const d = disk.trees[id], late = wait.includes(id);
      if (!d) { if (late || !disk.deleted.includes(id)) { const n = /^[a-z0-9]{1,40}$/.test(id) ? id : uid('t'); trees[n] = t; waiting.add(n); } } // Aldri lagret på disken, eller filen er borte.
      else if (late && JSON.stringify(t) !== JSON.stringify(d.tree)) { if (old[id] === d.rev) { trees[id] = t; waiting.add(id); } else { const n = uid('t'); trees[n] = copyOf(t); waiting.add(n); forks++; } }
    }
  } else if (offline) { revs = old; for (const id in local) if (!old[id] || wait.includes(id)) waiting.add(id); failed = true; }
  const want = pref.get('tree', ''); store.setState({ trees, ready: true }); openTree(trees[want] ? want : Object.keys(trees)[0] || null); if (revs) mirror(); show(); if (waiting.size) later(offline ? RETRY : 0);
  if (forks) toast(FORK); else if (offline) toast(OFF);
}
/** Henter trærne fra disken og åpner dem. */
export async function start(): Promise<void> {
  let disk: Disk | null = null, offline = false;
  for (let n = 0; ; n++) try { disk = await readDisk(); break; } catch { if (n > 1) { offline = true; break; } await new Promise(r => setTimeout(r, 500)); }
  loadTrees(disk, offline);
}
/**
 * Er et tre endret et annet sted, for eksempel av en AI, hentes det på nytt. Det åpne treet endres som med `change`: utsnittet og det valgte beholdes, og det kan angres.
 * Svarer om vi nå har det som ligger på disken. Bare én henting om gangen, så et gammelt svar aldri kommer sist.
 */
export const refresh = (): Promise<boolean> => fetching ??= fetchTrees().finally(() => { fetching = null; });
let fetching: Promise<boolean> | null = null;
async function fetchTrees(): Promise<boolean> {
  const busy = () => !revs || unsaved() || !!lager.dialog; if (busy()) return false;
  const was = { ...revs! }, same = () => JSON.stringify(was) === JSON.stringify(revs), d = await readDisk().catch(() => null); if (!d || busy() || !same()) return false; // Lagret vi noe imens, kan svaret være gammelt.
  const { tid: id, T } = store.getState(), trees: Record<string, Tree> = {}; revs = {}; for (const [k, x] of Object.entries(d.trees)) { trees[k] = was[k] === x.rev && lager.trees[k] || x.tree; revs[k] = x.rev; }
  if (same()) return true;
  lager.trees = trees; mirror(); const now = id && trees[id];
  if (!id) { const made = Object.keys(trees).find(k => !was[k]); if (made) openTree(made); } // Ingenting var lagret, så det første treet åpnes.
  else if (!now) { openTree(Object.keys(trees)[0] || null); toast('Treet er slettet et annet sted.'); }
  else if (T && was[id] !== revs[id]) { store.setState(s => ({ past: [...s.past, JSON.stringify(T)].slice(-STEPS), future: [] })); tidy(now); ui.draw({ whole: true }); toast('Treet er endret et annet sted, og er oppdatert her.', lager.edit); }
  return true;
}
let seen: string | null = null;
/** Ser etter endringer på disken. Kalles ofte, og henter trærne bare når noe er nytt. */
export async function follow(): Promise<void> {
  if (!revs || unsaved() || lager.dialog) return;
  const m = await diskMark().catch(() => null); if (m !== null && m !== seen && await refresh()) seen = m;
}

// ---------- Lagring ----------
const OFF = 'Endringene er ikke lagret på disken. Kontroller at programmet kjører («npm run dev»), og ikke lukk fanen. Jeg prøver igjen om litt.', FORK = 'Treet er endret i et annet vindu. Endringene herfra er lagt i en egen kopi, så ingenting er overskrevet.';
// Kaster feil når nettleseren ikke har plass, så «Lagret» aldri vises for noe som ikke er det.
const write = (trees: Record<string, Tree>): void => localStorage.setItem('slekt.local', JSON.stringify(trees));
// Kopien i nettleseren, med hva som ikke har kommet til disken. Får den ikke plass, skal en gammel kopi aldri regnes som nyere enn disken.
function mirror(): void { pref.set('vent', JSON.stringify([...waiting])); try { write(lager.trees); pref.set('rev', JSON.stringify(revs)); } catch { pref.set('vent', '[]'); } }
const later = (ms: number): void => { clearTimeout(timer); timer = setTimeout(flush, ms); };
function show(): void { lager.status = failed ? 'Ikke lagret' : unsaved() ? 'Lagrer …' : revs ? 'Lagret på disken' : 'Lagret i denne nettleseren'; }
function save(): void { dirty = true; show(); later(WAIT); }
/** Lagrer med en gang hvis noe er endret. Med disken er det ikke ferdig før `unsaved` sier det. */
export function flush(): void {
  const { tid, T, trees } = store.getState();
  if (dirty && tid && T) {
    const body = JSON.stringify(T);
    if (!revs && new Blob([body]).size > MAX) { failed = true; show(); return toast('Treet er for stort til å lagres her. Last det ned som JSON fra «Fil».'); }
    dirty = false; const next = { ...trees, [tid]: JSON.parse(body) as Tree }; lager.trees = next;
    if (revs) { waiting.add(tid); mirror(); }
    else try { write(next); failed = false; show(); }
    catch { dirty = failed = true; show(); toast('Endringen ble ikke lagret. Jeg prøver igjen om litt. Du kan også laste ned JSON.'); later(RETRY); }
  }
  if (revs && waiting.size) sending ??= send().finally(() => { sending = null; });
}
let sending: Promise<void> | null = null;
async function send(): Promise<void> {
  try {
    for (const id of [...waiting]) {
      const t = lager.trees[id]; if (!t) { waiting.delete(id); continue; }
      try { revs![id] = await putTree(id, t, revs![id]); if (lager.trees[id] === t) waiting.delete(id); } catch (e) { if (!(e instanceof Conflict)) throw e; await fork(id); }
    }
    failed = false;
  } catch { if (!failed) toast(OFF); failed = true; }
  mirror(); show(); if (unsaved()) later(failed && !dirty ? RETRY : WAIT);
}
// Treet på disken er endret av noen andre. De får beholde sitt, og vårt blir et eget tre.
async function fork(id: string): Promise<void> {
  const d = (await readDisk())?.trees[id]; if (!d) { delete revs![id]; return; } // Slettet der, men endret her: det lagres på nytt.
  const n = uid('t'), open = lager.tid === id, mine = copyOf(lager.trees[id]); revs![id] = d.rev; waiting.delete(id); waiting.add(n);
  store.setState(s => ({ trees: { ...s.trees, [id]: d.tree, [n]: mine }, ...(open ? { tid: n, T: { ...s.T!, name: mine.name } } : {}) })); toast(FORK);
}
