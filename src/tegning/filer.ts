import { readGedcom } from '../kjerne/gedcom.ts';
import { rekey } from '../kjerne/modell.ts';
import { openDialog } from '../tilstand/dialog.ts';
import { unpack } from '../tilstand/bilder.ts';
import { addTree, change } from '../tilstand/endringer.ts';
import { isSent, receive } from '../tilstand/deling.ts';
import { readMerge } from '../tilstand/flett.ts';
import { lager } from '../tilstand/lager.ts';
import { toast } from '../tilstand/melding.ts';
import { $, T } from './felles.ts';
import { can } from './visning.ts';
import type { Raw, Report } from '../kjerne/typer.ts';

export async function load(file: File): Promise<void> {
  if (!lager.ready) return toast('Vent til slektstreet er hentet.');
  try {
    const s = await readFile(file), fromFile = () => { const r = readGedcom(s, base); R = r.report; return rekey(r.T); }; let R = null as Report | null;
    const base = file.name.replace(/(\.(json|ged|txt))+$/i, ''), raw = /^\s*[{[]/.test(s) ? JSON.parse(s) : null; if (isSent(raw)) return fetchFrom(raw); const t = raw ? rekey(raw) : fromFile(); const n = Object.keys(t.people).length;
    if (!n) throw 0; const lost = await unpack(raw); if (T() && lager.tid && !Object.keys(T().people).length) change(() => lager.T = t, { fit: true }); else addTree(t); toast(`Åpnet «${t.name}» med ${n} personer.${lost ? ` ${lost} av bildene i filen kunne ikke lagres.` : ''}`);
    if (R && (R.turned.length || R.warn.length)) openDialog({ k: 'rapport', report: R, T: t });
  } catch { toast('Fant ingen personer i filen. Den må være JSON herfra eller GEDCOM.'); }
}
// ---------- Fletting av GEDCOM ----------
async function readFile(file: File): Promise<string> { const buf = await file.arrayBuffer(); try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { return new TextDecoder('windows-1252').decode(buf); } }
async function mergeFile(file: File): Promise<void> {
  if (!lager.ready || !T() || !Object.keys(T().people).length) return toast('Åpne treet du vil flette inn i først.');
  let m; try { m = readMerge(await readFile(file)); } catch { m = 'Fant ingen personer i filen. Den må være GEDCOM.'; } if (typeof m === 'string') toast(m); else openDialog({ k: 'flett', m });
}
// ---------- Treet fra en annen ----------
async function fetchFrom(raw: Raw): Promise<void> { const m = await receive(raw); if (typeof m === 'string') toast(m); else if (can()) openDialog({ k: 'hent', m }); }
async function shared(file: File): Promise<void> {
  if (!lager.ready) return toast('Vent til slektstreet er hentet.'); let raw; try { raw = JSON.parse(await readFile(file)); } catch { return toast('Filen kunne ikke leses. Den må være laget med «Send til en annen».'); }
  try { await fetchFrom(raw); } catch { toast('Filen kunne ikke hentes inn. Ingenting er endret.'); }
}
/** Filvelgeren tømmes etterpå, så den samme filen kan velges igjen. */
const picker = (id: string, run: (f: File) => void): void => $(id).addEventListener('change', e => { const i = e.target as HTMLInputElement, f = i.files?.[0]; i.value = ''; if (f) run(f); });
picker('merge', mergeFile);
picker('hent', shared);
picker('file', load);
