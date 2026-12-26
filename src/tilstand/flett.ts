// Fletting av en GEDCOM-fil inn i treet. Reglene er i kjerne/fletting.ts.
import { applyMerge, matchGedcom, mergePlan } from '../kjerne/fletting.ts';
import { readGedcom } from '../kjerne/gedcom.ts';
import type { Id, Match, Plan, Report, Tree } from '../kjerne/typer.ts';
import { change } from './endringer.ts';
import { canon } from './felt.ts';
import { lager } from './lager.ts';

/** Det som er lest fra filen, og treet slik det var da. */
export interface Merge { G: Tree; report: Report; match: Match; plan: Plan; T: Tree; tid: string | null; before: string }
/** diff: forskjeller der filen skal brukes. people: personer som skal legges til. same: personer i filen som er en person i treet. */
export interface Choices { diff: Set<number>; people: Set<Id>; same: Record<Id, Id> }

/** Leser filen og finner ut hva som kan flettes. Er det ingenting, er svaret en melding. */
export function readMerge(text: string): Merge | string {
  const T = lager.T!; let file; try { file = readGedcom(text, T.name); } catch { file = null; } if (!file || !Object.keys(file.T.people).length) return 'Fant ingen personer i filen. Den må være GEDCOM.';
  const { T: G, report } = file, match = matchGedcom(T, G), plan = mergePlan(T, G, match);
  if (!plan.add.some(a => !a.quiet) && !plan.diff.length && !plan.unsure.length && !plan.onlyFile.length) return 'Treet har allerede alt som står i filen.';
  return { G, report, match, plan, T, tid: lager.tid, before: canon(T) };
}
/** Fletter etter at sikkerhetskopien er lagret. Svaret er en melding når det ikke gikk, og da er ingenting endret. */
export async function merge({ G, match, plan, tid, before }: Merge, { diff, people, same }: Choices, backup: (T: Tree) => boolean | Promise<boolean>): Promise<string | null> {
  const map = { ...match.map }, changed = () => lager.tid !== tid || canon(lager.T) !== before ? 'Treet er endret siden filen ble lest. Lukk og prøv på nytt.' : null;
  for (const [g, t] of Object.entries(same)) { if (Object.values(map).includes(t)) return 'To personer i filen kan ikke være samme person i treet.'; map[g] = t; }
  if (changed()) return changed();
  let ok = false; try { ok = await backup(lager.T!); } catch { /* ok er fortsatt false */ } if (!ok) return 'Sikkerhetskopien ble ikke lagret, så ingenting er flettet.';
  if (changed()) return changed();
  // Valgte koblinger gir en ny plan. Forskjellene som er valgt, kjennes igjen på innholdet.
  const want = new Set([...diff].map(i => canon(plan.diff[i]))), next = mergePlan(lager.T!, G, { ...match, map }), again = new Set(next.diff.map((d, i) => want.has(canon(d)) ? i : -1).filter(i => i >= 0));
  const N = applyMerge(lager.T!, next, { diff: again, people }, G, map); change(() => { lager.T = N; }); return null;
}
