# Felles server for testene. Den viser det bygde programmet (dist), og bygger først hvis noe er endret siden sist.
import functools, http.server, os, shutil, socket, subprocess, sys, tempfile, threading, time, urllib.request
ROT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def bygg():
    subprocess.run([shutil.which('npm'), 'run', 'build', '--silent'], cwd=ROT, check=True, stdout=subprocess.DEVNULL)

def foreldet():
    ferdig = os.path.join(ROT, 'dist', 'index.html')
    if not os.path.exists(ferdig): return True
    filer = [os.path.join(ROT, f) for f in ('index.html', 'package-lock.json', 'vite.config.ts', 'tsconfig.json')]
    filer += [os.path.join(m, f) for m, _, l in os.walk(os.path.join(ROT, 'src')) for f in l]
    return max(map(os.path.getmtime, filer)) > os.path.getmtime(ferdig)

class Svar(http.server.SimpleHTTPRequestHandler):
    # Windows kan ha registrert .js som ren tekst, og da nekter nettleseren å kjøre modulene.
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass

class Tjener:
    def __init__(self):
        if not os.environ.get('SLEKT_BYGGET') and foreldet(): bygg()
        self.s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Svar, directory=os.path.join(ROT, 'dist')))
        self.url = f'http://localhost:{self.s.server_port}/' # Port 0 gir en ledig port, så testene kan kjøre samtidig.
        threading.Thread(target=self.s.serve_forever, daemon=True).start()
    def kill(self): self.s.shutdown(); self.s.server_close()

class Ekte:
    # Den ekte serveren (Vite) med lagring av trær og bilder, i egne tomme mapper, så testene aldri rører det som ligger i prosjektet.
    def __init__(self):
        if not os.environ.get('SLEKT_BYGGET') and foreldet(): bygg()
        with socket.socket() as s: s.bind(('127.0.0.1', 0)); self.port = s.getsockname()[1]
        self.mappe = tempfile.mkdtemp(prefix='slekt-bilder-'); self.data = tempfile.mkdtemp(prefix='slekt-data-'); self.url = f'http://localhost:{self.port}/'
        self.start()
    def start(self):
        self.p = subprocess.Popen([shutil.which('node'), '--input-type=module', '-e', f"import {{ preview }} from 'vite'; await preview({{ preview: {{ port: {self.port} }} }});"], cwd=ROT, env={**os.environ, 'SLEKT_BILDER': self.mappe, 'SLEKT_DATA': self.data}, stdout=subprocess.DEVNULL)
        # Startes fra koden, for kommandoen `vite preview` tillater bare én om gangen i prosjektet.
        for _ in range(100):
            if self.p.poll() is not None: break
            try: urllib.request.urlopen(self.url, timeout=2).close(); return
            except OSError: time.sleep(.2)
        self.kill(); raise RuntimeError('Vite startet ikke')
    def filer(self): return sorted(os.listdir(self.mappe))
    def stopp(self): self.p.terminate(); self.p.wait(10)
    def kill(self):
        self.stopp()
        for m in (self.mappe, self.data): shutil.rmtree(m, ignore_errors=True)
