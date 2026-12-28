import { change, claimTree, flush, follow, redo, refresh, start, undo, unsaved } from '../tilstand/endringer.ts';
import { moveOld } from '../tilstand/bilder.ts';
import { mk, readPerson } from '../tilstand/handlinger.ts';
import { lager } from '../tilstand/lager.ts';
import { hideToast, toast } from '../tilstand/melding.ts';
import './peker.ts';
import { exporter } from './eksport.ts';
import { $, T, tre } from './felles.ts';
import { camApply, fitCam, glide, settle, zoom } from './kamera.ts';
import { isHeld } from '../flate/vent.ts';
import { isFull, refit, setFull, timeClose, timeOpen } from './tidslinje.ts';
import { draw } from './tre.ts';
import { goTo, inspect, select, showTies } from './valg.ts';
import { closePlaces, showPlaces } from '../kart/stedskart.ts';
import type { Id } from '../kjerne/typer.ts';
import type { NewPerson } from '../tilstand/handlinger.ts';

export const adv: Record<string, () => void> = {}; // Handlingene i menyen «Visning».
adv.koblinger = () => { if (lager.duo && 'ties' in lager.duo) return select(null); work(); showTies(); };
// ---------- Dialoger ----------
// Dialogene er i src/flate/dialoger/.

// ---------- Menyer ----------
export const closeMenus = (): void => { lager.menu = null; };
document.addEventListener('click', e => { if ((e.target as Element).id !== 'find') closeMenus(); });
export const found = (p: Id | undefined): void => { if (!p) return; closeMenus(); lager.query = ''; if (lager.atlasOn) return showPlaces(p); timeClose(); if (lager.view === 'fam') { lager.focus = p; $('fam').scrollTop = 0; } else goTo(p); };
// ---------- Tre eller familier ----------
// Familietabellene er i src/flate/Familier.tsx.
function setView(v: 'tree' | 'fam'): void { lager.view = v; $('stage').hidden = v !== 'tree'; if (v === 'fam') { timeClose(true); $('empty').hidden = true; } else { tre.cur = {}; draw({ fit: true }); } inspect(); }
$('fOpen').onclick = () => exporter('open');
// ---------- Knapper og oppstart ----------
const val = (id: string): string => $<HTMLInputElement>(id).value;
$('first').addEventListener('submit', e => {
  e.preventDefault(); let er = '', made: NewPerson; try { made = readPerson({ name: val('fName'), born: val('fBorn'), died: val('fDied') }); } catch (x) { er = String(x); }
  $('fErr').textContent = er; $('fErr').hidden = !er; if (er || !lager.ready) return; setEdit(true); claimTree(); let p: Id;
  change(() => p = mk(made), { fit: true }); (e.target as HTMLFormElement).reset(); select(p!);
});
$('zi').onclick = () => { settle(); glide(zoom(1.3), 160); }; $('zo').onclick = () => { settle(); glide(zoom(1 / 1.3), 160); }; $('fit').onclick = () => { settle(); glide(fitCam(tre.cur)); };
// ---------- Modus: Bla eller Rediger ----------
const modeApply = () => document.body.classList.toggle('browse', !lager.edit);
export function setEdit(on: boolean): void { if (on === lager.edit) return; lager.edit = on; hideToast(); modeApply(); if (T()) { inspect(); camApply(); } }
export const can = (): boolean => lager.edit || (toast('Du blar nå. Bytt til «Rediger» øverst for å endre noe.'), false);
modeApply();
// ---------- Visning: arbeidsvisningene og det som hører til dem ----------
// Tilbake til en arbeidsvisning: kartet og tidslinjen lukkes.
export function work(v: 'tree' | 'fam' = 'tree'): void { if (!T()) return; closePlaces(); if (lager.view !== v) setView(v); else timeClose(); }
export const shape = (): 'familier' | 'tre' | 'ringer' | 'vifte' => lager.view === 'fam' ? 'familier' : !lager.fan ? 'tre' : lager.ring ? 'ringer' : 'vifte';
function setShape(k: string): void { const f = k !== 'tre', r = f ? k === 'ringer' : lager.ring, same = lager.fan === f && lager.ring === r, was = lager.view; lager.fan = f; lager.ring = r; work(); if (!same && was === 'tree') draw({ fit: true }); }
for (const k of ['tre', 'vifte', 'ringer']) adv[k] = () => setShape(k);
adv.familier = () => { if (lager.sel) lager.focus = lager.sel; work('fam'); };
adv.snu = () => { lager.flip = !lager.flip; draw({ fit: true }); };
for (const k of ['loddrett', 'vannrett']) adv[k] = () => { const on = k === 'vannrett'; if (on === lager.sideways) return; lager.sideways = on; draw({ fit: true }); };
adv.striper = () => { lager.bands = !lager.bands; draw(); };
adv.blyant = () => { lager.hand = !lager.hand; draw(); };
// Et valg i menyen (src/flate/VisningMeny.tsx). Bryterne lar menyen og kartet stå.
export const runMenu = (k: string): void => { if (!['snu', 'striper', 'blyant', 'loddrett', 'vannrett'].includes(k)) { closeMenus(); closePlaces(); } adv[k]?.(); };
adv.tid = () => { if (!$('time').hidden) return timeClose(); work(); timeOpen(); };
addEventListener('keydown', e => { const typing = /INPUT|SELECT|TEXTAREA/.test((e.target as Element).tagName ?? ''); if ((e.ctrlKey || e.metaKey) && !typing && lager.edit && /^[zy]$/i.test(e.key)) { e.preventDefault(); e.key.toLowerCase() === 'y' || e.shiftKey ? redo() : undo(); } if (e.key === 'Escape' && !document.querySelector('dialog[open]')) { closeMenus(); if (lager.atlasOn) { closePlaces(); e.preventDefault(); } else if (isFull()) setFull(false); else if (!$('time').hidden) timeClose(); else if (lager.sel || lager.duo) select(null); } });
addEventListener('resize', () => { if (T() && lager.view === 'tree' && tre.L) { camApply(); if (isFull()) refit(); } });
document.fonts?.ready.then(() => { if (T() && tre.L && lager.view === 'tree' && $('time').hidden) draw(); });
// Kalles fra main.ts når alle filene er lastet, så krokene deres er på plass før treet tegnes.
export async function boot(): Promise<void> { await start(); $('load').hidden = true; if (lager.view === 'fam') setView('fam'); moveOld(); void watch(); }
// Er noe ikke lagret, spør nettleseren før fanen lukkes. Det gjelder også et felt man holder på å skrive i, og en åpen dialog der noe er fylt ut.
type Input = HTMLInputElement & HTMLTextAreaElement;
const halfDone = (): boolean => !!document.querySelector('[data-changed]') || [...document.querySelectorAll<Input>('#dlg[open] :is(input:not([type=file]),textarea),#first input')].some(e => e.offsetParent && (e.type === 'checkbox' || e.type === 'radio' ? e.checked !== e.defaultChecked : e.value !== e.defaultValue));
addEventListener('beforeunload', e => { const half = halfDone(), a = document.activeElement; if (a instanceof HTMLInputElement && a.dataset.f) a.blur(); flush(); if (unsaved() || half) e.preventDefault(); });
addEventListener('focus', () => { void refresh(); });
// Det en AI eller et annet vindu endrer, vises av seg selv. Ikke midt i noe: et drag, et halvskrevet felt eller tidslinjen.
const EVERY = 1500;
async function watch(): Promise<void> { if (!document.hidden && !isHeld() && !halfDone() && !lager.timeOn) await follow().catch(e => console.error(e)); setTimeout(watch, EVERY); }
