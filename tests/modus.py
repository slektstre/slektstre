# python3 tests/modus.py. Bla og Rediger, og menyen «Visning». Skriver resultatet ut, og avslutter med kode 1 ved feil.
import subprocess,sys,time,tjener
from playwright.sync_api import sync_playwright
srv=tjener.Tjener()
feil=[]
def lik(hva,fikk,ventet):
    ok=fikk==ventet;print('ok  ' if ok else 'FEIL',hva,'' if ok else f'fikk {fikk!r}, ventet {ventet!r}')
    if not ok: feil.append(hva)
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome');pg=b.new_page(viewport={'width':1280,'height':800});pg.on('pageerror',lambda e:feil.append(str(e)) or print('ERR',e))
    V=lambda k:(pg.click('#viewBtn'),pg.click(f'#viewMenu [data-adv={k}]'),pg.evaluate('App.closeMenus()'),pg.wait_for_timeout(600))
    N=lambda n:pg.locator(f'g.n[aria-label^="{n}"]').first
    tall=lambda:pg.evaluate("JSON.stringify(app.T)")
    pg.goto(srv.url);pg.wait_for_timeout(400);pg.set_input_files('#file','tests/berg.json');pg.wait_for_function('app.L&&Object.keys(app.T.people).length>5');pg.wait_for_timeout(900)
    # Bla er utgangspunktet: samme panel, men ingenting kan endres.
    lik('starter i Bla',pg.evaluate("[App.edit,document.body.classList.contains('browse'),document.getElementById('undo').hidden]"),[False,True,True])
    for0=tall();N('Jon Berg').click();pg.wait_for_timeout(500);pg.screenshot(path='tests/ut/m1.png')
    lik('Slektskap er lukket fra start',pg.locator('#kin [data-go]').count(),0);pg.click('#kin summary')
    RAD="[...document.querySelectorAll('.liv')].map(e=>e.innerText.replace(/\\s+/g,' ').trim())";AAP="document.querySelectorAll('.liv details:not([open])>summary').forEach(e=>e.click())"
    lik('livshendelsene er lukket, med årstall',[pg.evaluate(RAD),pg.locator('.liv input').count()],[['Født 1968','Døpt –','Konfirmert –','Gift 1995','Død –'],0]);pg.evaluate(AAP);pg.wait_for_timeout(200);lik('åpne viser de dato og sted',pg.locator('.liv input:not([type=checkbox])').count(),10)
    lik('feltene er ren tekst',pg.evaluate("[document.getElementById('iName').readOnly,document.getElementById('iSex').disabled,!document.querySelector('#insp .add'),document.getElementById('iBorn').value,getComputedStyle(document.getElementById('iBorn')).borderTopWidth,document.getElementById('iBornP').placeholder,[...document.querySelectorAll('#insp .lab [data-go]')].map(e=>e.textContent).join()]"),[True,True,True,'1968','0px','–','Clara Berg,Finn Lie,Pia Berg,Per Berg'])
    lik('ingen knapper som endrer',pg.locator('#insp [data-add],#insp [data-do=del],#insp [data-do=split],#insp [data-do=evnew],#insp [data-do=note],#insp [data-do=evnote]').count(),0)
    lik('ingen knapper over kortet',pg.locator('#acts').is_hidden(),True)
    felt=pg.evaluate("[...document.querySelectorAll('#insp label:not(.ck),#insp .lab')].map(e=>e.firstChild.textContent)")
    pg.click('#iName');pg.keyboard.type('x');lik('skriving endrer ingenting',pg.input_value('#iName'),'Jon Berg')
    k=N('Kari Berg').bounding_box();pg.mouse.move(k['x']+40,k['y']+40);pg.mouse.down();pg.mouse.move(k['x']+200,k['y']+90,steps=6);pg.mouse.up();k2=N('Kari Berg').bounding_box();lik('drag på et kort flytter utsnittet',[round(k2['x']-k['x']),round(k2['y']-k['y'])],[160,50])
    pg.keyboard.press('Control+z');lik('ingenting er endret',tall()==for0,True)
    pg.click('#fileBtn');lik('fletting er sperret',pg.locator('[data-x=merge]').is_disabled(),True);pg.evaluate('App.closeMenus()')
    V('familier');pg.screenshot(path='tests/ut/m2.png');lik('tabellene har ingen felt',pg.locator('#fam input').count(),0)
    # Rediger: samme felt, nå åpne.
    pg.click('#mEdit');pg.wait_for_timeout(300);pg.screenshot(path='tests/ut/m3.png');lik('tabellene har felt',pg.locator('#fam input').count()>4,True)
    V('tre');pg.wait_for_timeout(500);for1=tall();valgt=pg.evaluate('App.sel');k=N('Kari Berg').bounding_box();pg.mouse.move(k['x']+40,k['y']+40);pg.mouse.down();pg.mouse.move(k['x']+140,k['y']+90,steps=6);pg.mouse.up();pg.wait_for_timeout(200);k2=N('Kari Berg').bounding_box()
    lik('i Rediger flytter draget også bare utsnittet',[round(k2['x']-k['x']),round(k2['y']-k['y']),tall()==for1,pg.locator('dialog[open]').count(),pg.evaluate('App.sel')==valgt],[100,50,True,0,True]);pg.click('#fit');pg.wait_for_timeout(500)
    N('Kari Berg').click();pg.wait_for_timeout(300);lik('nye personer legges til ved kortet, ikke i panelet',[pg.locator('#insp [data-add]').count(),pg.locator('#insp select').count(),pg.locator('#acts [data-add]').count()],[0,1,3])
    lik('foreldre og barn',pg.locator('#kin .lab').all_inner_texts(),['Foreldre\nClara Berg f. 1945\nFinn Lie 1943–2010','Barn\n–']);pg.locator('#insp [data-do=del]').scroll_into_view_if_needed();pg.screenshot(path='tests/ut/slett.png')
    pg.locator('#kin [data-go]',has_text='Clara Berg').click();pg.wait_for_timeout(700);lik('barna står bare under Slektskap',[pg.locator('#insp [data-go]',has_text='Kari Berg').count(),pg.locator('#kin [data-go]',has_text='Kari Berg').count()],[1,1]);pg.locator('#kin').scroll_into_view_if_needed();pg.screenshot(path='tests/ut/kin.png')
    pg.click('#kin summary');lik('Slektskap kan lukkes',pg.locator('#kin [data-go]').count(),0);pg.click('#kin summary')
    # Farge betyr «dette er valgt»: rett linje fra personen. Alt annet er nøytralt.
    pg.click('#insp [data-do=close]');pg.wait_for_timeout(200);FARGE="(()=>{const n=p=>app.T.people[p].name,f=s=>[...new Set([...document.querySelectorAll(s)].map(e=>getComputedStyle(e).fill))].length;return [[...document.querySelectorAll('.kid.lit')].map(e=>n(e.dataset.k)).sort().join(),[...document.querySelectorAll('.n.sc1')].map(e=>n(e.dataset.p)).sort().join(),document.querySelectorAll('.cpl.lit').length,f('.kid')]})()"
    lik('ingen farge når ingen er valgt',pg.evaluate(FARGE),['','',0,1])
    N('Jon Berg').click();pg.wait_for_timeout(500);lik('rett linje får farge',pg.evaluate(FARGE),['Clara Berg,Jon Berg,Per Berg,Pia Berg','Anna Berg,Birger Berg,Clara Berg,Finn Lie,Per Berg,Pia Berg',3,2]);pg.screenshot(path='tests/ut/m8.png')
    N('Jon Berg').click();pg.wait_for_timeout(500);pg.screenshot(path='tests/ut/m4.png')
    lik('lukket igjen for neste valg',pg.locator('.liv [open]').count(),0);pg.screenshot(path='tests/ut/liv1.png')
    pg.click('.liv [data-ev=conf] summary');pg.fill('#iConf','3.10.1982');pg.press('#iConf','Tab');pg.wait_for_timeout(300);pg.fill('#iConfP','Nes');pg.press('#iConfP','Tab');pg.wait_for_timeout(300);pg.click('[data-do=evnote][data-t=conf]');pg.wait_for_timeout(200);pg.screenshot(path='tests/ut/liv2.png');pg.fill('#eN','Stor fest.');pg.click('[data-do=src]');pg.fill('#eS [data-s=title]','Kirkebok');pg.click('#dlg .pri');pg.wait_for_timeout(300);pg.screenshot(path='tests/ut/liv3.png')
    lik('konfirmasjon lagret',pg.evaluate("Object.values(app.T.people).find(p=>p.name=='Jon Berg').ev"),[{'t':'conf','date':{'y':1982,'m':10,'d':3},'place':'Nes','note':'Stor fest.','src':[{'title':'Kirkebok'}]}]);pg.click('.liv [data-ev=conf] summary');lik('bare årstallet når den er lukket',pg.evaluate(RAD)[2],'Konfirmert 1982')
    pg.click('#mBrowse');pg.wait_for_timeout(200);lik('i Bla vises ikonet bare der det står noe',pg.locator('#insp [data-do=evnote]').count(),1);pg.click('[data-do=evnote]');lik('notatet kan leses i Bla',[pg.locator('#dlg :is(input,textarea)').count(),'Stor fest.' in pg.inner_text('#dlg'),'Kirkebok' in pg.inner_text('#dlg')],[0,True,True]);pg.click('#dlg .pri');pg.click('#mEdit');pg.wait_for_timeout(200)
    for _ in range(3): pg.click('#undo');pg.wait_for_timeout(200)
    lik('konfirmasjonen kan angres',tall()==for0,True);pg.evaluate(AAP);pg.wait_for_timeout(200)
    lik('de samme feltene',pg.evaluate("[...document.querySelectorAll('#insp label:not(.ck),#insp .lab')].map(e=>e.firstChild.textContent)"),felt)
    lik('feltene er åpne',pg.evaluate("[document.getElementById('iName').readOnly,document.getElementById('iSex').disabled,document.getElementById('acts').hidden,document.getElementById('undo').hidden]"),[False,False,False,False])
    pg.fill('#iBorn','1967');pg.press('#iBorn','Tab');pg.wait_for_timeout(400);lik('endring lagres',pg.evaluate("Object.values(app.T.people).find(p=>p.name=='Jon Berg').born"),1967)
    pg.click('#undo');pg.wait_for_timeout(300);lik('angret',tall()==for0,True)
    pg.reload();pg.wait_for_function('app.L');pg.wait_for_timeout(500);lik('modus huskes',pg.evaluate('App.edit'),True);pg.click('#mBrowse');lik('tilbake i Bla',pg.evaluate('App.edit'),False)
    # Menyen «Visning».
    pg.click('#viewBtn');pg.wait_for_timeout(200);pg.screenshot(path='tests/ut/m5.png')
    lik('valgene i menyen',pg.evaluate("[...document.querySelectorAll('#viewMenu [data-adv]')].map(e=>e.dataset.adv)"),['tre','vifte','ringer','familier','koblinger','tid','loddrett','vannrett','snu','striper','blyant'])
    lik('treet er valgt',pg.evaluate("[...document.querySelectorAll('#viewMenu [aria-pressed=true]')].map(e=>e.dataset.adv)"),['tre']);pg.evaluate('App.closeMenus()')
    valgt=lambda:(pg.click('#viewBtn'),pg.evaluate("[App.shape(),[...document.querySelectorAll('#viewMenu [aria-pressed=true]')].map(e=>e.dataset.adv).join()]"),pg.evaluate('App.closeMenus()'))[1]
    V('vifte');lik('vifte',valgt(),['vifte','vifte']);V('ringer');lik('årringer',valgt(),['ringer','ringer']);pg.screenshot(path='tests/ut/m6.png')
    V('koblinger');pg.wait_for_timeout(300);lik('koblinger',valgt()[0],'ringer')
    V('tid');lik('tidslinje',valgt()[1],'tid');lik('tidslinjen vises',pg.locator('#time').is_visible(),True);V('familier');lik('familier lukker tidslinjen',[pg.locator('#time').is_hidden(),valgt()[1]],[True,'familier'])
    V('tre');lik('tre',valgt(),['tre','tre'])
    antall=lambda:pg.locator('#bands>*').count();før=antall();pg.click('#viewBtn');pg.click('#viewMenu [data-adv=striper]');pg.wait_for_timeout(200);lik('stripene er av til man slår dem på',[før,antall()>0,pg.get_attribute('#viewMenu [data-adv=striper]','aria-checked')],[0,True,'true']);pg.screenshot(path='tests/ut/m6b.png');pg.click('#viewMenu [data-adv=striper]');lik('og kan slås av igjen',antall(),0);pg.evaluate('App.closeMenus()')
    pg.click('#viewBtn');pg.click('#viewMenu [data-adv=blyant]');pg.wait_for_timeout(300);lik('bryter lar menyen stå',[pg.locator('#viewMenu').is_visible(),pg.get_attribute('#viewMenu [data-adv=blyant]','aria-checked'),pg.evaluate('App.hand')],[True,'true',True]);pg.screenshot(path='tests/ut/m7.png');pg.click('#viewMenu [data-adv=blyant]');pg.evaluate('App.closeMenus()')
    pg.set_viewport_size({'width':390,'height':780});pg.wait_for_timeout(300);pg.screenshot(path='tests/ut/m8.png');pg.click('#viewBtn');pg.wait_for_timeout(200);pg.screenshot(path='tests/ut/m9.png')
    pg.evaluate('App.closeMenus()');pg.set_viewport_size({'width':1280,'height':800});pg.emulate_media(color_scheme='dark');N('Jon Berg').click();pg.click('#viewBtn');pg.wait_for_timeout(400);pg.screenshot(path='tests/ut/m10.png')
    b.close()
finally: srv.kill()
print('FEIL:',feil) if feil else print('Alt i orden.');sys.exit(1 if feil else 0)
