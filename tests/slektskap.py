import subprocess,time,tjener
from playwright.sync_api import sync_playwright
srv=tjener.Tjener()
# Fasit for benevnelsene, på en liten slekt: to grener fra Rot, som møtes i Felles.
FASIT='''()=>{const P={},U={};let n=0;const p=(...a)=>a.forEach(i=>P[i]={name:i,o:++n}),u=(i,a,c,x={})=>U[i]={partners:a,children:c,o:++n,...x};
p('Rot','Rotfru','Kone2','A1','B1','H1','A2','A2b','B2','A3','B3','A4','B4','A5','M1','M2','S','Sfar','Smor','Sbror','X','Y','Felles','Alene','A6');
u('u1',['Rot','Rotfru'],['A1','B1']);u('u2',['Rot','Kone2'],['H1']);u('u3',['A1','M1'],['A2','A2b']);u('u4',['B1','M2'],['B2']);u('u5',['A2'],['A3']);u('u6',['B2'],['B3']);u('u7',['A3'],['A4']);u('u8',['B3'],['B4']);u('u9',['A4'],['A5']);
u('u10',['A2b','S'],['X'],{married:1990,ex:true});u('u11',['Sfar','Smor'],['S','Sbror']);u('u12',['X','Y'],['Felles']);u('u13',['A5'],['A6']);
const T=Core.clean({name:'x',people:P,unions:U}),f=[['A1','B1','Søsken'],['A1','H1','Halvsøsken'],['A2','B1','Onkel/tante og nevø/niese'],['B1','A3','Grandonkel/grandtante og grandnevø/grandniese'],['B1','A4','Oldeonkel/oldetante og oldenevø/oldeniese'],['A2','B2','Fetter/kusine'],['A3','B3','Tremenninger'],['A4','B4','Firemenninger'],['A3','B2','Fetter/kusine, ett ledd forskjøvet'],['A5','B3','Tremenning, to ledd forskjøvet'],
['Rot','A1','Forelder og barn'],['A2','Rot','Besteforelder og barnebarn'],['Rot','A3','Oldeforelder og oldebarn'],['Rot','A4','Tippoldeforelder og tippoldebarn'],['Rot','A6','Tipptipptippoldeforelder og tipptipptippoldebarn'],['A2b','S','Tidligere ektefeller'],['A2b','Sfar','Svigerforelder og svigerbarn'],['A2b','Sbror','Svoger/svigerinne'],['Kone2','A1','Steforelder og stebarn'],['Y','B2','Inngiftet slekt'],['A1','Sfar','Felles etterkommer'],['M1','M2','Knyttet gjennom partnerskap'],['A1','Alene','Ingen kjent kobling']];
const feil=[];for(const [a,b,t] of f)for(const [x,y] of [[a,b],[b,a]]){const r=Core.kinship(T,x,y);if(r.title!==t)feil.push([x,y,r.title,t]);if(!r.people.has(x)||!r.people.has(y))feil.push([x,y,'mangler ende'])}
const s=(a,b)=>{const r=Core.kinship(T,a,b);return [r.text,...r.notes,r.chain.map(c=>c.join('+')).join(' > ')]};return {antall:f.length,feil,eks:[s('A3','B2'),s('A2','B1'),s('H1','A2'),s('Sfar','A1'),s('Y','B2'),s('X','B2')]}}'''
VIS='''()=>{const t=s=>[...document.querySelectorAll(s)];return {tittel:document.querySelector('#insp h2')?.textContent,tekst:document.querySelector('.kin')?.textContent,lyse:t('.n.on').map(e=>app.T.people[e.dataset.p].name),ender:t('.n.end').length,linjer:t('.kid.on').length,vei:t('.way li').map(e=>[e.className,e.querySelector('svg').getAttribute('aria-label')||'',e.querySelector('b')?.textContent||''].join(' ').trim()),par:t('.cpl.on').length,dempet:document.getElementById('svg').classList.contains('duo')}}'''
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome');pg=b.new_page(viewport={'width':1400,'height':850});pg.add_init_script("localStorage.setItem('slekt.edit','1')");V=lambda k:(pg.click('#viewBtn'),pg.click(f'#viewMenu [data-adv={k}]'),pg.evaluate('App.closeMenus()'))
    pg.on('pageerror',lambda e:print('ERR',e));pg.goto(srv.url);pg.wait_for_timeout(400);r=pg.evaluate(FASIT);print('fasit',r['antall'],'feil',r['feil']);[print(' ',x) for x in r['eks']]
    pg.set_input_files('#file','tests/berg.json');pg.wait_for_timeout(700)
    N=lambda n:pg.locator(f'g[aria-label^="{n}"]');S=lambda n:(pg.click('#fit'),pg.wait_for_timeout(500),N(n).click(modifiers=['Shift']),pg.wait_for_timeout(800))
    S('Pia Berg');print('bare én',pg.evaluate(VIS));S('Mona Berg');print('Pia-Mona',pg.evaluate(VIS));pg.screenshot(path='tests/ut/k1.png')
    S('Liv Nes');print('Pia-Liv',pg.evaluate(VIS));V('vifte');pg.wait_for_timeout(1500);pg.screenshot(path='tests/ut/k2.png');V('tre');pg.wait_for_timeout(600)
    pg.keyboard.press('Escape');pg.wait_for_timeout(300);print('Esc',pg.evaluate(VIS))
    N('Finn Lie').click();pg.wait_for_timeout(400);S('Sverre Vik');print('Finn-Sverre',pg.evaluate(VIS));pg.screenshot(path='tests/ut/k4.png');pg.click('#fit');pg.wait_for_timeout(500);N('Finn Lie').click();pg.wait_for_timeout(400);print('vanlig klikk',pg.evaluate(VIS))
    pg.click('#fit');pg.wait_for_timeout(500);N('Kari Berg').click();pg.wait_for_timeout(400);S('Eli Ek');pg.click('#insp [data-go] >> nth=1');pg.wait_for_timeout(500);print('gå til',pg.evaluate(VIS)['dempet'],pg.input_value('#iName'));pg.keyboard.press('Escape')
    pg.click('#fit');pg.wait_for_timeout(500);N('Pia Berg').click();pg.wait_for_timeout(300);pg.click('#scb');pg.evaluate('App.closeMenus()');pg.wait_for_timeout(700);S('Jon Berg');print('utsnitt',pg.evaluate(VIS))
    pg.click('#sx');pg.wait_for_timeout(700);pg.click('#fit');pg.wait_for_timeout(500);N('Anna Berg').click();pg.wait_for_timeout(400);S('Eva Berg');V('tid');pg.wait_for_timeout(500);print('tidslinje',pg.evaluate(VIS)['dempet']);pg.click('#tclose')
    pg.wait_for_timeout(500);N('Pia Berg').click();pg.wait_for_timeout(300);S('Per Berg');pg.click('#undo') if pg.locator('#undo').is_enabled() else None;V('familier');pg.wait_for_timeout(300);print('familier',pg.locator('#insp').is_hidden());V('tre');pg.wait_for_timeout(500);print('tilbake',pg.evaluate(VIS))
    # Utsnitt med bare ett ledd: veien går gjennom personer som ikke vises, og de hentes frem.
    pg.keyboard.press('Escape');pg.click('#fit');pg.wait_for_timeout(600);pg.click('#gens button >> nth=2');pg.wait_for_timeout(600);pg.click('#scb');pg.click('#scMenu [data-sc=up][data-n="0"]');pg.wait_for_timeout(600);pg.click('#scMenu [data-sc=down][data-n="0"]');pg.wait_for_timeout(600);pg.evaluate('App.closeMenus()');print('ett ledd',pg.locator('.n').count(),'Anna vises',N('Anna Berg').count())
    N('Jon Berg').click();pg.wait_for_timeout(400);S('Eli Ek');print('Jon-Eli',pg.evaluate(VIS),pg.locator('.n').count())
    pg.emulate_media(color_scheme='dark');pg.wait_for_timeout(300);pg.screenshot(path='tests/ut/k3.png')
    b.close()
srv.kill()
