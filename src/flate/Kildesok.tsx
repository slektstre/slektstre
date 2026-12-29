// «Finn i Digitalarkivet» i personpanelet: hvilke kilder som passer til personen, og lenker til ferdig utfylte søk.
// Ingenting sendes før brukeren åpner en lenke.
import { useMemo, useState } from 'react';
import { leads, TOWNS_ONLY, type Lead, type Leads } from '../kjerne/kilder.ts';
import { other } from '../kjerne/modell.ts';
import type { Id, Tree } from '../kjerne/typer.ts';
import { pref } from '../tilstand/pref.ts';
import { nm } from './tekst.ts';

const NAVN = { bapt: 'Dåp', conf: 'Konfirmasjon', marr: 'Vigsel', buri: 'Begravelse', emig: 'Utvandring' };
const TOMT: Record<NonNullable<Leads['none']>, string> = {
  alive: 'Personen kan være i live, så programmet foreslår ingen kilder. Er personen død, legger du inn dødsåret eller krysser av for «Død, ukjent år» i Rediger.',
  year: 'Legg inn et årstall for personen eller nær familie, så kan programmet foreslå kilder.',
  closed: 'Kildene fra denne tiden er ikke åpnet ennå.',
};
const Ut = ({ href, s, title }: { href: string; s: string; title?: string }) => <a className="map" href={href} target="_blank" rel="noopener noreferrer" title={title}>{s}</a>;

function hvorfor(T: Tree, p: Id, l: Lead): string {
  if (l.have) return 'Har kilde fra før.';
  if (l.why === 'parents') return `Dåpen oppgir foreldrene.${l.to >= 1877 ? ' Fra 1877 står som regel fødselsårene deres der også.' : ''}`;
  if (l.why === 'parentsBorn') return 'Her står som regel fødselsårene til foreldrene.';
  if (l.why === 'ownBorn') return `Her står som regel fødselsåret til ${nm(T, p)}.`;
  return l.why === 'partner' ? 'Kan vise om personen giftet seg, og med hvem.' : '';
}
function tittel(T: Tree, p: Id, l: Lead): string {
  const s = l.union && other(T, l.union, p);
  return l.kind === 'census' ? `${l.from}` : l.who !== p ? `Dåpen til ${nm(T, l.who)}` : s ? `Vigsel med ${nm(T, s)}` : NAVN[l.kind];
}

export function Kildesok({ T, p }: { T: Tree; p: Id }) {
  const [open, setOpen] = useState(() => pref.get('ark', '0') === '1');
  return <details className="un" id="ark" open={open}><summary onClick={e => { e.preventDefault(); setOpen(!open); pref.set('ark', open ? '0' : '1'); }}>Finn i Digitalarkivet</summary>{open && <Forslag T={T} p={p} />}</details>;
}

function Forslag({ T, p }: { T: Tree; p: Id }) {
  const { list, none, guess } = useMemo(() => leads(T, p, new Date().getFullYear()), [T, p]), telling = list.filter(l => l.kind === 'census');
  if (none) return <small>{TOMT[none]}</small>;
  return <>{guess && <small>Fødselsåret mangler, så årene er anslått.</small>}
    <ul className="kin ark">{list.filter(l => l.kind !== 'census').map((l, i) => <li key={i} data-lead={l.kind}><b>{tittel(T, p, l)}</b>
      <small>{l.from === l.to ? l.from : `${l.from}–${l.to}`}{l.towns.length > 0 && ` · ${l.towns.join(', ')}`}</small>{hvorfor(T, p, l) && <small>{hvorfor(T, p, l)}</small>}
      <div className="veier"><Ut href={l.url} s={l.wide || l.kind === 'emig' ? 'Søk' : 'Søk i hele landet'} />{l.wide && <Ut href={l.wide} s="Hele landet" />}{l.scan && <Ut href={l.scan} s="Skannede bøker" title="Kirkebøkene for stedet og tiden, også dem som ikke kan søkes i" />}</div></li>)}
      {telling.length > 0 && <li data-lead="census"><b>Folketellinger</b>{telling[0].towns.length > 0 && <small>{telling[0].towns.join(', ')}</small>}
        <div className="veier">{telling.map(l => <Ut key={l.from} href={l.url} s={`${l.from}${TOWNS_ONLY.includes(l.from) ? ' (byer)' : ''}`} />)}</div>
        {telling[0].wide && <div className="veier"><small>Hele landet:</small>{telling.map(l => <Ut key={l.from} href={l.wide!} s={`${l.from}`} />)}</div>}</li>}</ul>
    <small>Lenkene åpner digitalarkivet.no med navn, år og sted fylt ut. Søket finner bare det som er skrevet av. Uten treff kan personen likevel stå i en skannet bok.</small></>;
}
