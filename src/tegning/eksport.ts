import { BASE, STONE } from '../flate/farger.ts';
import { toGedcom } from '../kjerne/gedcom.ts';
import { layout } from '../kjerne/plassering.ts';
import { openDialog } from '../tilstand/dialog.ts';
import { lager } from '../tilstand/lager.ts';
import { toast } from '../tilstand/melding.ts';
import { $, PAPER, T, tre } from './felles.ts';
import { box } from './kamera.ts';
import { GRAIN, lead } from './korning.ts';
import { card, tag } from './kort.ts';
import { geo, limb, target, thin, yearRings, pairBox, pairs } from './linjer.ts';
import { ringPath, taper } from './strek.ts';
import { coupleOnLine, onLine, relatives } from './utsnitt.ts';
import { can } from './visning.ts';
import { imagesIn, lostText, packTree } from '../tilstand/bilder.ts';
import { prepareSend } from '../tilstand/deling.ts';
import type { Id } from '../kjerne/typer.ts';
import type { Direct, Pt } from './felles.ts';
import type { Shape } from './kort.ts';
import { atEnd } from './valg.ts';

// ---------- Eksport ----------
export const fname = (x: string): string => (T().name.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'Slektstre') + '.' + x;
export function give(name: string, data: string | Blob): boolean {
  const a = document.createElement('a'), url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type: 'application/octet-stream' }));
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); return true;
}
// Uthevinger følger med i eksporten: slektskap, koblinger og rett linje i et utsnitt. En person som bare er valgt, merkes ikke.
interface Mark { o: number; lit?: boolean; fill?: string }
const look = (p: Id, d: Direct | null): Mark => lager.duo ? { o: lager.duo.people.has(p) ? 1 : .16, lit: atEnd(lager.duo, p) } : { o: 1, lit: !!d && onLine(d, p), ...(p === d?.p ? { fill: '#f6e9f1' } : {}) };
const lineLook = (u: Id, k: Id | null, d: Direct | null): Mark => { const lit = lager.duo ? k ? lager.duo.lines.has(u + '|' + k) : lager.duo.couples.has(u) : !!d && (k ? onLine(d, k) : coupleOnLine(d, u)); return { o: lit || !lager.duo ? 1 : .12, lit }; };
interface Scene { S: Shape[]; x: number; y: number; w: number; h: number }
function scene(): Scene {
  if (!tre.L) tre.L = layout(T(), lager.hid, lager.start);
  const q = target(), b = box(q), m = 60, C = PAPER, S: Shape[] = [], rg = lager.fan && tre.L.fan!.ring ? yearRings(C) : [];
  if (rg.length) { const r = Math.max(...rg.filter(e => e.t === 'text').map(e => e.x)); b.a = Math.min(b.a, -r); b.b = Math.max(b.b, r); b.c = Math.min(b.c, -r); }
  const X = b.a - m, Y = b.c - m - 70, w = Math.max(b.b - b.a + 2 * m, 520), h = b.d - b.c + 2 * m + 70, x0 = X - (w - (b.b - b.a + 2 * m)) / 2;
  S.push({ t: 'text', x: x0 + w / 2, y: Y + 74, s: T().name, size: 40, w: 400, fill: C.ink, font: 'Marcellus, Georgia, serif' }, ...rg);
  const d = lager.scope?.p && !lager.duo ? relatives(lager.scope.p) : null, plain = lager.hand ? C.bly : STONE;
  for (const l of pairs()) S.push({ t: 'rect', ...pairBox(l, q), r: 16, fill: C.pair, stroke: C.pairLine, sw: 1, al: lager.duo ? .3 : 1 });
  for (const u in T().unions) {
    const g = geo(u, q); if (!g) continue; const v = T().unions[u], m = lineLook(u, null, d), c = m.lit ? BASE : plain, al = m.o;
    const kids = g.kids.map(k => ({ k, m: lineLook(u, k.k, d) })).sort((a, b) => +!!a.m.lit - +!!b.m.lit); // De som er merket, ligger øverst.
    for (const { k, m } of kids) S.push({ t: 'path', x: 0, y: 0, d: taper(k.P, limb(u)), fill: m.lit ? BASE : plain, al: m.o });
    if (g.cpl) S.push({ t: 'path', x: 0, y: 0, d: g.cpl, stroke: c, sw: thin(2.6), dash: v.ex ? '4 5' : '', al });
    if (!g.ring) continue; S.push({ t: 'circle', al, x: g.x, y: g.y, r: 5, fill: v.ex ? C.bg : lager.hand && !m.lit ? C.lead : c, ...(lager.hand ? {} : { stroke: c, sw: 2 }) });
    if (lager.hand) S.push({ t: 'path', al, x: g.x, y: g.y, d: ringPath(0, 0, 5, 'o' + u), stroke: c, sw: 1.5 });
  }
  for (const p in q) { const l = look(p, d); S.push(...card(p, C).map(e => ({ ...e, ...(e.cls === 'bx' ? { fill: l.fill || e.fill, ...(l.lit ? { stroke: BASE, sw: 3 } : {}) } : {}), al: l.o, x: e.x + q[p].x, y: e.y + q[p].y, cls: '' }) as Shape)); }
  return { S, x: x0, y: Y, w, h };
}
const svgText = (s: Scene): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${s.x} ${s.y} ${s.w} ${s.h}" width="${s.w}" height="${s.h}" font-family="Figtree, 'Segoe UI', Arial, sans-serif">${lager.hand ? `<defs>${lead.light}</defs>` : ''}<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" fill="#ffffff"/>${s.S.map(tag).join('')}</svg>`;
async function raster(s: Scene, cw: number, ch: number): Promise<HTMLCanvasElement> {
  await Promise.all([document.fonts.load('600 14px Figtree'), document.fonts.load('400 13px Figtree'), document.fonts.load('40px Marcellus')]).catch(() => {});
  const c = document.createElement('canvas'); c.width = Math.round(cw); c.height = Math.round(ch); const g = c.getContext('2d'); if (!g) throw 0;
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); const k = Math.min(cw / s.w, ch / s.h); g.translate((cw - s.w * k) / 2, (ch - s.h * k) / 2); g.scale(k, k); g.translate(-s.x, -s.y); g.lineCap = 'round'; g.textAlign = 'center';
  const bly = lager.hand ? g.createPattern(lead.tile, 'repeat') : null; bly?.setTransform(new DOMMatrix().scale(GRAIN / lead.n));
  for (const e of s.S) {
    const al = g.globalAlpha = e.al ?? 1; if (e.t === 'text') { g.fillStyle = e.fill; g.font = `${e.w} ${e.size}px ${e.font || 'Figtree, sans-serif'}`; g.fillText(e.s, e.x, e.y); continue; }
    const P = new Path2D(); if (e.t === 'path') P.addPath(new Path2D(e.d), new DOMMatrix([1, 0, 0, 1, e.x || 0, e.y || 0])); if (e.t === 'rect') P.roundRect(e.x, e.y, e.w, e.h, e.r); if (e.t === 'circle') P.arc(e.x, e.y, e.r, 0, 7);
    if (e.fill) { g.fillStyle = e.fill.startsWith('url') ? bly! : e.fill; g.fill(P); } if (e.stroke) { g.globalAlpha = al * (e.op || 1); g.strokeStyle = e.stroke.startsWith('url') ? bly! : e.stroke; g.lineWidth = e.sw!; g.setLineDash(e.dash ? e.dash.split(' ').map(Number) : []); g.stroke(P); g.globalAlpha = 1; }
  }
  return c;
}
const blob = (c: HTMLCanvasElement, t: string, q?: number): Promise<Blob> => new Promise((r, j) => c.toBlob(b => b ? r(b) : j(0), t, q));
const PAPERS: Record<string, Pt> = { A4: [210, 297], A3: [297, 420], A2: [420, 594], A1: [594, 841] };
export async function pdf(size: string): Promise<Blob> {
  const s = scene(); let [a, b] = PAPERS[size]; if (s.w > s.h) [a, b] = [b, a]; const mg = 8, iw = a - 2 * mg, ih = b - 2 * mg, d = Math.min(300 / 25.4, 9000 / Math.max(iw, ih));
  return pdfOf(await raster(s, iw * d, ih * d), a, b, mg);
}
async function pdfOf(c: HTMLCanvasElement, a: number, b: number, mg = 0): Promise<Blob> { // Et lerret på én side på a x b mm.
  const iw = a - 2 * mg, ih = b - 2 * mg, j = new Uint8Array(await (await blob(c, 'image/jpeg', .93)).arrayBuffer()), pt = (v: number) => (v * 72 / 25.4).toFixed(2), en = new TextEncoder(), parts: Uint8Array<ArrayBuffer>[] = [], off: number[] = []; let n = 0;
  const w = (x: string | Uint8Array<ArrayBuffer>) => { const y = typeof x === 'string' ? en.encode(x) : x; parts.push(y); n += y.length; }, obj = (i: number, f: () => void) => { off[i] = n; w(`${i} 0 obj\n`); f(); w('\nendobj\n'); };
  const cs = `q ${pt(iw)} 0 0 ${pt(ih)} ${pt(mg)} ${pt(mg)} cm /I Do Q`; w('%PDF-1.4\n');
  obj(1, () => w('<</Type/Catalog/Pages 2 0 R>>')); obj(2, () => w('<</Type/Pages/Kids[3 0 R]/Count 1>>')); obj(3, () => w(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${pt(a)} ${pt(b)}]/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>`));
  obj(4, () => { w(`<</Type/XObject/Subtype/Image/Width ${c.width}/Height ${c.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${j.length}>>stream\n`); w(j); w('\nendstream'); }); obj(5, () => w(`<</Length ${cs.length}>>stream\n${cs}\nendstream`));
  const x = n; w(`xref\n0 6\n0000000000 65535 f \n${off.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}
export async function exporter(x: string): Promise<unknown> {
  if (x === 'open') return $('file').click(); if (x === 'hent') return $('hent').click(); if (x === 'merge') return can() && $('merge').click();
  if (!T() || !Object.keys(T().people).length) return toast('Treet er tomt.');
  try {
    if (x === 'send') { let r; try { r = await prepareSend(); } catch (e) { return toast(typeof e === 'string' ? e : 'Klarte ikke å lage filen.'); } if (give(fname(`deling-${new Date().toISOString().slice(0, 10)}.json`), r.file)) toast(`Filen er lastet ned. Legg den ved en e-post, og be den andre velge «Hent fra en annen» under «Fil». ${r.lost}`.trim()); return; }
    if (x === 'json') { const { file, missing } = await packTree(T()); if (missing) toast(lostText(missing)); return give(fname('json'), file); }
    if (x === 'ged' && imagesIn(T()).length) toast('GEDCOM kan ikke ha bilder i seg. Bruk JSON for en kopi med alt.');
    if (x === 'ged') return give(fname('ged'), toGedcom(T()));
    if (lager.view !== 'tree' || !tre.L) tre.L = layout(T(), lager.hid, lager.start);
    if (x === 'svg') return give(fname('svg'), svgText(scene()));
    if (x === 'png') { const s = scene(), k = Math.min(2, 12000 / s.w, 12000 / s.h); return give(fname('png'), await blob(await raster(s, s.w * k, s.h * k), 'image/png')); }
    openDialog({ k: 'pdf', sizes: Object.keys(PAPERS), async ok(z) { try { give(fname('pdf'), await pdf(z)); } catch { toast('Klarte ikke å lage PDF-en. Prøv en mindre papirstørrelse.'); } } });
  } catch { toast('Klarte ikke å lage filen.'); }
}
