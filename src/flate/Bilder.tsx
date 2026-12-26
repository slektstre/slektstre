// Bildene i et notat: små bilder som åpnes i full størrelse, og feltet der man legger til nye.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Img } from '../kjerne/typer.ts';
import { addImage, imageUrl } from '../tilstand/bilder.ts';

function Bilde({ b, fjern }: { b: Img; fjern?: () => void }) {
  const [url, setUrl] = useState<string | null>(), navn = b.name || 'Bilde';
  useEffect(() => { let on = true; void imageUrl(b.id).then(u => { if (on) setUrl(u); }); return () => { on = false; }; }, [b.id]);
  return <li>{url ? <a href={url} target="_blank" rel="noopener" title={`${navn}. Åpnes i full størrelse.`}><img src={url} alt={navn} onError={() => setUrl(null)} /></a> : <span className="tomt">{url === null && 'Bildet mangler'}</span>}
    {fjern && <button type="button" className="fj" aria-label={`Fjern ${navn}`} onClick={fjern}>×</button>}</li>;
}
export const Bilder = ({ l }: { l?: Img[] }) => l?.length ? <ul className="bilder">{l.map(b => <Bilde key={b.id} b={b} />)}</ul> : null;

const hasFiles = (d: DataTransfer | null): boolean => !!d?.types.includes('Files');
/** Feltet for bilder i en dialog. Man kan slippe filer hvor som helst i dialogen, lime inn, eller velge dem. */
export function useBilder(start: Img[] = []): { img: Img[]; busy: boolean; felt: ReactNode } {
  const [img, setImg] = useState(start), [busy, setBusy] = useState(0), [over, setOver] = useState(false), [err, setErr] = useState(''), file = useRef<HTMLInputElement>(null);
  const add = async (l: File[]) => {
    setErr(''); setBusy(n => n + 1);
    for (const f of l) try { const b = await addImage(f); setImg(l => l.some(x => x.id === b.id) ? l : [...l, b]); } catch (x) { setErr(typeof x === 'string' ? x : 'Klarte ikke å legge til bildet.'); }
    setBusy(n => n - 1);
  };
  useEffect(() => {
    const kart = () => !!document.querySelector<HTMLDialogElement>('#kart')?.open, stop = new AbortController(), on = <K extends keyof DocumentEventMap>(k: K, f: (e: DocumentEventMap[K]) => void) => document.addEventListener(k, f, { signal: stop.signal });
    // Filer som slippes utenfor feltet, skal ikke få nettleseren til å forlate siden.
    on('dragover', e => { if (!hasFiles(e.dataTransfer)) return; e.preventDefault(); e.dataTransfer!.dropEffect = kart() ? 'none' : 'copy'; setOver(!kart()); });
    on('dragleave', e => { if (!e.relatedTarget) setOver(false); });
    on('drop', e => { setOver(false); if (!hasFiles(e.dataTransfer)) return; e.preventDefault(); if (!kart()) void add([...e.dataTransfer!.files]); });
    // Står markøren i et felt, og det er tekst på utklippstavlen, limes teksten inn som vanlig.
    on('paste', e => { const d = e.clipboardData; if (!d?.files.length || kart() || (e.target as Element).matches?.('input,textarea') && d.types.includes('text/plain')) return; e.preventDefault(); void add([...d.files]); });
    return () => stop.abort();
  }, []);
  return { img, busy: busy > 0, felt: <fieldset className={over ? 'slipp over' : 'slipp'} id="eB" data-changed={busy > 0 || img.map(b => b.id).join() !== start.map(b => b.id).join() || undefined}><legend>Bilder</legend>
    {img.length > 0 && <ul className="bilder">{img.map(b => <Bilde key={b.id} b={b} fjern={() => setImg(l => l.filter(x => x.id !== b.id))} />)}</ul>}
    <p>{over ? 'Slipp for å legge til' : busy ? 'Legger til …' : <>Dra bilder hit, lim inn med Ctrl+V, eller <button type="button" className="link" data-do="img" onClick={() => file.current!.click()}>velg filer</button></>}</p>
    <input ref={file} type="file" id="eF" accept="image/*" multiple hidden onChange={e => { const l = [...e.target.files!]; e.target.value = ''; void add(l); }} />
    {err && <p className="warn" role="alert">{err}</p>}</fieldset> };
}
