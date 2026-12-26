// Typene for datamodellen og svarene fra kjernen.
// Barna hører til en «union» (et foreldrepar), aldri direkte til en person. Slik kan en person ha flere partnere.

/** Data som ikke er kontrollert ennå: fra fil, lager eller en delvis bygd verdi. Brukes bare der `clean` eller en `clean…` tar over. */
export type Raw = any;
export type Id = string;

/** Alt er valgfritt. `raw` finnes bare når teksten sier mer enn feltene. */
export interface GDate { y?: number; m?: number; d?: number; q?: 'ca' | 'før' | 'etter' | 'mellom'; y2?: number; alt?: number; unsure?: boolean; raw?: string }
export type EventType = 'birth' | 'bapt' | 'conf' | 'occu' | 'resi' | 'farm' | 'single' | 'marr' | 'event' | 'death' | 'buri' | 'cohab' | 'div' | 'anul';
export interface Source { title: string; page?: string; text?: string }
/** Et bilde i et notat. `id` er en kontrollsum av innholdet med filtypen etter. Selve bildet ligger utenfor treet, se `tilstand/bilder.ts`. */
export interface Img { id: string; name?: string }
/** Egne punkter på kartet for stedene i én hendelse eller ett notat: {stedet slik det er skrevet: punktet}. De går foran `places`. */
export type Own = Record<string, Place>;
export interface Ev { t: EventType; date?: GDate; place?: string; v?: string; note?: string; src?: Source[]; img?: Img[]; at?: Own; rest?: string[] }

/** Det personer og par har felles. */
interface Details { ev?: Ev[]; src?: Source[]; img?: Img[]; at?: Own; note?: string; ged?: string; rest?: string[] }
export interface Person extends Details {
  name: string; born: number | null; died: number | null;
  /** Rekkefølgen ting ble lagt til. */
  o: number;
  sex?: 'm' | 'f' | 'x';
  /** Død, ukjent år. */
  dead?: boolean;
  aka?: string[];
  /** Andre oppgitte foreldre. */
  altPar?: Id[][];
  /** Gårdsnavn i navnet: {ord: nøkkel i places}. */
  loc?: Record<string, string>;
}
export interface Union extends Details {
  partners: Id[]; children: Id[];
  together: number | null; married: number | null; divorced: number | null; ex: boolean; o: number;
  /** Gift, ukjent år. */
  wed?: boolean;
}
/** `name` er stedet i dag, og `u` betyr at plasseringen er en antakelse. */
export interface Place { lat: number; lon: number; name?: string; u?: boolean }
/** Treet deles med noen. `id` er den samme hos alle, og `has` er utgavene dette treet bygger på, eldste først. Ligger i treet, så angring av en fletting også glemmer utgaven. */
export interface Share { id: string; has: string[] }
export interface Tree { name: string; people: Record<Id, Person>; unions: Record<Id, Union>; places?: Record<string, Place>; share?: Share }

export type YearKey = 'born' | 'died' | 'married' | 'together' | 'divorced';
/** En person eller et par, sett som eier av hendelser. */
export type Holder = Details & Partial<Record<YearKey, number | null>> & { dead?: boolean; wed?: boolean; ex?: boolean };

/** par: foreldreparet til hver person. un: parene hver person er med i, i tidsrekkefølge. */
export interface Index { par: Record<Id, Id>; un: Record<Id, Id[]> }

/** Lukkede grener. `only` er et utsnitt, med `px` og `gen` som plass og ledd fra hele treet. */
export interface Hidden { up: Set<Id>; down: Set<Id>; only?: Set<Id> | null; px?: Record<Id, number>; gen?: Record<Id, number> }
export interface Piece { whole: Set<Id>; vis: Set<Id>; root: Id }
export interface Layout { ix: Index; pos: Record<Id, { x: number; g: number; y: number }>; lane: Record<Id, number>; far: Record<Id, number>; rows: number[]; root?: Id; pieces: Piece[] }
export interface UnionPoint { x: number; g: number; solo?: boolean; skew?: boolean; far?: boolean }
export interface Point { x: number; y: number }
export interface Fan { pos: Record<Id, Point>; R: number[]; flat: boolean; ring?: { base: number; s: number; y0: number; y1: number } }

export interface Times { est: Record<Id, number>; un: Record<Id, number | null>; missing: Id[] }

/** Slektskapet mellom a og b, og hvem (`people`), hvilke barnegrener (`lines`, union|barn) og hvilke par som ligger på veien. */
export interface Kin { a: Id; b: Id; title: string; text: string; notes: string[]; people: Set<Id>; lines: Set<string>; couples: Set<Id>; chain: Id[][]; top: number; topName: string; steps: ('up' | 'down' | 'pair')[] }
export interface Tie { u: Id; blood: boolean; year: number | null; kin: Kin }

/** Hvorfor en person hører til et sted: en hendelse, `gard` eller `notat`. */
export interface Why { t: EventType | 'gard' | 'notat'; y?: number; v?: string }
export interface Spot { lat: number; lon: number; name: string; u: boolean; as: string[]; who: Record<Id, Why[]> }

/** Et stopp på veien gjennom livet: ett sted, og det som skjedde der før neste flytting. */
export interface Stop { lat: number; lon: number; why: Why[] }

/** Hva importen fant, og hva som ble tolket annerledes enn feltet sier. */
export interface Report { count: Record<string, number>; turned: { rule: string; who: string; text: string }[]; rest: { who: string; line: string }[]; warn: { who: string; text: string }[]; bad: number; people: number; unions: number }

/** map: fra person i filen til person i treet. */
export interface Match { map: Record<Id, Id>; unsure: { g: Id; c: Id[] }[]; onlyFile: Id[]; onlyTree: Id[] }
export interface Op { k: 'set' | 'loc' | 'note' | 'list' | 'push' | 'ev' | 'place'; key?: string; v?: Raw; list?: unknown[]; t?: EventType; i?: number | null }
export interface Change { kind: 'p' | 'u' | 't'; id?: Id; what: string; quiet?: boolean; op: Op }
export interface Diff extends Change { tree: string; file: string }
export type Info = { what: 'pair'; ids: Id[] } | { what: 'parents'; id: Id; tree: Id[]; file: Id[] };
export interface Plan { add: Change[]; diff: Diff[]; info: Info[]; onlyFile: Id[]; unsure: Match['unsure']; onlyTree: Id[] }

/** Når to utgaver av samme tre flettes: `mine` er den man sitter med, `theirs` den andres. */
export type Side = 'mine' | 'theirs';
/** Noe begge har endret ulikt. Tekstene er til å vise frem, og `both` finnes når begge deler kan beholdes. `key` er den samme hver gang de samme utgavene flettes. */
export interface Clash { key: string; kind: 'p' | 'u' | 't'; id?: Id; what: string; base: string; mine: string; theirs: string; both?: string; pick?: Side | 'both' }
/** To nye personer, én fra hver, som kan være den samme. */
export interface Twin { mine: Id; theirs: Id }
/** pick: svarene per `key`. same: {den andres person: min person}, eller null når det er to forskjellige. */
export interface Answers { pick?: Record<string, Side | 'both'>; same?: Record<Id, Id | null> }
export interface Together { T: Tree; clashes: Clash[]; twins: Twin[]; done: boolean }
