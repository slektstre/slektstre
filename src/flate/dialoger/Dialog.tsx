// Dialogboksen. Hvilken dialog som er åpen, ligger i lageret (tilstand/dialog.ts).
import { useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { useStore } from 'zustand';
import { closeDialog, type Dialog as Innhold } from '../../tilstand/dialog.ts';
import { lager, store } from '../../tilstand/lager.ts';
import { Flett, Lestinn } from './Flett.tsx';
import { Hent, SendTilbake } from './Hent.tsx';
import { LeggTil } from './LeggTil.tsx';
import { Hendelse, Notatdialog } from './Opplysning.tsx';
import { Skjema, val } from './Skjema.tsx';

function Vis({ d }: { d: Innhold }) {
  switch (d.k) {
    case 'leggtil': return <LeggTil {...d} />;
    case 'hendelse': return <Hendelse d={d.d} i={d.i} />;
    case 'notat': return <Notatdialog {...d} />;
    case 'bekreft': return <Skjema title={d.title} yes={d.yes} ok={() => { closeDialog(); d.ok(); }}><p style={{ margin: 0 }}>{d.text}</p></Skjema>;
    case 'navn': return <Skjema title={d.title} yes="Lagre" ok={f => { const v = val(f, 'qt'); if (v) { closeDialog(); d.ok(v); } }}><label>Navn på treet<input id="qt" required maxLength={80} defaultValue={d.value} autoComplete="off" /></label></Skjema>;
    case 'pdf': return <Skjema title="PDF for utskrift" yes="Lag PDF" ok={f => { const z = val(f, 'qz'); closeDialog(); d.ok(z); }}><p style={{ margin: 0 }}>Treet skrives ut slik det vises nå, tilpasset én side. Lukk grener først for større skrift.</p><label>Papirstørrelse<select id="qz" defaultValue="A3">{d.sizes.map(s => <option key={s}>{s}</option>)}</select></label></Skjema>;
    case 'rapport': return <Lestinn report={d.report} T={d.T} />;
    case 'flett': return <Flett m={d.m} />;
    case 'hent': return <Hent m={d.m} />;
    case 'sendtilbake': return <SendTilbake />;
  }
}

const box = () => document.getElementById('dlg') as HTMLDialogElement;
export function Dialog() {
  const d = useStore(store, s => s.dialog);
  useEffect(() => {
    // Escape og knapper lukker selve boksen, og lageret følger etter. Har en ny dialog rukket å åpne seg, skal den stå.
    const b = box(), closed = () => { if (!b.open) lager.dialog = null; }, click = (e: MouseEvent) => { if (e.target === b || (e.target as Element).closest('[data-x=cancel]')) b.close(); };
    b.addEventListener('close', closed); b.addEventListener('click', click); return () => { b.removeEventListener('close', closed); b.removeEventListener('click', click); };
  }, []);
  useLayoutEffect(() => {
    const b = box(); if (!d) return b.close(); b.classList.toggle('wide', d.k === 'flett' || d.k === 'hent'); b.classList.toggle('bred', d.k === 'notat' || d.k === 'hendelse'); if (!b.open) b.showModal();
    b.querySelector<HTMLElement>('input:not([type=radio]):not([type=checkbox]),textarea,button')?.focus(); if (d.k === 'flett' || d.k === 'hent') b.scrollTop = 0;
  }, [d]);
  return createPortal(d && <Vis key={d.n} d={d} />, box());
}
