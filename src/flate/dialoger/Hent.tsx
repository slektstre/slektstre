// Fletting av treet fra en annen: hva som kommer inn, og valgene der begge har endret det samme.
import { useMemo, useRef, useState } from 'react';
import { WHAT } from '../../kjerne/fletting.ts';
import { index } from '../../kjerne/modell.ts';
import { compare, mergeTogether } from '../../kjerne/samarbeid.ts';
import type { Answers, Clash, Id, Tree } from '../../kjerne/typer.ts';
import { accept, type Received } from '../../tilstand/deling.ts';
import { closeDialog, openDialog } from '../../tilstand/dialog.ts';
import { toast } from '../../tilstand/melding.ts';
import { exporter } from '../../tegning/eksport.ts';
import { nm, pair, span } from '../tekst.ts';
import { Skjema } from './Skjema.tsx';

interface Valg { v: string; navn: string; tekst: string; av?: boolean }
function Sporsmal({ id, tittel, for: før, valg, svar, velg }: { id: string; tittel: string; for?: string; valg: Valg[]; svar?: string; velg: (v: string) => void }) {
  return <fieldset className="valg" data-key={id}><legend>{tittel}</legend>{før && <small>{`Sist dere hadde det likt: ${før}`}</small>}
    {valg.map(x => <label key={x.v} className="ck"><input type="radio" name={id} value={x.v} checked={svar === x.v} disabled={x.av} onChange={() => velg(x.v)} /><span><b>{x.navn}</b>{x.tekst}</span></label>)}</fieldset>;
}
const hvem = (T: Tree, p: Id): string => { const u = index(T).par[p]; return [nm(T, p), span(T, p), u && `barn av ${pair(T, u)}`].filter(Boolean).join(', '); };
const Liste = ({ t, l, T }: { t: string; l: Id[]; T: Tree }) => l.length > 0 && <details><summary>{`${t} (${l.length})`}</summary><ul className="tal">{l.map(p => <li key={p}>{`${nm(T, p)} ${span(T, p)}`}</li>)}</ul></details>;

export function Hent({ m }: { m: Received }) {
  const { base, mine, theirs } = m, [pick, setPick] = useState<NonNullable<Answers['pick']>>({}), [same, setSame] = useState<NonNullable<Answers['same']>>({}), [err, setErr] = useState(''), busy = useRef(false);
  const r = useMemo(() => mergeTogether(base, mine, theirs, { pick, same }), [m, pick, same]), ny = useMemo(() => compare(mine, r.T), [r]);
  const like = useMemo(() => { const g = new Map<Id, Id[]>(); for (const t of mergeTogether(base, mine, theirs).twins) g.set(t.theirs, [...g.get(t.theirs) || [], t.mine]); return [...g]; }, [m]);
  const eier = (c: Clash): string => { if (c.kind === 't') return ''; const k = c.kind === 'p' ? 'people' : 'unions', T = [r.T, mine, theirs, base].find(T => T[k][c.id!]); return T ? c.kind === 'p' ? nm(T, c.id!) : pair(T, c.id!) : ''; };
  const hva = (c: Clash): string => c.what === 'gone' ? c.kind === 'p' ? 'slettet av den ene, endret av den andre' : 'løst av den ene, endret av den andre' : c.what === 'ring' ? 'Til sammen gjør endringene noen til sin egen forfader' : WHAT[c.what] || c.what;
  const igjen = r.twins.length + r.clashes.filter(c => !c.pick).length, tom = (s: string) => s || 'Ingenting';
  const ok = async () => {
    if (busy.current) return; if (!r.done) return setErr('Svar på alle spørsmålene først.'); busy.current = true;
    const x = await accept(m, { pick, same }).catch(() => ({ err: 'Flettingen gikk ikke. Ingenting er endret.' })); busy.current = false; if ('err' in x) return setErr(x.err);
    if (x.equal) closeDialog(); else openDialog({ k: 'sendtilbake' });
    toast(`${x.equal ? 'Flettet. Dere har nå det samme treet.' : 'Flettet.'} Sikkerhetskopien ligger i ${x.copy}.${x.lost ? ` ${x.lost} av bildene kunne ikke lagres.` : ''}`, true);
  };
  return <Skjema title={`Flett inn i «${mine.name}»`} yes="Flett" err={err} ok={ok}>
    <p className="note" data-changed={Object.keys(pick).length + Object.keys(same).length > 0 || undefined}>Det bare én av dere har endret, tas med av seg selv. Treet ditt sikkerhetskopieres før noe endres.</p>
    {ny.same ? <p className="note">Filen har ikke noe nytt til treet ditt.</p> : <div><Liste t="Nye personer" l={ny.added} T={r.T} /><Liste t="Endrede personer" l={ny.changed} T={r.T} /><Liste t="Fjernes" l={ny.removed} T={mine} />{!ny.added.length && !ny.changed.length && !ny.removed.length && <p className="note">Endringer i par, foreldre eller steder.</p>}</div>}
    {like.map(([q, l]) => <Sporsmal key={q} id={`same|${q}`} tittel={`Er ${hvem(theirs, q)}, den samme som en du har lagt inn?`} svar={q in same ? same[q] ?? '-' : undefined} velg={v => setSame({ ...same, [q]: v === '-' ? null : v })}
      valg={[...l.map(p => ({ v: p, navn: 'Ja: ', tekst: hvem(mine, p), av: Object.entries(same).some(([k, v]) => k !== q && v === p) })), { v: '-', navn: 'Nei', tekst: ', det er to forskjellige' }]} />)}
    {r.clashes.map(c => <Sporsmal key={c.key} id={c.key} tittel={[eier(c), hva(c)].filter(Boolean).join(', ')} for={c.base} svar={c.pick} velg={v => setPick({ ...pick, [c.key]: v as 'mine' })}
      valg={[{ v: 'mine', navn: 'Du: ', tekst: tom(c.mine) }, { v: 'theirs', navn: 'Den andre: ', tekst: tom(c.theirs) }, ...(c.both ? [{ v: 'both', navn: 'Begge: ', tekst: c.both }] : [])]} />)}
    <p className="note" role="status" id="igjen">{igjen ? `${igjen} spørsmål gjenstår.` : 'Klar til å flettes.'}</p>
  </Skjema>;
}
export const SendTilbake = () => <Skjema title="Send treet tilbake" yes="Last ned filen" no="Senere" ok={() => { closeDialog(); void exporter('send'); }}>
  <p style={{ margin: 0 }}>Den andre mangler det du har endret. Last ned den flettede filen og send den tilbake, så har dere det samme treet igjen.</p><p className="note">Velger du «Senere», finner du den under «Fil», «Send til en annen».</p></Skjema>;
