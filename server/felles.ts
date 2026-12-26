// Det lagringen av trær og bilder har felles.
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';
import type { Plugin } from 'vite';

export const MAX = 50_000_000;
export const sum = (b: Buffer | string): string => createHash('sha256').update(b).digest('hex').slice(0, 32);
export const end = (r: ServerResponse, code: number, text = '', type = 'text/plain'): void => { r.statusCode = code; r.setHeader('Content-Type', `${type}; charset=utf-8`); r.setHeader('Cross-Origin-Resource-Policy', 'same-origin'); r.setHeader('Cache-Control', 'no-store'); r.end(text); };
/** Innholdet i en forespørsel, eller null når det er for stort. */
export async function body(q: IncomingMessage): Promise<Buffer | null> { const parts: Buffer[] = []; let n = 0; for await (const b of q) { n += b.length; if (n <= MAX) parts.push(b); } return n > MAX ? null : Buffer.concat(parts); }
/** Skriver filen ferdig under et annet navn først, så en avbrutt lagring aldri gir en halv fil. */
export async function put(dir: string, name: string, b: Buffer): Promise<void> {
  await mkdir(dir, { recursive: true }); const part = join(dir, `${randomUUID()}.del`);
  try { await writeFile(part, b, { flush: true }); await rename(part, join(dir, name)); } catch (e) { await rm(part, { force: true }); throw e; }
}
type Answer = (q: IncomingMessage, r: ServerResponse, name: string) => Promise<void>;
/** En utvidelse av Vite som svarer på alt under `path`, både med `npm run dev` og `npm run preview`. Bare programmet selv slipper til, ikke andre nettsider som er åpne i nettleseren. */
export function route(name: string, path: string, answer: Answer): Plugin {
  const use = (s: { middlewares: { use(path: string, f: (q: IncomingMessage, r: ServerResponse) => void): unknown } }): void => {
    s.middlewares.use(path, (q, r) => {
      const host = q.headers.host || '', origin = q.headers.origin;
      if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) || origin && origin !== `http://${host}`) return end(r, 403, 'Ikke tillatt');
      answer(q, r, (q.url || '').split('?')[0].slice(1)).catch(e => { console.error(`${q.method} ${path} gikk ikke:`, e); if (r.headersSent) r.destroy(); else end(r, 500); });
    });
  };
  return { name, configureServer: use, configurePreviewServer: use };
}
