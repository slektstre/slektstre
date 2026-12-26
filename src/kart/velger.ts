// Kartvelgeren: finn et punkt i kartet og bruk det som sted.
import type { Place } from '../kjerne/typer.ts';
import { $, esc } from '../tegning/felles.ts';
import type { Picked } from '../tilstand/opplysninger.ts';
import { slippy } from './kartflate.ts';
import { nearby, norway, num, search, tidy, toX, toY, type Hit } from './stedsnavn.ts';

// Åpner kartet. Svarer med { text, lat, lon, name, u, all }, { text, remove: true } eller null.
export interface Ask {
  /** `text` er stedet slik det er skrevet, og `words` ordene i et navn, i stedet for fritekst. */
  title: string; text: string; words?: string[];
  /** Punktet som finnes for en tekst, og et kjent punkt i nærheten. */
  at(text: string): Place | null; near: Place | null;
  /** Hva valget gjelder, og teksten til avkrysningen for flere. */
  info?(text: string): string; all?(text: string): string;
  /** Hvorfor punktet ikke kan fjernes uten at det gjelder alle, eller tomt. */
  locked?(text: string): string;
}
export const pickMap = (o: Ask): Promise<Picked | null> => new Promise(done => {
  const D = $<HTMLDialogElement>('kart'), field = (id: string) => $<HTMLInputElement>(id); let pin: { lat: number; lon: number } | null = null, today = '', auto = !o.text, ask = 0, find = 0, out: Picked | null = null;
  D.innerHTML = `<form method="dialog"><h2>${esc(o.title)}</h2>
    <div class="kq"><input id="kq" type="search" placeholder="Søk etter et sted" aria-label="Søk etter et sted" autocomplete="off" value="${esc(o.text)}"><button type="button" id="ks">Søk</button></div><div id="kr" class="kr" hidden></div>
    <div id="km"></div>
    ${o.words ? `<label>Ord i navnet<select id="kn">${o.words.map(w => `<option${w === o.text ? ' selected' : ''}>${esc(w)}</option>`).join('')}</select></label>` : `<label>Stedet slik det skal stå<input id="kn" autocomplete="off" value="${esc(o.text)}"></label>`}
    <div id="kd" class="note" aria-live="polite"></div><div id="kc" class="chips"></div><label class="ck"><input type="checkbox" id="ku">Usikker plassering</label><label class="ck" id="kaL"><input type="checkbox" id="ka"><span></span></label><p id="kf" class="note" hidden></p><p class="warn" id="kx" hidden></p>
    <div class="end"><button type="button" id="kdel">Fjern fra kartet</button><button type="button" id="kno">Avbryt</button><button class="pri">Bruk stedet</button></div></form>`;
  const text = () => tidy(field('kn').value), K = slippy($('km'), { label: 'Kart. Klikk for å velge et punkt. Piltastene flytter kartet, pluss og minus zoomer, og Enter velger midten.',
    over: '<svg id="kp" viewBox="0 0 30 40" hidden aria-hidden="true"><path d="M15 39C15 39 28 23 28 14A13 13 0 1 0 2 14C2 23 15 39 15 39Z"/><circle cx="15" cy="14" r="5"/></svg>', tap: (lat, lon) => put(lat, lon),
    paint(l, t, W) { const p = $('kp'); p.toggleAttribute('hidden', !pin); if (pin) p.style.transform = `translate(${toX(pin.lon) * W - l - 15}px,${toY(pin.lat) * W - t - 39}px)`; } }), { draw, go, layer } = K;
  const err = (s = '') => { $('kx').textContent = s; $('kx').hidden = !s; };
  // Det som gjelder for navnet som står der nå: hvem som deler det, og om det har et punkt fra før.
  function about() { const t = text(), s = o.info?.(t) || '', all = o.all?.(t) || ''; $('kf').textContent = s; $('kf').hidden = !s; $('kaL').hidden = !all; $('kaL').lastElementChild!.textContent = all; $('kdel').hidden = !o.at?.(t); }
  function named(s: string): void { today = s; $('kd').textContent = !pin ? 'Klikk i kartet, eller søk etter stedet.' : `På kartet: ${s || `${pin.lat.toFixed(4)}, ${pin.lon.toFixed(4)}`}`; if (auto && !o.words) { field('kn').value = s; about(); } for (const b of $('kc').children as HTMLCollectionOf<HTMLElement>) b.setAttribute('aria-pressed', `${b.dataset.near === s}`); }
  const chips = (l: string[]) => { $('kc').innerHTML = l.map(s => `<button type="button" data-near="${esc(s)}" aria-pressed="${s === today}">${esc(s)}</button>`).join(''); };
  // Nytt punkt. Er navnet kjent (fra et søk), brukes det, ellers hentes navnene rundt punktet.
  async function put(lat: number, lon: number, name?: string): Promise<void> {
    pin = { lat: num(lat), lon: num(lon) }; err(); chips([]); named(name || ''); draw(); const me = ++ask; if (!name) $('kd').textContent = 'Henter stedsnavn …';
    let l: string[] | null = null; try { l = await nearby(pin.lat, pin.lon); } catch {} if (me !== ask || !D.open) return;
    const first = text().split(',')[0].toLowerCase(); if (!name) named((l || []).find(s => first && s.split(',')[0].toLowerCase() === first) || l?.[0] || ''); chips(name ? [name, ...(l || []).filter(s => s !== name)] : l || []); if (l === null && !name) $('kd').textContent += '. Stedsnavnene kunne ikke hentes.';
  }
  function show(t: string): void { const a = o.at?.(t); ask++; chips([]); if (a) { pin = { lat: a.lat, lon: a.lon }; named(a.name || ''); field('ku').checked = !!a.u; go(a.lat, a.lon, 13); } else { pin = null; named(''); field('ku').checked = false; draw(); } }
  async function seek(): Promise<void> {
    const q = tidy(field('kq').value), R = $('kr'), me = ++find; if (!q) return; R.hidden = false; R.textContent = 'Søker …';
    let l: Hit[] | null; try { l = await search(q); } catch { l = null; } if (me !== find || !D.open) return;
    R.innerHTML = !l ? 'Søket virket ikke. Er du på nett?' : l.length ? l.map((r, i) => `<button type="button" data-hit="${i}"><b>${esc(r.name)}</b> <small>${esc(r.sub)}</small></button>`).join('') : 'Fant ikke stedet. Prøv en annen skrivemåte.';
    R.onclick = e => { const b = (e.target as Element).closest<HTMLElement>('[data-hit]'); if (!b) return; const r = l![+b.dataset.hit!]; R.hidden = true; if (!norway(r.lat, r.lon) && K.lay === 'topo') layer('osm'); go(r.lat, r.lon, 13); put(r.lat, r.lon, r.name); };
  }
  $('ks').onclick = seek; $('kq').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); seek(); } };
  $('kc').onclick = e => { const s = (e.target as HTMLElement).dataset.near; if (s) named(s); };
  $('kn').oninput = () => { auto = !o.words && !text(); err(); if (o.words) show(text()); about(); };
  $('kno').onclick = () => D.close(); $('kdel').onclick = () => { const no = !field('ka').checked && o.locked?.(text()); if (no) return err(no); out = { text: text(), remove: true, all: field('ka').checked } as Picked; D.close(); };
  D.querySelector('form')!.onsubmit = e => { e.preventDefault(); const t = text(); if (!pin) return err('Klikk i kartet for å velge et punkt.'); if (!t) return err('Skriv hva stedet skal hete.'); out = { text: t, ...pin, name: today, u: field('ku').checked, all: !$('kaL').hidden && field('ka').checked }; D.close(); };
  D.onclose = () => { K.stop(); ask++; find++; D.innerHTML = ''; done(out); };
  const at = o.at?.(tidy(o.text)), c = at || o.near; D.showModal(); if (c && !norway(c.lat, c.lon)) layer('osm'); if (c) go(c.lat, c.lon, at ? 13 : 10); show(tidy(o.text)); about(); $('kq').focus(); field('kq').select();
});
