// Bryteren «Vis alle / Vis utsnitt» nederst i treet, «Vis sidegrener» ved siden av, og menyen med antall ledd over og under.
import { useLayoutEffect, useRef, type MouseEvent } from 'react';
import { useStore } from 'zustand';
import { lager, store } from '../tilstand/lager.ts';
import { toast } from '../tilstand/melding.ts';
import { scopeMax, setScope, showAll } from '../tegning/utsnitt.ts';
import { toggle, useMenu } from './Meny.tsx';
import { nm } from './tekst.ts';

function Ledd({ k, max, navn }: { k: 'up' | 'down'; max: number; navn: string }) {
  const n = useStore(store, s => s.scope?.[k]);
  return <><p id={`sl${k}`}>{navn}</p><div className="nums" role="group" aria-labelledby={`sl${k}`}>
    {Array.from({ length: Math.min(max, 4) + 1 }, (_, i) => <button key={i} data-sc={k} data-n={i} aria-pressed={n === i} onClick={() => setScope({ ...lager.scope, [k]: i })}>{i}</button>)}
  </div></>;
}

export function Utsnitt() {
  const scope = useStore(store, s => s.scope), T = useStore(store, s => s.T), open = useMenu('scope') && !!scope, menu = useRef<HTMLDivElement>(null), btn = useRef<HTMLButtonElement>(null);
  const who = !scope || !T ? '' : scope.p ? nm(T, scope.p) : `${scope.gen! + 1}. ledd`, [over, under] = open ? scopeMax() : [0, 0];
  // Menyen står over knappen, men aldri utenfor linjen.
  useLayoutEffect(() => {
    const m = menu.current, bar = m?.closest('#bar'); if (!open || !m || !bar || !btn.current) return;
    m.style.left = Math.max(0, Math.min(btn.current.getBoundingClientRect().left - bar.getBoundingClientRect().left, bar.clientWidth - m.offsetWidth)) + 'px';
  }, [open]);
  // Et nytt utsnitt begynner med ett ledd over og ett under. Menyen åpnes først med et nytt klikk.
  const click = (e: MouseEvent) => {
    if (scope) return toggle('scope')(e);
    if (!lager.sel) { e.stopPropagation(); lager.menu = null; return toast('Klikk først på en person i treet, eller på et ledd i kanten av treet.'); }
    setScope({ p: lager.sel });
  };
  return <>
    <div className="grp" id="scw" role="group" aria-label="Hva som vises">
      <button id="sx" aria-pressed={!scope} title="Hele treet, med alle grener åpne" onClick={() => showAll()}>Vis alle</button>
      <button id="scb" ref={btn} aria-pressed={!!scope} aria-haspopup="true" onClick={click} title={scope ? 'Velg hvor mange ledd som vises. Ctrl+klikk på en person flytter utsnittet dit.' : 'Vis bare noen ledd over og under den valgte personen'}>
        {scope ? <>Utsnitt<b>{who}</b><span>{`${scope.up} over · ${scope.down} under`}</span>▾</> : 'Vis utsnitt'}
      </button>
    </div>
    {scope?.p && <div className="grp"><button id="sside" role="switch" aria-checked={scope.side} onClick={() => setScope({ ...scope, side: !scope.side })} title="Søsken, onkler og tanter med familiene sine, i de samme leddene. Uten dem vises bare rett linje."><span className="sw" />Vis sidegrener</button></div>}
    {/* Menyen blir stående mens man velger, så treet kan følges underveis. */}
    <div className="menu" id="scMenu" ref={menu} hidden={!open} onClick={e => e.stopPropagation()}>
      {open && <><h3>{`Utsnitt rundt ${who}`}</h3><Ledd k="up" max={over} navn="Ledd over" /><Ledd k="down" max={under} navn="Ledd under" /></>}
    </div>
  </>;
}
