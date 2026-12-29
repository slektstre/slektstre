# python tests/kilder.py. «Finn i Digitalarkivet» i personpanelet. Åpner aldri nettstedet. Avslutter med kode 1 ved feil.
import json,sys,tempfile,os,tjener
from urllib.parse import urlparse,parse_qs
from playwright.sync_api import sync_playwright
srv=tjener.Tjener();feil=[]
def lik(hva,fikk,ventet):
    ok=fikk==ventet;print('ok  ' if ok else 'FEIL',hva,'' if ok else f'fikk {fikk!r}, ventet {ventet!r}')
    if not ok: feil.append(hva)
TRE={'name':'Vik','people':{'a':{'name':'Anna Olsdatter Vik','sex':'f','born':1880,'died':1940,'ev':[{'t':'birth','date':{'y':1880},'place':'Vik, Lindås'}]},'g':{'name':'Per Moe','sex':'m','born':1878,'died':1935},'c':{'name':'Lars Moe','born':1905,'died':1970},'n':{'name':'Ida Moe','born':1990}},
     'unions':{'u':{'partners':['a','g'],'children':['c'],'married':1903},'v':{'partners':['c'],'children':['n']}}}
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome');pg=b.new_page(viewport={'width':1280,'height':1100});pg.on('pageerror',lambda e:feil.append(str(e)) or print('ERR',e))
    ute=[];pg.context.route('**/*digitalarkivet.no/**',lambda r:(ute.append(r.request.url),r.fulfill(body='ok',content_type='text/html')))
    fil=os.path.join(tempfile.mkdtemp(),'vik.json');json.dump(TRE,open(fil,'w',encoding='utf-8'))
    pg.goto(srv.url);pg.wait_for_timeout(400);pg.set_input_files('#file',fil);pg.wait_for_function('app.L&&Object.keys(app.T.people).length==4');pg.wait_for_timeout(900)
    velg=lambda n:(pg.locator(f'g.n[aria-label^="{n}"]').first.click(),pg.wait_for_timeout(500))
    velg('Anna');lik('lukket fra start',pg.locator('#ark a').count(),0);pg.click('#ark summary')
    lik('forslagene',pg.locator('#ark [data-lead] b').all_inner_texts(),['Dåp','Konfirmasjon','Vigsel med Per Moe','Begravelse','Folketellinger'])
    lik('folketellingene i livet',pg.locator('#ark [data-lead=census] .veier').first.locator('a').all_inner_texts(),['1885 (byer)','1891','1900','1910','1920'])
    lik('dåpen fører til neste ledd','oppgir foreldrene' in pg.locator('#ark [data-lead=bapt]').inner_text(),True)
    lik('ingenting er hentet ennå',ute,[]);pg.locator('#ark').scroll_into_view_if_needed();pg.evaluate("document.querySelector('#ark').scrollIntoView()");pg.wait_for_timeout(200);pg.screenshot(path='tests/ut/kilder1.png')
    lik('ingenting stikker ut av panelet',pg.evaluate("(()=>{const i=document.getElementById('insp');return i.scrollWidth<=i.clientWidth})()"),True)
    with pg.expect_popup() as ny: pg.locator('#ark [data-lead=bapt] a').first.click()
    u=urlparse(ny.value.url);q=parse_qs(u.query);lik('søket er fylt ut',[u.netloc,u.path,q['firstname'],q['m[]'],q['event_year_from']],['www.digitalarkivet.no','/search/persons/advanced',['Ann*'],['1263'],['1880']]);ny.value.close()
    velg('Ida');lik('åpen også for neste person, og levende får ingen lenker',[pg.locator('#ark a').count(),'i live' in pg.locator('#ark').inner_text()],[0,True])
    b.close()
finally: srv.kill()
print('FEIL:',feil) if feil else print('Alt i orden.');sys.exit(1 if feil else 0)
