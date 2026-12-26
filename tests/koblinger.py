import json,subprocess,sys,time,tjener
from playwright.sync_api import sync_playwright
srv=tjener.Tjener()
# Fasit: søskenbarn gift (u5), to søsken gift med to søsken (bare det siste paret, u7), enke gift med svogeren (u9), og samme par to ganger (u11, ingen kobling).
SLEKT='''()=>{const P={},U={};let n=0;const p=(i,b)=>P[i]={name:i,born:b,o:++n},u=(i,a,c,y)=>U[i]={partners:a,children:c,married:y,o:++n};
p('Rot',1800);p('Rotfru',1802);p('A',1825);p('B',1828);p('Am',1826);p('Bm',1827);p('A1',1850);p('B1',1852);p('C',1880);p('A2',1853);p('X',1851);p('Y',1854);p('Xfar',1820);p('Xmor',1822);p('B2',1855);p('Bror1',1849);p('Bror2',1857);p('Bfar',1821);p('Bmor',1823);p('D',1885);p('E',1886);p('A3',1856);
u('u1',['Rot','Rotfru'],['A','B'],1824);u('u2',['A','Am'],['A1','A2','A3'],1849);u('u3',['B','Bm'],['B1','B2'],1850);u('u4',['Xfar','Xmor'],['X','Y'],1848);u('u5',['A1','B1'],['C'],1879);
u('u6',['A2','X'],[],1875);u('u7',['A3','Y'],[],1878);u('u12',['Bfar','Bmor'],['Bror1','Bror2'],1847);u('u8',['B2','Bror1'],[],1876);u('u9',['B2','Bror2'],[],1882);u('u10',['C','D'],[],1905);u('u11',['C','D'],[],1910);
return {name:'Koblet',people:P,unions:U}}'''
VIS='''()=>{const t=s=>[...document.querySelectorAll(s)];return {tittel:document.querySelector('#insp h2')?.textContent,skjult:document.getElementById('insp').hidden,rader:t('.tlist li').map(e=>e.innerText.replace(/\\n+/g,' ')),merker:t('#ties button').filter(e=>!e.hidden).map(e=>e.textContent),ender:t('.n.end').map(e=>app.T.people[e.dataset.p].name),lyse:t('.n.on').length,par:t('.cpl.on').length,knapp:String(App.ties)}}'''
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome');pg=b.new_page(viewport={'width':1400,'height':850});pg.add_init_script("localStorage.setItem('slekt.edit','1')");V=lambda k:(pg.click('#viewBtn'),pg.click(f'#viewMenu [data-adv={k}]'),pg.evaluate('App.closeMenus()'));pg.on('pageerror',lambda e:print('ERR',e))
    pg.goto(srv.url);pg.wait_for_timeout(500);T=pg.evaluate(SLEKT);r=pg.evaluate('T=>Core.ties(Core.clean(T)).map(t=>[t.u,t.blood,t.kin.title])',T);print('fasit',sorted(x[0] for x in r)==['u5','u7','u9'],r)
    pg.set_input_files('#file','tests/berg.json');pg.wait_for_timeout(700);V('koblinger');pg.wait_for_timeout(300);print('berg',pg.inner_text('#toast'))
    pg.set_input_files('#file',{'name':'k.json','mimeType':'application/json','buffer':json.dumps(T).encode()});pg.wait_for_timeout(800)
    V('koblinger');pg.wait_for_timeout(900);print('alle',pg.evaluate(VIS));pg.screenshot(path='tests/ut/b1.png')
    pg.click('.tlist button >> nth=0');pg.wait_for_timeout(800);print('én',pg.evaluate(VIS));pg.screenshot(path='tests/ut/b2.png')
    pg.click('[aria-label="Neste kobling"]');pg.wait_for_timeout(700);print('neste',pg.evaluate(VIS)['ender']);pg.click('[aria-label="Forrige kobling"]');pg.wait_for_timeout(500);pg.click('[aria-label="Forrige kobling"]');pg.wait_for_timeout(700);print('forrige, rundt',pg.evaluate(VIS)['ender'])
    pg.click('[data-do=ties]');pg.wait_for_timeout(700);pg.click('#ties button >> nth=1');pg.wait_for_timeout(700);print('merke 2',pg.evaluate(VIS)['ender'])
    for k in ['vifte','ringer','blyant','blyant','vifte','tre']: V(k);pg.wait_for_timeout(700)
    print('etter vifte',pg.evaluate(VIS)['merker']);V('koblinger');pg.wait_for_timeout(400);print('av',pg.evaluate(VIS))
    pg.click('#fit');pg.wait_for_timeout(500);pg.locator('g[aria-label^="Rot 1800"],g[aria-label^="Rot f"]').first.click();pg.wait_for_timeout(300);pg.click('#scb');pg.wait_for_timeout(500);V('koblinger');pg.wait_for_timeout(800);print('fra utsnitt',pg.evaluate(VIS)['merker'])
    V('tid');pg.wait_for_timeout(400);print('tidslinje',pg.evaluate(VIS)['knapp']);pg.click('#tclose');pg.wait_for_timeout(300);V('koblinger');pg.wait_for_timeout(500);pg.keyboard.press('Escape');print('Esc',pg.evaluate(VIS)['knapp'])
    if len(sys.argv)>1: # Eget tre: python3 tests/koblinger.py fil.json mappe-for-bilder
        pg.set_input_files('#file',sys.argv[1]);pg.wait_for_timeout(4000);t=time.time();V('koblinger');pg.wait_for_timeout(1500);print('eget',time.time()-t,pg.evaluate(VIS)['merker']);pg.screenshot(path=sys.argv[2]+'/e1.png')
        pg.click('.tlist button >> nth=8');pg.wait_for_timeout(1500);v=pg.evaluate(VIS);print(v['tittel'],v['ender'],v['lyse']);pg.screenshot(path=sys.argv[2]+'/e2.png');pg.click('[data-do=ties]');pg.wait_for_timeout(900);V('vifte');pg.wait_for_timeout(3000);pg.screenshot(path=sys.argv[2]+'/e3.png')
    b.close()
srv.kill()
