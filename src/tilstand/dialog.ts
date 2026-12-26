// Dialogen som er åpen. Den tegnes av src/flate/dialoger/Dialog.tsx.
import type { EventType, Id, Report, Tree } from '../kjerne/typer.ts';
import type { Received } from './deling.ts';
import type { Merge } from './flett.ts';
import type { Add } from './handlinger.ts';
import { lager } from './lager.ts';
import type { Owner } from './opplysninger.ts';

export type Dialog =
  | { k: 'leggtil'; kind: Add; p: Id; un?: Id; /** Flere på rad: «Legg til og fortsett». */ more?: boolean }
  | { k: 'hendelse'; d: Owner; i: number | null }
  | { k: 'notat'; d: Owner; /** Notatet til en hendelse, og hva den heter. */ t?: EventType; navn?: string }
  | { k: 'bekreft'; title: string; text: string; yes: string; ok: () => void }
  | { k: 'navn'; title: string; value: string; ok: (v: string) => void }
  | { k: 'pdf'; sizes: string[]; ok: (size: string) => void }
  | { k: 'rapport'; report: Report; T: Tree }
  | { k: 'flett'; m: Merge }
  | { k: 'hent'; m: Received }
  | { k: 'sendtilbake' };

let n = 0;
/** Nummeret gir et nytt, tomt skjema hver gang, også når den samme dialogen åpnes på nytt. */
export function openDialog(d: Dialog): void { lager.dialog = { ...d, n: ++n }; }
export function closeDialog(): void { lager.dialog = null; }
