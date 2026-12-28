# python tests/mcp.py    AI-tilgangen: server/mcp.ts som egen prosess ved siden av programmet, med de samme filene
import glob,http.client,json,os,shutil,subprocess,sys,tempfile,threading,zipfile,tjener
from playwright.sync_api import sync_playwright
feil=[]
def lik(navn,fikk,ventet):
    ok=fikk==ventet;print('ok  ' if ok else 'FEIL',navn,'' if ok else f'{str(fikk)[:600]} != {str(ventet)[:400]}')
    if not ok: feil.append(navn)
class Ai:
    def __init__(self,data,start=None):
        # Startes fra en annen mappe, slik AI-programmene gjør.
        self.p=subprocess.Popen([shutil.which('node'),*(start or [os.path.join(tjener.ROT,'server','mcp.ts')])],cwd=tempfile.gettempdir(),env={**os.environ,'SLEKT_DATA':data},stdin=subprocess.PIPE,stdout=subprocess.PIPE,encoding='utf-8');self.n=0
        self.info=self.be('initialize',protocolVersion='2025-06-18',capabilities={},clientInfo={'name':'test','version':'1'});self.send({'method':'notifications/initialized'})
    def send(self,m): self.p.stdin.write(json.dumps({'jsonrpc':'2.0',**m})+'\n');self.p.stdin.flush()
    def be(self,metode,**p):
        self.n+=1;self.send({'id':self.n,'method':metode,'params':p})
        while True:
            l=self.p.stdout.readline()
            if not l: raise RuntimeError('MCP-serveren stoppet')
            m=json.loads(l) # Alt på stdout skal være protokollen.
            if m.get('id')==self.n: return m.get('result') or m
    def __call__(self,verktøy,**a):
        r=self.be('tools/call',name=verktøy,arguments=a);t=r['content'][0]['text'] if 'content' in r else json.dumps(r)
        if r.get('isError') or 'error' in r: return 'FEIL: '+t
        try: return json.loads(t)
        except ValueError: return t
    def stopp(self): self.p.stdin.close();return self.p.wait(10)
srv=tjener.Ekte();ai=None
def be(metode,sti,data=None,**h):
    c=http.client.HTTPConnection('localhost',srv.port,timeout=30);c.request(metode,sti,data,{k.replace('_','-'):v for k,v in h.items()});r=c.getresponse();s=r.read().decode();c.close();return r.status,s
filer=lambda m='':[json.load(open(f,encoding='utf8')) for f in glob.glob(os.path.join(srv.data,m,'*.json'))]
try:
    ai=Ai(srv.data);v=ai.be('tools/list')['tools'];lik('verktøyene',sorted(x['name'] for x in v),['check_tree','create_tree','edit_tree','find_people','find_relationship','get_people','list_trees','read_tree','undo_edit'])
    lik('forklarer seg','find_people' in ai.info['instructions'],True);lik('tomt',ai('list_trees')[:26],'Det finnes ingen trær ennå')
    t=ai('create_tree',name='Slekten Vik')['tree'];lik('samme navn to ganger','Det finnes alt et tre' in ai('create_tree',name='Slekten Vik'),True)
    r=ai('edit_tree',changes=[{'op':'add_person','ref':'far','name':'Ola Vik','born':'1901'},{'op':'add_person','ref':'mor','name':'Kari Moe'},{'op':'add_family','partners':['far','mor'],'married':'12.6.1925'},{'op':'add_person','ref':'per','name':'Per Vik','born':'ca. 1927','parents':['far','mor']}])
    ref=r['refs'];lik('bygger en familie',[r['people'],r['families'],len(r['added'])],[3,1,3]);lik('sikkerhetskopi',[len(x['people']) for x in filer('sikkerhetskopi')],[0])
    lik('leser treet','Per Vik (f. ca. 1927)' in ai('read_tree',tree='Slekten Vik'),True);lik('finner personer',ref['per'] in ai('find_people',name='vik per'),True)
    p=ai('get_people',people=[ref['per']])[0];lik('viser personen',[p['born'],len(p['parents']['partners'])],['ca. 1927',2]);lik('slektskap',ai('find_relationship',a=ref['far'],b=ref['per'])['title'],'Forelder og barn')
    r=ai('edit_tree',changes=[{'op':'update_person','person':ref['far'],'born':'1930'},{'op':'add_person','name':'Per Vik'}]);lik('varsler',[any('for sent' in w for w in r['warnings']),len(r['possible_duplicates'])],[True,1]);lik('kontroll',ai('check_tree')['counts']['unconnected'],1)
    lik('angrer',['Angret' in ai('undo_edit'),ai('get_people',people=[ref['far']])[0]['born'],len(filer()[0]['people'])],[True,'1901',3])
    før=filer();lik('avviser det som er galt',[x[:5] for x in (ai('edit_tree',changes=[{'op':'update_person','person':ref['far'],'name':'X'},{'op':'remove_person','person':'nei'}]),ai('edit_tree',changes=[{'op':'update_person','person':ref['far'],'navn':'X'}]),ai('get_people',people=['../x']),ai('read_tree',tree='../../package'))]+[filer()==før],['FEIL:']*4+[True])
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome');c=b.new_context(viewport={'width':1280,'height':800});c.add_init_script("localStorage.setItem('slekt.edit','1')");pg=c.new_page();pg.on('pageerror',lambda e:feil.append(str(e)) or print('ERR',e))
        ok=lambda:pg.wait_for_function("document.querySelector('#save').textContent==='Lagret på disken'",timeout=15000)
        pg.goto(srv.url);ok();lik('programmet viser treet',pg.evaluate('Object.values(app.T.people).map(p=>p.name).sort()'),['Kari Moe','Ola Vik','Per Vik'])
        ai('edit_tree',changes=[{'op':'add_person','name':'Liv Vik','parents':[ref['far'],ref['mor']]}]);pg.wait_for_function("Object.keys(app.T.people).length===4",timeout=8000);pg.screenshot(path='tests/ut/mcp1.png');lik('endringen kommer inn av seg selv',[pg.is_visible('#toast'),'oppdatert her' in pg.inner_text('#toast')],[True,True]);pg.wait_for_timeout(600)
        synlig=lambda:pg.evaluate("[...document.querySelectorAll('#nodes .n')].every(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight})")
        ai('edit_tree',changes=[{'op':'add_person','ref':f'b{i}','name':f'Barn {i}','parents':[ref['far'],ref['mor']]} for i in range(12)]);pg.wait_for_function("Object.keys(app.T.people).length===16",timeout=8000);pg.wait_for_timeout(700);pg.screenshot(path='tests/ut/mcp2.png');lik('hele treet er fortsatt synlig',synlig(),True)
        # Med en person valgt blir utsnittet og valget stående, og et halvskrevet felt får stå i fred.
        pg.evaluate(f"App.goTo('{ref['per']}')");pg.wait_for_timeout(600);f=pg.locator('#insp input[data-f=name]');f.fill('Per Halv');ai('edit_tree',changes=[{'op':'update_person','person':ref['far'],'name':'Ola Ny Vik'}]);pg.wait_for_timeout(2500);lik('venter på et halvskrevet felt',[f.input_value(),pg.evaluate(f"app.T.people['{ref['far']}'].name")],['Per Halv','Ola Vik'])
        f.fill('Per Vik');pg.wait_for_function(f"app.T.people['{ref['far']}'].name==='Ola Ny Vik'",timeout=8000);lik('valget beholdes',pg.evaluate('App.sel'),ref['per'])
        pg.locator('#toast button').click();pg.wait_for_function(f"app.T.people['{ref['far']}'].name==='Ola Vik'");ok();lik('kan angres i programmet',[p['name'] for t in filer() for i,p in t['people'].items() if i==ref['far']],['Ola Vik'])
        pg.click('#treeBtn');pg.click('[data-m=name]');pg.fill('#qt','Vik og Moe');pg.click('#dlg .pri');ok();lik('AI-en ser endringer fra programmet','Vik og Moe' in ai('list_trees'),True);lik('angrer ikke over andres endringer','endret et annet sted' in ai('undo_edit'),True);b.close()
    # To AI-er og programmet lagrer samtidig. Ingenting skal gå tapt.
    N=25;to=Ai(srv.data);svar=[]
    def legg(a,m): svar.extend(a('edit_tree',tree=t,changes=[{'op':'add_person','name':f'{m} {i}'}]) for i in range(N))
    def program():
        for i in range(N):
            while True:
                x=json.loads(be('GET','/data/')[1])['trees'][t];x['tree']['people'][f'web{i}']={'name':f'Web {i}'};s=be('PUT',f'/data/{t}',json.dumps(x['tree']),If_Match=x['rev'])[0]
                if s==200: break
                if s!=412: feil.append(f'lagring {s}');return
    før=len(filer()[0]['people']);l=[threading.Thread(target=legg,args=(ai,'En')),threading.Thread(target=legg,args=(to,'To')),threading.Thread(target=program)];[x.start() for x in l];[x.join(90) for x in l]
    lik('samtidig lagring mister ingenting',[len(filer()[0]['people'])-før,[x for x in svar if isinstance(x,str)]],[3*N,[]])
    lik('en etterlatt lås stopper ikke',[open(os.path.join(srv.data,'.las'),'w').close(),os.utime(os.path.join(srv.data,'.las'),(1e9,1e9)),isinstance(ai('check_tree'),dict),os.path.exists(os.path.join(srv.data,'.las'))],[None,None,True,False])
    # Utvidelsen for Claude Desktop, slik den er pakket. Startes slik manifestet sier, også når mappen utenfor er valgt.
    with tempfile.TemporaryDirectory() as ut:
        zipfile.ZipFile(os.path.join(tjener.ROT,'slektstre.mcpb')).extractall(ut);les=lambda *f:open(os.path.join(*f),encoding='utf8').read()
        lik('utvidelsen er pakket på nytt',[f for f in ('manifest.json','start.js') if les(ut,f)!=les(tjener.ROT,'verktoy','claude',f)],[])
        start=lambda mappe:[a.replace('${__dirname}',ut).replace('${user_config.mappe}',mappe) for a in json.loads(les(ut,'manifest.json'))['server']['mcp_config']['args']]
        for navnet,mappe in (('utvidelsen',tjener.ROT),('utvidelsen med en undermappe',os.path.join(tjener.ROT,'server'))): u=Ai(srv.data,start(mappe));lik(navnet,[t in u('list_trees'),u.stopp()],[True,0])
        r=subprocess.run([shutil.which('node'),*start(ut)],capture_output=True,encoding='utf-8',timeout=20);lik('sier fra om feil mappe',[r.returncode,r.stdout,'Start slektstre.cmd' in r.stderr],[1,'',True])
    lik('stopper når AI-programmet lukkes',[to.stopp(),ai.stopp()],[0,0])
finally:
    if ai and ai.p.poll() is None: ai.p.kill()
    srv.kill()
print('Alt i orden.' if not feil else f'{len(feil)} feil');sys.exit(bool(feil))
