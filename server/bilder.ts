// Lagrer bildene i notatene som filer i mappen `bilder/`.
// GET /bilder/<id> henter et bilde, og PUT /bilder/<id> lagrer det. Ingenting slettes eller overskrives herfra.
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { Plugin } from 'vite';
import { body, end, put, route, sum } from './felles.ts';

const TYPE: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif' };

export function bilder(dir = process.env.SLEKT_BILDER || 'bilder'): Plugin {
  const root = resolve(dir);
  return route('slekt-bilder', '/bilder', async (q, r, id) => {
    const m = id.match(/^([0-9a-f]{32})\.(jpg|png|webp|gif|avif)$/); if (!m) return end(r, 404, 'Ukjent bilde');
    const file = join(root, id), size = await stat(file).then(s => s.size, () => -1);
    if (q.method === 'GET' || q.method === 'HEAD') {
      if (size < 0) return end(r, 404, 'Bildet finnes ikke');
      r.writeHead(200, { 'Content-Type': TYPE[m[2]], 'Content-Length': size, 'Cache-Control': 'private, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'same-origin' });
      if (q.method === 'HEAD') { r.end(); return; }
      createReadStream(file).on('error', () => r.destroy()).pipe(r); return;
    }
    if (q.method !== 'PUT') return end(r, 405, 'Ikke støttet');
    const b = await body(q); if (!b) return end(r, 413, 'Bildet er for stort');
    if (sum(b) !== m[1]) return end(r, 400, 'Innholdet stemmer ikke med navnet');
    if (size === b.length) return end(r, 204);
    await put(root, id, b); end(r, 201);
  });
}
