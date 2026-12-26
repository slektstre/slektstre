# python3 tests/steder.py. Lenker til kart for steder og gårdsnavn. Skriver resultatet ut, og avslutter med kode 1 ved feil.
import json,subprocess,sys,time,tjener
from playwright.sync_api import sync_playwright
srv=tjener.Tjener()
feil=[]
def lik(hva,fikk,ventet):
    ok=fikk==ventet;print('ok  ' if ok else 'FEIL',hva,'' if ok else f'fikk {fikk!r}, ventet {ventet!r}')
    if not ok: feil.append(hva)
tre={'format':'slektstre','version':1,'name':'Steder','people':{
  'a':{'name':'Ola Vik (Dal ?) Vikstad','born':1800,'ev':[{'t':'birth','date':{'y':1800},'place':'Vik'},{'t':'death','place':'Ukjentvik'},{'t':'occu','v':'Lærer i Dal','place':'Dal'}],'loc':{'Vik':'Vik','Dal':'Dal','Vikstad':'finnes ikke'}},
  'b':{'name':'Kari <b>Nes</b>','born':1802},'c':{'name':'Per Vik','born':1825}},
 'unions':{'u':{'partners':['a','b'],'children':['c'],'married':1824,'ev':[{'t':'marr','date':{'y':1824},'place':'Dal'}]}},
 'places':{'Vik':{'lat':60.5,'lon':5.25,'name':'Vik, Prøvekommune'},'Dal':{'lat':61,'lon':6,'name':'"Dal"','u':True},'Feil':{'lat':'x','lon':6},'Langt':{'lat':99,'lon':6}}}
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome');pg=b.new_page(viewport={'width':1280,'height':900});pg.on('pageerror',lambda e:feil.append(str(e)) or print('ERR',e))
    pg.goto(srv.url);pg.wait_for_timeout(400);pg.set_input_files('#file',{'name':'t.json','mimeType':'application/json','buffer':json.dumps(tre).encode()});pg.wait_for_function('app.L&&Object.keys(app.T.people).length==3');pg.wait_for_timeout(700)
    lik('ugyldige steder ryddes',pg.evaluate("Object.keys(app.T.places)"),['Vik','Dal'])
    lik('ugyldig gårdsnavn ryddes',pg.evaluate("Object.values(app.T.people).find(p=>p.name.startsWith('Ola')).loc"),{'Vik':'Vik','Dal':'Dal'})
    lik('stabil etter ny rydding',pg.evaluate("JSON.stringify(Core.clean(app.T))==JSON.stringify(app.T)"),True)
    lik('fletting tar vare på stedene',pg.evaluate("(()=>{const N=Core.applyMerge(app.T,{add:[],diff:[]});return JSON.stringify([N.places,Object.values(N.people).map(p=>p.loc)])==JSON.stringify([app.T.places,Object.values(app.T.people).map(p=>p.loc)])})()"),True)
    A=lambda:pg.evaluate("[...document.querySelectorAll('#insp a.map')].map(a=>[a.textContent,new URL(a.href).searchParams.get('query'),a.title])")
    pg.locator('g.n[aria-label^="Ola"]').first.click();pg.wait_for_timeout(500);pg.evaluate("document.querySelectorAll('.liv details:not([open])>summary').forEach(e=>e.click())");pg.wait_for_timeout(200);pg.screenshot(path='tests/ut/s1.png')
    V=['60.5,5.25','Vik, Prøvekommune. Åpnes i Google Maps.'];D=['61,6','Trolig "Dal". Åpnes i Google Maps.']
    lik('lenker i Bla',A(),[['Vik',*V],['Dal?',*D],['Vik',*V],['Dal?',*D],['Dal?',*D],['Dal?',*D]])
    lik('bare hele ord',pg.evaluate("document.querySelector('#insp .lab>div').textContent"),'Ola Vik (Dal? ?) Vikstad')
    lik('ukjent sted er tekst',pg.input_value('#iDiedP'),'Ukjentvik')
    lik('åpnes trygt i ny fane',pg.evaluate("[...document.querySelectorAll('#insp a.map')].every(a=>a.target=='_blank'&&a.rel.includes('noopener')&&a.href.startsWith('https://www.google.com/maps/search/?api=1&query='))"),True)
    pg.click('#mEdit');pg.wait_for_timeout(300);pg.screenshot(path='tests/ut/s2.png')
    lik('feltene er åpne i Rediger',[pg.input_value('#iName'),pg.input_value('#iBornP')],['Ola Vik (Dal ?) Vikstad','Vik'])
    lik('lenker i Rediger',[a[0] for a in A()],['Vik i kart','Dal i kart?','Vik i kart','Dal i kart?','Dal?','Dal?'])
    pg.fill('#iDiedP','Vik');pg.press('#iDiedP','Tab');pg.wait_for_timeout(400);lik('et kjent sted får lenke når det skrives inn',len(A()),7)
    pg.click('#undo');pg.wait_for_timeout(300);pg.click('#mBrowse');pg.click('#insp [data-do=family]');pg.wait_for_timeout(500);pg.screenshot(path='tests/ut/s3.png')
    lik('lenker i familietabellen',pg.evaluate("[...document.querySelectorAll('#fam .foc~.lvl a.map')].map(a=>a.textContent)"),['Vik','Dal?','Dal?'])
    lik('tekst fra treet blir aldri markup',pg.locator('#fam b').count(),0)
    pg.reload();pg.wait_for_function('app.T&&app.T.places',timeout=8000);lik('stedene er lagret',pg.evaluate("Object.keys(app.T.places)"),['Vik','Dal'])
    # GEDCOM: koordinatene under stedet, resten i notater som blir til de samme lenkene ved import.
    g=pg.evaluate("Core.toGedcom(app.T)");L=g.split('\r\n')
    lik('MAP under stedet',L[L.index('2 PLAC Vik'):][:6],['2 PLAC Vik','3 MAP','4 LATI N60.5','4 LONG E5.25','3 NOTE Kart: Vik, Prøvekommune','1 OCCU Lærer i Dal'])
    lik('gårdsnavn i notat',[l for l in L if l.startswith('1 NOTE')],['1 NOTE Kart: Vik = Vik, Prøvekommune, N60.5 E5.25 [Vik]','1 NOTE Kart: Dal = "Dal", N61 E6 (antatt) [Dal]'])
    R='''([T,g])=>{const s=o=>JSON.stringify(Object.entries(o||{}).sort()),H=Core.fromGedcom(g,T.name),P=T=>Object.values(T.people).map(p=>[p.name,p.loc,p.note,p.rest,p.ev]);return [s(T.places)===s(H.places),JSON.stringify(P(T))===JSON.stringify(P(H)),g===Core.toGedcom(H)]}'''
    # Skråstrek skiller ut etternavnet i GEDCOM og kan ikke stå i et navn der, så «</b>» byttes ut først.
    lik('rundtur',pg.evaluate(R,pg.evaluate("(()=>{const T=Core.clean(JSON.parse(JSON.stringify(app.T)));for(const p of Object.values(T.people))p.name=p.name.replaceAll('/','');return [T,Core.toGedcom(T)]})()")),[True]*3)
    X=lambda t:pg.evaluate("t=>{const T=Core.clean(t),g=Core.toGedcom(T);return [T,g]}",t)
    sær={'name':'x','people':{'a':{'name':'Eva Å','note':'Kart: fritt notat','loc':{'Å':'Å, Sør (trolig)'}}},'places':{'Å, Sør (trolig)':{'lat':-33.123456,'lon':-70.5,'name':'Å, Sør','u':True},'Uten navn':{'lat':0,'lon':0},'Ubrukt @ sted':{'lat':1,'lon':-2,'name':'B = C, D'}}}
    lik('sør, vest, uten navn og ubrukte steder',pg.evaluate(R,X(sær)),[True]*3)
    andre='\n'.join(['0 HEAD','1 SOUR ANNET','0 @I1@ INDI','1 NAME A /B/','1 BIRT','2 PLAC Dal','3 MAP','4 LATI N60.1','4 LONG W5.2','1 DEAT','2 PLAC Dal','3 MAP','4 LATI N61.1','4 LONG E5.2','1 BURI','2 PLAC Li','3 MAP','4 LATI 60 grader','4 LONG E5','0 TRLR'])
    lik('fil fra annet program',pg.evaluate("g=>{const T=Core.fromGedcom(g,'x'),p=Object.values(T.people)[0];return [T.places,p.ev.map(e=>e.rest||e.at||0)]}",andre),[{'Dal':{'lat':60.1,'lon':-5.2}},[0,{'Dal':{'lat':61.1,'lon':5.2}},['3 MAP','4 LATI 60 grader','4 LONG E5']]])
    lik('fletting henter stedene, og treet vinner',pg.evaluate('''g=>{const T=Core.clean(JSON.parse(JSON.stringify(app.T))),G=Core.fromGedcom(g,'x');for(const p of Object.values(T.people))delete p.loc;delete T.places.Vik;T.places.Dal.lat=62;const f=T=>Core.mergePlan(T,G,Core.matchGedcom(T,G)),N=Core.applyMerge(T,f(T));return [N.places.Vik.lat,N.places.Dal.lat,Object.values(N.people).filter(p=>p.loc).length,f(N).add.filter(a=>!a.quiet).length]}''',g),[60.5,62,1,0])
    # Nettadresser i kilder, notater og beskrivelser.
    U='https://www.digitalarkivet.no/pc00000000459246';net={'name':'Nett','people':{'a':{'name':'Eva Vik','born':1900,'note':'Se (https://a.no/x_(y)), Vik, javascript:alert(1) og post@www.no.','ev':[{'t':'birth','date':{'y':1900},'src':[{'title':U,'text':'Fra www.b.no.'}]},{'t':'event','v':'Valgmantall','src':[{'title':U,'page':'3'}]}]}},'unions':{},'places':{'Vik':{'lat':60,'lon':5},'digitalarkivet':{'lat':60,'lon':5}}}
    pg.set_input_files('#file',{'name':'n.json','mimeType':'application/json','buffer':json.dumps(net).encode()});pg.wait_for_function("app.T.name=='Nett'||Object.values(app.T.people)[0].name=='Eva Vik'");pg.wait_for_timeout(700)
    pg.click('#viewBtn');pg.click('#viewMenu [data-adv=tre]');pg.wait_for_function('app.L');pg.wait_for_timeout(300)
    pg.evaluate("App.goTo(Object.keys(app.T.people)[0])");pg.wait_for_timeout(500)
    W=lambda s:pg.evaluate("s=>[...document.querySelectorAll(s+' a.map')].filter(a=>!a.href.includes('google')).map(a=>[a.textContent,a.href,a.target,a.rel])",s);w=lambda s,h=None:[s,h or s,'_blank','noopener noreferrer'];N=w('https://a.no/x_(y)')
    for m in ('#mBrowse','#mEdit'):
        pg.click(m);pg.wait_for_timeout(200);lik('nettadresser i panelet '+m,sorted(W('#insp')),sorted([N,w(U)]))
        lik('teksten er hel '+m,'Kilde: '+U+', 3' in pg.text_content('#insp .facts'),True)
        pg.click('[data-do=evnote][data-t=birth]');pg.wait_for_timeout(200);lik('nettadresser i dialogen '+m,W('#dlg'),[w(U),w('www.b.no','https://www.b.no/')]);pg.screenshot(path='tests/ut/s5.png');pg.keyboard.press('Escape');pg.wait_for_timeout(200)
    # Kildene står som tekst til man trykker «Endre». Linjeskift i utdraget skal overleve.
    VP=pg.viewport_size;pg.set_viewport_size({'width':1280,'height':900});AAPNE=lambda:(pg.click('[data-do=evnote][data-t=birth]'),pg.wait_for_timeout(200));FELT=lambda:pg.locator('#eS :is(input,textarea)').count();SRC=lambda:pg.evaluate("Object.values(app.T.people)[0].ev.find(e=>e.t=='birth').src");FOK=lambda:pg.evaluate("[document.activeElement.dataset.s||document.activeElement.dataset.do,!!document.querySelector('#eS[data-changed]')]")
    AAPNE();lik('ingen felt før man ber om det',[FELT(),pg.locator('[data-do=srcedit]').count()],[0,1])
    pg.click('[data-do=srcedit]');lik('endre åpner raden',[FELT(),FOK()],[3,['title',False]]);pg.fill('#eS [data-s=text]','Linje en\nLinje to');lik('endret',FOK()[1],True)
    pg.click('[data-do=srcok]');lik('ferdig lukker raden',[FELT(),FOK(),'Linje to' in pg.inner_text('#eS')],[0,['srcedit',True],True])
    pg.click('[data-do=src]');lik('ny kilde',[FELT(),FOK()[0]],[3,'title']);pg.click('[data-do=srcok]');lik('en tom kilde forsvinner',[FELT(),pg.locator('#eS li').count(),FOK()[0]],[0,1,'src'])
    pg.click('[data-do=src]');pg.fill('#eS [data-s=title]','Kirkebok');pg.fill('#eS [data-s=page]','12');pg.screenshot(path='tests/ut/s6.png');pg.click('#dlg .pri');pg.wait_for_timeout(300);lik('kildene er lagret, også fra en åpen rad',SRC(),[{'title':U,'text':'Linje en\nLinje to'},{'title':'Kirkebok','page':'12'}])
    AAPNE();pg.locator('[data-do=srcedit]').first.click();pg.click('[data-do=srcdel]');pg.screenshot(path='tests/ut/s7.png');pg.click('#dlg .pri');pg.wait_for_timeout(300);lik('fjernet',SRC(),[{'title':'Kirkebok','page':'12'}])
    pg.set_viewport_size({'width':390,'height':800});pg.wait_for_timeout(300);AAPNE();pg.click('[data-do=srcedit]');lik('får plass på mobil',pg.evaluate("(()=>{const d=document.querySelector('#dlg');return d.scrollWidth<=d.clientWidth})()"),True);pg.screenshot(path='tests/ut/s8.png');pg.keyboard.press('Escape');VP and pg.set_viewport_size(VP);pg.wait_for_timeout(300)
    # Arket på kortet: kilder, bilder og nettadresser, også på paret. Et vanlig notat gir ikke noe merke.
    P=lambda n,**k:{'name':n,'born':1900,**k};S=[{'title':'Kirkebok'}]
    ark={'name':'Ark','people':{'a':P('Kilde Vik',ev=[{'t':'bapt','src':S}]),'b':P('Bilde Vik',img=[{'id':'0'*32+'.png','name':'x'}]),'c':P('Notat Vik',note='Bare tekst.'),'d':P('Lenke Vik',note='Se www.a.no'),'e':P('Par En'),'f':P('Par To'),'g':P('Ingenting Med Et Ganske Langt Navn'),'h':P('Kilde Med Et Enda Mye Lengre Navn Her',src=S)},
     'unions':{'u':{'partners':['e','f'],'children':['a','b','c','d','g','h'],'ev':[{'t':'marr','src':S}]}}}
    pg.set_input_files('#file',{'name':'a.json','mimeType':'application/json','buffer':json.dumps(ark).encode()});pg.wait_for_function("app.L&&Object.keys(app.L.pos).length==8");pg.wait_for_timeout(700)
    MED=['Bilde Vik','Kilde Med Et Enda Mye Lengre Navn Her','Kilde Vik','Lenke Vik','Par En','Par To']
    # Arket skal ligge inni kortet, i øvre høyre hjørne, og aldri oppå navnet.
    M="(()=>{const l=[...document.querySelectorAll('#nodes .n')],r=e=>e.getBoundingClientRect();return [l.filter(e=>e.querySelector('.ark')).map(e=>app.T.people[e.dataset.p].name).sort(),l.filter(e=>{const k=e.querySelector('.ark');if(!k)return false;const a=r(k),b=r(e.querySelector('.bx'));return a.right>b.right||a.top<b.top||a.left<b.left+b.width/2||a.bottom>b.top+b.height/2||[...e.querySelectorAll('text')].some(t=>{const q=r(t);return q.right>a.left&&q.left<a.right&&q.top<a.bottom&&q.bottom>a.top})}).length]})()"
    pg.click('#mBrowse')
    for i,l in enumerate(([],['vannrett'],['blyant'],['loddrett'],['blyant','vifte'])):
        pg.click('#viewBtn') if l else 0
        for k in l: pg.click(f'#viewMenu [data-adv={k}]') if pg.locator('#viewMenu').is_visible() else 0;pg.wait_for_timeout(500)
        pg.evaluate('App.closeMenus()');lik(f"arket på kortet {' '.join(l)}",pg.evaluate(M),[MED,0]);pg.screenshot(path=f'tests/ut/ark{i}.png')
    b.close()
finally: srv.kill()
print('FEIL:',feil) if feil else print('Alt i orden.');sys.exit(1 if feil else 0)
