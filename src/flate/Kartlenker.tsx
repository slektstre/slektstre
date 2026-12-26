// Lenker i tekst: nettadresser, og Google Maps for steder som er funnet på kartet. Et spørsmålstegn betyr at plasseringen er en antakelse.
import { Fragment } from 'react';
import { placeOf, textBits } from '../kjerne/steder.ts';
import type { Own, Place, Tree } from '../kjerne/typer.ts';
import { webBits } from './tekst.ts';

export function Kartlenke({ s, m }: { s: string; m: Place | null }) {
  return m ? <a className="map" href={`https://www.google.com/maps/search/?api=1&query=${m.lat},${m.lon}`} target="_blank" rel="noopener noreferrer" title={`${m.u ? 'Trolig ' : ''}${m.name || s}. Åpnes i Google Maps.`}>{s}{m.u && <sup>?</sup>}</a> : <>{s}</>;
}
export const Biter = ({ l }: { l: [string, Place | null][] }) => l.map(([s, m], i) => <Kartlenke key={i} s={s} m={m} />);
/** `at` er de egne punktene til hendelsen eller notatet. */
export const Sted = ({ T, s, at }: { T: Tree; s: string; at?: Own }) => <Kartlenke s={s} m={placeOf(T, s, at)} />;
const Nettlenke = ({ s, u }: { s: string; u: string }) => <a className="map" href={u} target="_blank" rel="noopener noreferrer">{s}</a>;
/** Vanlig tekst der nettadressene blir lenker. */
export const Nett = ({ s }: { s: string }) => webBits(s).map(([s, u], i) => u ? <Nettlenke key={i} s={s} u={u} /> : <Fragment key={i}>{s}</Fragment>);
/** Bare nettadressene i tekstene, én per linje. Til skrivefelt, der teksten selv ikke kan ha lenker. */
export const Adresser = ({ l }: { l: (string | undefined)[] }) => [...new Map(l.flatMap(s => webBits(s || '')).flatMap(([s, u]) => u ? [[u, s] as const] : []))].map(([u, s]) => <small key={u} className="adr"><Nettlenke s={s} u={u} /></small>);
/** Vanlig tekst der nettadressene og stedene som er kjent, blir lenker. */
export const Tekst = ({ T, s, at }: { T: Tree; s: string; at?: Own }) => webBits(s).map(([s, u], i) => u ? <Nettlenke key={i} s={s} u={u} /> : <Biter key={i} l={textBits(T, s, at)} />);
/** «Navnet i kart», for dem som har et punkt. */
export const IKart = ({ l }: { l: [string, Place | null][] }) => l.map(([s, m], i) => m && <Fragment key={i}><Kartlenke s={`${s} i kart`} m={m} />{' '}</Fragment>);
