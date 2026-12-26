// Hendelser, merknader og kilder, slik de står i sidepanelet.
import { Fragment } from 'react';
import { fmtDate } from '../kjerne/datoer.ts';
import type { Ev, EventType, GDate, Holder, Own, Source, Tree } from '../kjerne/typer.ts';
import { openDialog } from '../tilstand/dialog.ts';
import type { Owner } from '../tilstand/opplysninger.ts';
import { Bilder } from './Bilder.tsx';
import { Nett, Sted, Tekst } from './Kartlenker.tsx';
import { EVN } from './tekst.ts';

export const Kilder = ({ l }: { l?: Source[] }) => l?.map((s, i) => <small key={i}>Kilde: <Nett s={[s.title, s.page].filter(Boolean).join(', ')} /></small>);
export const Tillegg = ({ T, e }: { T: Tree; e: Pick<Ev, 'note' | 'src' | 'img' | 'at'> }) => <>{e.note && <small><Tekst T={T} s={e.note} at={e.at} /></small>}<Kilder l={e.src} /><Bilder l={e.img} /></>;
export const Notat = ({ T, s, at }: { T: Tree; s?: string; at?: Own }) => s ? <p className="note"><Tekst T={T} s={s} at={at} /></p> : null;

const order = (d?: GDate) => d?.y ? d.y * 500 + (d.m || 0) * 32 + (d.d || 0) : Infinity;
/** Hendelsene i tidsrekkefølge, med plassen de har i `ev`. Hopp over dem som har egne felt. */
export const events = (o: Holder, skip: EventType[]): [Ev, number][] => (o.ev || []).map((e, i): [Ev, number] => [e, i]).filter(([e]) => !skip.includes(e.t)).sort((a, b) => { const x = order(a[0].date), y = order(b[0].date); return x === y ? a[1] - b[1] : x - y; });

export function Hendelser({ T, l, d, edit }: { T: Tree; l: [Ev, number][]; d: Owner; edit: boolean }) {
  return l.length > 0 && <ul className="facts">{l.map(([e, i]) => {
    const parts = [e.v && <Tekst T={T} s={e.v} at={e.at} />, fmtDate(e.date), e.place && <Sted T={T} s={e.place} at={e.at} />].filter(Boolean);
    return <li key={i}><div><b>{EVN[e.t]}</b> {parts.map((x, k) => <Fragment key={k}>{k > 0 && ', '}{x}</Fragment>)}<Tillegg T={T} e={e} /></div>
      {edit && <button data-do="ev" data-i={i} data-p={d.p} data-u={d.u} aria-label={`Endre ${EVN[e.t].toLowerCase()}`} onClick={() => openDialog({ k: 'hendelse', d, i })}>Endre</button>}</li>;
  })}</ul>;
}
