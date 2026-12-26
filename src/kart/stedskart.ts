// Stedskartet: alle steder i slekten med kjent plassering, merket med navnene på dem som hører til. Åpnes med knappen «Kart».
import { EVN } from '../flate/tekst.ts';
import { journey } from '../kjerne/reise.ts';
import { spots } from '../kjerne/steder.ts';
import type { Id, Spot, Stop, Why } from '../kjerne/typer.ts';
import { $, esc, nm, span, T } from '../tegning/felles.ts';
import { closeMenus, found, work } from '../tegning/visning.ts';
import { lager } from '../tilstand/lager.ts';
import { slippy, type Slippy } from './kartflate.ts';
import { norway, toX, toY } from './stedsnavn.ts';

type Kind = Why['t'];
interface Here extends Spot { ps: Id[] }
/** En markør: stedene l, personene ps, det som kan stå på den (say), numrene på veien (no), teksten a og boksen b når det er plass til navnene. */
interface Mark { x: number; y: number; l: Here[]; ps: Id[]; say: string[]; no: number[]; a?: string[]; b?: Box }
type Box = [number, number, number, number];
const KIND: Record<string, [string, (t: Kind) => boolean]> = { alle: ['Alle steder', () => true], birth: ['Fødesteder', t => t === 'birth'], death: ['Dødssteder', t => t === 'death'], marr: ['Vielser', t => t === 'marr'], gard: ['Gårdsnavn', t => t === 'gard'], liv: ['Bosted, yrke og annet', t => !['birth', 'death', 'marr', 'gard', 'notat'].includes(t)], notat: ['Nevnt i notater', t => t === 'notat'] };
const PIN = '<svg viewBox="0 0 26 34" aria-hidden="true"><path d="M13 33C13 33 24.500 19.500 24.500 12.500A11.500 11.500 0 1 0 1.500 12.500C1.500 19.500 13 33 13 33Z"/></svg>'.replaceAll('.500', '.5');
let K: Slippy | null = null, all: Spot[] = [], list: Here[] = [], groups: Mark[] = [], way: Stop[] = [], kind = 'alle', who: Id | null = null, open: string[] | null = null, org = { l: 0, t: 0, W: 0, x: 0 }, stale = true;
const born = (p: Id) => T().people[p].born || 9999, by = (a: Id, b: Id) => born(a) - born(b) || nm(a).localeCompare(nm(b), 'nb'), title = (s: Spot) => s.name || s.as[0];
const why = (w: Why) => (w.t === 'gard' ? 'Gårdsnavn' : w.t === 'notat' ? 'Nevnt i notat' : EVN[w.t] || 'Hendelse') + (w.v ? `: ${w.v}` : '') + (w.y ? ` ${w.v ? '(' : ''}${w.y}${w.v ? ')' : ''}` : '');
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`, folk = (l: Here[]) => [...new Set(l.flatMap(s => s.ps))].sort(by);

// Vises én person, sier markørene hva som skjedde der, med nummeret på stoppet når det er flere av dem.
const at = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => a.lat === b.lat && a.lon === b.lon, clip = (s: string) => s.length > 42 ? s.slice(0, 40).trimEnd() + '…' : s;
function said(m: Mark): string[] {
  if (!who) return m.ps.map(nm); const steps = way.flatMap((s, i) => m.l.some(x => at(x, s)) ? s.why.map(w => (way.length > 1 ? `${i + 1}. ` : '') + clip(why(w))) : []);
  const seen = new Set(way.flatMap(s => s.why.map(w => `${s.lat},${s.lon} ${why(w)}`))); return [...steps, ...new Set(m.l.flatMap(s => s.who[who!].filter(w => !seen.has(`${s.lat},${s.lon} ${why(w)}`)).map(w => clip(why(w)))))];
}
// «2», «1–3» eller «1,4». Er det flere, står bare det første.
const nos = (l: number[]) => { const s = l.length > 1 && l.at(-1)! - l[0] === l.length - 1 ? `${l[0]}–${l.at(-1)}` : l.join(','); return s.length > 4 ? `${l[0]}…` : s; };
// Pilene mellom stoppene, som buer, så fram og tilbake mellom to steder blir to piler. De begynner og slutter utenfor markørene.
function arrows(box: Box[]): { d: string; head: string; b: Box }[] {
  const used: Record<string, number> = {}, mid = (b: Box) => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], of = (s: Stop) => groups.findIndex(m => m.l.some(x => at(x, s)));
  return way.slice(1).flatMap((s, k) => {
    const i = of(way[k]), j = of(s); if (i === j || i < 0 || j < 0) return []; const n = used[`${i}>${j}`] = (used[`${i}>${j}`] ?? 0) + 1;
    const [x0, y0] = mid(box[i]), [x1, y1] = mid(box[j]), len = Math.hypot(x1 - x0, y1 - y0), h = Math.max(24, Math.min(.3 * len, 130)) * (1 + .6 * (n - 1)), cx = (x0 + x1) / 2 + (y1 - y0) / len * h, cy = (y0 + y1) / 2 - (x1 - x0) / len * h;
    const on = (t: number) => [(1 - t) ** 2 * x0 + 2 * t * (1 - t) * cx + t * t * x1, (1 - t) ** 2 * y0 + 2 * t * (1 - t) * cy + t * t * y1], edge = (b: Box, from: number) => { let a = from, c = .5; for (let q = 0; q < 24; q++) { const t = (a + c) / 2, [x, y] = on(t); if (x > b[0] - 3 && x < b[2] + 3 && y > b[1] - 3 && y < b[3] + 3) a = t; else c = t; } return c; };
    const t0 = edge(box[i], 0), t1 = edge(box[j], 1), [ax, ay] = on(t0), [bx, by] = on(t1), dx = (1 - t1) * (cx - x0) + t1 * (x1 - cx), dy = (1 - t1) * (cy - y0) + t1 * (y1 - cy), l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l, r = (v: number) => v.toFixed(1);
    // Kurven mellom t0 og t1 er også en kvadratisk bue. Kontrollpunktet ligger der tangentene møtes.
    const w = (p0: number, c: number, p1: number) => (1 - t0) * (1 - t1) * p0 + (t0 + t1 - 2 * t0 * t1) * c + t0 * t1 * p1;
    return [{ d: `M${r(ax)} ${r(ay)}Q${r(w(x0, cx, x1))} ${r(w(y0, cy, y1))} ${r(bx - ux * 6)} ${r(by - uy * 6)}`, head: `M${r(bx)} ${r(by)}L${r(bx - ux * 13 - uy * 6.5)} ${r(by - uy * 13 + ux * 6.5)}L${r(bx - ux * 13 + uy * 6.5)} ${r(by - uy * 13 - ux * 6.5)}Z`, b: [Math.min(bx, bx - ux * 13) - 6, Math.min(by, by - uy * 13) - 6, Math.max(bx, bx - ux * 13) + 6, Math.max(by, by - uy * 13) + 6] as Box }];
  });
}

// Stedene som skal vises med valgene som gjelder nå.
function pick(): void {
  const ok = KIND[kind][1]; if (who && !T().people[who]) who = null;
  list = all.map(s => { const w = Object.fromEntries(Object.entries(s.who).filter(([p]) => !who || p === who).map(([p, l]): [Id, Why[]] => [p, l.filter(x => ok(x.t))]).filter(([, l]) => l.length)); return { ...s, who: w, ps: Object.keys(w).sort(by) }; }).filter(s => s.ps.length).sort((a, b) => b.ps.length - a.ps.length);
  way = who ? journey(T(), who, ok) : [];
  $('akind').innerHTML = Object.entries(KIND).map(([k, [t]]) => `<option value="${k}"${k === kind ? ' selected' : ''}>${t}</option>`).join('');
  $('awho').hidden = !who; if (who) { $('awho').textContent = `${nm(who)} ✕`; $('awho').setAttribute('aria-label', `Vis alle, ikke bare ${nm(who)}`); }
  $('acount').textContent = `${count(list.length, 'sted', 'steder')}, ${count(folk(list).length, 'person', 'personer')}`;
  $('anone').hidden = !!list.length; $('anone').firstElementChild!.textContent = !all.length ? 'Ingen steder har fått en plass på kartet ennå. Slå på «Rediger», velg en person og trykk «Velg i kart» under for eksempel fødestedet.' : who ? `${nm(who)} har ingen steder på kartet med dette utvalget.` : 'Ingen steder i dette utvalget.';
  $<HTMLButtonElement>('afit').disabled = !list.length; stale = true; K?.draw();
}
const fit = (): void => K?.fit(list);
// Steder som ligger for tett til å skilles, samles i én markør. Navnene settes der det er plass, og flere navn når kartet er nært nok.
function build(K: Slippy, l: number, t: number, W: number, w: number, h: number): void {
  const g = document.createElement('canvas').getContext('2d')!; g.font = '600 13px Figtree, system-ui, sans-serif'; org = { l, t, W, x: K.x }; stale = false; groups = []; const [gx, gy] = way.length > 1 ? [50, 62] : [30, 42]; // Pilene trenger plass mellom markørene.
  for (const s of list) { let dx = toX(s.lon) - K.x; dx -= Math.round(dx); const x = (dx + K.x) * W - l, y = toY(s.lat) * W - t, m = groups.find(m => Math.abs(m.x - x) < gx && Math.abs(m.y - y) < gy); if (m) m.l.push(s); else groups.push({ x, y, l: [s], ps: [], say: [], no: [] }); }
  for (const m of groups) { m.ps = folk(m.l); m.say = said(m); m.no = way.length > 1 ? way.flatMap((s, i) => m.l.some(x => at(x, s)) ? [i + 1] : []) : []; } groups.sort((a, b) => b.ps.length - a.ps.length);
  const box = groups.map((m): Box => m.l.length > 1 ? [m.x - 18, m.y - 18, m.x + 18, m.y + 18] : [m.x - 14, m.y - 35, m.x + 14, m.y + 1]), veier = arrows(box); box.push(...veier.map(a => a.b));
  const hit = (b: Box, own: number, mine?: Box) => box.some((c, i) => i !== own && c !== mine && b[0] < c[2] && b[2] > c[0] && b[1] < c[3] && b[3] > c[1]);
  const lines = (m: Mark, n: number) => m.say.length <= n ? m.say : n === 1 ? [`${m.say[0]} +${m.say.length - 1}`] : [...m.say.slice(0, n - 1), `og ${m.say.length - n + 1} til`];
  const put = (m: Mark, i: number, n: number) => { const a = lines(m, n), bw = Math.max(...a.map(s => g.measureText(s).width)) + 16, bh = a.length * 17 + 4, b0 = box[i], cy = (b0[1] + b0[3]) / 2; for (const [x, y] of [[b0[2] + 2, cy - bh / 2], [b0[0] - bw - 2, cy - bh / 2], [m.x - bw / 2, b0[3] + 2], [m.x - bw / 2, b0[1] - bh - 2]]) { const b: Box = [x, y, x + bw, y + bh]; if (hit(b, i, m.b)) continue; if (m.b) box.splice(box.indexOf(m.b), 1, b); else box.push(b); m.b = b; m.a = a; return true; } return false; };
  groups.forEach((m, i) => put(m, i, 1)); for (const n of who ? [2, 3, 4, 5] : [2, 3, 5]) groups.forEach((m, i) => { if (m.b && m.say.length >= n) put(m, i, n); });
  $('am').innerHTML = (veier.length ? `<svg class="vei" aria-hidden="true">${veier.map(a => `<g><path class="k" d="${a.d}"/><path class="k" d="${a.head}"/><path d="${a.d}"/><path class="p" d="${a.head}"/></g>`).join('')}</svg>` : '') + groups.map((m, i) => { const many = m.l.length > 1, n = who ? m.l.length : m.ps.length, a = m.a || lines(m, 3); return `<button type="button" class="mk${many ? ' many' : m.l[0].u ? ' u' : ''}${m.a ? '' : ' tight'}" data-mk="${i}" style="transform:translate(${Math.round(m.x)}px,${Math.round(m.y)}px)" aria-label="${esc(`${many ? `${m.l.length} steder` : title(m.l[0])}: ${lines(m, 5).join(', ')}`)}" title="${esc(many ? m.l.slice(0, 6).map(title).join('\n') + (m.l.length > 6 ? `\nog ${m.l.length - 6} til` : '') : title(m.l[0]))}"><i>${many ? '' : PIN}${m.no.length ? `<b>${nos(m.no)}</b>` : n > 1 || many ? `<b>${n}</b>` : '<b class="d"></b>'}</i><span style="left:${m.b ? Math.round(m.b[0] - m.x) : 20}px;top:${m.b ? Math.round(m.b[1] - m.y) : -20}px">${a.map(esc).join('<br>')}</span></button>`; }).join(''); lit();
}
function paint(l: number, t: number, W: number): void {
  if (!K) return; const { clientWidth: w, clientHeight: h } = $('amap'); if (stale || org.W !== W || Math.abs(l - org.l) > 1e5 || Math.abs(t - org.t) > 1e5 || Math.abs(K.x - org.x) > .4) build(K, l, t, W, w, h); $('am').style.transform = `translate(${org.l - l}px,${org.t - t}px)`; }
const lit = (): void => { for (const b of $('am').querySelectorAll<HTMLElement>('.mk')) b.classList.toggle('on', !!open && groups[+b.dataset.mk!].l.some(s => open!.includes(`${s.lat},${s.lon}`))); };

// Panelet med stedene i markøren og alle som hører til.
function info(): void {
  const l = open ? list.filter(s => open!.includes(`${s.lat},${s.lon}`)) : [], box = $('ainfo'); if (!l.length) open = null; box.hidden = !l.length; lit(); if (!l.length) return;
  const far = l.length > 1;
  box.innerHTML = `<div class="hd"><h3>${far ? `${l.length} steder` : esc(title(l[0]))}</h3><button type="button" class="ic" id="aix" aria-label="Lukk panelet">✕</button></div>${far ? `<p>${count(folk(l).length, 'person', 'personer')}</p><p><button type="button" id="ain">Zoom inn her</button></p>` : ''}` + l.map(s => { const old = s.as.filter(x => x !== title(s)); return `<section>${far ? `<h3>${esc(title(s))}</h3>` : ''}${old.length ? `<p>Skrevet: ${old.map(x => `«${esc(x)}»`).join(', ')}</p>` : ''}${s.u ? '<p>Plasseringen er usikker.</p>' : ''}<p><a href="https://www.google.com/maps/search/?api=1&amp;query=${s.lat},${s.lon}" target="_blank" rel="noopener noreferrer">Åpne i Google Maps</a></p>
    <ul>${s.ps.map(p => `<li><button type="button" class="link" data-ap="${esc(p)}">${esc(nm(p))}</button> ${esc(span(p))}<small>${s.who[p].map(why).map(esc).join(' · ')}</small></li>`).join('')}</ul></section>`; }).join('');
  box.scrollTop = 0;
}
/** Åpner kartet, eventuelt bare med stedene til én person. */
export function showPlaces(p: Id | null = null): void {
  if (!lager.T) return; if (!lager.atlasOn) { work(lager.view); closeMenus(); $('atlas').hidden = false; lager.atlasOn = true; }
  who = p; if (p) kind = 'alle'; open = null; all = spots(T());
  K ??= slippy($('amap'), { label: 'Kart over stedene i slekten. Piltastene flytter kartet, pluss og minus zoomer.', over: '<div id="am"></div>', paint, tap() { open = null; info(); } });
  pick(); info(); if (all.some(s => !norway(s.lat, s.lon))) K.layer('osm'); fit();
}
export function closePlaces(): void {
  if (!lager.atlasOn) return; $('atlas').hidden = true; lager.atlasOn = false; K?.stop(); K = null; open = who = null; $('ainfo').hidden = true;
}
export const togglePlaces = (): void => lager.atlasOn ? closePlaces() : showPlaces();
$('ax').onclick = () => { closePlaces(); $('mapBtn').focus(); }; $('afit').onclick = fit;
$('akind').onchange = e => { kind = (e.target as HTMLSelectElement).value; pick(); info(); if (list.length) fit(); }; $('awho').onclick = () => showPlaces();
$('amap').addEventListener('click', e => { const b = (e.target as Element).closest<HTMLElement>('.mk'); if (!b) return; open = groups[+b.dataset.mk!].l.map(s => `${s.lat},${s.lon}`); info(); });
$('ainfo').onclick = e => { const b = (e.target as Element).closest('button'); if (!b) return; if (b.id === 'aix') { open = null; info(); } else if (b.id === 'ain') { const l = list.filter(s => open?.includes(`${s.lat},${s.lon}`)); open = null; info(); K?.fit(l, 17); } else if (b.dataset.ap) { const p = b.dataset.ap; closePlaces(); found(p); } };
// Endres treet mens kartet er åpent, følger kartet med. Byttes treet, vises hele det nye.
let tree: string | null = null;
export function placesChanged(): void { const same = tree === lager.tid; tree = lager.tid; if (!lager.atlasOn) return; if (!same) return showPlaces(); all = spots(T()); pick(); info(); }
document.fonts?.ready.then(() => { stale = true; K?.draw(); });
