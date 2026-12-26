// Kjernen: alt som regner på slekten, uten DOM. Core er samlet her for testene og for verktoy/flett.js.
// Ny kode importerer heller det den trenger fra modulene.
import { cleanDate, exact, fmtDate, gedDate, parseDate } from './datoer.ts';
import { CG, H, STEP, uid, W, yearOf } from './felles.ts';
import { applyMerge, matchGedcom, mergePlan, WHAT } from './fletting.ts';
import { fromGedcom, readGedcom, toGedcom } from './gedcom.ts';
import { ensure, eventOf, isDead, PEV, setDate, stillTogether, takeBond, UEV, YEAR } from './hendelser.ts';
import { clean, descendants, index, kids, nextO, other, rekey, since } from './modell.ts';
import { full, layout, NONE, reach, unionX } from './plassering.ts';
import { kinship, ties } from './slektskap.ts';
import { journey } from './reise.ts';
import { compare, lastCommon, mergeTogether } from './samarbeid.ts';
import { nameBits, placeBits, placeOf, spots } from './steder.ts';
import { times } from './tid.ts';
import { fan, fanNeed, rings } from './vifte.ts';
export type * from './typer.ts';

export const Core = {
  W, H, CG, STEP, journey, uid, yearOf, clean, since, nextO, kids, index, other, descendants, reach, layout, fan, rings, fanNeed, full, unionX, times, kinship, ties, toGedcom, fromGedcom, readGedcom, rekey, NONE, PEV, UEV, YEAR, parseDate, cleanDate, fmtDate, gedDate, exact, eventOf, ensure, setDate, stillTogether, isDead, takeBond, spots, placeOf, placeBits, nameBits, matchGedcom, mergePlan, applyMerge, mergeTogether, compare, lastCommon, WHAT,
};
