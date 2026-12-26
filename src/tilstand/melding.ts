// Den korte meldingen nederst på skjermen.
import { lager } from './lager.ts';

let timer: ReturnType<typeof setTimeout> | undefined;
export function toast(text: string, undo = false): void { clearTimeout(timer); lager.message = { text, undo }; timer = setTimeout(hideToast, undo ? 9000 : 5000); }
export function hideToast(): void { clearTimeout(timer); lager.message = null; }
