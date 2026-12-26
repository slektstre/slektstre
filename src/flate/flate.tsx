// Den delen av grensesnittet som er skrevet i React. Den tegnes inn i elementene i index.html.
import { StrictMode } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { useStore } from 'zustand';
import { undo } from '../tilstand/endringer.ts';
import { store } from '../tilstand/lager.ts';
import { hideToast } from '../tilstand/melding.ts';
import { Dialog } from './dialoger/Dialog.tsx';
import { Familier } from './Familier.tsx';
import { Sidepanel } from './Sidepanel.tsx';
import { Topplinje } from './Topplinje.tsx';
import { Utsnitt } from './Utsnitt.tsx';

function Melding() {
  const m = useStore(store, s => s.message);
  return <div id="toast" role="status" hidden={!m}>{m?.text}{m?.undo && <button onClick={() => { hideToast(); undo(); }}>Angre</button>}</div>;
}
export function mount(): void {
  const at = (q: string) => document.querySelector(q)!;
  createRoot(at('body > header')).render(<StrictMode><Topplinje />{createPortal(<Utsnitt />, at('#utsnitt'))}{createPortal(<Familier />, at('#familier'))}{createPortal(<Sidepanel />, at('#side'))}{createPortal(<Melding />, document.body)}<Dialog /></StrictMode>);
}
