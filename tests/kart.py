# python3 tests/kart.py. Velge steder i kartet. Karttjenestene er etterlignet, så testen trenger ikke nett. Avslutter med kode 1 ved feil.
import base64,json,subprocess,sys,time,tjener
from urllib.parse import urlparse,parse_qs
from playwright.sync_api import sync_playwright
srv=tjener.Tjener()
feil=[];kall=[];nede=[False]
def lik(hva,fikk,ventet):
    ok=fikk==ventet;print('ok  ' if ok else 'FEIL',hva,'' if ok else f'fikk {fikk!r}, ventet {ventet!r}')
    if not ok: feil.append(hva)
PNG=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==')
def svar(r):
    u=urlparse(r.request.url);q=parse_qs(u.query)
    if u.hostname=='localhost': return r.continue_()
    if 'fonts' in u.hostname: return r.abort()
    if nede[0]: return r.abort()
    if u.path.endswith('.png'): return r.fulfill(body=PNG,content_type='image/png')
    kall.append(u.hostname+u.path);j=lambda x:r.fulfill(body=json.dumps(x),content_type='application/json',headers={'access-control-allow-origin':'*'})
    if u.path.endswith('/stedsnavn/v1/punkt'): return j({'navn':[{'meterFraPunkt':5,'navneobjekttype':'Bekk','stedsnavn':[{'skrivemåte':'Bekken'}]},{'meterFraPunkt':300,'navneobjekttype':'Gard','stedsnavn':[{'skrivemåte':'Nordgard'}]},{'meterFraPunkt':90,'navneobjekttype':'Gard','stedsnavn':[{'skrivemåte':'Prøvegard'}]}]})
    if 'kommuneinfo' in u.path: return j({'kommunenavn':'Testvik'})
    if u.path.endswith('/navn'): return j({'navn':[] if q['sok'][0]=='Langtvekk' else [{'skrivemåte':'Fjellgard','navneobjekttype':'Gard','kommuner':[{'kommunenavn':'Testvik'}],'representasjonspunkt':{'nord':60.6,'øst':5.6}}]})
    return j([{'display_name':'Langtvekk, Fylket, Landet','lat':'44.5','lon':'-93.2'}])
tre={'name':'Kart','people':{'a':{'name':'Ola Olson Vik','born':1800,'ev':[{'t':'birth','date':{'y':1800},'place':'Gamlevik'},{'t':'occu','v':'Smed'}]},'b':{'name':'Kari Vik','born':1802,'ev':[{'t':'birth','date':{'y':1802},'place':'Gamlevik'}]},'c':{'name':'Per Vik','born':1825},'d':{'name':'Eva Viken'}},
 'unions':{'u':{'partners':['a','b'],'children':['c','d'],'married':1824}},'places':{'Gamlevik':{'lat':60.5,'lon':5.5,'name':'Vik, Testvik'}}}
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome');pg=b.new_page(viewport={'width':1280,'height':900});pg.route('**/*',svar);pg.on('pageerror',lambda e:feil.append(str(e)) or print('ERR',e))
    pg.goto(srv.url);pg.wait_for_timeout(400);pg.set_input_files('#file',{'name':'t.json','mimeType':'application/json','buffer':json.dumps(tre).encode()});pg.wait_for_function('app.L&&Object.keys(app.T.people).length==4');pg.wait_for_timeout(600)
    P=lambda n:pg.evaluate("n=>Object.values(app.T.people).find(p=>p.name.startsWith(n))",n);S=lambda:pg.evaluate('app.T.places');H=lambda n,t:next((e for e in P(n).get('ev',[]) if e['t']==t),{});gaa=lambda n:(pg.evaluate("n=>App.goTo(Object.keys(app.T.people).find(p=>app.T.people[p].name.startsWith(n)))",n),pg.wait_for_timeout(300),pg.evaluate("document.querySelectorAll('.liv details:not([open])>summary').forEach(e=>e.click())"))
    apen=lambda:pg.locator('#kart').evaluate('d=>d.open');vent=lambda:pg.wait_for_function("document.querySelector('#kc').children.length>0")
    klikk=lambda x=.5,y=.5:(lambda r:pg.mouse.click(r['x']+r['width']*x,r['y']+r['height']*y))(pg.locator('#km').bounding_box());bruk=lambda:(pg.click('#kart .pri'),pg.wait_for_timeout(300))
    gaa('Ola');lik('ingen kartknapper i Bla',pg.locator('#insp [data-do^=map]').count(),0);lik('ingenting hentes før kartet åpnes',kall,[])
    pg.click('#mEdit');pg.wait_for_timeout(200);lik('kartknapper i Rediger',pg.locator('#insp [data-do^=map]').count(),6)
    # Nytt sted med klikk i kartet. Kartet starter ved et kjent sted.
    pg.click('#insp [data-do=map][data-t=death]');lik('åpnet',apen(),True);pg.wait_for_timeout(300);lik('uten punkt',pg.locator('#kp').is_hidden(),True)
    pg.click('#kart .pri');lik('krever et punkt','Klikk i kartet' in pg.inner_text('#kx'),True)
    klikk();vent();lik('gårder først, med kommune',pg.locator('#kc button').all_inner_texts(),['Prøvegard, Testvik','Nordgard, Testvik','Bekken, Testvik']);lik('navnet fylles inn',pg.input_value('#kn'),'Prøvegard, Testvik')
    pg.wait_for_timeout(200);pg.screenshot(path='tests/ut/kart1.png');bruk();d=H('Ola','death');s=d['at']['Prøvegard, Testvik'];lik('dødssted lagret, bare for hendelsen',[d['place'],len(S()),round(s['lat'],2),round(s['lon'],2),s['name']],['Prøvegard, Testvik',1,60.5,5.5,'Prøvegard, Testvik'])
    lik('lenke i panelet',pg.locator('#insp a.map').all_inner_texts().count('Prøvegard, Testvik i kart'),1)
    pg.click('#undo');pg.wait_for_timeout(300);lik('angret',[H('Ola','death'),P('Ola').get('dead')],[{},None])
    # Samme stedsnavn kan være ulike hus: et nytt punkt gjelder bare hendelsen, og alle bare når man krysser av.
    pg.click('#insp [data-do=map][data-t=birth]');pg.wait_for_timeout(300);lik('kjent punkt vises',[pg.locator('#kp').is_visible(),pg.input_value('#kn'),'2 hendelser' in pg.inner_text('#kaL') and not pg.is_checked('#ka')],[True,'Gamlevik',True])
    pg.fill('#kq','Fjellgard');pg.press('#kq','Enter');pg.click('#kr [data-hit="0"]');vent();lik('søk lukker ikke dialogen',apen(),True);pg.check('#ku');bruk();ny={'lat':60.6,'lon':5.6,'name':'Fjellgard, Testvik','u':True};gml=tre['places']['Gamlevik'];lik('bare denne hendelsen er flyttet',[H('Ola','birth')['at'],S()['Gamlevik'],'at' in H('Kari','birth')],[{'Gamlevik':ny},gml,False])
    lik('to punkter med samme navn i kartet',pg.evaluate("Core.spots(app.T).map(s=>[s.as[0],Object.keys(s.who).length])"),[['Gamlevik',1],['Gamlevik',1]]);pg.screenshot(path='tests/ut/kart3.png')
    pg.click('#insp [data-do=map][data-t=birth]');pg.wait_for_timeout(300);lik('eget punkt sies fra om',pg.inner_text('#kf'),'Punktet gjelder bare her.');pg.click('#kdel');pg.wait_for_timeout(300);lik('fjernet: det felles punktet gjelder igjen',[H('Ola','birth').get('at'),S()['Gamlevik']],[None,gml])
    pg.click('#insp [data-do=map][data-t=birth]');pg.wait_for_timeout(300);pg.click('#kdel');lik('et felles punkt fjernes ikke ved et uhell',[apen(),'felles for alle' in pg.inner_text('#kx')],[True,True]);klikk(.7,.3);vent();pg.check('#ka');bruk();lik('alle med navnet når man krysser av',[S()['Gamlevik']!=gml,H('Ola','birth').get('at'),H('Kari','birth').get('at')],[True,None,None]);lik('skrivemåten beholdt',P('Ola')['ev'][0]['place'],'Gamlevik')
    # Dra og zoome setter ikke punkt.
    pg.click('#insp [data-do=map][data-t=death]');pg.wait_for_timeout(300);r=pg.locator('#km').bounding_box();pg.mouse.move(r['x']+300,r['y']+200);pg.mouse.down();pg.mouse.move(r['x']+200,r['y']+150,steps=5);pg.mouse.up();pg.mouse.wheel(0,-120);pg.click('#km .ki');pg.wait_for_timeout(200);lik('dra og zoom setter ikke punkt',pg.locator('#kp').is_hidden(),True)
    f=pg.evaluate('JSON.stringify(app.T)');pg.keyboard.press('Escape');pg.wait_for_timeout(200);lik('Esc lukker bare kartet',[apen(),pg.locator('#insp').is_visible(),pg.evaluate('JSON.stringify(app.T)')==f],[False,True,True])
    # Hendelse: punktet lagres først når hendelsen lagres.
    pg.click('.facts [data-do=ev]');pg.click('#eM');klikk();vent();pg.fill('#kn','Smia');bruk();lik('fylt inn i dialogen',[pg.input_value('#eP'),'at' in H('Ola','occu')],['Smia',False]);pg.click('#dlg [data-x=cancel]');lik('avbryt lagrer ikke punktet','at' in H('Ola','occu'),False)
    pg.click('.facts [data-do=ev]');pg.click('#eM');klikk();vent();pg.fill('#kn','Smia');bruk();pg.click('#dlg .pri');pg.wait_for_timeout(300);lik('yrke med sted',[H('Ola','occu')['place'],list(H('Ola','occu')['at'])],['Smia',['Smia']])
    # Notat: stedet settes inn der markøren står.
    pg.click('#more summary');pg.click('#insp [data-do=note][data-p]');pg.fill('#eN','Flyttet til , og ble der.');pg.evaluate("document.querySelector('#eN').setSelectionRange(12,12)");pg.click('#eMN');klikk();vent();pg.fill('#kn','Nyvik');bruk();lik('satt inn i notatet',pg.input_value('#eN'),'Flyttet til Nyvik, og ble der.');pg.click('#dlg .pri');pg.wait_for_timeout(300)
    lik('lenke i notatet',[P('Ola')['note'],pg.locator('#insp .note a.map').all_inner_texts()],['Flyttet til Nyvik, og ble der.',['Nyvik']])
    # Gårdsnavn: bare personen, eller alle med navnet.
    pg.click('#insp [data-do=mapname]');lik('siste ord er valgt',[pg.input_value('#kn'),'2 andre' in pg.inner_text('#kaL')],['Vik',True]);klikk();vent();bruk();lik('bare personen',[P('Ola')['loc'],P('Kari').get('loc')],[{'Vik':'Prøvegard, Testvik'},None])
    pg.click('#insp [data-do=mapname]');klikk(.8,.3);vent();pg.check('#ka');bruk();lik('alle med navnet, og ikke Viken',[P(n).get('loc') for n in ['Ola','Kari','Per','Eva']],[{'Vik':'Prøvegard, Testvik (2)'}]*3+[None])
    pg.click('#insp [data-do=mapname]');pg.click('#kdel');pg.wait_for_timeout(300);lik('fjernet for personen',[P('Ola').get('loc'),P('Per').get('loc')],[None,{'Vik':'Prøvegard, Testvik (2)'}])
    # Vielse, og et sted utenfor Norge.
    pg.click('#insp [data-do=map][data-t=marr]');pg.fill('#kq','Langtvekk');pg.click('#ks');pg.click('#kr [data-hit="0"]');pg.wait_for_timeout(300);lik('OpenStreetMap utenfor Norge',pg.get_attribute('[data-lay=osm]','aria-pressed'),'true');bruk();lik('vielsessted',pg.evaluate("(e=>[e.place,e.at[e.place].lat])(Object.values(app.T.unions)[0].ev[0])"),['Langtvekk, Landet',44.5])
    lik('rundtur i GEDCOM',pg.evaluate("(()=>{const s=T=>JSON.stringify([Object.entries(T.places).sort(),...[...Object.values(T.people),...Object.values(T.unions)].flatMap(o=>[o,...(o.ev||[])]).map(o=>JSON.stringify(Object.entries(o.at||{}))).sort()]),N=Core.fromGedcom(Core.toGedcom(app.T),'x');return s(N)===s(app.T)&&Core.toGedcom(N)===Core.toGedcom(Core.fromGedcom(Core.toGedcom(N),'x'))})()"),True)
    # Uten nett kan punktet fortsatt velges, men navnet må skrives.
    nede[0]=True;pg.click('#insp [data-do=map][data-t=death]');pg.click('[data-lay=osm]');pg.wait_for_function("!document.querySelector('#km .ke').hidden",timeout=8000);klikk();pg.wait_for_function("document.querySelector('#kd').textContent.includes('kunne ikke hentes')");pg.click('#kart .pri');lik('navn kreves uten nett',[apen(),pg.inner_text('#kx')],[True,'Skriv hva stedet skal hete.']);pg.click('#kno');nede[0]=False
    pg.set_viewport_size({'width':390,'height':780});pg.emulate_media(color_scheme='dark');pg.click('#insp [data-do=map][data-t=birth]');pg.wait_for_timeout(400);pg.screenshot(path='tests/ut/kart2.png');lik('får plass på mobil',pg.evaluate("document.querySelector('#kart').scrollWidth<=document.querySelector('#kart').clientWidth"),True)
    b.close()
finally: srv.kill()
print('FEIL:',feil) if feil else print('Alt i orden.');sys.exit(1 if feil else 0)
