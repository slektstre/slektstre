// Opplysningene om den valgte personen. Bla og Rediger har de samme opplysningene på de samme plassene.
// I Bla står de som ren tekst, og knappene som endrer noe, er borte.
import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { unread } from '../kjerne/gedcom.ts';
import { eventOf, find } from '../kjerne/hendelser.ts';
import { index, kids, other } from '../kjerne/modell.ts';
import { nameBits, placeOf } from '../kjerne/steder.ts';
import type { EventType, Holder, Id, Own, Tree } from '../kjerne/typer.ts';
import { dateText, type Where } from '../tilstand/felt.ts';
import { split, swapParents } from '../tilstand/handlinger.ts';
import { openDialog } from '../tilstand/dialog.ts';
import type { Owner } from '../tilstand/opplysninger.ts';
import { goTo, select } from '../tegning/valg.ts';
import { runMenu, setEdit } from '../tegning/visning.ts';
import { askRemove } from './dialoger/sporsmal.ts';
import { Felt, Kryss, Velg } from './Felt.tsx';
import { Bilder } from './Bilder.tsx';
import { Ikon } from './Ikon.tsx';
import { Kildesok } from './Kildesok.tsx';
import { Biter, IKart, Sted } from './Kartlenker.tsx';
import { events, Hendelser, Kilder, Notat, Tillegg } from './Opplysninger.tsx';
import { mapName, mapPlace } from './stedvalg.ts';
import { nm, span } from './tekst.ts';
import { warnings } from './varsler.ts';

interface Props { T: Tree; p: Id; edit: boolean }

const Til = ({ T, p }: { T: Tree; p: Id }) => <button className="link" data-go={p} onClick={() => goTo(p)}>{nm(T, p)}</button>;
const Navn = ({ T, l, sep }: { T: Tree; l: Id[]; sep: string }) => l.map((x, i) => <Fragment key={x}>{i > 0 && sep}<Til T={T} p={x} /></Fragment>);
export const Lukk = () => <button className="x" data-do="close" aria-label="Lukk" onClick={() => select(null)}>×</button>;

/** Et sted: i Bla er selve teksten en lenke når stedet er på kartet, i Rediger står lenken under feltet. */
function Stedfelt({ T, edit, id, w, s = '', at, label }: { T: Tree; edit: boolean; id: string; w: Where; s?: string; at?: Own; label: string }) {
  return !edit && placeOf(T, s, at) ? <div className="lab">Sted<div><Sted T={T} s={s} at={at} /></div></div> : <label>Sted<Felt id={id} w={w} verdi={s} aria-label={label} /></label>;
}

/** En av de faste hendelsene. Lukket viser den bare årstallet. `f` er feltet for datoen. */
interface Fast { t: EventType; w: Owner; f: Where['f']; id: string; navn: string; children?: ReactNode }
function Livshendelse({ T, edit, t, w, f, id, navn, children }: Fast & { T: Tree; edit: boolean }) {
  const [open, setOpen] = useState(false), o: Holder = w.u ? T.unions[w.u] : T.people[w.p!], e = eventOf(o, t), d = e?.date, at = { 'data-t': t, 'data-p': w.p, 'data-u': w.u }, full = !!(e?.note || e?.src || e?.img);
  return <div className="liv"><details data-ev={t} open={open}><summary onClick={x => { x.preventDefault(); setOpen(!open); }}><span>{navn}</span>{!open && <span className="aar">{d?.y ?? (e ? 'ukjent år' : '–')}</span>}</summary>
    {open && <div className="inn"><div className="r2"><label>Dato<Felt id={id} w={{ ...w, f, t }} verdi={dateText(o, t)} aria-label={`${navn}, dato`} /></label><Stedfelt T={T} edit={edit} id={id + 'P'} w={{ ...w, f: 'place', t }} s={e?.place} at={e?.at} label={`${navn}, sted`} /></div>
      <div className="sub">{d && Object.keys(d).join() !== 'y' && <small className="rd">{d.y ? `Regnes som ${d.y}` : 'Uten årstall'}</small>}{edit && e?.place && <IKart l={[[e.place, placeOf(T, e.place, e.at)]]} />}
        {edit && <button className="link" data-do="map" {...at} aria-label={`${navn}: velg sted i kart`} onClick={() => mapPlace(w, t, (document.getElementById(id + 'P') as HTMLInputElement | null)?.value)}>Velg i kart</button>}{e && <Tillegg T={T} e={e} />}</div>{children}</div>}</details>
    {(edit || full) && <button className="nb" data-do="evnote" {...at} data-full={full || undefined} title="Notat og kilder" aria-label={`${navn}: notat og kilder${full ? '' : ' (tomt)'}`} onClick={() => openDialog({ k: 'notat', d: w, t, navn })}><Ikon navn="notat" /></button>}</div>;
}
/** Født, døpt, konfirmert, gift og død står alltid her. Alt annet ligger i listen under. */
function Livet({ T, p, edit }: Props) {
  const P = T.people[p], par = index(T).un[p].filter(u => other(T, u, p)), felles = { T, edit }, w = { p };
  // Uten en kjent partner hører vielsen til personen selv.
  const faste: EventType[] = ['birth', 'bapt', 'conf', 'death', ...(par.length ? [] : ['marr' as const])], l = events(P, []).filter(([e]) => !faste.includes(e.t) || find(P, e.t) !== e);
  return <div className="livet"><Livshendelse {...felles} t="birth" w={w} f="born" id="iBorn" navn="Født" /><Livshendelse {...felles} t="bapt" w={w} f="date" id="iBapt" navn="Døpt" /><Livshendelse {...felles} t="conf" w={w} f="date" id="iConf" navn="Konfirmert" />
    {par.length ? par.map(u => { const v = T.unions[u]; return <Livshendelse key={u} {...felles} t="marr" w={{ u }} f="married" id={`m${u}`} navn={par.length > 1 ? `Gift med ${nm(T, other(T, u, p)!)}` : 'Gift'}>{!v.married && (edit || v.wed) && <Kryss id={`w${u}`} w={{ u, f: 'wed' }} verdi={!!v.wed}>Gift, ukjent år</Kryss>}</Livshendelse>; })
      : <Livshendelse {...felles} t="marr" w={w} f="date" id="iMarr" navn="Gift" />}
    <Livshendelse {...felles} t="death" w={w} f="died" id="iDied" navn="Død">{!P.died && (edit || P.dead) && <Kryss id="iDead" w={{ p, f: 'dead' }} verdi={!!P.dead}>Død, ukjent år</Kryss>}</Livshendelse>
    <Hendelser T={T} l={l} d={w} edit={edit} />{edit && <button data-do="evnew" data-p={p} onClick={() => openDialog({ k: 'hendelse', d: w, i: null })}>Legg til andre hendelser</button>}</div>;
}

/** Foreldrene og barna, i et felt som kan lukkes. Barna er delt etter hvem de er barn med når det er flere. */
function Familien({ T, p, open, setOpen }: { T: Tree; p: Id; open: boolean; setOpen: (on: boolean) => void }) {
  const ix = index(T), pu = ix.par[p], us = ix.un[p].filter(u => T.unions[u].children.length);
  const liste = (navn: string, l: Id[]) => <div className="lab">{navn}{l.length ? <ul className="kin">{l.map(x => <li key={x}><Til T={T} p={x} /> <small>{span(T, x)}</small></li>)}</ul> : <div>–</div>}</div>;
  return <details className="un" id="kin" open={open}><summary onClick={e => { e.preventDefault(); setOpen(!open); }}>Slektskap</summary>
    {open && <>{liste('Foreldre', pu ? T.unions[pu].partners : [])}
      {us.length < 2 ? liste('Barn', us[0] ? kids(T, us[0]) : []) : us.map(u => { const s = other(T, u, p); return <Fragment key={u}>{liste(s ? `Barn med ${nm(T, s)}` : 'Barn uten kjent medforelder', kids(T, u))}</Fragment>; })}</>}</details>;
}

/** `more` er om brukeren har åpnet eller lukket delen. Ellers er den åpen når det finnes noe der. */
function Mer({ T, p, edit, more, setMore }: Props & { more: boolean | null; setMore: (on: boolean) => void }) {
  const P = T.people[p], rest = [P, ...(P.ev || [])].reduce((s, o) => s + unread(o.rest).length, 0);
  const has = !!(P.altPar?.length || P.note || P.src || P.img || rest), open = more ?? has;
  return <details className="un" id="more" open={open}><summary onClick={e => { e.preventDefault(); setMore(!open); }}>Mer om personen</summary>
    <Notat T={T} s={P.note} at={P.at} /><Kilder l={P.src} /><Bilder l={P.img} />
    {P.altPar?.map((l, i) => <div key={i} className="alt"><small>Andre oppgitte foreldre</small><div><Navn T={T} l={l} sep=" og " /></div>{edit && <button data-do="altpar" data-i={i} onClick={() => swapParents(p, i)}>Bytt til disse</button>}</div>)}
    {edit ? <div className="chips"><button data-do="note" data-p={p} onClick={() => openDialog({ k: 'notat', d: { p } })}>Notat og kilder</button></div> : !has && <small>Ingen flere opplysninger er lagt inn.</small>}
    {rest > 0 && <small>{rest} {rest === 1 ? 'linje' : 'linjer'} fra GEDCOM som programmet ikke bruker</small>}</details>;
}

function Familie({ T, p, edit, u }: Props & { u: Id }) {
  const v = T.unions[u], s = other(T, u, p); if (!s && !edit && !v.ev && !v.note && !v.src && !v.img) return null; // Barna står under «Slektskap».
  const anul = !!v.ev?.some(e => e.t === 'anul');
  return <div className="un"><h3>{s ? <>Sammen med <Til T={T} p={s} /></> : 'Barn uten kjent medforelder'}</h3>
    {s && <><div className="r2">
      <label>Samboere fra<Felt id={`s${u}`} w={{ u, f: 'together' }} verdi={dateText(v, 'cohab')} /></label>
      <label>{anul ? 'Annullert' : 'Skilt eller slutt'}<Felt id={`d${u}`} w={{ u, f: 'divorced' }} verdi={dateText(v, anul ? 'anul' : 'div')} /></label></div>
      {(edit || v.ex) && <Kryss id={`x${u}`} w={{ u, f: 'ex' }} verdi={!!v.ex}>Ikke lenger sammen</Kryss>}</>}
    <Hendelser T={T} l={events(v, ['marr', 'cohab', 'div'])} d={{ u }} edit={edit} /><Notat T={T} s={v.note} at={v.at} /><Kilder l={v.src} /><Bilder l={v.img} />
    {edit && <div className="chips"><button data-do="evnew" data-u={u} onClick={() => openDialog({ k: 'hendelse', d: { u }, i: null })}>+ Opplysning</button><button data-do="note" data-u={u} onClick={() => openDialog({ k: 'notat', d: { u } })}>Notat og kilder</button>{s && <button data-do="split" data-u={u} onClick={() => split(u, p)}>Fjern koblingen</button>}</div>}</div>;
}

export function Personpanel({ T, p, edit, more, setMore, kin, setKin }: Props & { more: boolean | null; setMore: (on: boolean) => void; kin: boolean; setKin: (on: boolean) => void }) {
  const P = T.people[p], names = nameBits(T, p), props = { T, p, edit }, warn = useMemo(() => warnings(T, p), [T, p]);
  return <><header><h2>{nm(T, p)}</h2><Lukk /></header>
    {!edit && names.some(([, m]) => m) ? <div className="lab">Navn<div><Biter l={names} /></div></div> : <div><label>Navn<Felt id="iName" w={{ p, f: 'name' }} verdi={P.name} /></label>
      {edit && <div className="sub"><IKart l={names} /><button className="link" data-do="mapname" data-p={p} onClick={() => mapName(p)}>Gårdsnavn i kart</button></div>}</div>}
    <div className="r2"><label>Kjønn<Velg id="iSex" w={{ p, f: 'sex' }} verdi={P.sex || ''}><option value="">Ikke oppgitt</option><option value="f">Kvinne</option><option value="m">Mann</option><option value="x">Annet</option></Velg></label>
      <label>Andre navn<Felt id="iAka" w={{ p, f: 'aka' }} verdi={(P.aka || []).join('; ')} title="Skill flere navn med semikolon" /></label></div>
    <Livet {...props} />
    {warn.map((s, i) => <p key={i} className="warn">{s}</p>)}
    <Mer {...props} more={more} setMore={setMore} /><Familien T={T} p={p} open={kin} setOpen={setKin} /><Kildesok T={T} p={p} />
    {index(T).un[p].map(u => <Familie key={u} {...props} u={u} />)}
    <div className="un">{!edit && <small style={{ fontSize: 14, color: 'var(--soft)' }}>Vil du endre noe? <button className="link" data-adv="rediger" onClick={() => setEdit(true)}>Bytt til Rediger</button>.</small>}
      <button data-do="family" onClick={() => runMenu('familier')}>Vis familien i tabell</button>{edit && <button className="bad" data-do="del" onClick={() => askRemove(T, p)}>Slett personen</button>}</div></>;
}
