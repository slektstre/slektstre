// Regning med punkter i kartet, og stedsnavn fra Kartverket og OpenStreetMap. Bare nettet, ingen DOM.
import type { Raw } from '../kjerne/typer.ts';

// Kartet regnes i verdenskoordinater fra 0 til 1 (Web Mercator).
export const toX = (lon: number): number => (lon + 180) / 360, toY = (lat: number): number => { const s = Math.sin(Math.max(-85, Math.min(85, lat)) * Math.PI / 180); return .5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };
export const toLon = (x: number): number => x * 360 - 180, toLat = (y: number): number => Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180 / Math.PI;
export const norway = (lat: number, lon: number): boolean => lat > 57.5 && lat < 81.5 && lon > 4 && lon < 32;
export const tidy = (s: unknown): string => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 200), num = (x: number): number => +x.toFixed(6);
async function get(url: string): Promise<Raw> { const r = await fetch(url, { signal: AbortSignal.timeout(12000) }); if (r.status === 404 || r.status === 400) return null; if (!r.ok) throw r.status; return r.json(); }

// Navn nær et punkt, gårder og bygder først. Tom liste utenfor Norge.
const RANK = [/^(Gard|Navnegard|Bruk|Grend|Tettsted|Tettbebyggelse|By|Bydel|Bygdelag \(bygd\)|Kirke|Gammel bosettingsplass)$/, /^(Eiendom|Boligfelt|Adressenavn|Øy i sjø|Halvøy i sjø|Seter\/støl)$/];
export async function nearby(lat: number, lon: number): Promise<string[]> {
  if (!norway(lat, lon)) return [];
  const at = `nord=${lat}&ost=${lon}&koordsys=4258`, [n, k] = await Promise.all([get(`https://ws.geonorge.no/stedsnavn/v1/punkt?${at}&radius=1000&treffPerSide=200`), get(`https://api.kartverket.no/kommuneinfo/v1/punkt?${at}`).catch(() => null)]);
  const kom = k?.kommunenavnNorsk || k?.kommunenavn || '', seen = new Set<string>(), rank = (t: string) => { const i = RANK.findIndex(r => r.test(t)); return i < 0 ? 2 : i; };
  return (n?.navn as Raw[] || []).map((x): { s: string; r: number; d: number } => ({ s: x.stedsnavn?.[0]?.skrivemåte, r: rank(x.navneobjekttype), d: x.meterFraPunkt })).filter(x => x.s).sort((a, b) => a.r - b.r || a.d - b.d).map(x => kom && x.s !== kom ? `${x.s}, ${kom}` : x.s).filter(s => !seen.has(s) && seen.add(s)).slice(0, 6);
}
// Søk i stedsnavnregisteret. Finnes det ikke der, søkes det i OpenStreetMap, som har hele verden.
export interface Hit { name: string; sub: string; lat: number; lon: number }
export async function search(q: string): Promise<Hit[]> {
  const seen = new Set<string>(), r = await get(`https://ws.geonorge.no/stedsnavn/v1/navn?sok=${encodeURIComponent(q)}&fuzzy=true&treffPerSide=60`), rank = (t: string) => /^(By|Tettsted|Kommune|Annen administrativ inndeling)$/.test(t) ? -1 : (i => i < 0 ? 2 : i)(RANK.findIndex(x => x.test(t))), eq = (s: string) => s.toLowerCase() === q.split(',')[0].trim().toLowerCase() ? 0 : 1;
  const l = (r?.navn as Raw[] || []).filter(x => x.representasjonspunkt).map(x => { const k = x.kommuner?.length === 1 ? x.kommuner[0].kommunenavn : '', s = x.skrivemåte; return { name: k && k !== s ? `${s}, ${k}` : s, sub: x.navneobjekttype, lat: x.representasjonspunkt.nord, lon: x.representasjonspunkt.øst, o: eq(s) * 10 + rank(x.navneobjekttype) }; }).sort((a, b) => a.o - b.o).filter(x => { const k = x.name + x.sub; return !seen.has(k) && seen.add(k); }).slice(0, 12);
  if (l.length) return l;
  return (await get(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=8&accept-language=nb&q=${encodeURIComponent(q)}`) as Raw[] || []).map((x): Hit => { const p: string[] = x.display_name.split(', '); return { name: [...new Set([p[0], p.at(-1)])].join(', '), sub: p.slice(1).join(', '), lat: +x.lat, lon: +x.lon }; });
}
