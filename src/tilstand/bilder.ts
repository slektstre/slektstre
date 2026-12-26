// Bildene i notatene. Treet har bare navnet på dem (`img`), og selve bildene er filer i mappen `bilder/`, som `server/bilder.ts` lagrer.
// Navnet er en kontrollsum av innholdet, så det samme bildet lagres bare én gang. JSON-filen har bildene med i `bilder`.
import type { Img, Raw, Tree } from '../kjerne/typer.ts';

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif' };
const ID = /\b[0-9a-f]{32}\.(?:jpg|png|webp|gif|avif)\b/g, MAX = 50_000_000;

const url = (id: string) => `${import.meta.env.BASE_URL}bilder/${id}`;
const sum = async (b: Blob): Promise<string> => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await b.arrayBuffer()))].slice(0, 16).map(x => x.toString(16).padStart(2, '0')).join('');
async function write(id: string, b: Blob): Promise<void> { const r = await fetch(url(id), { method: 'PUT', body: b }); if (!r.ok) throw new Error(`Bildet ble ikke lagret (${r.status})`); }
const read = async (id: string): Promise<Blob | null> => { const r = await fetch(url(id)).catch(() => null); return r?.ok && r.headers.get('Content-Type')?.startsWith('image/') ? r.blob() : null; };

/** Lagrer et bilde slik det er. Filtyper nettleseren kan vise, men som vi ikke lagrer, blir JPG. Kaster en melding når det ikke går. */
export async function addImage(f: File): Promise<Img> {
  const navn = f.name.replace(/\.\w+$/, '').trim(); let m: ImageBitmap, b: Blob;
  try { m = await createImageBitmap(f); } catch { throw `«${f.name}» er ikke et bilde nettleseren kan vise. Bruk for eksempel JPG eller PNG.`; }
  if (EXT[f.type]) b = f;
  else { const c = new OffscreenCanvas(m.width, m.height), g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(m, 0, 0); b = await c.convertToBlob({ type: 'image/jpeg', quality: .95 }); }
  m.close(); if (b.size > MAX) throw `«${f.name}» er for stort. Grensen er 50 MB.`;
  const id = `${await sum(b)}.${EXT[b.type]}`;
  try { await write(id, b); } catch { throw 'Bildet kunne ikke lagres på disken. Kontroller at programmet er startet med «npm run dev».'; }
  return { id, ...(navn && navn !== 'image' ? { name: navn } : {}) }; // «image» er navnet utklippstavlen gir.
}
let moving: Promise<unknown> = Promise.resolve();
/** Adressen til bildet. Venter til bilder fra det gamle lageret er flyttet. */
export const imageUrl = (id: string): Promise<string> => moving.then(() => url(id));

export const imagesIn = (T: Tree): string[] => [...new Set(JSON.stringify(T).match(ID))];
const dataUrl = (b: Blob): Promise<string> => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = () => no(r.error); r.readAsDataURL(b); });
/** Treet som JSON-fil, med bildene i. `missing` er bildene som ikke ble funnet. */
export async function packTree(T: Tree): Promise<{ file: Blob; missing: number }> {
  const json = JSON.stringify({ format: 'slektstre', version: 1, ...T }, null, 2), parts: string[] = []; let missing = 0; await moving;
  for (const id of imagesIn(T)) { const b = await read(id); if (b) parts.push(`${parts.length ? ',' : ''}\n    "${id}": "${await dataUrl(b)}"`); else missing++; }
  return { file: new Blob(parts.length ? [json.slice(0, -2), ',\n  "bilder": {', ...parts, '\n  }\n}'] : [json], { type: 'application/octet-stream' }), missing };
}
/** Meldingen når bilder mangler i en fil, eller tomt. */
export const lostText = (n: number): string => n ? `${n === 1 ? 'Ett bilde' : `${n} bilder`} ble ikke funnet, og er ikke med i filen.` : '';
/** Lagrer bildene fra en JSON-fil. Svaret er hvor mange som ikke gikk. Innholdet må stemme med navnet. */
export async function unpack(raw: Raw): Promise<number> {
  let bad = 0;
  for (const [id, data] of Object.entries<Raw>(raw?.bilder && typeof raw.bilder === 'object' ? raw.bilder : {})) {
    try {
      const type = typeof data === 'string' && data.match(/^data:(image\/[a-z]+);base64,/)?.[1]; if (!type || !EXT[type]) throw 0;
      const b = await (await fetch(data)).blob(); if (`${await sum(b)}.${EXT[type]}` !== id) throw 0; await write(id, b);
    } catch { bad++; }
  }
  return bad;
}
/** Flytter bilder fra IndexedDB, der de lå først, til mappen. Et bilde fjernes derfra først når det er lagret som fil. */
export function moveOld(): void {
  moving = (async () => {
    if (!(await indexedDB.databases()).some(d => d.name === 'slekt-bilder')) return;
    const ask = <V>(r: IDBRequest<V>): Promise<V> => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    const D = await ask(indexedDB.open('slekt-bilder')); if (!D.objectStoreNames.contains('bilder')) { D.close(); return; }
    const at = (mode: IDBTransactionMode) => D.transaction('bilder', mode).objectStore('bilder');
    try { for (const id of await ask(at('readonly').getAllKeys()) as string[]) try { await write(id, (await ask(at('readonly').get(id))).b); await ask(at('readwrite').delete(id)); } catch (e) { console.warn(`Bildet ${id} ble ikke flyttet til mappen.`, e); } } finally { D.close(); }
  })().catch(e => console.warn('Bildene i nettleseren ble ikke flyttet til mappen.', e));
}
