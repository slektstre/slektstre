import { STONE, tone } from '../flate/farger.ts';
import { bond } from '../flate/tekst.ts';
import { other } from '../kjerne/modell.ts';
import { full, layout } from '../kjerne/plassering.ts';
import { connect } from '../tilstand/endringer.ts';
import { lager } from '../tilstand/lager.ts';
import { $, SCREEN, T, calm, esc, nm, pair, rowAt, sideways, size, span, tre } from './felles.ts';
import { box, camApply, fitCam, keepIn, room } from './kamera.ts';
import { cardTags, marked, tag } from './kort.ts';
import { fanBand, geo, hiddenKids, limb, pairBox, pairs, target, thin, upAt, yearRings } from './linjer.ts';
import { ringPath, taper } from './strek.ts';
import { timeClose, timeSetup } from './tidslinje.ts';
import { gens, scopeApply } from './utsnitt.ts';
import { duoMark, inspect } from './valg.ts';
import { placesChanged } from '../kart/stedskart.ts';
import type { Id, Layout } from '../kjerne/typer.ts';
import type { DrawOptions } from '../tilstand/endringer.ts';
import type { Kid, Spots } from './felles.ts';

function paint(): void {
  const f = full(T()); tre.fullG = {}; tre.fullX = {}; for (const p in f.pos) { tre.fullG[p] = f.pos[p].g; tre.fullX[p] = f.pos[p].x; } tre.maxGen = f.rows.length;
}
export function draw({ pivot = lager.sel, fit = false, from = null, whole = false }: DrawOptions = {}): void {
  if (lager.view !== 'tree' || !T()) return;
  const ids = Object.keys(T().people); $('empty').hidden = !!ids.length || !lager.ready; $('bar').hidden = !ids.length;
  if (!ids.length) { ['nodes', 'links', 'pairs', 'bands'].forEach(i => $(i).innerHTML = ''); tre.els.clear(); tre.pairs = []; tre.linkEls.clear(); tre.cur = {}; $('acts').hidden = true; return; }
  if (lager.start && !T().people[lager.start]) lager.start = null;
  scopeApply(); const old = tre.cur; tre.L = layout(T(), lager.hid, lager.start); const to = target(), src: Spots = {};
  const seed = (p: Id) => { const pu = tre.L.ix.par[p]; for (const x of [from, ...(pu ? T().unions[pu].partners : []), ...tre.L.ix.un[p].map(u => other(T(), u, p)), pivot]) if (x && old[x]) return old[x]; };
  for (const p in to) src[p] = old[p] || seed(p) || to[p];

  $('nodes').innerHTML = Object.keys(to).map(p => {
    const pu = tre.L.ix.par[p], shut = pu && !tre.L.pos[T().unions[pu].partners[0]];
    return `<g class="n${p === lager.sel ? ' sel' : ''}" data-p="${esc(p)}" tabindex="0" role="button" aria-label="${esc(nm(p) + ' ' + span(p) + (marked(p) ? ', har kilder, bilder eller lenker' : ''))}"><g class="in">${cardTags(p)}</g>${pu ? `<g class="upb tg${shut ? ' shut' : ''}" data-up="${esc(p)}" transform="translate(${upAt(p, to[p])})"><title>${shut ? 'Vis foreldre' : 'Skjul foreldre'}</title><circle r="16" fill="transparent"/><circle r="11" fill="var(--card)" stroke="var(--line)" stroke-width="1.5"/><path d="${shut ? 'M-5 0H5M0 -5V5' : 'M-5 0H5'}" stroke="var(--ink)" stroke-width="1.8"/></g>` : ''}</g>`;
  }).join('');
  $('nodes').classList.toggle('big', ids.length > 250);
  tre.els = new Map([...$('nodes').children as HTMLCollectionOf<SVGGElement>].map(e => [e.dataset.p!, e]));
  tre.linkEls = new Map(); let h = '';
  for (const u in T().unions) {
    const g = geo(u, to); if (!g) continue; const v = T().unions[u], c = lager.hand ? SCREEN.bly : tone(STONE), n = v.children.length, hk = hiddenKids(u);
    const tip = bond(v).join('. ');
    h += `<g data-u="${esc(u)}">${g.kids.map(k => `<path class="kid" data-k="${esc(k.k)}" style="fill:${c}"/>`).join('')}${g.cpl ? `<g class="cpl"><title>${esc(tip || 'Par')}</title><path stroke="${c}" stroke-width="${thin(2.6)}"${v.ex ? ' stroke-dasharray="4 5"' : ''}/>${g.ring ? (lager.hand ? `<path class="ring" d="${ringPath(0, 0, 5, 'o' + u)}" style="fill:${v.ex ? 'var(--bg)' : SCREEN.lead}" stroke="${c}" stroke-width="1.5"/>` : `<circle class="ring" r="5" fill="${v.ex ? 'var(--bg)' : c}" stroke="${c}" stroke-width="2"/>`) : ''}</g>` : ''}${n ? `<g class="tg" data-dn="${esc(u)}" tabindex="0" role="button" aria-label="${hk ? 'Vis' : 'Skjul'} barna til ${esc(pair(u))}"><circle r="17" fill="transparent"/><circle r="${hk ? 14 : 9}" fill="${hk ? STONE : 'var(--card)'}" stroke="${hk ? STONE : 'var(--line)'}" stroke-width="1.5"/>${hk ? `<text y="4.5" font-size="13" font-weight="600" text-anchor="middle" fill="#fff">+${hk}</text>` : `<path d="M-4 0H4" stroke="var(--soft)" stroke-width="1.8"/>`}</g>` : ''}</g>`;
  }
  $('links').innerHTML = h;
  for (const e of $('links').children as HTMLCollectionOf<SVGGElement>) tre.linkEls.set(e.dataset.u!, { kids: Object.fromEntries([...e.querySelectorAll<Kid>('.kid')].map(k => [k.dataset.k!, k])), cpl: e.querySelector('.cpl path'), ring: e.querySelector('.ring'), tg: e.querySelector('.tg'), cg: e.querySelector('.cpl') });
  const l = pairs(); $('pairs').innerHTML = l.map(() => '<rect rx="16"/>').join(''); tre.pairs = l.map((l, i) => ({ l, e: $('pairs').children[i] }));
  const side = sideways(), { W, H } = size(), xs = Object.values(to).map(q => side ? q.y : q.x), a = Math.min(...xs) - 4000, w = Math.max(...xs) - a + 4000;
  $('bands').innerHTML = lager.fan && tre.L.fan!.ring ? yearRings(SCREEN).map(tag).join('') : !lager.bands ? '' : lager.fan ? tre.L.fan!.R.map((r, g) => g % 2 ? fanBand(r, 196) : '').join('') : tre.L.rows.map((_, g) => g % 2 ? '' : side ? `<rect y="${a}" height="${w}" x="${rowAt(g) - W / 2 - 26}" width="${W + 52}" fill="var(--band)"/>` : `<rect x="${a}" width="${w}" y="${rowAt(g) - H / 2 - 26}" height="${H + 52}" fill="var(--band)"/>`).join('');

  // Den valgte personen blir stående i ro mens resten av treet flytter seg.
  duoMark();
  if (whole && !lager.sel && $('time').hidden) { const r = room(), b = Object.keys(old).length ? box(old) : null, { x, y, k } = tre.cam; if (!b || b.a * k + x >= 0 && b.b * k + x <= r.w && b.c * k + y >= 0 && b.d * k + y <= r.h + 76) fit = true; }
  const c0 = { ...tre.cam }; let c1 = { ...tre.cam };
  const pv = [pivot, from].find(p => p && old[p] && to[p]);
  if (fit) c1 = fitCam(fit === true ? to : Object.fromEntries([...fit].filter(p => to[p]).map(p => [p, to[p]]))); else if (pv) { c1.x += (old[pv].x - to[pv].x) * tre.cam.k; c1.y += (old[pv].y - to[pv].y) * tre.cam.k; if (lager.sel && to[lager.sel]) c1 = keepIn(c1, to[lager.sel]); }
  cancelAnimationFrame(tre.anim);
  const step = (e: number) => { const q: Spots = {}; for (const p in to) q[p] = { x: src[p].x + (to[p].x - src[p].x) * e, y: src[p].y + (to[p].y - src[p].y) * e }; tre.cam = { x: c0.x + (c1.x - c0.x) * e, y: c0.y + (c1.y - c0.y) * e, k: c0.k + (c1.k - c0.k) * e }; place(q); };
  if (calm || ids.length > 500 || !Object.keys(old).length) step(1);
  else { const t0 = performance.now(), run = (t: number) => { const s = Math.min(1, Math.max(0, (t - t0) / 420)); step(1 - (1 - s) ** 3); if (s < 1) tre.anim = requestAnimationFrame(run); }; step(0); tre.anim = requestAnimationFrame(run); }
  levels(); gens(); if (!$('time').hidden) timeSetup();
}
export function place(q: Spots): void {
  tre.cur = q; for (const p in q) tre.els.get(p)?.setAttribute('transform', `translate(${q[p].x} ${q[p].y})`);
  for (const { l, e } of tre.pairs) { const b = pairBox(l, q); e.setAttribute('x', String(b.x)); e.setAttribute('y', String(b.y)); e.setAttribute('width', String(b.w)); e.setAttribute('height', String(b.h)); }
  for (const [u, e] of tre.linkEls) {
    const g = geo(u, q); if (!g) continue;
    e.at = g; e.cpl?.setAttribute('d', g.cpl!); e.ring?.setAttribute('transform', `translate(${g.x} ${g.y})`); e.tg?.setAttribute('transform', `translate(${g.tx} ${g.ty})`);
    const w = limb(u); g.kids.forEach(k => { const c = e.kids[k.k]; if (c) { c.P = k.P; c.w = w; c.setAttribute('d', taper(k.P, w, c.grown ?? 1)); } });
  }
  camApply();
}
function levels(): void { $('gens').hidden = lager.fan && lager.ring; $('svg').classList.toggle('hand', lager.hand); }
// ---------- Endringer: resten ligger i src/tilstand/endringer.ts ----------
function redraw(opt?: DrawOptions): void {
  paint(); placesChanged(); draw(opt); inspect(); if (!Object.keys(T().people).length) $('empty').hidden = !lager.ready || lager.view !== 'tree';
}
connect({ draw: redraw, opened() { tre.cur = {}; tre.L = null as unknown as Layout; timeClose(true); } });
