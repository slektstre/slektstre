import { readFileSync } from 'node:fs';
import { clean } from '../modell.ts';
import type { Id, Tree } from '../typer.ts';

export const berg = (): Tree => clean(JSON.parse(readFileSync('tests/berg.json', 'utf8')));
export const felt = (): string => readFileSync('tests/felt.ged', 'utf8');
/** Id-en til den ene personen med dette navnet. */
export function id(T: Tree, navn: string): Id {
  const l = Object.keys(T.people).filter(p => T.people[p].name === navn);
  if (l.length !== 1) throw Error(`${l.length} personer heter ${navn}`);
  return l[0];
}
/** Navn i stedet for id-er, så trær med ulike id-er kan sammenlignes. */
export const navn = (T: Tree, ps: Iterable<Id>): string[] => [...ps].map(p => T.people[p].name);

/** Tilfeldige slekter fra et fast frø: de samme hver gang. */
export function tilfeldige(antall: number, frø = 7): Tree[] {
  let s = frø; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
  return Array.from({ length: antall }, () => {
    const T: Tree = { name: 'x', people: {}, unions: {} }; let n = 0;
    const ny = (born: number) => { const i = 'p' + n++; T.people[i] = { name: i, born, died: null, o: n }; return i; };
    const alle = [ny(1800)], maks = 10 + R() * 110, velg = () => alle[Math.floor(R() * alle.length)];
    while (n < maks) {
      const p = velg(), b = T.people[p].born!, us = Object.values(T.unions).filter(u => u.partners.includes(p));
      if (!us.length || R() < .4 && us.length < 4) {
        const q = R() < .1 ? velg() : ny(b); if (q === p) continue; if (!alle.includes(q)) alle.push(q);
        T.unions['u' + n++] = { partners: [p, q], children: [], together: null, married: b + 24, divorced: null, ex: false, o: n };
      } else { const c = ny(b + 25); us[Math.floor(R() * us.length)].children.push(c); alle.push(c); }
    }
    return clean(T);
  });
}
