# python tests/bilder.py    bilder i notatene: slippe, lime inn, velge, lagre, vise, eksportere og åpne igjen i en tom nettleser
import hashlib,http.client,json,sys,tjener
from playwright.sync_api import sync_playwright
feil=[]
def lik(navn,fikk,ventet):
    ok=fikk==ventet;print('ok  ' if ok else 'FEIL',navn,'' if ok else f'{str(fikk)[:400]} != {str(ventet)[:400]}')
    if not ok: feil.append(navn)
srv=tjener.Ekte()
# Serveren tar bare imot bilder som stemmer med navnet, og bare fra programmet selv.
def be(metode,sti,data=None,**h):
    c=http.client.HTTPConnection('localhost',srv.port,timeout=10);c.request(metode,sti,data,h);r=c.getresponse();r.read();c.close();return r.status
D=b'ikke et ekte bilde';N='/bilder/'+hashlib.sha256(D).hexdigest()[:32]+'.png'
lik('serveren avviser det som ikke hører hjemme',[be('PUT',N,b'noe annet'),be('PUT',N,D,Origin='http://ond.example'),be('PUT',N,D,Host='ond.example'),be('GET',N,Host='ond.example'),be('PUT','/bilder/../slekt.json',D),be('PUT','/bilder/x.exe',D),be('DELETE',N),be('GET',N),srv.filer()],[400,403,403,403,404,404,405,404,[]])
lik('og tar imot resten',[be('PUT',N,D),be('PUT',N,D),be('GET',N),len(srv.filer())],[201,204,200,1])
# Lager en ekte bildefil i siden, og sender den som slipp eller innliming, slik nettleseren gjør.
SEND="""async([hva,navn,w,h,farge,type,tekst,mål])=>{const c=new OffscreenCanvas(w,h),g=c.getContext('2d');g.fillStyle=farge;g.fillRect(0,0,w,h);const d=new DataTransfer();
 d.items.add(type==='text/plain'?new File(['hei'],navn,{type}):new File([await c.convertToBlob({type})],navn,{type}));if(tekst)d.setData('text/plain',tekst);const e=document.querySelector(mål||'#dlg');
 if(hva==='slipp'){e.dispatchEvent(new DragEvent('dragover',{dataTransfer:d,bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,50));const over=document.querySelector('#eB').classList.contains('over'),x=new DragEvent('drop',{dataTransfer:d,bubbles:true,cancelable:true});e.dispatchEvent(x);return [over,x.defaultPrevented]}
 const x=new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true});e.dispatchEvent(x);return x.defaultPrevented}"""
IDB="new Promise(ok=>{const r=indexedDB.open('slekt-bilder',1);r.onupgradeneeded=()=>r.result.createObjectStore('bilder');r.onsuccess=()=>{const q=r.result.transaction('bilder').objectStore('bilder').getAllKeys();q.onsuccess=()=>{r.result.close();ok(q.result.length)}}})"
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome')
    def ny():
        c=b.new_context(viewport={'width':1280,'height':800});pg=c.new_page();pg.on('pageerror',lambda e:feil.append(str(e)) or print('ERR',e));pg.add_init_script("localStorage.setItem('slekt.edit','1')");pg.goto(srv.url);pg.wait_for_timeout(400);return c,pg
    velg=lambda pg:(pg.evaluate("App.goTo(Object.keys(app.T.people).find(p=>app.T.people[p].name==='Jon Berg'))"),pg.wait_for_timeout(500))
    antall=lambda pg,n,hvor='#eB .bilder img':pg.wait_for_function("([s,n])=>{const l=[...document.querySelectorAll(s)];return l.length===n&&l.every(e=>e.complete&&e.naturalWidth)}",arg=[hvor,n],timeout=8000)
    J="Object.values(app.T.people).find(p=>p.name==='Jon Berg')"
    c,pg=ny();pg.set_input_files('#file','tests/berg.json');pg.wait_for_function('app.L');pg.wait_for_timeout(700);velg(pg)
    pg.click('[data-do=evnote][data-t=birth]');pg.wait_for_timeout(200);pg.fill('#eN','Fra kirkeboken.')
    lik('slipp hvor som helst i dialogen',pg.evaluate(SEND,['slipp','Kirkebok side 4.png',400,300,'#a33','image/png','','#dlg h2']),[True,True]);antall(pg,1)
    lik('lim inn mens man skriver',pg.evaluate(SEND,['lim','image.png',300,400,'#3a3','image/png','','#eN']),True);antall(pg,2)
    lik('tekst på utklippstavlen limes inn som tekst',pg.evaluate(SEND,['lim','image.png',30,40,'#33a','image/png','Noe tekst','#eN']),False)
    pg.evaluate(SEND,['slipp','samme.png',400,300,'#a33','image/png','','#dlg']);pg.evaluate(SEND,['slipp','notat.txt',9,9,'#000','text/plain','','#dlg']);pg.wait_for_selector('#eB [role=alert]');lik('feil fil gir beskjed, og samme bilde telles én gang',['notat.txt' in pg.inner_text('#eB [role=alert]'),pg.locator('#eB .bilder img').count()],[True,2])
    lik('skjermbilde fra stort bilde',pg.evaluate(SEND,['slipp','Stort.bmp',5000,1000,'#aa3','image/png','','#dlg']),[True,True]);antall(pg,3);lik('store bilder beholdes slik de er',pg.evaluate("document.querySelectorAll('#eB img')[2].naturalWidth"),5000)
    pg.screenshot(path='tests/ut/b1.png');pg.click('#eB [aria-label="Fjern Stort"]');antall(pg,2);pg.click('#dlg .pri');pg.wait_for_timeout(300)
    img=pg.evaluate(J+'.ev[0].img');lik('lagret på hendelsen',[[x.get('name') for x in img],pg.evaluate(J+'.ev[0].note')],[['Kirkebok side 4',None],'Fra kirkeboken.'])
    pg.click('.liv [data-ev=birth] summary');antall(pg,2,'#insp .bilder img');pg.screenshot(path='tests/ut/b2.png');lik('ikonet er merket',pg.get_attribute('[data-do=evnote][data-t=birth]','data-full'),'true')
    with c.expect_page() as ny2: pg.click('#insp .bilder a >> nth=0')
    ny2.value.wait_for_load_state();lik('åpnes i full størrelse',ny2.value.evaluate("document.images[0].naturalWidth"),400);ny2.value.close()
    pg.click('#undo');pg.wait_for_timeout(200);lik('angret',pg.evaluate(J+'.ev?.[0]?.img??null'),None);pg.click('#redo');pg.wait_for_timeout(200)
    pg.click('[data-do=evnote][data-t=birth]');antall(pg,2);pg.click('#eB [aria-label^=Fjern] >> nth=0');pg.click('#dlg [data-x=cancel]');lik('avbryt lagrer ikke',len(pg.evaluate(J+'.ev[0].img')),2)
    # Personens eget notat, med filvelgeren.
    pg.click('#more summary');pg.click('#insp [data-do=note][data-p]');pg.set_input_files('#eF',{'name':'Portrett.png','mimeType':'image/png','buffer':__import__('base64').b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==')});antall(pg,1);pg.click('#dlg .pri');pg.wait_for_timeout(900);lik('bilde på personen',[x['name'] for x in pg.evaluate(J+'.img')],['Portrett'])
    lik('bildene ligger ikke i localStorage',[pg.evaluate("localStorage.getItem('slekt.local').includes('base64')"),len(srv.filer())],[False,5])
    pg.reload();pg.wait_for_function('self.app?.L');pg.wait_for_timeout(500);velg(pg);pg.click('#mBrowse');pg.click('[data-do=evnote][data-t=birth]');antall(pg,2,'#dlg .bilder img');lik('vises i Bla etter ny start, uten felt',[pg.locator('#eB').count(),len(srv.filer())],[0,5]);pg.screenshot(path='tests/ut/b3.png');pg.click('#dlg .pri')
    # JSON har bildene med seg. GEDCOM har bare navnet.
    def last(k):
        with pg.expect_download() as d: pg.click('#fileBtn');pg.click(f'[data-x={k}]')
        d.value.save_as(f'tests/ut/b.{k}')
    last('json');j=json.load(open('tests/ut/b.json',encoding='utf8'));lik('JSON har bare bildene som er i bruk',len(j['bilder']),3);last('ged');lik('GEDCOM har filnavnet',open('tests/ut/b.ged',encoding='utf8').read().count(' FILE bilder/'),3)
    c.close()
    # Bilder fra det gamle lageret i nettleseren flyttes til mappen, og fjernes først når de er lagret som filer.
    nr=lambda:len(srv.filer());n=nr();c,pg=ny();pg.evaluate("""new Promise(ok=>{const r=indexedDB.open('slekt-bilder',1);r.onupgradeneeded=()=>r.result.createObjectStore('bilder');r.onsuccess=async()=>{const b=new Blob(['gammelt bilde']),h=[...new Uint8Array(await crypto.subtle.digest('SHA-256',await b.arrayBuffer()))].slice(0,16).map(x=>x.toString(16).padStart(2,'0')).join(''),t=r.result.transaction('bilder','readwrite');t.objectStore('bilder').put({b,at:1},h+'.png');t.objectStore('bilder').put({b,at:1},'0'.repeat(32)+'.png');t.oncomplete=()=>{r.result.close();ok()}}})""")
    pg.route('**/bilder/*',lambda r:r.abort());pg.reload();pg.wait_for_timeout(600);lik('ingenting mistes uten server',[pg.evaluate(IDB),nr()-n],[2,0]);pg.unroute('**/bilder/*')
    pg.reload();pg.wait_for_timeout(600);lik('gamle bilder flyttes, det som ikke kan lagres, blir stående',[pg.evaluate(IDB),nr()-n],[1,1]);c.close()
    # En tom nettleser får alt tilbake fra filen. Bilder som ikke stemmer med navnet, tas ikke inn.
    k=list(j['bilder']);j['bilder'][k[2]]=j['bilder'][k[0]];json.dump(j,open('tests/ut/b2.json','w',encoding='utf8'))
    srv.kill();srv=tjener.Ekte();c,pg=ny();pg.set_input_files('#file','tests/ut/b.json');pg.wait_for_function('self.app?.L');pg.wait_for_timeout(700);velg(pg);pg.click('.liv [data-ev=birth] summary');antall(pg,2,'.liv .bilder img');lik('bildene er med på en ny maskin',len(srv.filer()),3);c.close()
    srv.kill();srv=tjener.Ekte();c,pg=ny();pg.set_input_files('#file','tests/ut/b2.json');pg.wait_for_function('self.app?.L');pg.wait_for_timeout(700);lik('feil innhold avvises',[len(srv.filer()),'1 av bildene' in pg.inner_text('#toast')],[2,True]);c.close()
    b.close()
srv.kill();print('Alt i orden.' if not feil else f'{len(feil)} feil');sys.exit(bool(feil))
