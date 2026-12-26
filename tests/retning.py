# Loddrett og vannrett tre: kolonner i stedet for rader, ingen kort oppå hverandre, og linjene treffer kortene. Med et filnavn skrives bare tall ut.
import sys,tjener
from playwright.sync_api import sync_playwright
srv=tjener.Tjener();feil=[];fil=sys.argv[1] if len(sys.argv)>1 else None
def lik(navn,fikk,vent):
    ok=fikk==vent;print('ok  ' if ok else 'FEIL',navn,'' if ok else f'fikk {fikk}, ventet {vent}');ok or feil.append(navn)
# I et vannrett tre skal linjene fra hver forelder i tillegg gå ut fra kanten av kortet og møtes i punktet der barnas linjer begynner. Barnas linjer skal ha en felles stamme ut fra punktet.
# Kort som overlapper, linjer til barn som ikke ender på kanten av kortet (eller begynner på feil side), og antall ledd som ikke er samlet i én kolonne eller rad.
MÅL="""side=>{const P=Object.keys(app.L.pos),C=Object.fromEntries([...document.querySelectorAll('#nodes .n')].map(e=>[e.dataset.p,e.getAttribute('transform').match(/-?[\\d.]+/g).map(Number)])),B=document.querySelector('#nodes .bx').getBBox(),W=side?B.width:132,H=side?B.height:80;let over=0,skjev=0,bom=0;
 const l=P.map(p=>C[p]).sort((a,b)=>a[0]-b[0]);for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length&&l[j][0]-l[i][0]<W;j++)if(Math.abs(l[i][1]-l[j][1])<H)over++;
 const rad={};for(const p of P)(rad[app.L.pos[p].g]??=new Set()).add(Math.round(C[p][side?0:1]));for(const g in rad)if(rad[g].size>1)skjev++;
 for(const k of document.querySelectorAll('.kid')){const e=k.P?.at(-1),c=C[k.dataset.k];if(!e)continue;const d=Math.abs(e[side?0:1]-c[side?0:1]),t=Math.abs(e[side?1:0]-c[side?1:0]);if(d>(side?W:H)/2+1||d<(side?W:H)/2-8||t>6)bom++}
 if(side){const f=document.querySelector('#nodes').children.length&&app.L.rows.length>1&&(()=>{const r=P.find(p=>app.L.pos[p].g===0),s=P.find(p=>app.L.pos[p].g===1);return Math.sign(C[s][0]-C[r][0])})()||1;
  for(const g of document.querySelectorAll('#links>g')){const c=g.querySelector('.cpl path');if(!c)continue;const u=app.T.unions[g.dataset.u],L=c.getAttribute('d').split('M').slice(1).map(s=>s.match(/-?[\\d.]+/g).map(Number)),near=(a,b,m)=>Math.abs(a-b)<=m;
   const ut=u.partners.every(p=>L.some(l=>near(l[0],C[p][0]+f*W/2,1)&&near(l[1],C[p][1],9))),e=L.map(l=>l.slice(-2)),t=(g.querySelector('.tg')||g.querySelector('.ring')).getAttribute('transform').match(/-?[\\d.]+/g).map(Number);
   const barn=[...g.querySelectorAll('.kid')].every(k=>!k.P||near(k.P[0][0],t[0],2)&&near(k.P[0][1],t[1],2)&&k.P.slice(0,3).every((q,i)=>near(q[1],t[1],2.5)&&(q[0]-t[0])*f>=i*6-2));if(!ut||L.length!==2||!e.every(p=>near(p[0],t[0],2)&&near(p[1],t[1],2))||!barn)bom++}}
 return {over,skjev,bom}}"""
NULL={'over':0,'skjev':0,'bom':0}
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome');pg=b.new_page(viewport={'width':1280,'height':800});pg.on('pageerror',lambda e:lik('ingen feil i siden',str(e),''))
    def V(*l):
        pg.click('#viewBtn')
        for k in l: pg.click(f'#viewMenu [data-adv={k}]');pg.wait_for_timeout(500)
        pg.evaluate('App.closeMenus()')
    pg.goto(srv.url);pg.wait_for_timeout(400);pg.set_input_files('#file',fil or 'tests/berg.json');pg.wait_for_function('app.L&&Object.keys(app.L.pos).length>5');pg.wait_for_timeout(900)
    if fil: tall="[...document.querySelectorAll('#nodes .n')].filter(e=>e.textContent.includes('…')).length"
    lik('loddrett fra start',pg.evaluate(MÅL,False),NULL)
    V('vannrett');lik('vannrett',pg.evaluate(MÅL,True),NULL)
    if fil: print('avkortede navn',pg.evaluate(tall),'kort',pg.evaluate("(()=>{const b=document.querySelector('#nodes .bx').getBBox();return [b.width,b.height]})()"))
    else:
        N=lambda n:pg.locator(f'g[aria-label^="{n}"]');x=lambda n:N(n).bounding_box()['x'];pg.screenshot(path='tests/ut/v1.png')
        lik('de eldste til venstre',x('Anna Berg')<x('Clara Berg')<x('Jon Berg')<x('Pia Berg'),True)
        lik('navnet på én linje, og årstallene under',pg.evaluate("[...document.querySelectorAll('#nodes .n')].filter(e=>{const t=[...e.querySelectorAll('text')],b=e.querySelector('.bx').getBBox();return t.length!==2||t[0].textContent.includes('…')||t.some(x=>{const q=x.getBBox();return q.width>b.width-12})||+t[1].getAttribute('y')<=+t[0].getAttribute('y')}).length"),0)
        lik('kortene er lave og brede',pg.evaluate("(()=>{const b=document.querySelector('#nodes .bx').getBBox();return b.height<=40&&b.width>=130})()"),True)
        r=pg.evaluate("(()=>{const s=document.querySelector('#stage').getBoundingClientRect();return [...document.querySelectorAll('#nodes .bx')].every(e=>{const q=e.getBoundingClientRect();return q.left>=s.left&&q.right<=s.right&&q.top>=s.top+44&&q.bottom<=s.bottom})})()");lik('hele treet er synlig under leddknappene',r,True)
        V('snu');lik('speilet',[pg.evaluate(MÅL,True),x('Anna Berg')>x('Clara Berg')>x('Jon Berg')],[NULL,True]);V('snu','blyant');lik('håndtegnet',pg.evaluate(MÅL,True),NULL);pg.screenshot(path='tests/ut/v2.png');V('blyant')
        N('Jon Berg').click();pg.wait_for_timeout(500);pg.click('#scb');pg.wait_for_timeout(500);lik('utsnitt',pg.evaluate(MÅL,True),NULL);pg.screenshot(path='tests/ut/v3.png');pg.click('#sx');pg.click('#insp [data-do=close]')
        V('tid');pg.evaluate("(()=>{const s=document.querySelector('#slide');s.value=s.max-12;s.dispatchEvent(new Event('input',{bubbles:true}))})()");pg.click('#play');pg.wait_for_timeout(1500);pg.screenshot(path='tests/ut/v4.png');pg.wait_for_function("document.querySelector('#play').textContent==='▶'",timeout=20000);pg.wait_for_timeout(300)
        lik('hele treet er synlig når avspillingen er ferdig',pg.evaluate("(()=>{const s=document.querySelector('#stage').getBoundingClientRect(),t=document.querySelector('#time').getBoundingClientRect().top;return [...document.querySelectorAll('#nodes .bx')].filter(e=>{const q=e.getBoundingClientRect();return q.left<s.left||q.right>s.right||q.top<s.top||q.bottom>t}).length})()"),0);pg.click('#tclose');pg.wait_for_timeout(500)
        with pg.expect_download() as d: pg.click('#fileBtn');pg.click('[data-x=png]')
        d.value.save_as('tests/ut/v5.png')
        V('vifte');pg.click('#viewBtn');lik('viften har ingen retning',pg.locator('[data-adv=vannrett]').is_disabled(),True);pg.evaluate('App.closeMenus()');V('tre')
        pg.wait_for_timeout(900);pg.reload();pg.wait_for_function('self.app?.L');pg.wait_for_timeout(700);lik('huskes',pg.evaluate(MÅL,True),NULL)
        V('loddrett');lik('tilbake til loddrett',pg.evaluate(MÅL,False),NULL);pg.click('#viewBtn');pg.screenshot(path='tests/ut/v6.png')
    b.close()
srv.kill();print('FEIL:' if feil else 'Alt i orden.',feil or '');sys.exit(bool(feil))
