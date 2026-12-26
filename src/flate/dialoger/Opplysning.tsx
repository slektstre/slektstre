// Endre en hendelse, eller notatet og kildene til en person eller et par.
import { useRef, useState } from 'react';
import { fmtDate } from '../../kjerne/datoer.ts';
import { eventOf } from '../../kjerne/hendelser.ts';
import type { Ev, EventType } from '../../kjerne/typer.ts';
import { closeDialog } from '../../tilstand/dialog.ts';
import { dateIn } from '../../tilstand/felt.ts';
import { lager } from '../../tilstand/lager.ts';
import { ownerOf, removeEvent, saveEvent, saveNote, type Owner, type Picked } from '../../tilstand/opplysninger.ts';
import { noteSpot, pickSpot } from '../stedvalg.ts';
import { Bilder, useBilder } from '../Bilder.tsx';
import { Adresser, Nett, Tekst } from '../Kartlenker.tsx';
import { EVN } from '../tekst.ts';
import { useKilder } from './Kildefelt.tsx';
import { Skjema, val } from './Skjema.tsx';

/** Navnet på feltet for beskrivelsen, for dem som har en. */
const EVV: Partial<Record<EventType, string>> = { occu: 'Yrke', farm: 'Gård', event: 'Hva skjedde?' };
const ADDP: EventType[] = ['occu', 'resi', 'buri', 'farm', 'event', 'single'], ADDU: EventType[] = ['event', 'anul'];

const WAIT = 'Vent litt, bildene legges til.';

export function Hendelse({ d, i }: { d: Owner; i: number | null }) {
  const isNew = i === null;
  const [e] = useState((): Ev => { const o = ownerOf(d); return isNew || !o ? { t: d.u ? 'event' : 'occu' } : o.ev![i]; });
  const pics = useBilder(e.img), kilder = useKilder(e.src);
  const [t, setT] = useState(e.t), [err, setErr] = useState(''), pend = useRef<Picked[]>([]), place = useRef<HTMLInputElement>(null), note = useRef<HTMLTextAreaElement>(null), hide = !EVV[t] && !e.v;
  const ok = (f: HTMLFormElement) => {
    if (pics.busy) return setErr(WAIT);
    try { saveEvent(d, i, { t, v: hide ? undefined : val(f, 'eV'), date: dateIn(val(f, 'eD')), place: val(f, 'eP'), note: val(f, 'eN'), src: kilder.src, img: pics.img }, pend.current); } catch (x) { if (typeof x !== 'string') throw x; return setErr(x); }
    closeDialog();
  };
  const map = async () => { const r = await pickSpot(d, place.current!.value, pend.current, undefined, e.at); if (r) { pend.current.push(r); if (place.current) place.current.value = r.text; } };
  return <Skjema title={isNew ? d.u ? 'Ny opplysning' : 'Ny hendelse' : EVN[e.t]} yes="Lagre" err={err} ok={ok} before={!isNew && <button type="button" data-do="evdel" onClick={() => { closeDialog(); removeEvent(d, i); }}>Fjern</button>}>
    {isNew && <label>Type<select id="eT" value={t} onChange={e => setT(e.target.value as EventType)}>{(d.u ? ADDU : ADDP).map(k => <option key={k} value={k}>{EVN[k]}</option>)}</select></label>}
    <label id="eVl" hidden={hide}><span>{EVV[t] || 'Beskrivelse'}</span><input id="eV" defaultValue={e.v} autoComplete="off" /></label>
    <div className="r2"><label>Dato<input id="eD" defaultValue={fmtDate(e.date)} autoComplete="off" /></label><label>Sted<input id="eP" ref={place} defaultValue={e.place} autoComplete="off" /></label></div>
    <button type="button" className="link" id="eM" onClick={map}>Velg stedet i kart</button>
    <label>Merknad<textarea id="eN" ref={note} rows={2} defaultValue={e.note} /></label><Adresser l={[e.note]} /><button type="button" className="link" id="eMN" onClick={() => noteSpot(note.current!, d, pend.current, e.at)}>Sett inn sted fra kart i merknaden</button>{pics.felt}{kilder.felt}
  </Skjema>;
}

/** Notatet, bildene og kildene til en person, et par eller hendelsen `t`. I Bla kan de bare leses. */
export function Notatdialog({ d, t, navn }: { d: Owner; t?: EventType; navn?: string }) {
  const [o] = useState(() => { const o = ownerOf(d); return o && t ? eventOf(o, t) : o; }), pend = useRef<Picked[]>([]), note = useRef<HTMLTextAreaElement>(null), pics = useBilder(o?.img), kilder = useKilder(o?.src), [err, setErr] = useState(''), title = navn ? `${navn}: notat og kilder` : 'Notat og kilder';
  if (!lager.edit) return <Skjema title={title} yes="Lukk" no={null} ok={closeDialog}>{o?.note && <p className="note"><Tekst T={lager.T!} s={o.note} at={o.at} /></p>}<Bilder l={o?.img} />
    {o?.src?.map((s, i) => <div key={i} className="lab">Kilde<div><Nett s={[s.title, s.page].filter(Boolean).join(', ')} /></div>{s.text && <p className="note"><Nett s={s.text} /></p>}</div>)}</Skjema>;
  return <Skjema title={title} yes="Lagre" err={err} ok={f => { if (pics.busy) return setErr(WAIT); const s = val(f, 'eN'); closeDialog(); saveNote(d, s, kilder.src, pend.current, t, pics.img); }}>
    <label>Notat<textarea id="eN" ref={note} rows={5} defaultValue={o?.note} /></label><Adresser l={[o?.note]} /><button type="button" className="link" id="eMN" onClick={() => noteSpot(note.current!, d, pend.current, o?.at)}>Sett inn sted fra kart</button>{pics.felt}{kilder.felt}
  </Skjema>;
}
