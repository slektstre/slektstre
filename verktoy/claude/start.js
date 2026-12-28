// Utvidelsen for Claude Desktop. Den starter server/mcp.ts i mappen brukeren har valgt, så den alltid følger utgaven av programmet.
// Node i Claude er ikke nødvendigvis ny nok til å lese TypeScript, så programmets egen Node brukes, som i «Start slektstre.cmd».
const { spawn } = require('node:child_process');
const { existsSync, readdirSync } = require('node:fs');
const { dirname, join } = require('node:path');

const stop = s => { console.error(s); process.exit(1); };
const chosen = process.argv[2] || '', has = d => existsSync(join(d, 'server', 'mcp.ts'));
// Zip-filen gir ofte en mappe inni en mappe, så naboene prøves også.
const inside = () => { try { return readdirSync(chosen, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => join(chosen, e.name)); } catch { return []; } };
const root = [chosen, dirname(chosen), ...inside()].find(has);
if (!chosen || !root) stop(`Fant ikke Slektstre i «${chosen}». Velg mappen der «Start slektstre.cmd» ligger, i innstillingene for utvidelsen.`);
if (!existsSync(join(root, 'node_modules', '@modelcontextprotocol', 'server'))) stop(`Bibliotekene mangler. Dobbeltklikk på «Installer slektstre.cmd» i ${root}, og start Claude på nytt.`);

const own = join(process.env.LOCALAPPDATA || '', 'Slektstre', 'node', 'node.exe');
const p = spawn(existsSync(own) ? own : 'node', [join(root, 'server', 'mcp.ts')], { cwd: root, stdio: 'pipe', windowsHide: true });
p.on('error', e => stop(`Node.js startet ikke (${e.message}). Dobbeltklikk på «Installer slektstre.cmd» i ${root}, og start Claude på nytt.`));
p.on('exit', code => process.exit(code ?? 1));
p.stdin.on('error', () => {}); // Serveren er stoppet. `exit` tar seg av resten.
process.stdin.pipe(p.stdin); p.stdout.pipe(process.stdout); p.stderr.pipe(process.stderr);
