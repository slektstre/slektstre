import { useState } from 'react';
import { useStore } from 'zustand';
import { lager, panelOpen, store } from '../tilstand/lager.ts';
import { pref } from '../tilstand/pref.ts';
import { Personpanel } from './Personpanel.tsx';
import { Koblinger, Slektskap } from './Slektskap.tsx';

export function Sidepanel() {
  const open = useStore(store, panelOpen), T = useStore(store, s => s.T), sel = useStore(store, s => s.sel), duo = useStore(store, s => s.duo), edit = useStore(store, s => s.edit);
  const [more, setMore] = useState<boolean | null>(null); // Om «Mer om personen» er åpnet eller lukket. Det gjelder også for neste person.
  const [kin, setKin] = useState(() => pref.get('kin', '0') === '1'); // Om «Slektskap» er åpent. Det huskes.
  // Klikkene stoppes her, fordi tegningen lytter på de samme data-merkene i resten av siden.
  return <aside id="insp" hidden={!open} aria-label={duo ? ('ends' in duo ? 'Koblinger' : 'Slektskap') : 'Valgt person'} onClick={e => { e.stopPropagation(); lager.menu = null; }}>
    {!open || !T ? null : duo ? ('ends' in duo ? <Koblinger T={T} duo={duo} /> : <Slektskap T={T} duo={duo} />) : sel && T.people[sel] && <Personpanel key={sel} T={T} p={sel} edit={edit} more={more} setMore={setMore} kin={kin} setKin={on => { setKin(on); pref.set('kin', on ? '1' : '0'); }} />}
  </aside>;
}
