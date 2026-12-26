// Å arbeide i samme tre som noen andre, ved å sende filer til hverandre. Reglene for flettingen er i kjerne/samarbeid.ts.
// Hver fil som sendes, er en utgave med egen id (`sent`). Begge tar vare på den i `data/utgaver/`, så den siste felles utgaven alltid finnes.
import { uid } from '../kjerne/felles.ts';
import { clean } from '../kjerne/modell.ts';
import { compare, lastCommon, mergeTogether } from '../kjerne/samarbeid.ts';
import type { Answers, Raw, Tree } from '../kjerne/typer.ts';
import { lostText, packTree, unpack } from './bilder.ts';
import { keep, kept } from './disk.ts';
import { addTree, change, markShared, onDisk } from './endringer.ts';
import { canon } from './felt.ts';
import { lager } from './lager.ts';

const NODISK = 'Programmet får ikke lagret på disken. Start det med «Start slektstre», og prøv på nytt.';
const stamp = (): string => new Date().toISOString().replace(/\D/g, '').slice(0, 14);
/** Filen fra den andre, treet den skal inn i, og den siste felles utgaven. */
export interface Received { base: Tree; mine: Tree; theirs: Tree; sent: string; raw: Raw; tid: string | null; before: string }

/** Lager filen som skal sendes. Kaster en melding når det ikke går. */
export async function prepareSend(): Promise<{ file: Blob; lost: string }> {
  if (!onDisk()) throw NODISK;
  const T = lager.T!, tid = lager.tid, before = canon(T), sent = uid('v'), share = { id: T.share?.id || uid('s'), has: [...T.share?.has || [], sent] }, out: Tree = { ...T, share };
  const { file, missing } = await packTree({ ...out, sent } as Tree); try { await keep('utgaver', sent, out); } catch { throw NODISK; }
  if (lager.tid !== tid || canon(lager.T) !== before) throw 'Treet ble endret mens filen ble laget. Prøv på nytt.';
  markShared(share); return { file, lost: lostText(missing) };
}
export const isSent = (raw: Raw): boolean => typeof raw?.sent === 'string' && !!clean({ share: raw.share }).share?.has.includes(raw.sent);

/** Leser en fil fra den andre. Svaret er en melding, eller det som trengs for å flette. Er treet nytt her, åpnes det med en gang. */
export async function receive(raw: Raw): Promise<Received | string> {
  if (!isSent(raw)) return 'Filen er ikke laget med «Send til en annen». Be om en ny, eller bruk «Åpne JSON eller GEDCOM» for å åpne den som et eget tre.';
  if (!onDisk()) return NODISK;
  const theirs = clean(raw), sent: string = raw.sent, id = theirs.share!.id, open = lager.T, mine = open?.share?.id === id ? open : null;
  if (!mine) {
    const other = Object.values(lager.trees).find(t => t.share?.id === id); if (other) return `Filen hører til «${other.name}». Åpne det treet først.`;
    try { await keep('utgaver', sent, theirs); } catch { return NODISK; }
    const lost = await unpack(raw); addTree(theirs); return `Åpnet «${theirs.name}». Du kan nå arbeide i det, og sende det tilbake fra «Fil».${lost ? ` ${lost} av bildene kunne ikke lagres.` : ''}`;
  }
  if (mine.share!.has.includes(sent)) return 'Du har allerede alt som står i denne filen.';
  let base; try { base = await lastCommon(mine.share!, theirs.share!, async v => { const t = await kept(v); return t && clean(t); }); } catch { return NODISK; }
  if (!base) return 'Fant ikke den siste utgaven dere hadde felles, så filen kan ikke flettes trygt. Ingenting er endret.';
  if (lager.T !== mine) return 'Treet ble endret mens filen ble lest. Prøv på nytt.';
  return { base, mine, theirs, sent, raw, tid: lager.tid, before: canon(mine) };
}
/** Fletter når alt er besvart. Sikkerhetskopien lagres først. `equal` betyr at den andre allerede har det samme. */
export async function accept({ base, mine, theirs, sent, raw, tid, before }: Received, answers: Answers): Promise<{ err: string } | { equal: boolean; lost: number; copy: string }> {
  const changed = () => lager.tid !== tid || canon(lager.T) !== before, late = { err: 'Treet er endret siden filen ble lest. Lukk og prøv på nytt.' };
  const r = mergeTogether(base, mine, theirs, answers); if (!r.done) return { err: 'Noen spørsmål er ikke besvart.' }; if (changed()) return late;
  const copy = `${tid}-${stamp()}`; try { await keep('sikkerhetskopi', copy, mine); await keep('utgaver', sent, theirs); } catch { return { err: 'Sikkerhetskopien ble ikke lagret, så ingenting er flettet. Kontroller at programmet kjører.' }; }
  const lost = await unpack(raw); if (changed()) return late;
  const share = { id: mine.share!.id, has: [...new Set([...mine.share!.has, ...theirs.share!.has])] }; change(() => { lager.T = { ...r.T, share }; });
  return { equal: compare(theirs, r.T).same, lost, copy: `data/sikkerhetskopi/${copy}.json` };
}
