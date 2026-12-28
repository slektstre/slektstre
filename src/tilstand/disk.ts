// Trærne på disken, gjennom `server/traer.ts`. `rev` er utgaven som ligger der.
import type { Tree } from '../kjerne/typer.ts';

export interface Disk { trees: Record<string, { tree: Tree; rev: string }>; deleted: string[] }
/** Treet på disken er endret et annet sted siden vi hentet det. */
export class Conflict extends Error {}

const url = (id = '') => `${import.meta.env.BASE_URL}data/${id}`;
/** Alle trærne på disken. Null når programmet kjører uten serverdelen, som når bare `dist/` vises. */
export async function readDisk(): Promise<Disk | null> {
  const r = await fetch(url()); if (r.status === 404) return null; if (!r.ok) throw Error(`Trærne ble ikke hentet (${r.status})`);
  const d = await r.json(); for (const x of Object.values<{ tree: Tree & { format?: string; version?: number } }>(d.trees)) { delete x.tree.format; delete x.tree.version; } return d;
}
/** En tekst som endrer seg når et av trærne på disken gjør det. */
export async function diskMark(): Promise<string> { const r = await fetch(url('merke')); if (!r.ok) throw Error(`Fikk ikke merket (${r.status})`); return r.text(); }
async function send(method: string, id: string, rev = '', body?: string): Promise<string> {
  const r = await fetch(url(id), { method, body, headers: { 'If-Match': rev } }); if (r.status === 412) throw new Conflict(); if (!r.ok) throw Error(`Treet ble ikke lagret (${r.status})`); return r.text();
}
/** Lagrer treet, og svarer med den nye utgaven. `rev` er den vi bygger på, eller ingenting for et nytt tre. Filen kan åpnes med «Åpne JSON». */
export const putTree = (id: string, T: Tree, rev?: string): Promise<string> => send('PUT', id, rev, JSON.stringify({ format: 'slektstre', version: 1, ...T }, null, 2));
/** Tar vare på en utgave som ikke skal endres mer: en som er delt, eller en sikkerhetskopi. */
export const keep = (dir: 'utgaver' | 'sikkerhetskopi', id: string, T: Tree): Promise<string> => send('PUT', `${dir}/${id}`, '', JSON.stringify({ format: 'slektstre', version: 1, ...T }, null, 2));
export async function kept(id: string): Promise<Tree | null> { const r = await fetch(url(`utgaver/${id}`)); if (r.status === 404) return null; if (!r.ok) throw Error(`Utgaven ble ikke hentet (${r.status})`); return r.json(); }
export const dropTree = (id: string, rev?: string): Promise<string> => send('DELETE', id, rev);
