// Velge steder i kartet (kart/velger.ts). Et sted gjelder overalt der det er skrevet likt.
import { eventOf } from '../kjerne/hendelser.ts';
import { index } from '../kjerne/modell.ts';
import { placeOf } from '../kjerne/steder.ts';
import type { EventType, Id, Own, Place } from '../kjerne/typer.ts';
import { lager } from '../tilstand/lager.ts';
import { toast } from '../tilstand/melding.ts';
import { ownerOf, saveFarm, savePlace, spotAt, type Owner, type Picked } from '../tilstand/opplysninger.ts';
import { pickMap } from '../kart/velger.ts';

const usesOf = (s: string) => [...Object.values(lager.T!.people), ...Object.values(lager.T!.unions)].reduce((n, o) => n + (o.ev || []).filter(e => e.place === s && !e.at?.[s]).length, 0);
/** Et kjent punkt i nærheten: fra personen selv, ellers foreldre, partnere og barn. */
function near(d: Owner): Place | null {
  const T = lager.T!, ix = index(T), v = d.u ? T.unions[d.u] : undefined, ps = v ? v.partners : [d.p!];
  const of = (o: { ev?: { place?: string; at?: Own }[]; loc?: Record<string, string> } | undefined) => [...(o?.ev || []).map(e => placeOf(T, e.place, e.at)), ...Object.values(o?.loc || {}).map(k => placeOf(T, k))].find(Boolean);
  for (const o of [v, ...ps.map(p => T.people[p]), ...ps.flatMap(p => [ix.par[p], ...ix.un[p]]).filter(Boolean).flatMap(u => [T.unions[u], ...[...T.unions[u].partners, ...T.unions[u].children].map(p => T.people[p])])]) { const m = of(o); if (m) return m; }
  return null;
}
const mine = (s: string, pend: Picked[], own?: Own): boolean => { const r = pend.findLast(r => r.text === s); return r ? !r.all : !!own?.[s]; };
/**
 * Velger et punkt. Det gjelder bare her, hvis man ikke krysser av for alle: mange kan ha stedet «Lindås», men bare noen av dem et bestemt hus der.
 * `pend` er punkter som er valgt i en dialog, men ikke lagret ennå, og `own` de egne punktene som finnes fra før.
 */
export const pickSpot = (d: Owner, text: string, pend: Picked[] = [], title = 'Velg sted i kartet', own?: Own): Promise<Picked | null> =>
  pickMap({ title, text, at: s => spotAt(s, pend, own), near: near(d),
    info: s => mine(s, pend, own) ? 'Punktet gjelder bare her.' : placeOf(lager.T!, s) ? `«${s}» har et felles punkt. Velger du et nytt, gjelder det bare her.` : '',
    all: s => { const n = usesOf(s); return s ? `Bruk punktet for alle med stedet «${s}»${n > 1 ? ` (${n} hendelser)` : ''}` : ''; },
    locked: s => mine(s, pend, own) ? '' : `Punktet er felles for alle med stedet «${s}». Kryss av for alle hvis det skal fjernes.` });

/** Stedet for fødsel, død eller vielse. text er det som står i feltet, også når det ikke er lagret ennå. */
export async function mapPlace(d: Owner, t: EventType, text?: string): Promise<void> { const o = ownerOf(d); if (!o) return; const r = await pickSpot(d, text?.trim() ?? eventOf(o, t)?.place ?? '', [], undefined, eventOf(o, t)?.at); if (r) savePlace(d, t, r); }

/** Setter inn et sted i teksten, der markøren står. */
export async function noteSpot(e: HTMLTextAreaElement, d: Owner, pend: Picked[], own?: Own): Promise<void> {
  const a = e.selectionStart, b = e.selectionEnd, r = await pickSpot(d, e.value.slice(a, b).trim(), pend, 'Sett inn sted fra kartet', own); if (!r) return; pend.push(r); if (r.remove) return;
  const pre = e.value.slice(0, a), post = e.value.slice(b); e.setRangeText((/[\p{L}\p{N},.;:]$/u.test(pre) ? ' ' : '') + r.text + (/^[\p{L}\p{N}]/u.test(post) ? ' ' : ''), a, b, 'end'); e.focus();
}
/** Gårdsnavnet i et personnavn. */
export async function mapName(p: Id): Promise<void> {
  const people = lager.T!.people, P = people[p], words = [...new Set([...P.name.split(/[\s(),?"«»]+/).filter(w => w.length > 1), ...Object.keys(P.loc || {})])]; if (!words.length) return toast('Skriv inn et navn først.');
  const has = (w: string) => new RegExp(`(?<![\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'u'), rest = (w: string) => Object.keys(lager.T!.people).filter(q => q !== p && has(w).test(lager.T!.people[q].name));
  const r = await pickMap({ title: 'Gårdsnavn i kartet', words, text: Object.keys(P.loc || {})[0] || words.at(-1)!, near: near({ p }), at: w => placeOf(lager.T!, lager.T!.people[p].loc?.[w]), all: w => { const n = rest(w).length; return n ? `Gjelder også ${n === 1 ? 'den andre' : `de ${n} andre`} med «${w}» i navnet` : ''; } });
  if (r && lager.T!.people[p]) saveFarm([p, ...(r.all ? rest(r.text) : [])], r);
}
