// Det tegningen har felles: treet slik det er tegnet nå, fargene, og korte navn på det som brukes overalt.
import { pair as pairIn, nm as nmIn, span as spanIn } from '../flate/tekst.ts';
import { H, W } from '../kjerne/felles.ts';
import type { Fan, Id, Index, Layout, Point, Tree } from '../kjerne/typer.ts';
import { lager } from '../tilstand/lager.ts';

export interface Cam { x: number; y: number; k: number }
export type Pt = [number, number];
/** Punktene (allerede speilet eller lagt i vifte) for alle som vises. */
export type Spots = Record<Id, Point>;
export interface Branch { k: Id; P: Pt[] }
/** Linjene for et par: (x, y) er der grenen går ut, (tx, ty) der den deler seg, cpl streken mellom de to. */
export interface Geo { kids: Branch[]; cpl?: string; x: number; y: number; tx: number; ty: number; ring: boolean }
export type Kid = SVGPathElement & { P?: Pt[]; w?: number; grown?: number };
export interface LinkEls { kids: Record<Id, Kid>; cpl: Element | null; ring: Element | null; tg: Element | null; cg: Element | null; at?: Geo }
/** Rett linje fra p: avstanden til forfedre og etterkommere. */
export interface Direct { p: Id; ix: Index; up: Record<Id, number>; down: Record<Id, number> }
export interface Colors { card: string; line: string; ink: string; soft: string; bg: string; bly: string; lead: string; pair: string; pairLine: string }

/**
 * Treet slik det er tegnet nå. `L` er plasseringen, og finnes ikke før treet er tegnet første gang. `cur` er der kortene står akkurat nå, også midt i en bevegelse.
 * `pairs` er feltene bak parene. `fullG` og `fullX` er ledd og plass i hele treet, og `line` rett linje opp og ned fra den valgte personen. `follow` sier om kameraet følger tidslinjen.
 */
export const tre = {
  L: null as unknown as Layout & { fan?: Fan },
  cam: { x: 0, y: 0, k: 1 } as Cam, cur: {} as Spots, anim: 0,
  els: new Map<Id, SVGGElement>(), pairs: [] as { l: Id[]; e: Element }[], linkEls: new Map<Id, LinkEls>(),
  fullG: {} as Record<Id, number>, fullX: {} as Record<Id, number>, maxGen: 0,
  line: null as Direct | null, follow: true,
};

export const $ = <E extends Element = HTMLElement>(id: string): E => document.getElementById(id) as unknown as E;
export const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
export const SCREEN: Colors = { card: 'var(--card)', line: 'var(--line)', ink: 'var(--ink)', soft: 'var(--soft)', bg: 'var(--bg)', bly: 'var(--bly)', lead: 'var(--lead)', pair: 'var(--pair)', pairLine: 'var(--pairline)' };
export const PAPER: Colors = { card: '#ffffff', line: '#ddd2e1', ink: '#271a2c', soft: '#6b5d70', bg: '#ffffff', bly: 'url(#blyL)', lead: '#4b4a4f', pair: '#f1ecf3', pairLine: '#d9cfdd' };
export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
export const T = (): Tree => lager.T!;
export const nm = (p: Id): string => nmIn(T(), p), span = (p: Id): string => spanIn(T(), p), pair = (u: Id): string => pairIn(T(), u);
/** Er treet vannrett, med ett ledd i hver kolonne? */
export const sideways = (): boolean => lager.sideways && !lager.fan;
/** Bredden på en tekst i kortet, slik den tegnes. */
const pen = document.createElement('canvas').getContext('2d')!;
export const textWidth = (s: string): number => { pen.font = '600 14px Figtree, sans-serif'; return pen.measureText(s).width; };
let wide = { L: null as unknown, font: '', W: 0 };
/** Målene på kortene. I et vannrett tre er de lave, og så brede at det lengste navnet som vises, får plass på én linje. */
export function size(): { W: number; H: number } {
  if (!sideways()) return { W, H };
  if (wide.L !== tre.L || wide.font !== document.fonts.status) wide = { L: tre.L, font: document.fonts.status, W: Math.ceil(Math.max(130, Math.min(320, Math.max(0, ...Object.keys(tre.L.pos).map(p => textWidth(nm(p)))) + 40))) };
  return { W: wide.W, H: 40 };
}
/** Midten av ledd g, i retningen treet vokser. Kolonner trenger mer plass enn rader, fordi kortene er bredere enn de er høye. */
export const rowAt = (g: number): number => (tre.L.rows[g] + (sideways() ? g * (size().W - H) : 0)) * F();
/** Hvor tett søsken og partnere står i et vannrett tre, i forhold til et loddrett. */
export const DENSE = .33;
/** Retningen treet vokser i: 1 nedover (eller mot høyre), -1 oppover (eller mot venstre). */
export const F = (): 1 | -1 => lager.flip || lager.fan ? -1 : 1;
