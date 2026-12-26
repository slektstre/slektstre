// Slektskapet mellom to personer, og listen over koblinger.
import { Fragment } from 'react';
import type { Kin, Tie, Tree } from '../kjerne/typer.ts';
import type { AllTies, OneTie } from '../tilstand/lager.ts';
import { goTo, showTie, showTies } from '../tegning/valg.ts';
import { Lukk } from './Personpanel.tsx';
import { nm, pair, span } from './tekst.ts';

const SIGN = { up: ['M0 4V-4M-3.5 -.5L0 -4L3.5 -.5', 'til forelder'], down: ['M0 -4V4M-3.5 .5L0 4L3.5 .5', 'til barn'], pair: ['M-4 -2H4M-4 2H4', 'til partner'] };
/** Før toppunktet: fylte symboler og hel linje. Etter: åpne symboler og stiplet linje. Pilen viser om steget går til en forelder, et barn eller en partner. */
function Steg({ duo, n }: { duo: Kin; n: number }) {
  const past = duo.top >= 0 && n > duo.top, s = SIGN[duo.steps[past ? n - 1 : n]];
  if (n === duo.top) return <svg viewBox="-13 -13 26 26" aria-hidden="true"><path className="peak" d="M0 -11L11 0L0 11L-11 0Z" /><circle r="3.2" /></svg>;
  return <svg viewBox="-13 -13 26 26" {...(s ? { role: 'img', 'aria-label': s[1] } : { 'aria-hidden': true })}><circle className="dot" r="8.5" />{s && <path className="arr" d={s[0]} />}</svg>;
}
const Tittel = ({ s }: { s: string }) => <header><h2>{s}</h2><Lukk /></header>;

export function Slektskap({ T, duo }: { T: Tree; duo: Kin | OneTie }) {
  const { top, chain } = duo, ties = 'ties' in duo ? duo : null, n = ties?.ties.length ?? 0;
  return <><Tittel s={duo.title} />
    {ties && <div className="chips"><button data-do="ties" onClick={() => showTies()}>Alle koblinger</button><button aria-label="Forrige kobling" onClick={() => showTie((ties.at || n) - 1)}>←</button><button aria-label="Neste kobling" onClick={() => showTie((ties.at + 1) % n)}>→</button></div>}
    <p className="kin">{duo.text}</p>{duo.notes.map((s, i) => <p key={i}>{s}</p>)}
    {chain.length > 2 && <div className="un"><h3>Veien mellom dem</h3><ol className="way">{chain.map((c, i) => <li key={i} className={i === top ? 'top' : top >= 0 && i > top ? 'past' : ''}><Steg duo={duo} n={i} /><div>{i === top && duo.topName && <b>{duo.topName}</b>}
      {c.map((p, k) => <Fragment key={p}>{k > 0 && <br />}<button className="link" data-go={p} onClick={() => goTo(p)}>{nm(T, p)}</button> <small>{span(T, p)}</small></Fragment>)}</div></li>)}</ol></div>}
    <div className="un"><small>{`Shift+klikk på en annen for å sammenligne med ${nm(T, duo.a)}. Klikk i treet for å avslutte.`}</small></div></>;
}

export function Koblinger({ T, duo }: { T: Tree; duo: AllTies }) {
  const l = duo.ties.map((t, i): [Tie, number] => [t, i]), part = (h: string, blood: boolean) => { const q = l.filter(([t]) => t.blood === blood); return q.length > 0 && <div className="un"><h3>{h}</h3><ul className="tlist">
    {q.map(([t, i]) => <li key={t.u}><button data-tie={i} onClick={() => showTie(i)}><i>{i + 1}</i><span>{pair(T, t.u)}<small>{t.kin.title + (t.year ? ` · ${t.year}` : '')}</small></span></button></li>)}</ul></div>; };
  return <><Tittel s="Koblinger" /><p>{l.length === 1 ? 'Ett par' : `${l.length} par`} der de to var knyttet sammen fra før. Velg et par for å se veien mellom dem.</p>
    {part('I slekt med hverandre', true)}{part('Knyttet gjennom ekteskap', false)}<div className="un"><small>Mangler det årstall, er rekkefølgen anslått fra nær familie.</small></div></>;
}
