// Endringer av hvem som finnes, og hvem som hører sammen.
import { reach } from '../kjerne/datoer.ts';
import { uid } from '../kjerne/felles.ts';
import { setDate, takeBond } from '../kjerne/hendelser.ts';
import { descendants, index, nextO } from '../kjerne/modell.ts';
import type { GDate, Id, Person, Union } from '../kjerne/typer.ts';
import { change } from './endringer.ts';
import { dateIn } from './felt.ts';
import { lager } from './lager.ts';
import { toast } from './melding.ts';

/** Er b en etterkommer av a? */
const below = (a: Id, b: Id): boolean => descendants(lager.T!, index(lager.T!), a).has(b);
// Disse to brukes inne i change().
function unlinkChild(c: Id): void { for (const v of Object.values(lager.T!.unions)) v.children = v.children.filter(x => x !== c); }
function mkU(v: Partial<Union>): Id { const id = uid('u'); lager.T!.unions[id] = { partners: [], children: [], together: null, married: null, divorced: null, ex: false, ...v, o: nextO(lager.T!) }; return id; }

/** Fjerner koblingen mellom partnerne. Barna blir hos keep. */
export function split(u: Id, keep: Id): void { change(() => { const v = lager.T!.unions[u]; v.partners = [keep]; takeBond(v); lager.start = null; }); }
/** Gjør et av de andre oppgitte foreldreparene til foreldrene. */
export function swapParents(p: Id, i: number): void {
  const T = lager.T!, l = T.people[p].altPar![i], pu = index(T).par[p], key = (l: Id[]) => [...l].sort().join('|'); if (l.some(x => x === p || below(p, x))) return toast('De kan ikke være foreldre, for de er etterkommere.');
  change(() => {
    const { people, unions } = lager.T!, P = people[p], old = pu && [...unions[pu].partners]; P.altPar = P.altPar!.filter((_, k) => k !== i); if (old) P.altPar.push(old);
    unlinkChild(p); const u = Object.keys(unions).find(u => key(unions[u].partners) === key(l)) || mkU({ partners: [...l] }); unions[u].children.push(p); lager.hid.up.delete(p); lager.start = null;
  });
}

// ---------- Nye personer ----------
/** Hvem som kan legges til rundt en person. */
export type Add = 'partner' | 'child' | 'sibling' | 'parent';
export interface PersonText { name: string; born: string; died: string; sex?: string }
/** Personen slik den er skrevet inn. Kaster en melding når en dato ikke kan forstås. */
export function readPerson({ name, born, died, sex }: PersonText): NewPerson {
  const o = { name: name.trim(), born: null, died: null } as NewPerson, x = dateIn(born), y = dateIn(died), p = reach(x), q = reach(y); if (p && q && q[1] < p[0]) throw 'Dødsåret er før fødselsåret.';
  if (sex) o.sex = sex as Person['sex']; if (x) setDate(o, 'born', x); if (y) setDate(o, 'died', y); return o;
}
export type NewPerson = Omit<Person, 'o'>;
/** Brukes inne i change(). */
export function mk(v: NewPerson): Id { const id = uid('p'); lager.T!.people[id] = { ...v, o: nextO(lager.T!) }; return id; }

/**
 * Legger til en ny person, eller kobler til en som er i treet (`who` er da id-en), rundt p.
 * `un` er paret et barn eller et søsken skal høre til, eller null for bare p. `join` er paret uten partner som den nye partneren går inn i.
 */
export interface Relative { kind: Add; p: Id; who: NewPerson | Id; other?: NewPerson; un?: Id | null; join?: Id; together?: GDate | null; married?: GDate | null; divorced?: GDate | null }
export function addRelative({ kind, p, who, other, un, join, together, married, divorced }: Relative): { made: Id; un?: Id } {
  let made = '', at: Id | undefined;
  change(() => {
    const T = lager.T!, pu = index(T).par[p]; made = typeof who === 'string' ? who : mk(who);
    if (kind === 'partner') { const v = T.unions[join || mkU({})]; v.partners = [p, made]; if (together) setDate(v, 'together', together); if (married) setDate(v, 'married', married); if (divorced) setDate(v, 'divorced', divorced); }
    else if (kind === 'parent') { if (pu) T.unions[pu].partners.push(made); else { const o = other && mk(other); mkU({ partners: o ? [made, o] : [made], children: [p] }); } lager.hid.up.delete(p); }
    else { at = un || mkU({ partners: [p] }); lager.hid.down.delete(at); T.unions[at].children.push(made); }
  }, { from: p, pivot: p });
  return { made, un: at };
}
export function removePerson(p: Id): void { change(() => { delete lager.T!.people[p]; lager.start = null; }); }
