// Fletter opplysninger fra en GEDCOM-fil inn i en kopi av et tre. Bruk:
//   node verktoy/flett.js slekt.json slekt.GED            viser hva som vil skje, og skriver ingenting
//   node verktoy/flett.js slekt.json slekt.GED --skriv    lager sikkerhetskopi og skriver slekt.flettet.json
// Inndatafilene endres aldri, og filer som finnes, overskrives aldri. Forskjeller løses med det som står i treet.
import fs from 'node:fs';
import { Core } from '../src/kjerne/index.ts';
const args = process.argv.slice(2), write = args.includes('--skriv'), short = args.includes('--tall'), [json, ged] = args.filter(a => !a.startsWith('--'));
const stop = s => { console.error(s); process.exit(1); };
if (!json || !ged) stop('Bruk: node verktoy/flett.js tre.json fil.ged [--skriv] [--tall]');
const read = f => { try { return fs.readFileSync(f); } catch { return stop(`Fant ikke ${f}.`); } }, orig = read(json), buf = read(ged);
let txt; try { txt = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { txt = new TextDecoder('windows-1252').decode(buf); }
let raw; try { raw = JSON.parse(orig); } catch { stop(`${json} er ikke gyldig JSON.`); }
const T = Core.clean(raw), { T: G, report } = Core.readGedcom(txt, T.name), match = Core.matchGedcom(T, G), plan = Core.mergePlan(T, G, match);
if (!Object.keys(T.people).length) stop('Treet er tomt.'); if (!Object.keys(G.people).length) stop('Fant ingen personer i GEDCOM-filen.');
const who = p => short ? '' : ` ${T.people[p]?.name || 'Uten navn'}`, owner = x => x.kind === 'p' ? who(x.id) : short ? '' : ' ' + T.unions[x.id].partners.map(p => T.people[p].name).join(' og '), fil = g => short ? G.people[g].ged : `${G.people[g].name || 'Uten navn'} (${G.people[g].ged})`;
const count = l => Object.entries(l.reduce((o, k) => (o[k] = (o[k] || 0) + 1, o), {})).sort((a, b) => b[1] - a[1]);
const say = (h, l) => { if (l.length) console.log(`\n${h}\n${l.map(s => '  ' + s).join('\n')}`); };
console.log(`Treet: ${Object.keys(T.people).length} personer, ${Object.keys(T.unions).length} par\nFilen: ${report.people} personer, ${report.unions} par\nKoblet: ${Object.keys(match.map).length} personer`);
say('Legges til:', count(plan.add.filter(a => !a.quiet).map(a => Core.WHAT[a.what] || a.what)).map(([k, n]) => `${n} ${k}`));
say('Forskjeller, treet beholdes:', plan.diff.map(d => `${Core.WHAT[d.what] || d.what}:${owner(d)} – treet «${d.tree}», filen «${d.file}»`));
say('Koblingene er forskjellige, og endres ikke:', plan.info.map(i => i.what === 'pair' ? `Par som bare finnes i filen:${i.ids.map(who).join(' og')}` : `Foreldre til${who(i.id)}`));
say('Uklart hvem dette er, hoppes over:', plan.unsure.map(u => `${fil(u.g)}, ${u.c.length} mulige`)); say('Bare i filen, legges ikke til:', plan.onlyFile.map(fil)); console.log(`\nBare i treet, beholdes: ${plan.onlyTree.length} personer (medregnet de uklare)`);
say('Tolket på en annen måte enn feltet sier:', count(report.turned.map(t => t.rule)).map(([k, n]) => `${n} × ${k}`)); say('Merk:', report.warn.map(w => `${w.who} ${w.text}`)); if (report.rest.length) console.log(`\n${report.rest.length} linjer programmet ikke kjenner, følger med uendret.`);
const N = Core.applyMerge(T, plan); console.log(`\nStørrelse: ${Buffer.byteLength(JSON.stringify(T))} → ${Buffer.byteLength(JSON.stringify(N))} byte`);
if (!write) console.log('\nIngenting er skrevet. Legg til --skriv for å lage sikkerhetskopi og flettet fil.');
else {
const base = json.replace(/\.json$/i, ''), d = new Date(), z = n => String(n).padStart(2, '0'), stamp = `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`;
const out = `${base}.flettet.json`, copy = `${base}.sikkerhetskopi-${stamp}.json`; for (const f of [out, copy]) if (fs.existsSync(f)) stop(`${f} finnes fra før. Flytt eller gi den nytt navn først.`);
fs.writeFileSync(copy, orig, { flag: 'wx' }); if (!fs.readFileSync(copy).equals(orig)) stop('Sikkerhetskopien ble ikke lik originalen. Ingenting er flettet.');
fs.writeFileSync(out, JSON.stringify({ format: 'slektstre', version: 1, ...N, ...(raw.bilder ? { bilder: raw.bilder } : {}) }, null, 2), { flag: 'wx' });
if (!read(json).equals(orig) || !read(ged).equals(buf)) stop('En av filene endret seg underveis. Kontroller resultatet.'); console.log(`\nSikkerhetskopi: ${copy}\nFlettet fil: ${out}`);
}
