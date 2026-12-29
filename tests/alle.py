# python tests/alle.py    bygger én gang og kjører alle testene, noen om gangen. Avslutter med kode 1 ved feil.
import os, re, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
import tjener
sys.stdout.reconfigure(encoding='utf-8')
SMÅ = ['flyt', 'slektskap', 'utsnitt', 'retning', 'lagring', 'koblinger', 'modus', 'gedcom', 'steder', 'kart', 'stedskart', 'bilder', 'disk', 'deling', 'mcp', 'kilder']
if all(os.path.exists(os.path.join(tjener.ROT, f)) for f in ('slekt.GED', 'slekt.json')): SMÅ.append('gedcom ekte')
FEIL = re.compile(r"^(ERR|FEIL|Traceback)|'bad': [1-9]|'miss': [1-9]|feil \[[^\]]", re.M)

def kjør(t):
    t0 = time.time(); navn, *arg = t.split()
    r = subprocess.run([sys.executable, f'tests/{navn}.py', *arg], cwd=tjener.ROT, capture_output=True, text=True, encoding='utf-8', env={**os.environ, 'PYTHONIOENCODING': 'utf-8', 'SLEKT_BYGGET': '1'})
    ut = r.stdout + r.stderr; ok = r.returncode == 0 and not FEIL.search(ut)
    open(os.path.join(tjener.ROT, 'tests', 'ut', t.replace(' ', '_') + '.txt'), 'w', encoding='utf-8').write(ut)
    print('ok  ' if ok else 'FEIL', t, f'{time.time() - t0:.0f} s', flush=True)
    if not ok: print(ut[-3000:], flush=True)
    return ok

tjener.bygg()
with ThreadPoolExecutor(max(2, min(8, (os.cpu_count() or 4) // 2))) as x: svar = list(x.map(kjør, SMÅ))
print('Alt i orden.' if all(svar) else 'Noe feilet. Hele utskriften ligger i tests/ut/.'); sys.exit(not all(svar))
