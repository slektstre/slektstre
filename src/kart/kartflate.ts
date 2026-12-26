import { pref } from '../tilstand/pref.ts';
import { toLat, toLon, toX, toY } from './stedsnavn.ts';

const S = 256; // Kartbildene er S x S piksler.
const LAYERS = {
  topo: { name: 'Kartverket', max: 18, url: (z: number, x: number, y: number) => `https://cache.kartverket.no/v1/wmts/1.0.0/topo/default/webmercator/${z}/${y}/${x}.png`, by: '© <a href="https://www.kartverket.no/" target="_blank" rel="noopener">Kartverket</a>' },
  osm: { name: 'OpenStreetMap', max: 19, url: (z: number, x: number, y: number) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`, by: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap-bidragsytere</a>' },
};
type Layer = keyof typeof LAYERS;

// Kartflaten som velgeren og stedskartet deler: kartbilder, flytting, zoom og bytte av kart.
export interface Options {
  /** Kartet det åpner med, og markup over kartbildene. */
  lay?: Layer; over?: string; label: string;
  /** Kalles når kartet tegnes: hjørnet (l, t) og verdens bredde W i piksler. */
  paint?(l: number, t: number, W: number): void;
  tap?(lat: number, lon: number): void;
}
export type Slippy = ReturnType<typeof slippy>;
export function slippy(M: HTMLElement, o: Options) {
  M.innerHTML = `<div class="kt"></div>${o.over || ''}<div class="kz"><button type="button" class="ki" aria-label="Zoom inn">+</button><button type="button" class="ko" aria-label="Zoom ut">−</button></div>
    <div class="kl">${Object.entries(LAYERS).map(([k, l]) => `<button type="button" data-lay="${k}">${l.name}</button>`).join('')}</div><div class="kb"></div><div class="ke" hidden>Kartet kan ikke hentes. Er du på nett?</div>`;
  M.classList.add('km'); M.tabIndex = 0; M.setAttribute('role', 'application'); M.setAttribute('aria-label', o.label);
  const q = (s: string) => M.querySelector<HTMLElement>(s), tiles = new Map<string, HTMLImageElement>(), size = () => S * 2 ** z, px = () => ({ w: M.clientWidth, h: M.clientHeight }), lim = (y: number) => Math.max(0, Math.min(1, y)), wrap = (x: number) => (x % 1 + 1) % 1;
  let z = 5, x = toX(12), y = toY(64.5), lay: Layer = 'topo', raf = 0, wheel = 0, okTiles = 0, badTiles = 0, hold: { id: number; a: number; b: number; x: number; y: number; on: boolean; far: boolean } | null = null;
  function paint() {
    raf = 0; const { w, h } = px(), n = 2 ** z, W = size(), l = x * W - w / 2, t = y * W - h / 2, want = new Set<string>(); if (!w || !h) return;
    for (let j = Math.max(0, Math.floor(t / S)); j <= Math.min(n - 1, Math.floor((t + h) / S)); j++) for (let i = Math.floor(l / S); i <= Math.floor((l + w) / S); i++) {
      const k = [lay, z, i, j].join('/'); want.add(k); let e = tiles.get(k);
      if (!e) {
        const im = e = new Image(S, S); im.alt = ''; im.draggable = false; im.onload = () => { okTiles++; im.style.opacity = '1'; const w = q('.ke'); if (w) w.hidden = true; };
        im.onerror = () => { im.style.visibility = 'hidden'; const w = q('.ke'); if (++badTiles > 3 && !okTiles && w) w.hidden = false; }; im.src = LAYERS[lay].url(z, (i % n + n) % n, j); tiles.set(k, im); q('.kt')!.append(im);
      }
      e.style.transform = `translate(${Math.round(i * S - l)}px,${Math.round(j * S - t)}px)`;
    }
    for (const [k, e] of tiles) if (!want.has(k)) { e.remove(); tiles.delete(k); }
    o.paint?.(l, t, W);
  }
  const draw = () => { raf ||= requestAnimationFrame(paint); };
  const zoom = (d: number, a = px().w / 2, b = px().h / 2) => { const { w, h } = px(), n = Math.max(3, Math.min(LAYERS[lay].max, z + d)); if (n === z) return; const X = x + (a - w / 2) / size(), Y = y + (b - h / 2) / size(); z = n; x = X - (a - w / 2) / size(); y = lim(Y - (b - h / 2) / size()); draw(); };
  const go = (lat: number, lon: number, n?: number) => { x = toX(lon); y = toY(lat); z = Math.min(n ?? z, LAYERS[lay].max); draw(); };
  // Hele utvalget av punkter i bildet, med luft rundt. Ett punkt alene vises på nært hold.
  function fit(l: { lat: number; lon: number }[], max = 13, pad = 60): void {
    if (!l.length) return; const X = l.map(p => toX(p.lon)), Y = l.map(p => toY(p.lat)), a = Math.min(...X), b = Math.max(...X), c = Math.min(...Y), d = Math.max(...Y), { w, h } = px();
    x = (a + b) / 2; y = (c + d) / 2; z = Math.max(3, Math.min(max, LAYERS[lay].max, Math.floor(Math.log2(Math.min(Math.max(80, w - 2 * pad) / Math.max(b - a, 1e-9), Math.max(80, h - 2 * pad) / Math.max(d - c, 1e-9)) / S)))); draw();
  }
  const layer = (k: string) => { lay = k in LAYERS ? k as Layer : 'topo'; z = Math.min(z, LAYERS[lay].max); okTiles = badTiles = 0; q('.ke')!.hidden = true; q('.kb')!.innerHTML = LAYERS[lay].by; for (const b of M.querySelectorAll<HTMLElement>('[data-lay]')) b.setAttribute('aria-pressed', `${b.dataset.lay === lay}`); draw(); };
  // Et drag kan begynne på en markør. Musen fanges først når den har flyttet seg, slik at et vanlig klikk når knappen.
  M.onpointerdown = e => { const b = (e.target as Element).closest('button,a'); if (e.button || hold || b && !b.matches('.mk')) return; hold = { id: e.pointerId, a: e.clientX, b: e.clientY, x, y, on: !!b, far: false }; if (!b) M.setPointerCapture(e.pointerId); };
  M.onpointermove = e => { if (hold?.id !== e.pointerId) return; if (!e.buttons) { hold = null; return; } const dx = e.clientX - hold.a, dy = e.clientY - hold.b; if (!hold.far && Math.hypot(dx, dy) < 5) return; if (!hold.far) { hold.far = true; M.setPointerCapture(e.pointerId); } x = hold.x - dx / size(); y = lim(hold.y - dy / size()); draw(); };
  M.onpointerup = e => { if (hold?.id !== e.pointerId) return; const { far, on } = hold; hold = null; if (far) { x = wrap(x); draw(); return; } if (on) return; const r = M.getBoundingClientRect(), { w, h } = px(), X = x + (e.clientX - r.left - M.clientLeft - w / 2) / size(), Y = y + (e.clientY - r.top - M.clientTop - h / 2) / size(); if (Y > 0 && Y < 1) o.tap?.(toLat(Y), toLon(wrap(X))); };
  M.onpointercancel = () => { hold = null; };
  M.onwheel = e => { e.preventDefault(); wheel += e.deltaMode ? e.deltaY * 30 : e.deltaY; if (Math.abs(wheel) < 60) return; const r = M.getBoundingClientRect(); zoom(wheel < 0 ? 1 : -1, e.clientX - r.left, e.clientY - r.top); wheel = 0; };
  M.onkeydown = e => { if (e.target !== M) return; const a = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key]; if (a) { x = wrap(x + a[0] * 80 / size()); y = lim(y + a[1] * 80 / size()); draw(); } else if (e.key === '+' || e.key === '-') zoom(e.key === '+' ? 1 : -1); else if (e.key === 'Enter' && o.tap) o.tap(toLat(y), toLon(wrap(x))); else return; e.preventDefault(); };
  q('.ki')!.onclick = () => zoom(1); q('.ko')!.onclick = () => zoom(-1); q('.kl')!.onclick = e => { const k = (e.target as HTMLElement).dataset.lay; if (k) { pref.set('map', k); layer(k); } };
  const ro = new ResizeObserver(draw); ro.observe(M); layer(o.lay || pref.get('map', 'topo'));
  return { draw, zoom, go, fit, layer, get lay() { return lay; }, get z() { return z; }, get x() { return x; }, stop() { ro.disconnect(); cancelAnimationFrame(raf); raf = 0; tiles.clear(); M.innerHTML = ''; } };
}
