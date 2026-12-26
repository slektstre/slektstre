# python tests/lagring.py    lagring i nettleseren: nytt tre, gjenåpning, bytte, sletting og fullt lager
import sys,tjener
from playwright.sync_api import sync_playwright
feil=[]
def lik(navn,fikk,ventet):
    ok=fikk==ventet;print('ok  ' if ok else 'FEIL',navn,'' if ok else f'{fikk!r} != {ventet!r}')
    if not ok: feil.append(navn)
srv=tjener.Tjener()
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome');pg=b.new_page(viewport={'width':1100,'height':760});pg.add_init_script("localStorage.setItem('slekt.edit','1')")
    pg.on('pageerror',lambda e:feil.append(str(e)) or print('ERR',e));pg.goto(srv.url)
    lagret=lambda:pg.wait_for_function("document.getElementById('save').textContent==='Lagret i denne nettleseren'",timeout=5000)
    disk=lambda:pg.evaluate("Object.values(JSON.parse(localStorage.getItem('slekt.local')||'{}')).map(t=>[t.name,Object.values(t.people).map(p=>p.name)])")
    navn=lambda:pg.evaluate('Object.values(app.T.people).map(p=>p.name)')
    pg.fill('#fName','A');pg.click('#first .pri');lagret();lik('første person',disk(),[['Mitt slektstre',['A']]])
    pg.click('#acts [data-add=parent]');pg.fill('#q0n','Mor');pg.fill('#q1n','Far');pg.click('dialog .pri');pg.wait_for_timeout(900);lagret();lik('foreldre',disk(),[['Mitt slektstre',['A','Mor','Far']]])
    pg.reload();pg.wait_for_function('self.app&&app.T');lik('åpnet igjen',navn(),['A','Mor','Far'])
    pg.click('#treeBtn');pg.click('[data-m=new]');pg.fill('#qt','Tre 2');pg.click('dialog .pri');pg.wait_for_timeout(900);lagret();lik('to trær',disk(),[['Mitt slektstre',['A','Mor','Far']],['Tre 2',[]]])
    pg.reload();pg.wait_for_function('self.app&&app.T');lik('siste tre huskes',pg.evaluate('app.T.name'),'Tre 2')
    pg.click('#treeBtn');pg.click('[data-m=del]');pg.click('dialog .pri');pg.wait_for_timeout(500);lik('slettet',[disk(),navn()],[[['Mitt slektstre',['A','Mor','Far']]],['A','Mor','Far']])
    # Er lageret fullt, skal det stå at treet ikke er lagret.
    pg.evaluate("()=>{const s=Storage.prototype.setItem;window.tomt=()=>{Storage.prototype.setItem=s};Storage.prototype.setItem=function(k,v){if(k==='slekt.local')throw new DOMException('fullt','QuotaExceededError');return s.call(this,k,v)}}")
    pg.click('#treeBtn');pg.click('[data-m=name]');pg.fill('#qt','Nytt navn');pg.click('dialog .pri');pg.wait_for_timeout(900);lik('fullt lager sier fra',pg.inner_text('#save'),'Ikke lagret')
    pg.evaluate('tomt()');pg.wait_for_function("document.getElementById('save').textContent==='Lagret i denne nettleseren'",timeout=12000);lik('prøver igjen',disk()[0][0],'Nytt navn')
    b.close()
srv.kill();print('Alt i orden.' if not feil else f'{len(feil)} feil');sys.exit(bool(feil))
