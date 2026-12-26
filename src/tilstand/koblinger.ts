// Uthevingen av koblinger: par som var i slekt, eller der familiene var knyttet sammen fra før.
import type { Tie, Tree } from '../kjerne/typer.ts';
import type { AllTies, OneTie } from './lager.ts';

export function tieAll(T: Tree, ties: Tie[]): AllTies {
  const all = (k: 'people' | 'lines' | 'couples') => new Set(ties.flatMap(t => [...t.kin[k]]));
  return { ties, ends: new Set(ties.flatMap(t => T.unions[t.u].partners)), people: all('people'), lines: all('lines'), couples: new Set([...all('couples'), ...ties.map(t => t.u)]) };
}
export const tieOne = (ties: Tie[], at: number): OneTie => ({ ...ties[at].kin, couples: new Set([...ties[at].kin.couples, ties[at].u]), ties, at });
