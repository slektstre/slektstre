// Legge til partner, barn, søsken og foreldre, eller koble til en som allerede er i treet.
import { useState } from 'react';
import { descendants, index, other } from '../../kjerne/modell.ts';
import type { Id, Tree } from '../../kjerne/typer.ts';
import { closeDialog, openDialog } from '../../tilstand/dialog.ts';
import { dateIn } from '../../tilstand/felt.ts';
import { addRelative, readPerson, type Add, type Relative } from '../../tilstand/handlinger.ts';
import { lager } from '../../tilstand/lager.ts';
import { select } from '../../tegning/valg.ts';
import { nm, pair, span } from '../tekst.ts';
import { checked, Skjema, val } from './Skjema.tsx';

function Hvem({ i, navn = 'Navn', req = true }: { i: number; navn?: string; req?: boolean }) {
  const felt = (k: string, t: string) => <label>{t}<input id={`q${i}${k}`} autoComplete="off" /></label>;
  return <><label>{navn}<input id={`q${i}n`} autoComplete="off" required={req} /></label>
    <div className="r3"><label>Kjønn<select id={`q${i}s`}><option value="">Ikke oppgitt</option><option value="f">Kvinne</option><option value="m">Mann</option><option value="x">Annet</option></select></label>{felt('b', 'Født')}{felt('d', 'Død')}</div></>;
}
const read = (f: HTMLFormElement, i: number) => readPerson({ name: val(f, `q${i}n`), born: val(f, `q${i}b`), died: val(f, `q${i}d`), sex: val(f, `q${i}s`) });

/** Det dialogen trenger å vite om personen. */
function about(T: Tree, kind: Add, p: Id, un?: Id) {
  const ix = index(T), us = ix.un[p], pu = ix.par[p], solo = us.find(u => T.unions[u].partners.length === 1), kin = descendants(T, ix, p).add(p), under = (x: Id) => descendants(T, ix, x).has(p);
  const everyone = Object.keys(T.people).sort((a, b) => nm(T, a).localeCompare(nm(T, b), 'nb'));
  const exist = kind === 'partner' ? everyone.filter(x => !kin.has(x) && !us.some(u => T.unions[u].partners.includes(x)) && !under(x)) : kind === 'parent' ? [] : everyone.filter(x => !ix.par[x] && x !== p && !under(x));
  // Hvilke foreldrepar et barn kan høre til. Tom id betyr bare personen selv.
  const pairs: [Id, string][] = kind !== 'child' ? [] : us.map(u => { const s = other(T, u, p); return [u, s ? `${nm(T, p)} og ${nm(T, s)}` : `Bare ${nm(T, p)}`]; }); if (kind === 'child' && !solo) pairs.push(['', `Bare ${nm(T, p)}`]);
  return { solo, exist, pairs, pick: un || us.at(-1) || '', miss: kind === 'parent' && pu && T.unions[pu].partners.length < 2 ? T.unions[pu].partners[0] : null, parents: pu };
}
const TITLE = { partner: 'Partner til', parent: 'Foreldre til', sibling: 'Søsken til', child: 'Barn av' };

export function LeggTil({ kind, p, un, more }: { kind: Add; p: Id; un?: Id; more?: boolean }) {
  const [T] = useState(lager.T!), [a] = useState(() => about(T, kind, p, un)), [who, setWho] = useState(''), [err, setErr] = useState(''), young = kind === 'child' || kind === 'sibling';
  const ok = (f: HTMLFormElement, how: string | undefined) => {
    let r: Relative; try {
      r = { kind, p, who: who || read(f, 0), other: val(f, 'q1n') ? read(f, 1) : undefined, join: checked(f, 'qs') ? a.solo : undefined, un: kind === 'sibling' ? a.parents : a.pairs.length > 1 ? val(f, 'qu') : a.pairs[0]?.[0], together: dateIn(val(f, 'qt')), married: dateIn(val(f, 'qm')), divorced: dateIn(val(f, 'qv')) };
    } catch (x) { return setErr(String(x)); }
    const { made, un: at } = addRelative(r); if (how === 'more') return openDialog({ k: 'leggtil', kind, p, un: at, more: true });
    closeDialog(); if (lager.view === 'tree') select(made);
  };
  return <Skjema title={`${TITLE[kind]} ${nm(T, p)}`} yes="Legg til" no={more ? 'Ferdig' : 'Avbryt'} after={young && <button value="more">Legg til og fortsett</button>} err={err} ok={ok}>
    {a.pairs.length > 1 && <fieldset><legend>Foreldre</legend>{a.pairs.map(([u, s]) => <label key={u} className="ck"><input type="radio" name="qu" value={u} defaultChecked={u === a.pick} />{s}</label>)}</fieldset>}
    {kind === 'sibling' && <p style={{ margin: 0, color: 'var(--soft)' }}>{`Barn av ${pair(T, a.parents)}`}</p>}
    <Hvem i={0} req={!who} navn={a.miss ? `Den andre forelderen (sammen med ${nm(T, a.miss)})` : kind === 'parent' ? 'Forelder' : 'Navn'} />
    {kind === 'parent' && !a.miss && <Hvem i={1} navn="Den andre forelderen (kan stå tom)" req={false} />}
    {kind === 'partner' && <div className="r2"><label>Samboere fra<input id="qt" autoComplete="off" /></label><label>Gift<input id="qm" autoComplete="off" /></label><label>Skilt eller slutt<input id="qv" autoComplete="off" /></label></div>}
    {kind === 'partner' && a.solo && <label className="ck"><input type="checkbox" id="qs" />{`Er også forelder til ${T.unions[a.solo].children.map(k => nm(T, k)).join(', ')}`}</label>}
    {a.exist.length > 0 && <details><summary>Koble til en som allerede er i treet</summary><select id="qe" aria-label="Person i treet" value={who} onChange={e => setWho(e.target.value)}><option value="">Velg person</option>{a.exist.map(x => <option key={x} value={x}>{`${nm(T, x)} ${span(T, x)}`}</option>)}</select></details>}
  </Skjema>;
}
