// Kildene i en dialog: en liste å lese, der én og én kilde åpnes for endring.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Source } from '../../kjerne/typer.ts';
import { Nett } from '../Kartlenker.tsx';

interface Rad { k: number; s: Source; open: boolean }
const full = (s: Source): boolean => !!(s.title?.trim() || s.page?.trim() || s.text?.trim());

/** Feltet for kilder. `src` er kildene slik de står nå, også det som er skrevet i en åpen rad. */
export function useKilder(start: Source[] = []): { src: Source[]; felt: ReactNode } {
  const [l, setL] = useState((): Rad[] => start.map((s, k) => ({ k, s, open: false }))), next = useRef(start.length), box = useRef<HTMLFieldSetElement>(null), focus = useRef('');
  // Knappen man trykket på, forsvinner når raden åpnes eller lukkes, så markøren må settes på nytt.
  useEffect(() => { if (focus.current) { box.current?.querySelector<HTMLElement>(focus.current)?.focus(); focus.current = ''; } }, [l]);
  const set = (k: number, r: Partial<Rad>) => setL(l => l.map(x => x.k === k ? { ...x, ...r } : x)), put = (r: Rad, s: Partial<Source>) => set(r.k, { s: { ...r.s, ...s } });
  const drop = (k: number) => { focus.current = '[data-do=src]'; setL(l => l.filter(x => x.k !== k)); };
  const src = l.map(r => r.s).filter(full);
  return { src, felt: <fieldset id="eS" ref={box} data-changed={JSON.stringify(src) !== JSON.stringify(start.filter(full)) || undefined}><legend>Kilder</legend>
    {l.length > 0 && <ul className="facts">{l.map(r => <li key={r.k} data-k={r.k}>{r.open ? <div className="src">
      <label>Kilde<input data-s="title" value={r.s.title ?? ''} autoComplete="off" onChange={e => put(r, { title: e.target.value })} /></label>
      <label>Side<input data-s="page" value={r.s.page ?? ''} autoComplete="off" onChange={e => put(r, { page: e.target.value })} /></label>
      <label className="hel">Utdrag<textarea data-s="text" rows={2} value={r.s.text ?? ''} onChange={e => put(r, { text: e.target.value })} /></label>
      <div className="end hel"><button type="button" data-do="srcdel" onClick={() => drop(r.k)}>Fjern kilden</button><button type="button" data-do="srcok" onClick={() => { if (!full(r.s)) return drop(r.k); focus.current = `[data-k="${r.k}"] button`; set(r.k, { open: false }); }}>Ferdig</button></div>
    </div> : <><div><Nett s={[r.s.title, r.s.page].filter(Boolean).join(', ')} />{r.s.text && <small className="note"><Nett s={r.s.text} /></small>}</div>
      <button type="button" data-do="srcedit" aria-label={`Endre kilden ${r.s.title || r.s.page || r.s.text}`} onClick={() => { focus.current = `[data-k="${r.k}"] input`; set(r.k, { open: true }); }}>Endre</button></>}</li>)}</ul>}
    <button type="button" data-do="src" onClick={() => { const k = next.current++; focus.current = `[data-k="${k}"] input`; setL(l => [...l, { k, s: { title: '' }, open: true }]); }}>+ Legg til kilde</button></fieldset> };
}
