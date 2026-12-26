// Fletting av GEDCOM: hva som legges til, og valgene brukeren må ta. Og rapporten etter innlesing.
import { useRef, useState, type ReactNode } from 'react';
import { WHAT } from '../../kjerne/fletting.ts';
import { index } from '../../kjerne/modell.ts';
import type { Change, Id, Report, Tree } from '../../kjerne/typer.ts';
import { closeDialog } from '../../tilstand/dialog.ts';
import { merge, type Merge } from '../../tilstand/flett.ts';
import { toast } from '../../tilstand/melding.ts';
import { lostText, packTree } from '../../tilstand/bilder.ts';
import { fname, give } from '../../tegning/eksport.ts';
import { nm, pair, span } from '../tekst.ts';
import { Skjema } from './Skjema.tsx';

const tally = (l: string[]): [string, number][] => { const m = new Map<string, number>(); for (const k of l) m.set(k, (m.get(k) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); };
const Antall = ({ l }: { l: string[] }) => tally(l).map(([k, n]) => <li key={k}>{`${n} × ${k}`}</li>);
function Del({ t, n, open = false, info, children }: { t: string; n: number; open?: boolean; info?: string; children: ReactNode }) {
  return n > 0 && <details open={open}><summary>{`${t} (${n})`}</summary>{info && <small>{info}</small>}<ul className="tal">{children}</ul></details>;
}

/** Hva som ble tolket annerledes enn feltet sier. T er treet fra filen. */
export function Rapport({ report: R, T }: { report: Report; T: Tree }) {
  const who = (id: string) => Object.values(T.people).findLast(P => P.ged === id)?.name || id;
  return <><Del t="Tolket på en annen måte enn feltet sier" n={R.turned.length}><Antall l={R.turned.map(t => t.rule)} /></Del>
    <Del t="Merk" n={R.warn.length}>{R.warn.map((w, i) => <li key={i}>{[who(w.who), w.text].filter(Boolean).join(': ')}</li>)}</Del>
    {R.rest.length > 0 && <p className="note">{`${R.rest.length} linjer programmet ikke kjenner, følger med uendret.`}</p>}</>;
}
export const Lestinn = ({ report, T }: { report: Report; T: Tree }) => <Skjema title="Filen er lest inn" yes="Greit" no={null} ok={closeDialog}><p className="note">Alt i filen er tatt med, men noe er tolket. Se gjerne over.</p><Rapport report={report} T={T} /></Skjema>;

const stamp = () => { const d = new Date(), z = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`; };
const backup = async (T: Tree) => { const { file, missing } = await packTree(T); const ok = await give(fname(`sikkerhetskopi-${stamp()}.json`), file); if (missing) toast(lostText(missing)); return ok; };

export function Flett({ m }: { m: Merge }) {
  const { G, T, plan, match, report } = m, [err, setErr] = useState(''), busy = useRef(false), [ix] = useState(() => index(T)), adds = plan.add.filter(a => !a.quiet), what = (k: string) => WHAT[k] || k;
  const g = (p: Id) => `${G.people[p].name || 'Uten navn'}${G.people[p].born ? `, f. ${G.people[p].born}` : ''}`, own = (d: Change) => d.kind === 'p' ? nm(T, d.id!) : d.kind === 'u' ? pair(T, d.id!) : T.name;
  const ok = async (f: HTMLFormElement) => {
    if (busy.current) return; busy.current = true;
    const all = (q: string) => [...f.querySelectorAll<HTMLSelectElement>(q)], unsure = all('[data-uns]').filter(e => e.value);
    const bad = await merge(m, {
      diff: new Set(all('[data-diff]').filter(e => e.value).map(e => +e.dataset.diff!)),
      people: new Set([...all('[data-new]:checked').map(e => e.dataset.new!), ...unsure.filter(e => e.value === '+').map(e => e.dataset.uns!)]),
      same: Object.fromEntries(unsure.filter(e => e.value !== '+').map(e => [e.dataset.uns!, e.value])),
    }, backup);
    busy.current = false; if (bad) return setErr(bad); closeDialog(); toast('Opplysningene er flettet inn. Sikkerhetskopien er lastet ned.', true);
  };
  return <Skjema title={`Flett inn i «${T.name}»`} yes="Lagre sikkerhetskopi og flett" err={err} ok={ok}>
    <p className="note">{`${Object.keys(match.map).length} av ${Object.keys(G.people).length} personer i filen ble funnet i treet. Det som står i treet, beholdes. Bare det som mangler, fylles inn.`}</p>
    <Del t="Legges til" n={adds.length} open><Antall l={adds.map(a => what(a.what))} /></Del>
    <Del t="Forskjeller" n={plan.diff.length} open>{plan.diff.map((d, i) => <li key={i}><label>{`${own(d)}, ${what(d.what)}`}<select data-diff={i}><option value="">{`Behold treet: ${d.tree}`}</option><option value="1">{`Bruk filen: ${d.file}`}</option></select></label></li>)}</Del>
    <Del t="Usikker på hvem dette er" n={plan.unsure.length} open>{plan.unsure.map(u => <li key={u.g}><label>{g(u.g)}<select data-uns={u.g}><option value="">Hopp over</option>{u.c.map(t => <option key={t} value={t}>{`Er ${nm(T, t)} ${span(T, t)}${ix.par[t] ? `, barn av ${pair(T, ix.par[t])}` : ''}`}</option>)}<option value="+">Legg til som ny person</option></select></label></li>)}</Del>
    <Del t="Bare i filen" n={plan.onlyFile.length} open info="Kryss av dem som skal legges til.">{plan.onlyFile.map(p => <li key={p}><label className="ck"><input type="checkbox" data-new={p} />{g(p)}</label></li>)}</Del>
    <Del t="Ulike familiekoblinger, endres ikke" n={plan.info.length}>{plan.info.map((i, k) => <li key={k}>{i.what === 'pair' ? `Par bare i filen: ${i.ids.map(p => nm(T, p)).join(' og ')}` : `Foreldre til ${nm(T, i.id)}`}</li>)}</Del>
    <Rapport report={report} T={G} />
  </Skjema>;
}
