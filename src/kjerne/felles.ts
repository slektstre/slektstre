// Mål og små hjelpere som hele kjernen bruker.
import type { Raw } from './typer.ts';

export const W = 132, H = 80, CG = 32, SG = 22, STEP = W + CG;
let seq = 0;
export const uid = (p: string): string => p + Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 5);
export const yearOf = (v: unknown): number | null => { const n = parseInt(v as string, 10); return n > 0 && n < 3000 ? n : null; };

export const line = (s: unknown, n: number): string => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n), text = (s: unknown, n: number): string => String(s ?? '').replace(/\r\n?/g, '\n').trim().slice(0, n);

export const arr = (v: Raw): Raw[] => Array.isArray(v) ? v : [];
// Setter et felt bare når det har innhold, så valgfrie felt aldri blir stående tomme.
export const put = <T extends object, K extends keyof T>(o: T, k: K, v: T[K] | null | undefined | ''): void => { if (Array.isArray(v) ? v.length : v) o[k] = v as T[K]; };

export const coupleX = (a: number, b: number): number => { const r = Math.max(a, b); return r - STEP / 2; };
