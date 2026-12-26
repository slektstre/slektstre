# python3 tests/stedskart.py. Kartet over stedene i slekten. Kartbildene er etterlignet, så testen trenger ikke nett. Avslutter med kode 1 ved feil.
import base64,json,subprocess,sys,time,tjener
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
srv=tjener.Tjener()
feil=[];bilder=[]
def lik(hva,fikk,ventet):
    ok=fikk==ventet;print('ok  ' if ok else 'FEIL',hva,'' if ok else f'fikk {fikk!r}, ventet {ventet!r}')
    if not ok: feil.append(hva)
PNG=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==')
def svar(r):
    u=urlparse(r.request.url)
    if u.hostname=='localhost': return r.continue_()
    if u.path.endswith('.png'): bilder.append(u.hostname); return r.fulfill(body=PNG,content_type='image/png')
    r.abort()
E=lambda t,**k:{'t':t,**k}
tre={'name':'Kart','people':{'a':{'name':'Ola Vik','born':1800,'loc':{'Vik':'Vik'},'ev':[E('birth',date={'y':1800},place='Gamlevik'),E('occu',v='Smed',place='Byen')]},'b':{'name':'Kari Dal','born':1802,'note':'Tjente i Byen som ung.','ev':[E('birth',date={'y':1802},place='Gamlevik'),E('death',date={'y':1870},place='Ukjent sted')]},
 'c':{'name':'Per Vik','born':1825,'ev':[E('birth',date={'y':1825},place='Vik gard')]},'d':{'name':'Eva <b>Vik','born':1828},'e':{'name':'Nils Nes','ev':[E('resi',place='Grenda')]}},
 'unions':{'u':{'partners':['a','b'],'children':['c','d'],'ev':[E('marr',date={'y':1824},place='Kirken')]}},
 'places':{'Gamlevik':{'lat':60.5,'lon':5.5,'name':'Vik, Testvik'},'Vik gard':{'lat':60.5,'lon':5.5,'name':'Vik, Testvik'},'Vik':{'lat':60.501,'lon':5.503},'Byen':{'lat':60.4,'lon':5.3},'Kirken':{'lat':60.7,'lon':6.2,'u':True},'Grenda':{'lat':61.5,'lon':8.5},'Ubrukt':{'lat':70,'lon':25}}}
last=lambda pg,t:(pg.set_input_files('#file',{'name':'t.json','mimeType':'application/json','buffer':json.dumps(t).encode()}),pg.wait_for_function('n=>Object.keys(app.T.people).length==n',arg=len(t['people'])),pg.wait_for_timeout(500),lik('filen ble åpnet uten feil',pg.inner_text('#toast')[:5],'Åpnet'))
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome');pg=b.new_page(viewport={'width':1280,'height':900});pg.route('**/*',svar);pg.on('pageerror',lambda e:feil.append(str(e)) or print('ERR',e))
    pg.goto(srv.url,wait_until='domcontentloaded');pg.wait_for_timeout(400);last(pg,tre);w=lambda ms=300:pg.wait_for_timeout(ms)
    mk=lambda:sorted(pg.locator('.mk').evaluate_all("l=>l.map(e=>e.getAttribute('aria-label'))"));opne=lambda:pg.locator('#atlas').is_visible();n=lambda:pg.inner_text('#acount')
    lik('ingen kartbilder før kartet åpnes',bilder,[]);pg.click('#mapBtn');w(500);lik('åpnet, og knappen er markert',[opne(),pg.get_attribute('#mapBtn','aria-pressed')],[True,'true']);lik('Kartverket brukes',set(bilder),{'cache.kartverket.no'})
    lik('bare steder i bruk',n(),'5 steder, 4 personer');lik('markører med navn, tette steder samlet',mk(),['2 steder: Ola Vik, Kari Dal, Per Vik','Byen: Ola Vik, Kari Dal','Grenda: Nils Nes','Kirken: Ola Vik, Kari Dal'])
    lik('navnet står på kartet',pg.locator('.mk span:visible').evaluate_all("l=>l.map(e=>e.innerText.replace('\\n','/')).sort()"),sorted(['Nils Nes','Ola Vik/Kari Dal','Ola Vik/Kari Dal','Ola Vik/Kari Dal/Per Vik'.replace('/Per','\nPer')]));pg.screenshot(path='tests/ut/stedskart1.png')
    lik('navnene overlapper ikke',pg.evaluate("(()=>{const r=[...document.querySelectorAll('.mk span')].map(e=>e.getBoundingClientRect());return r.some((a,i)=>r.some((b,j)=>j>i&&a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top))})()"),False)
    # Panelet: hvem og hvorfor.
    pg.click('.mk[aria-label^="Byen"] i');w();t=pg.inner_text('#ainfo');lik('panel med grunn',['Yrke: Smed' in t,'Nevnt i notat' in t],[True,True]);lik('Google Maps',pg.get_attribute('#ainfo a','href'),'https://www.google.com/maps/search/?api=1&query=60.4,5.3')
    pg.click('.mk[aria-label^="Kirken"] i');w();t=pg.inner_text('#ainfo');lik('vielsen gjelder begge',[t.count('Gift 1824'),'usikker' in t],[2,True])
    pg.click('.mk.many i');w();t=pg.inner_text('#ainfo');lik('samlet markør viser hvert sted',[pg.locator('#ainfo section').count(),'«Gamlevik», «Vik gard»' in t,'Gårdsnavn' in t],[2,True,True]);pg.click('#ain');w();lik('zoom skiller stedene',[pg.locator('.mk.many').count(),pg.locator('#ainfo').is_visible()],[0,False])
    # Dra i kartet, også når draget starter på en markør.
    r=pg.locator('.mk i').first.bounding_box();pg.mouse.move(r['x']+10,r['y']+10);pg.mouse.down();pg.mouse.move(r['x']+90,r['y']+60,steps=6);pg.mouse.up();w();q=pg.locator('.mk i').first.bounding_box();lik('dra fra en markør flytter kartet',[round(q['x']-r['x']),round(q['y']-r['y']),pg.locator('#ainfo').is_visible()],[80,50,False])
    pg.click('#afit');w();lik('vis alle',len(mk()),4)
    # Utvalg.
    for k,v in {'birth':'1 sted, 3 personer','marr':'1 sted, 2 personer','gard':'1 sted, 1 person','liv':'2 steder, 2 personer','notat':'1 sted, 1 person','death':'0 steder, 0 personer'}.items(): pg.select_option('#akind',k);w(120);lik('utvalg '+k,n(),v)
    lik('tomt utvalg sier fra',pg.inner_text('#anone'),'Ingen steder i dette utvalget.');pg.select_option('#akind','alle')
    # Søket øverst viser stedene til én person.
    pg.fill('#find','Ola');pg.press('#find','Enter');w();lik('søk viser én person',[n(),pg.inner_text('#awho'),opne()],['4 steder, 1 person','Ola Vik ✕',True]);lik('søkefeltet sier hva det gjør i kartet',pg.get_attribute('#find','placeholder'),'Vis én person')
    # Veien gjennom livet: født i Gamlevik, og gift i Kirken. Yrket uten år og gårdsnavnet har ingen plass i rekkefølgen, og får verken nummer eller pil.
    lik('markørene sier hva som skjedde',mk(),['2 steder: 1. Født 1800, Gårdsnavn','Byen: Yrke: Smed','Kirken: 2. Gift 1824']);lik('numre på markørene',sorted(pg.locator('.mk i b').all_inner_texts()),['','1','2']);lik('piler mellom stoppene',pg.locator('.vei g').count(),1);pg.screenshot(path='tests/ut/stedskart4.png')
    UT="(()=>{const h=[...document.querySelectorAll('.vei .p')].map(e=>e.getBoundingClientRect()),m=[...document.querySelectorAll('.mk i,.mk span')].filter(e=>e.offsetWidth).map(e=>e.getBoundingClientRect());return h.filter(a=>m.some(b=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top)).length})()"
    lik('pilspissene er ikke dekket',pg.evaluate(UT),0);pg.select_option('#akind','birth');w();lik('ingen pil med ett stopp',pg.locator('.vei').count(),0);pg.select_option('#akind','alle')
    pg.fill('#find','Eva');pg.press('#find','Enter');w();lik('uten steder, og navnet tolkes ikke som HTML','Eva <b>Vik har ingen steder' in pg.inner_text('#anone'),True);pg.click('#awho');w();lik('tilbake til alle, uten piler',[n(),pg.locator('.vei').count()],['5 steder, 4 personer',0])
    # Endringer mens kartet er åpent, og tilbake til treet.
    pg.click('#mEdit');pg.click('.mk[aria-label^="Grenda"] i');w();pg.click('#ainfo [data-ap]');w(500);lik('navnet åpner personen i treet',[opne(),pg.input_value('#insp [data-f=name]')],[False,'Nils Nes'])
    pg.click('#mapBtn');w();pg.keyboard.press('Escape');w();lik('Esc lukker bare kartet',[opne(),pg.locator('#insp').is_visible()],[False,True])
    pg.click('#mapBtn');pg.click('#viewBtn');pg.click('#viewMenu [data-adv=familier]');w();lik('en annen visning lukker kartet',[opne(),pg.locator('#fam').is_visible()],[False,True]);pg.click('#mapBtn');w();pg.click('#mapBtn');w();lik('tilbake der man var',[opne(),pg.locator('#fam').is_visible()],[False,True])
    # Et annet tre mens kartet er åpent, og steder utenfor Norge.
    pg.click('#mapBtn');w();last(pg,{'name':'Ut','people':{'x':{'name':'Ute Lie','ev':[E('birth',place='Langt')]},'y':{'name':'Tom'}},'unions':{},'places':{'Langt':{'lat':44.5,'lon':-93.2}}});lik('nytt tre følger med',[mk(),pg.get_attribute('#amap [data-lay=osm]','aria-pressed')],[['Langt: Ute Lie'],'true'])
    last(pg,{'name':'Tomt','people':{'x':{'name':'Ute Lie'}},'unions':{}});lik('uten steder','Velg i kart' in pg.inner_text('#anone'),True)
    last(pg,tre);pg.set_viewport_size({'width':390,'height':780});pg.emulate_media(color_scheme='dark');pg.click('#afit');w();pg.click('.mk.many i');w(400);pg.screenshot(path='tests/ut/stedskart2.png');lik('får plass på mobil',pg.evaluate("document.documentElement.scrollWidth<=innerWidth&&document.querySelector('#atop').scrollWidth<=innerWidth"),True)
    # Frem og tilbake mellom to steder, og et liv med mange flyttinger.
    pg.emulate_media(color_scheme='light');pg.set_viewport_size({'width':1280,'height':900});R=lambda y,s:E('resi',date={'y':y},place=s)
    last(pg,{'name':'Reise','people':{'x':{'name':'Rolf Reise','ev':[E('birth',date={'y':1850},place='A'),E('bapt',place='A'),E('conf',place='B'),R(1870,'A'),R(1875,'B'),R(1880,'C'),R(1890,'D'),R(1900,'B'),E('buri',place='A')]},'y':{'name':'Y'},'z':{'name':'Z'}},'unions':{},'places':{'A':{'lat':60,'lon':5},'B':{'lat':60.3,'lon':6},'C':{'lat':61,'lon':5.4},'D':{'lat':60.6,'lon':8}}});pg.fill('#find','Rolf');pg.press('#find','Enter');w(500)
    lik('flere besøk på samme sted',[pg.locator('.mk[aria-label^="A:"]').get_attribute('aria-label'),sorted(pg.locator('.mk i b').all_inner_texts()),pg.locator('.vei g').count()],['A: 1. Født 1850, 1. Døpt, 3. Bosted 1870, 8. Gravlagt',['1…','2…','5','6'],7]);lik('pilspissene er ikke dekket i en lang reise',pg.evaluate(UT),0);pg.screenshot(path='tests/ut/stedskart5.png')
    # Mange steder tett: navn som ikke får plass, skjules til man peker på markøren.
    pg.emulate_media(color_scheme='light');pg.set_viewport_size({'width':1280,'height':900});last(pg,{'name':'Tett','people':{f'p{i}':{'name':f'Person{i} med et langt navn','ev':[E('birth',place=f'S{i}')]} for i in range(120)},'unions':{},'places':{f'S{i}':{'lat':60+(i*7%40)*.02,'lon':6+(i*11%37)*.05} for i in range(120)}});w(400)
    lik('tette navn og markører overlapper ikke',pg.evaluate("(()=>{const L=[...document.querySelectorAll('.mk span')].filter(e=>e.offsetWidth).map(e=>[e.parentNode,e.getBoundingClientRect()]),I=[...document.querySelectorAll('.mk i')].map(e=>[e.parentNode,e.getBoundingClientRect()]),x=(a,b)=>a[0]!==b[0]&&a[1].left+1<b[1].right&&a[1].right-1>b[1].left&&a[1].top+1<b[1].bottom&&a[1].bottom-1>b[1].top;return [L.length>10,document.querySelectorAll('.tight').length>0,L.filter(a=>L.concat(I).some(b=>x(a,b))).length]})()"),[True,True,0])
    pg.locator('.mk.tight').first.focus();pg.keyboard.press('Shift+Tab');pg.keyboard.press('Tab');lik('skjult navn vises med tastaturet',pg.locator('.mk.tight span:visible').count(),1);pg.screenshot(path='tests/ut/stedskart3.png')
    b.close()
finally: srv.kill()
print('FEIL:',feil) if feil else print('Alt i orden.');sys.exit(1 if feil else 0)
