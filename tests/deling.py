# python tests/deling.py    to arbeider i samme tre på hver sin maskin, og sender filer til hverandre
import glob,json,os,sys,tjener
from concurrent.futures import ThreadPoolExecutor
from playwright.sync_api import sync_playwright
feil=[]
def lik(navn,fikk,ventet):
    ok=fikk==ventet;print('ok  ' if ok else 'FEIL',navn,'' if ok else f'{str(fikk)[:500]} != {str(ventet)[:500]}')
    if not ok: feil.append(navn)
os.environ['SLEKT_BYGGET']='1' if not tjener.foreldet() else os.environ.get('SLEKT_BYGGET','')
with ThreadPoolExecutor(2) as x: A,B=x.map(lambda _:tjener.Ekte(),range(2))
kopier=lambda s:[json.load(open(f,encoding='utf8')) for f in sorted(glob.glob(os.path.join(s.data,'sikkerhetskopi','*.json')))]
try:
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome')
        def side(s):
            c=b.new_context(viewport={'width':1280,'height':900});c.add_init_script("localStorage.setItem('slekt.edit','1')");pg=c.new_page();pg.on('pageerror',lambda e:feil.append(str(e)) or print('ERR',e));pg.goto(s.url);pg.wait_for_function("document.querySelector('#save').textContent==='Lagret på disken'");return pg
        a,p=side(A),side(B);P=lambda n:f"Object.values(app.T.people).find(p=>p.name==='{n}')";melding=lambda pg:pg.inner_text('#toast');stille=lambda pg:pg.wait_for_function("document.querySelector('#save').textContent==='Lagret på disken'")
        def lagre(pg,klikk):
            with pg.expect_download() as d: klikk()
            f=f'{A.mappe}-{len(sendt)}.json';d.value.save_as(f);sendt.append(f);stille(pg);return f
        sendt=[]
        def send(pg): return lagre(pg,lambda:(pg.click('#fileBtn'),pg.click('#fileMenu [data-x=send]')))
        def hent(pg,f): pg.set_input_files('#hent',f)
        def endre(pg,n,felt,v): pg.evaluate(f"App.goTo(Object.keys(app.T.people).find(p=>app.T.people[p].name==='{n}'))");e=pg.locator(f'#insp [data-f={felt}]').first;e.fill(v);e.press('Tab');pg.wait_for_timeout(150)
        innhold=lambda pg:pg.evaluate("JSON.stringify([app.T.people,app.T.unions],(k,v)=>k==='o'?undefined:v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort()):v)")
        a.set_input_files('#file','tests/berg.json');a.wait_for_function('app.L&&Object.keys(app.T.people).length>5');stille(a)
        f=send(a);hent(p,f);p.wait_for_function("app.T.name==='Familien Berg'");stille(p);lik('den andre får det samme treet, med de samme id-ene',innhold(p),innhold(a))
        lik('samme fil en gang til',(hent(p,f),p.wait_for_timeout(400),'allerede alt' in melding(p))[2],True)
        # Begge arbeider hver for seg.
        endre(a,'Jon Berg','name','Jon A. Berg');endre(p,'Jon Berg','name','Jon P. Berg');navn=p.evaluate("Object.values(app.T.people).filter(p=>p.name!=='Jon P. Berg').slice(0,2).map(p=>p.name)")
        endre(a,navn[0],'name','Bare hos A');endre(p,navn[1],'name','Bare hos P')
        g=send(p);før=innhold(a);hent(a,g);a.wait_for_selector('#dlg.wide .valg');a.screenshot(path='tests/ut/deling1.png');lik('ett spørsmål',[a.locator('.valg').count(),a.inner_text('#igjen')],[1,'1 spørsmål gjenstår.'])
        a.click('#dlg .pri');lik('kan ikke flette uten svar',[a.inner_text('#qerr'),innhold(a)==før],['Svar på alle spørsmålene først.',True])
        a.check('.valg input[value=theirs]');lik('klar',a.inner_text('#igjen'),'Klar til å flettes.');a.click('#dlg .pri');a.wait_for_function("document.querySelector('#dlg h2')?.textContent==='Send treet tilbake'")
        a.screenshot(path='tests/ut/deling2.png');har=lambda pg:[bool(pg.evaluate(P(n))) for n in ('Jon P. Berg','Jon A. Berg','Bare hos A','Bare hos P')];lik('flettet',har(a),[True,False,True,True]);k=kopier(A);lik('sikkerhetskopi på disken, fra før flettingen',[len(k),sorted(x['name'] for x in k[0]['people'].values() if x['name'] in('Jon A. Berg','Bare hos A','Bare hos P'))],[1,['Bare hos A','Jon A. Berg']])
        h=lagre(a,lambda:a.click('#dlg .pri'))
        # Den andre har fortsatt i mellomtiden.
        endre(p,'Bare hos P','name','Endret igjen');hent(p,h);p.wait_for_selector('#dlg.wide');lik('ingen spørsmål',[p.locator('.valg').count(),p.inner_text('#igjen')],[0,'Klar til å flettes.']);p.click('#dlg .pri');p.wait_for_function("document.querySelector('#dlg h2')?.textContent==='Send treet tilbake'")
        i=lagre(p,lambda:p.click('#dlg .pri'));hent(a,i);a.wait_for_selector('#dlg.wide');a.click('#dlg .pri');a.wait_for_function("!document.querySelector('#dlg').open");lik('likt hos begge, og ingen trenger å sende mer',[innhold(a)==innhold(p),'samme treet' in melding(a)],[True,True])
        # Angrer man flettingen, kan filen hentes på nytt.
        a.click('#undo');a.wait_for_timeout(300);lik('angret',bool(a.evaluate(P('Endret igjen'))),False);hent(a,i);a.wait_for_selector('#dlg.wide');a.click('#dlg .pri');a.wait_for_function("!document.querySelector('#dlg').open");lik('og flettet igjen',innhold(a)==innhold(p),True)
        # Åpne JSON kjenner igjen filen. I Bla endres ingenting.
        endre(p,'Endret igjen','name','Tredje');j=send(p);a.click('#mBrowse');a.set_input_files('#file',j);a.wait_for_timeout(500);lik('Bla',['Rediger' in melding(a),a.evaluate("document.querySelector('#dlg').open")],[True,False]);a.click('#mEdit');a.set_input_files('#file',j);a.wait_for_selector('#dlg.wide');a.click('#dlg [data-x=cancel]')
        hent(a,'tests/berg.json');a.wait_for_timeout(300);lik('en vanlig fil avvises','Send til en annen' in melding(a),True)
        A.stopp();før=innhold(a);hent(a,j);a.wait_for_timeout(1500);lik('uten disk skjer ingenting',[innhold(a)==før,a.evaluate("document.querySelector('#dlg').open")],[True,False]);A.start();b.close()
finally:
    A.kill();B.kill()
    for f in glob.glob(A.mappe+'-*.json'): os.remove(f)
print('Alt i orden.' if not feil else f'{len(feil)} feil');sys.exit(bool(feil))
