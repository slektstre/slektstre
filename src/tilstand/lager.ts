// Tilstanden i programmet, i ett Zustand-lager: treet, historikken, det som er valgt, og innstillingene.
// Det som bare hører til tegningen (kamera, plassering, elementer, tidslinje), ligger i src/tegning/
import { createStore } from 'zustand/vanilla';
import type { Hidden, Id, Kin, Tie, Tree } from '../kjerne/typer.ts';
import type { Dialog } from './dialog.ts';
import { pref } from './pref.ts';

/** Et utsnitt: ledd over og under en person (`p`) eller et helt ledd (`gen`). `extra` er personer som er tatt med i tillegg. */
export interface Scope { p?: Id; gen?: number; up: number; down: number; side: boolean; extra: Set<Id> }
/** Koblinger: alle er uthevet når `ends` finnes, ellers bare den ene i `at`. */
export type AllTies = Pick<Kin, 'people' | 'lines' | 'couples'> & { ties: Tie[]; ends: Set<Id> };
export type OneTie = Kin & { ties: Tie[]; at: number };
export type Duo = Kin | AllTies | OneTie;

export type Menu = 'tree' | 'view' | 'find' | 'file' | 'scope';
export interface State {
  trees: Record<string, Tree>; tid: string | null; T: Tree | null; ready: boolean;
  /** Tidligere og angrede utgaver av treet, som JSON. */
  past: string[]; future: string[];
  /** Den valgte personen, og den familietabellene er bygd rundt. Er to sammenlignet, er sel null og duo svaret. */
  sel: Id | null; focus: Id | null; duo: Duo | null;
  hid: Hidden; start: Id | null; scope: Scope | null;
  view: 'tree' | 'fam'; edit: boolean; flip: boolean; /** Vannrett tre: leddene er kolonner, ikke rader. Gjelder ikke viften. */ sideways: boolean; hand: boolean; /** Farget bakgrunn bak annethvert ledd. */ bands: boolean; fan: boolean; ring: boolean;
  /** Teksten om lagringen øverst. */
  status: string;
  /** Den åpne menyen, teksten i søket og den korte meldingen nederst. */
  menu: Menu | null; query: string; message: { text: string; undo: boolean } | null;
  /** Den åpne dialogen. n er nytt for hver gang en åpnes. */
  dialog: (Dialog & { n: number }) | null;
  /** Det som ligger over treet: tidslinjen og stedskartet. */
  timeOn: boolean; atlasOn: boolean;
}

const on = (k: string, d = '0') => pref.get(k, d) === '1';
export const noneHidden = (): Hidden => ({ up: new Set(), down: new Set() });
const initial = (): State => ({
  trees: {}, tid: null, T: null, ready: false, past: [], future: [], sel: null, focus: null, duo: null, hid: noneHidden(), start: null, scope: null,
  view: pref.get('view', 'tree') === 'fam' ? 'fam' : 'tree', edit: on('edit'), flip: on('flip'), sideways: on('sideways'), hand: on('hand'), bands: on('bands'), fan: on('fan'), ring: on('ring'),
  status: '', menu: null, query: '', message: null, dialog: null, timeOn: false, atlasOn: false,
});

export const store = createStore<State>()(initial);
export const reset = (): void => store.setState(initial(), true);

/** Vises sidepanelet? Kameraet spør også, fordi panelet tar av plassen til treet. */
export const panelOpen = (s: State): boolean => !!(s.sel || s.duo) && s.view === 'tree' && !s.timeOn;

// Disse huskes til neste gang, uansett hvor de endres. Verdien er navnet i nettleseren.
const KEPT = { view: 'view', edit: 'edit', flip: 'flip', sideways: 'sideways', hand: 'hand', bands: 'bands', fan: 'fan', ring: 'ring' } as const;
store.subscribe((s, old) => {
  for (const k of Object.keys(KEPT) as (keyof typeof KEPT)[]) { const v = s[k]; if (v !== old[k]) pref.set(KEPT[k], typeof v === 'boolean' ? (v ? '1' : '0') : v); }
  if (s.tid !== old.tid) pref.set('tree', s.tid || '');
});

/**
 * Lageret som et vanlig objekt: `lager.sel` leser, og `lager.sel = p` setter og sier fra til dem som følger med.
 * Innholdet i `T` endres bare i `change()`, som etterpå setter et nytt, ryddet tre. `hid` og `scope` kan endres på stedet, fordi treet alltid tegnes på nytt etterpå.
 */
export const lager = Object.defineProperties({} as State, Object.fromEntries((Object.keys(initial()) as (keyof State)[]).map(k => [k, {
  enumerable: true, get: () => store.getState()[k], set: (v: never) => store.setState({ [k]: v }),
}])));
