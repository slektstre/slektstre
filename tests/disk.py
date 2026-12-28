# python tests/disk.py    trærne som filer på disken: flytting fra nettleseren, brudd, to faner, sletting, og advarsel før fanen lukkes
import glob,http.client,json,os,sys,tjener
from playwright.sync_api import sync_playwright
feil=[]
def lik(navn,fikk,ventet):
    ok=fikk==ventet;print('ok  ' if ok else 'FEIL',navn,'' if ok else f'{str(fikk)[:400]} != {str(ventet)[:400]}')
    if not ok: feil.append(navn)
srv=tjener.Ekte()
def be(metode,sti,data=None,**h):
    c=http.client.HTTPConnection('localhost',srv.port,timeout=10);c.request(metode,sti,data,{k.replace('_','-'):v for k,v in h.items()});r=c.getresponse();s=r.read().decode();c.close();return r.status,s
filer=lambda m='':{os.path.basename(f).split('.')[0]:json.load(open(f,encoding='utf8')) for f in glob.glob(os.path.join(srv.data,m,'*.json'))}
navn=lambda m='':sorted(t['name'] for t in filer(m).values())
try:
    A=json.dumps({'name':'Prøve','people':{},'unions':{}},ensure_ascii=False).encode();B=A.replace('Prøve'.encode(),b'Ny');s,rev=be('PUT','/data/tprove',A)
    lik('nytt tre',[s,len(rev),navn()],[200,32,['Prøve']])
    lik('serveren avviser det som ikke hører hjemme',[be('PUT','/data/tprove',B)[0],be('PUT','/data/tprove',B,If_Match='feil')[0],be('PUT','/data/tto','{"a":1}')[0],be('PUT','/data/tto','tull')[0],be('PUT','/data/../slekt',A)[0],be('GET','/data/',Origin='http://ond.example')[0],be('GET','/data/',Host='ond.example')[0],be('DELETE','/data/tprove')[0],navn()],[412,412,400,400,404,403,403,412,['Prøve']])
    s,rev2=be('PUT','/data/tprove',B,If_Match=rev);lik('riktig utgave lagres og slettes',[s,navn(),be('DELETE','/data/tprove',If_Match=rev2)[0],navn(),navn('slettet')],[200,['Ny'],204,[],['Ny']])
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome');spurt=[]
        def side(c):
            pg=c.new_page();pg.on('pageerror',lambda e:feil.append(str(e)) or print('ERR',e));pg.on('dialog',lambda d:(spurt.append(d.type),d.dismiss()));return pg
        def ny(): c=b.new_context(viewport={'width':1280,'height':800});c.add_init_script("localStorage.setItem('slekt.edit','1')");return c
        status=lambda pg,s:pg.wait_for_function("s=>document.querySelector('#save').textContent===s",arg=s,timeout=15000);ok=lambda pg:status(pg,'Lagret på disken')
        T=lambda pg:pg.evaluate('[app.T.name,Object.keys(app.T.people).length]')
        def gi(pg,n): pg.click('#treeBtn');pg.click('[data-m=name]');pg.fill('#qt',n);pg.click('#dlg .pri')
        # Trærne som bare ligger i nettleseren fra før, kommer til disken av seg selv.
        berg=json.load(open('tests/berg.json',encoding='utf8'));c=ny();pg=side(c);pg.route('**/data/',lambda r:r.fulfill(status=404));pg.goto(srv.url);pg.set_input_files('#file','tests/berg.json');status(pg,'Lagret i denne nettleseren');lik('uten serverdelen brukes nettleseren',navn(),[])
        pg.unroute('**/data/');pg.reload();ok(pg);lik('treet flyttes til disken',[navn(),T(pg)],[['Familien Berg'],['Familien Berg',len(berg['people'])]])
        c2=ny();p2=side(c2);p2.route('**/data/merke',lambda r:r.abort());p2.goto(srv.url);ok(p2);lik('en annen nettleser ser det samme treet',T(p2),T(pg))
        gi(pg,'Slekten Berg');ok(pg);lik('endring lagres i filen',navn(),['Slekten Berg'])
        # Den andre fanen har en gammel utgave, for den får ikke vite om endringer av seg selv (`merke` er stengt). Den overskriver aldri den nye.
        gi(p2,'Gammel');p2.wait_for_function("app.T.name==='Gammel (kopi)'",timeout=8000);ok(p2);lik('begge utgavene er tatt vare på',[navn(),'egen kopi' in p2.inner_text('#toast')],[['Gammel (kopi)','Slekten Berg'],True])
        p2.click('#treeBtn');p2.locator('#treeMenu [data-t]',has_text='Slekten Berg').click();gi(pg,'Berg 3');ok(pg);p2.evaluate("dispatchEvent(new Event('focus'))");p2.wait_for_function("app.T.name==='Berg 3'",timeout=8000);lik('fanen henter det nye når man kommer tilbake',T(p2)[0],'Berg 3')
        # Sletting flytter filen, og treet kommer ikke igjen fra kopien i den andre nettleseren.
        p2.click('#treeBtn');p2.locator('#treeMenu [data-t]',has_text='Gammel').click();p2.click('#treeBtn');p2.click('[data-m=del]');lik('sier hvor det blir av','data/slettet' in p2.inner_text('#dlg'),True);p2.click('#dlg .pri');p2.wait_for_function("app.T.name==='Berg 3'");lik('slettet',[navn(),navn('slettet')],[['Berg 3'],['Gammel (kopi)','Ny']]);c2.close()
        # Ulagret arbeid holder fanen åpen.
        pg.reload();ok(pg);lik('ingen spørsmål når alt er lagret',spurt,[])
        def lukk(): n=len(spurt);pg.evaluate('self.merke=1;setTimeout(()=>location.reload())');pg.wait_for_timeout(700);return [len(spurt)-n,pg.evaluate('!self.merke')] # Omlasting gir samme spørsmål som lukking, men kan prøves flere ganger.
        pg.evaluate("App.goTo(Object.keys(app.T.people).find(p=>app.T.people[p].name==='Jon Berg'))");pg.wait_for_timeout(400);pg.click('#insp [data-do=note] >> nth=0') if pg.is_visible('#insp [data-do=note]') else (pg.click('#more summary'),pg.click('#insp [data-do=note][data-p]'))
        pg.fill('#eN','Halvferdig');lik('en påbegynt dialog holder fanen åpen',[lukk(),pg.input_value('#eN')],[[1,False],'Halvferdig']);pg.click('#dlg [data-x=cancel]')
        felt=pg.locator('#insp input[data-f=name]');felt.fill('Jon Endret');lik('et felt man skriver i, holder fanen åpen',lukk(),[1,False]);ok(pg);lik('og lagres når man blir',any(p['name']=='Jon Endret' for t in filer().values() for p in t['people'].values()),True)
        srv.stopp();gi(pg,'Uten server');status(pg,'Ikke lagret');pg.wait_for_timeout(300);pg.screenshot(path='tests/ut/disk1.png');lik('brudd sier fra og holder fanen åpen',['ikke lagret på disken' in pg.inner_text('#toast'),pg.get_attribute('#save','class'),lukk()],[True,'feil',[1,False]])
        # Fanen blir borte likevel. Endringen ligger da i nettleseren, og kommer til disken neste gang.
        pg.close();srv.start();lik('disken har fortsatt den gamle',navn(),['Berg 3']);pg=side(c);pg.goto(srv.url);ok(pg);lik('ingenting er mistet',[navn(),T(pg)[0]],[['Uten server'],'Uten server'])
        srv.stopp();gi(pg,'Prøver igjen');status(pg,'Ikke lagret');srv.start();ok(pg);lik('lagres av seg selv når serveren er tilbake',navn(),['Prøver igjen'])
        # Forsvinner filen uten å være slettet i programmet, hentes den tilbake. En ødelagt fil legges til side.
        f=glob.glob(os.path.join(srv.data,'*.json'))[0];os.remove(f);pg.reload();ok(pg);lik('en fil som er borte, lagres på nytt',navn(),['Prøver igjen'])
        open(f,'w').write('{"halv');pg.reload();ok(pg);lik('ødelagt fil legges til side',[navn(),len(glob.glob(os.path.join(srv.data,'*.odelagt')))],[['Prøver igjen'],1]);b.close()
finally: srv.kill()
print('Alt i orden.' if not feil else f'{len(feil)} feil');sys.exit(bool(feil))
