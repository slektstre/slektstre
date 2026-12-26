import json,random,subprocess,time,sys,tjener
from playwright.sync_api import sync_playwright
srv=tjener.Tjener()
P={};U={}
def p(i,n,b=None,d=None): P[i]={'name':n,'born':b,'died':d,'o':len(P)+1};return i
def u(i,a,c,m=None,d=None): U[i]={'partners':a,'children':c,'married':m,'divorced':d,'ex':bool(d),'o':len(U)+100}
p('a','Anna Berg',1921,2003);p('b','Birger Berg',1918,1990)
p('c','Clara Berg',1945);p('d','Dag Maximilian Berg-Johannessen',1948,2015);p('e','Eva Berg',1952)
p('f','Finn Lie',1943,2010);p('g','Gerd Dahl',1950);p('h','Hilde Moe',1955);p('h3','Inger Tre',1960)
for i,(n,b) in enumerate([('Jon',1968),('Kari',1970),('Lars',1973),('Mona',1980),('Nils',1983),('Odd',1992)]): p('k%d'%i,n+' Berg',b)
p('s','Siri Vik',1971);p('sf','Sverre Vik',1940);p('sm','Synne Vik',1942);p('sb','Stein Vik',1969);p('sb2','Stine Vik',1975);p('sbk','Barn Vik')
p('g1','Pia Berg',1998);p('g2','Per Berg',2001);p('r','Roar Ek',1951);p('ek','Eli Ek',1977);p('ep','Ulf Nes',1976);p('eb','Liv Nes',2005)
u('u1',['a','b'],['c','d','e'],1943);u('u2',['c','f'],['k0','k1'],1966);u('u3',['d','g'],['k2'],1972,1978);u('u4',['d','h'],['k3','k4'],1979,1989);u('u5',['d','h3'],['k5'],1991)
u('u6',['k0','s'],['g1','g2'],1995);u('u7',['sf','sm'],['s','sb','sb2'],1967);u('u8',['sb'],['sbk']);u('u9',['e','r'],['ek'],1975);u('u10',['ek','ep'],['eb']);p('hx','Hans Rud',1953);p('hk','Tor Rud',1994);u('u11',['h','hx'],['hk'],1992)
ny=json.dumps({'name':'Familien Berg','people':P,'unions':U})
if open('tests/berg.json').read()!=ny: open('tests/berg.json','w').write(ny) # Andre tester kan lese filen samtidig.
OV='''()=>{const L=app.L,w=[];const by={};for(const p in L.pos){(by[L.pos[p].g]??=[]).push([L.pos[p].x,p])}for(const g in by){by[g].sort((a,b)=>a[0]-b[0]);by[g].forEach((q,i)=>{if(i&&q[0]-by[g][i-1][0]<Core.W+5)w.push([g,by[g][i-1],q])})}return {n:Object.keys(L.pos).length,w}}'''
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome');pg=b.new_page(viewport={'width':1280,'height':800});pg.add_init_script("localStorage.setItem('slekt.edit','1')");V=lambda k:(pg.click('#viewBtn'),pg.click(f'#viewMenu [data-adv={k}]'),pg.evaluate('App.closeMenus()'))
    pg.on('pageerror',lambda e:print('ERR',e));pg.on('console',lambda m:m.type=='error' and 'ERR_' not in m.text and print('CON',m.text))
    pg.goto(srv.url);pg.wait_for_timeout(500);pg.screenshot(path='tests/ut/0.png')
    # manuell flyt
    pg.fill('#fName','Ola Nordmann');pg.fill('#fBorn','1930');pg.click('#first .pri');pg.wait_for_timeout(500)
    def add(k,**f):
        pg.click(f'#acts [data-add={k}]')
        for a,v in f.items(): pg.fill('#'+a,v)
    add('partner',q0n='Kari',q0b='1932',qm='1955',qv='1960');pg.click('dialog .pri');pg.wait_for_timeout(500)
    pg.click('#insp [data-go]');pg.wait_for_timeout(500)
    add('partner',q0n='Lise',q0b='1935',qm='1962');pg.click('dialog .pri');pg.wait_for_timeout(500)
    pg.click('#insp [data-go]');pg.wait_for_timeout(500)
    add('child',q0n='Per',q0b='1956');print('valg',pg.locator('dialog input[type=radio]').count());pg.locator('dialog input[type=radio]').first.check();pg.click('dialog [value=more]');pg.fill('#q0n','Pål');pg.click('dialog .pri');pg.wait_for_timeout(500)
    add('sibling',q0n='Espen',q0b='1959');pg.click('dialog .pri');pg.wait_for_timeout(600)
    print('foreldre',pg.evaluate("()=>Object.values(app.T.unions).map(u=>[u.partners.map(p=>app.T.people[p].name),u.children.map(p=>app.T.people[p].name)])"));pg.screenshot(path='tests/ut/1.png')
    pg.click('[data-ev=birth] summary');pg.fill('#iBorn','1961');pg.press('#iBorn','Tab');pg.wait_for_timeout(300);print('fokus',pg.evaluate("document.activeElement.id"))
    pg.click('#undo');pg.wait_for_timeout(500);pg.fill('#iName','Espen A');pg.click('#acts [data-add=partner]');print('dialog',pg.locator('dialog[open]').count(),pg.evaluate("Object.values(app.T.people).some(p=>p.name=='Espen A')"));pg.click('dialog [data-x=cancel]');pg.click('#undo');pg.wait_for_timeout(300);print('angret',pg.input_value('#iBorn'));pg.wait_for_timeout(700)
    pg.reload();pg.wait_for_timeout(600);print('lagret',pg.evaluate("Object.keys(app.T.people).length"))
    pg.set_input_files('#file','tests/berg.json');pg.wait_for_timeout(900);print(pg.evaluate(OV));pg.screenshot(path='tests/ut/2.png')
    d=pg.locator('[data-dn]').nth(3);d.dispatch_event('pointerdown',{'button':0,'pointerId':1}) if 0 else d.press('Enter');pg.wait_for_timeout(600);print('lukket',pg.evaluate(OV));pg.screenshot(path='tests/ut/3.png');pg.click('#sx');pg.wait_for_timeout(500)
    V('snu');pg.wait_for_timeout(600);pg.screenshot(path='tests/ut/4.png');V('snu');pg.wait_for_timeout(500)
    V('tid');pg.wait_for_timeout(21000);pg.screenshot(path='tests/ut/5.png');pg.click('#play');pg.click('#tclose');pg.wait_for_timeout(500)
    V('familier');pg.wait_for_timeout(300);pg.screenshot(path='tests/ut/6.png');pg.click('#mBrowse');pg.click('.ft .link >> text=Jon Berg');pg.wait_for_timeout(200);pg.click('#mEdit');pg.wait_for_timeout(200);pg.screenshot(path='tests/ut/7.png');pg.evaluate("document.getElementById('fam').scrollTop=330");pg.wait_for_timeout(200);pg.screenshot(path='tests/ut/7b.png')
    V('tre');pg.wait_for_timeout(500)
    pg.evaluate("()=>{window.F={};HTMLAnchorElement.prototype.click=async function(){const n=this.download,b=new Uint8Array(await(await fetch(this.href)).arrayBuffer());let s='';for(const x of b)s+=String.fromCharCode(x);F[n]=btoa(s)}}")
    for x in ['png','svg','json','ged','pdf']:
        pg.click('#fileBtn');pg.click(f'[data-x={x}]')
        if x=='pdf': pg.click('dialog .pri')
        pg.wait_for_timeout(1200)
    import base64
    for k,v in pg.evaluate('F').items(): open('tests/ut/ut.'+k.split('.')[-1],'wb').write(base64.b64decode(v));print(k,len(v))
    g=pg.evaluate("()=>{const a=app.T,b=Core.fromGedcom(Core.toGedcom(a),a.name);const f=T=>[Object.values(T.people).map(p=>[p.name,p.born,p.died]).sort(),Object.values(T.unions).map(u=>[u.partners.map(p=>T.people[p].name),Core.kids(T,Object.keys(T.unions).find(k=>T.unions[k]===u)).map(p=>T.people[p].name),u.married,u.divorced,u.ex]).sort()];return JSON.stringify(f(a))===JSON.stringify(f(b))}");print('gedcom rundtur',g)
    # tilfeldige slekter
    r=pg.evaluate('''()=>{let bad=0,miss=0,ms=0,R=(s=>()=>(s=s*16807%2147483647)/2147483647)(7);for(let t=0;t<150;t++){const T={name:'x',people:{},unions:{}};let n=0;const P=(b)=>{const i='p'+n++;T.people[i]={name:i,born:b,o:n};return i};const pool=[P(1800)];while(n<20+R()*200){const p=pool[Math.floor(R()*pool.length)],b=T.people[p].born;const us=Object.values(T.unions).filter(u=>u.partners.includes(p));if(R()<.4&&us.length<4){const s=R()<.08?pool[Math.floor(R()*pool.length)]:P(b);if(s!==p){T.unions['u'+(n++)]={partners:[p,s],children:[],o:n};pool.push(s)}}else if(us.length&&R()<.8){const c=P(b+25);us[Math.floor(R()*us.length)].children.push(c);pool.push(c)}else if(!Object.values(T.unions).some(u=>u.children.includes(p))&&R()<.5){const a=P(b-25),m=P(b-25);T.unions['u'+(n++)]={partners:[a,m],children:[p],o:n};pool.push(a,m)}}
    const C=Core.clean(T),t0=performance.now(),L=Core.layout(C,Core.NONE,null);ms=Math.max(ms,performance.now()-t0);if(Object.keys(L.pos).length!==Object.keys(C.people).length)miss++;const by={};for(const p in L.pos)(by[L.pos[p].g]??=[]).push(L.pos[p].x);for(const g in by){by[g].sort((a,b)=>a-b);if(by[g].some((x,i)=>i&&x-by[g][i-1]<Core.W+5)){bad++;break}}}return{bad,miss,ms}}''');print('fuzz',r)
    pg.set_viewport_size({'width':390,'height':780});pg.wait_for_timeout(300);pg.click('#fit');pg.wait_for_timeout(500);pg.screenshot(path='tests/ut/8.png')
    pg.set_viewport_size({'width':1280,'height':800});pg.emulate_media(color_scheme='dark');pg.click('#fit');pg.wait_for_timeout(500);pg.screenshot(path='tests/ut/9.png')
    b.close()
srv.kill()
