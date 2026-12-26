// Familietabellene: alle familier ledd for ledd, eller familiene rundt én person (`lager.focus`).
import { Fragment, memo, useMemo, type ReactNode } from 'react';
import { useStore } from 'zustand';
import { eventOf, isDead } from '../kjerne/hendelser.ts';
import { index, kids, other } from '../kjerne/modell.ts';
import { full } from '../kjerne/plassering.ts';
import type { Id, Index, Tree } from '../kjerne/typer.ts';
import { openDialog } from '../tilstand/dialog.ts';
import type { Add } from '../tilstand/handlinger.ts';
import { lager, store } from '../tilstand/lager.ts';
import { goTo } from '../tegning/valg.ts';
import { work } from '../tegning/visning.ts';
import { askRemove } from './dialoger/sporsmal.ts';
import { BASE, STONE, tone } from './farger.ts';
import { Felt } from './Felt.tsx';
import { Sted, Tekst } from './Kartlenker.tsx';
import { ADD, adds, bond, initials, nm, pair, span, yr } from './tekst.ts';

interface Props { T: Tree; ix: Index; edit: boolean; focus: Id | null }
const go = (p: Id | null) => { lager.focus = p; document.getElementById('fam')!.scrollTop = 0; };
const add = (kind: Add, p: Id, un?: Id) => openDialog({ k: 'leggtil', kind, p, un });
/** Setter tegnet mellom delene som har innhold. */
const med = (l: ReactNode[], sep: string) => l.filter(Boolean).map((x, i) => <Fragment key={i}>{i > 0 && sep}{x}</Fragment>);

function Rad({ T, ix, edit, focus, p, u, parent = false }: Props & { p: Id; u: Id; parent?: boolean }) {
  const P = T.people[p], c = p === focus ? BASE : STONE, k = u + p, birth = eventOf(P, 'birth'), born = birth?.place, jobs = (P.ev || []).filter(e => e.t === 'occu' && e.v);
  const kin = parent ? (ix.par[p] ? `Barn av ${pair(T, ix.par[p])}` : '') : ix.un[p].map(x => { const s = other(T, x, p), n = T.unions[x].children.length; return [s && 'med ' + nm(T, s), n && `${n} barn`].filter(Boolean).join(', '); }).join('; ');
  const year = (f: 'born' | 'died') => <td className="y">{edit ? <Felt id={f + k} w={{ p, f }} years aria-label={f === 'born' ? 'Født' : 'Død'} verdi={`${P[f] || ''}`} /> : yr(P, f === 'born' ? 'birth' : 'death')}</td>;
  return <tr className={`${parent ? 'pa' : ''}${p === focus ? ' me' : ''}`}><td><div className="nm">
    <button className="mono" data-go={p} title={`Vis familien rundt ${nm(T, p)}`} style={{ borderColor: tone(c), ...(isDead(P) ? { color: 'var(--ink)' } : { background: c }) }} onClick={() => go(p)}>{initials(P.name)}</button>
    <div>{edit ? <Felt id={'n' + k} w={{ p, f: 'name' }} aria-label="Navn" verdi={P.name} /> : <button className="link" data-go={p} onClick={() => go(p)}>{nm(T, p)}</button>}
      {kin && <small>{kin}</small>}{(born || jobs.length > 0) && <small>{med([born && <>Født: <Sted T={T} s={born} at={birth?.at} /></>, ...jobs.map(e => <Tekst T={T} s={e.v!} at={e.at} />)], ' · ')}</small>}</div></div></td>
    {year('born')}{year('died')}<td className="z">{edit && <button className="x" data-do="del" data-p={p} aria-label={`Slett ${nm(T, p)}`} onClick={() => askRemove(T, p)}>×</button>}</td></tr>;
}

const Hode = ({ t }: { t: string }) => <tr><th>{t}</th><th className="y">Født</th><th className="y">Død</th><th className="z" /></tr>;
const Tabell = memo(function Tabell(props: Props & { u: Id }) {
  const { T, edit, u } = props, v = T.unions[u], two = v.partners.length > 1, l = kids(T, u), wed = eventOf(v, 'marr'), place = wed?.place, info = bond(v);
  const felt = (id: string, f: 'together' | 'married' | 'divorced', t: string) => <label>{t}<Felt id={id + u} w={{ u, f }} years verdi={`${v[f] || ''}`} /></label>;
  return <div className={edit ? 'ft ed' : 'ft'}><table aria-label={pair(T, u)}>
    <tbody className="pa"><Hode t="Foreldre" />{v.partners.map(p => <Rad key={p} {...props} p={p} parent />)}
      {edit && two ? <tr className="mi"><td colSpan={4}><div className="r3">{felt('fs', 'together', 'Samboere fra år')}{felt('fm', 'married', 'Gift år')}{felt('fd', 'divorced', 'Skilt/slutt år')}</div></td></tr>
        : info.length > 0 && <tr className="mi"><td colSpan={3}>{med(info.map(s => place && s.startsWith('Gift') && s.endsWith(`, ${place}`) ? <>{s.slice(0, -place.length)}<Sted T={T} s={place} at={wed?.at} /></> : s), ' · ')}</td></tr>}</tbody>
    <tbody><Hode t="Barn" />{l.map(p => <Rad key={p} {...props} p={p} />)}{!l.length && <tr><td colSpan={edit ? 4 : 3}><small>Ingen barn lagt inn</small></td></tr>}</tbody></table>
    {edit && <div className="foot"><button data-add="child" data-p={v.partners[0]} data-un={u} onClick={() => add('child', v.partners[0], u)}>+ Barn</button>
      {v.partners.map(p => <button key={p} data-add="partner" data-p={p} onClick={() => add('partner', p)}>{`+ ${two ? 'Ny partner' : 'Partner'} til ${nm(T, p).split(' ')[0]}`}</button>)}</div>}</div>;
});
const Rutenett = ({ l, ...props }: Props & { l: Id[] }) => <div className="gridf">{l.map(u => <Tabell key={u} {...props} u={u} />)}</div>;

function Rundt({ p, ...props }: Props & { p: Id }) {
  const { T, ix, edit } = props, pu = ix.par[p], own = ix.un[p], grand = pu ? T.unions[pu].partners.map(x => ix.par[x]).filter(Boolean) : [];
  const next = own.flatMap(u => kids(T, u)).flatMap(k => ix.un[k].filter(u => T.unions[u].children.length));
  const nivå = (h: string, l: Id[]) => l.length > 0 && <div className="lvl"><h3>{h}</h3><Rutenett {...props} l={[...new Set(l)]} /></div>;
  return <><div className="fh"><h2>{`Rundt ${nm(T, p)}`}</h2><button data-do="allfam" onClick={() => go(null)}>Alle familier</button><button data-do="tree" onClick={() => { work(); goTo(p); }}>Vis i treet</button></div>
    {nivå('Besteforeldre', grand)}{nivå('Foreldre og søsken', pu ? [pu] : [])}
    <div className="lvl foc"><div><h2>{nm(T, p)}</h2><p>{span(T, p)}</p></div>{edit && <div className="chips">{adds(T, p).map(k => <button key={k} data-add={k} data-p={p} onClick={() => add(k, p)}>{ADD[k]}</button>)}</div>}</div>
    {nivå(own.length > 1 ? 'Egne familier' : 'Egen familie', own)}{nivå('Barnas familier', next)}</>;
}

function Alle(props: Props) {
  const { T, ix } = props;
  const [levels, lone] = useMemo(() => {
    const { pos } = full(T), g: Record<number, Id[]> = {}, x = (u: Id) => pos[T.unions[u].partners[0]].x; for (const u in T.unions) (g[Math.min(...T.unions[u].partners.map(p => pos[p].g))] ??= []).push(u);
    return [Object.keys(g).map(Number).sort((a, b) => a - b).map((k): [number, Id[]] => [k, g[k].sort((a, b) => x(a) - x(b))]), Object.keys(T.people).filter(p => !ix.par[p] && !ix.un[p].length)];
  }, [T, ix]);
  return <><div className="fh"><h2>Alle familier</h2></div>{levels.map(([k, l]) => <Fragment key={k}><h3 className="gen">{`${k + 1}. ledd`}</h3><Rutenett {...props} l={l} /></Fragment>)}
    {lone.length > 0 && <><h3 className="gen">Uten familie ennå</h3><div className="chips">{lone.map(p => <button key={p} data-go={p} onClick={() => go(p)}>{`${nm(T, p)} ${span(T, p)}`}</button>)}</div></>}</>;
}

function Innhold({ T }: { T: Tree }) {
  const edit = useStore(store, s => s.edit), at = useStore(store, s => s.focus), focus = at && T.people[at] ? at : null, ix = useMemo(() => index(T), [T]), props = { T, ix, edit, focus };
  if (!Object.keys(T.people).length) return <><div className="fh"><h2>Ingen familier ennå</h2></div><p>Velg «Tre» under «Visning», og legg inn den første personen.</p></>;
  return focus ? <Rundt {...props} p={focus} /> : <Alle {...props} />;
}
export function Familier() {
  const open = useStore(store, s => s.view === 'fam'), T = useStore(store, s => s.T);
  return <section id="fam" className="fam" hidden={!open} aria-label="Familietabeller" onClick={e => { e.stopPropagation(); lager.menu = null; }}>{open && T && <Innhold T={T} />}</section>;
}
