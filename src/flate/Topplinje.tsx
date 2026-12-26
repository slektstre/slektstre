import { useStore } from 'zustand';
import { openTree, redo, undo } from '../tilstand/endringer.ts';
import { lager, store } from '../tilstand/lager.ts';
import { togglePlaces } from '../kart/stedskart.ts';
import { exporter } from '../tegning/eksport.ts';
import { found, setEdit } from '../tegning/visning.ts';
import { askDeleteTree, askNewTree, askRenameTree } from './dialoger/sporsmal.ts';
import { Ikon } from './Ikon.tsx';
import { Meny, toggle, useMenu } from './Meny.tsx';
import { search } from './tekst.ts';
import { VisningMeny } from './VisningMeny.tsx';

function Trevelger() {
  const name = useStore(store, s => s.T?.name), trees = useStore(store, s => s.trees), tid = useStore(store, s => s.tid), edit = useStore(store, s => s.edit), open = useMenu('tree');
  const list = Object.entries(trees).sort((a, b) => String(a[1].name).localeCompare(b[1].name, 'nb'));
  return <div className="rel">
    <button id="treeBtn" aria-haspopup="true" aria-expanded={open} title="Bytt slektstre" onClick={toggle('tree')}>{`${name || 'Slektstrær'} ▾`}</button>
    <Meny id="treeMenu" navn="tree" style={{ top: 44, left: 0 }}>
      {list.map(([id, t]) => <button key={id} data-t={id} onClick={() => { if (id !== tid) openTree(id); }}>{id === tid ? '✓ ' : ''}{t.name}</button>)}
      <hr />
      <button data-m="new" onClick={askNewTree}>Nytt slektstre</button>
      {tid && edit && <><button data-m="name" onClick={askRenameTree}>Gi nytt navn</button><button data-m="del" onClick={askDeleteTree}>Slett dette treet</button></>}
    </Meny>
  </div>;
}

function Søk() {
  const query = useStore(store, s => s.query), T = useStore(store, s => s.T), open = useMenu('find'), hva = useStore(store, s => s.atlasOn) ? 'Vis én person' : 'Finn person', hits = open && T ? search(T, query) : [];
  const show = (q: string) => { lager.query = q; lager.menu = q.trim() ? 'find' : null; };
  return <div className="rel">
    <input id="find" type="search" placeholder={hva} aria-label={hva} autoComplete="off" value={query} onChange={e => show(e.target.value)} onFocus={() => show(query)} onKeyDown={e => { if (e.key === 'Enter') found(hits[0]?.p); }} />
    <Meny id="findMenu" navn="find" style={{ top: 46, left: 0 }}>
      {hits.map(h => <button key={h.p} data-s={h.p} onClick={() => found(h.p)}>{h.name}{h.aka && ` (også ${h.aka})`} <span style={{ color: 'var(--soft)' }}>{h.span}</span></button>)}
      {!hits.length && <p>Ingen treff</p>}
    </Meny>
  </div>;
}

function Historikk() {
  const past = useStore(store, s => s.past.length > 0), future = useStore(store, s => s.future.length > 0), edit = useStore(store, s => s.edit);
  return <>
    <button className="ic" id="undo" title="Angre (Ctrl+Z)" aria-label="Angre" hidden={!edit} disabled={!past} onClick={undo}>↶</button>
    <button className="ic" id="redo" title="Gjør om (Ctrl+Y)" aria-label="Gjør om" hidden={!edit} disabled={!future} onClick={redo}>↷</button>
  </>;
}

function Modus() {
  const edit = useStore(store, s => s.edit);
  return <div className="seg" id="mode" role="group" aria-label="Modus">
    <button id="mBrowse" aria-pressed={!edit} title="Bla i slekten uten å endre noe" onClick={() => setEdit(false)}><Ikon navn="bla" /><span>Bla</span></button>
    <button id="mEdit" aria-pressed={edit} title="Legg til, endre og flytt personer" onClick={() => setEdit(true)}><Ikon navn="rediger" /><span>Rediger</span></button>
  </div>;
}

function Fil() {
  const open = useMenu('file'), edit = useStore(store, s => s.edit), valg = (x: string, t: string) => <button data-x={x} onClick={() => exporter(x)}>{t}</button>;
  return <div className="rel">
    <button id="fileBtn" aria-haspopup="true" aria-expanded={open} onClick={toggle('file')}>Fil</button>
    <Meny id="fileMenu" navn="file" style={{ top: 44, right: 0 }}>
      <p>Hent</p>{valg('open', 'Åpne JSON eller GEDCOM …')}
      <button data-x="merge" disabled={!edit} title={edit ? undefined : 'Bytt til «Rediger» for å flette inn'} onClick={() => exporter('merge')}>Flett inn GEDCOM …</button>
      <p>Samarbeid</p>{valg('send', 'Send til en annen')}{valg('hent', 'Hent fra en annen …')}
      <p>Lagre en kopi</p>{valg('json', 'JSON (sikkerhetskopi)')}{valg('ged', 'GEDCOM (for MyHeritage, Geni m.fl.)')}
      <p>Bilde og utskrift</p>{valg('pdf', 'PDF for utskrift …')}{valg('png', 'Bilde (PNG)')}{valg('svg', 'Bilde (SVG)')}
    </Meny>
  </div>;
}

export function Topplinje() {
  const view = useMenu('view'), atlas = useStore(store, s => s.atlasOn), status = useStore(store, s => s.status);
  return <>
    <Trevelger />
    <button id="viewBtn" aria-haspopup="true" aria-expanded={view} onClick={toggle('view')}><Ikon navn="visning" /><span>Visning</span></button><VisningMeny />
    <button id="mapBtn" aria-pressed={atlas} title="Vis stedene i slekten på et kart" onClick={() => togglePlaces()}><Ikon navn="kart" /><span>Kart</span></button>
    <Søk />
    <span className="sp" /><span id="save" role="status" className={status === 'Ikke lagret' ? 'feil' : undefined}>{status}</span>
    <Historikk /><Modus /><Fil />
  </>;
}
