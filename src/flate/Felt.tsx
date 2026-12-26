// Felt som lagres når man er ferdig med dem. I Bla står de som ren tekst (stilen i .browse), og tomme felt er en strek.
import { useRef, useState, type ReactNode } from 'react';
import { useStore } from 'zustand';
import { plan, type Where } from '../tilstand/felt.ts';
import { store } from '../tilstand/lager.ts';
import { toast } from '../tilstand/melding.ts';
import { whenReleased } from './vent.ts';

const data = (w: Where) => ({ 'data-f': w.f, 'data-t': w.t, 'data-u': w.u });
/** Lagrer verdien, og kaller done når feltet igjen kan vise det som er lagret. */
function save(w: Where, v: string | boolean, done = () => {}, years = false): void {
  let run; try { run = plan(w, v, years); } catch (x) { toast(String(x)); return done(); }
  if (run) whenReleased(() => { run(); done(); }); else done();
}

/** years: feltet viser bare årstallet, også når hele datoen er kjent. */
export function Felt({ id, w, verdi, title, years = false, 'aria-label': label }: { id: string; w: Where; verdi: string; title?: string; years?: boolean; 'aria-label'?: string }) {
  // Teksten som skrives, til den er lagret. null: feltet viser det som ligger i treet.
  const [text, setText] = useState<string | null>(null), busy = useRef(false), edit = useStore(store, s => s.edit);
  const commit = () => { if (text === null || busy.current) return; busy.current = true; save(w, text, () => { busy.current = false; setText(now => now === text ? null : now); }, years); };
  return <input id={id} {...data(w)} data-changed={text !== null && text !== verdi || undefined} title={title} aria-label={label} inputMode={years ? 'numeric' : undefined} autoComplete="off" readOnly={!edit} tabIndex={edit ? undefined : -1} placeholder={edit ? undefined : '–'}
    value={text ?? verdi} onChange={e => setText(e.target.value)} onBlur={commit} onKeyDown={e => { if (e.key === 'Enter') commit(); }} />;
}
/** Valget vises med en gang, også mens lagringen venter. */
function useValg<V extends string | boolean>(w: Where, verdi: V): [V, (v: V) => void] {
  const [now, setNow] = useState<V | null>(null); return [now ?? verdi, v => { setNow(v); save(w, v, () => setNow(null)); }];
}
export function Velg({ id, w, verdi, children }: { id: string; w: Where; verdi: string; children: ReactNode }) {
  const [v, set] = useValg(w, verdi); return <select id={id} {...data(w)} value={v} disabled={!useStore(store, s => s.edit)} onChange={e => set(e.target.value)}>{children}</select>;
}
export function Kryss({ id, w, verdi, children }: { id: string; w: Where; verdi: boolean; children: ReactNode }) {
  const [v, set] = useValg(w, verdi); return <label className="ck"><input type="checkbox" id={id} {...data(w)} checked={v} disabled={!useStore(store, s => s.edit)} onChange={e => set(e.target.checked)} />{children}</label>;
}
