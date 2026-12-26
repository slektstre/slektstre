// Menyen «Visning»: formen på treet, det som kan vises i det, og bryterne.
import { useStore } from 'zustand';
import { store } from '../tilstand/lager.ts';
import { runMenu } from '../tegning/visning.ts';
import { Ikon } from './Ikon.tsx';
import { Meny } from './Meny.tsx';

function Valg({ k, t, s, on = false }: { k: string; t: string; s: string; on?: boolean }) {
  return <button data-adv={k} aria-pressed={on} onClick={() => runMenu(k)}>{t}<small>{s}</small></button>;
}
/** Bryterne lar menyen stå åpen. */
function Bryter({ k, t, on, off = false }: { k: string; t: string; on: boolean; off?: boolean }) {
  return <button data-adv={k} role="menuitemcheckbox" aria-checked={on} disabled={off} onClick={e => { e.stopPropagation(); runMenu(k); }}><span className="sw" />{t}</button>;
}

function Innhold() {
  const s = useStore(store), calm = !s.timeOn && !s.atlasOn;
  const shape = s.view === 'fam' ? 'familier' : !s.fan ? 'tre' : s.ring ? 'ringer' : 'vifte';
  const form = (k: string, t: string) => <button data-adv={k} aria-pressed={calm && shape === k} onClick={() => runMenu(k)}><Ikon navn={k} />{t}</button>;
  // Viften har sin egen form, så retningen gjelder bare treet.
  const retning = (k: string, t: string, on: boolean) => <button className="dir" data-adv={k} role="menuitemradio" aria-checked={on} disabled={s.fan} onClick={e => { e.stopPropagation(); runMenu(k); }}><Ikon navn="tre" />{t}</button>;
  return <>
    <div className="vg four">{form('tre', 'Tre')}{form('vifte', 'Vifte')}{form('ringer', 'Årringer')}{form('familier', 'Familier')}</div>
    <p>Vis i treet</p>
    <div className="vg">
      <Valg k="koblinger" t="Koblinger" s="Par som var i slekt fra før" on={calm && s.view === 'tree' && !!s.duo && 'ties' in s.duo} />
      <Valg k="tid" t="Tidslinje" s="Slekten vokser frem år for år" on={s.timeOn} />
    </div>
    <p>Tilpass treet</p>
    <div className="vg" role="group" aria-label="Retning">{retning('loddrett', 'Loddrett', !s.sideways || s.fan)}{retning('vannrett', 'Vannrett', s.sideways && !s.fan)}</div>
    <div className="vg">
      <Bryter k="snu" t={s.sideways && !s.fan ? 'Eldste til høyre' : 'Eldste nederst'} on={s.flip || s.fan} off={s.fan} />
      <Bryter k="striper" t="Striper" on={s.bands} off={s.fan && s.ring} />
      <Bryter k="blyant" t="Håndtegnet strek" on={s.hand} />
    </div>
  </>;
}
export const VisningMeny = () => <Meny id="viewMenu" navn="view"><Innhold /></Meny>;
