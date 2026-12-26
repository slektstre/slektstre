import subprocess,time,tjener
from playwright.sync_api import sync_playwright
srv=tjener.Tjener()
V="()=>{const r={};for(const p in app.L.pos)(r[app.L.pos[p].g]??=[]).push(app.T.people[p].name);return r}"
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome');pg=b.new_page(viewport={'width':1280,'height':800});pg.add_init_script("localStorage.setItem('slekt.edit','1')");Vis=lambda k:(pg.click('#viewBtn'),pg.click(f'#viewMenu [data-adv={k}]'),pg.evaluate('App.closeMenus()'))
    pg.on('pageerror',lambda e:print('ERR',e));pg.goto(srv.url);pg.wait_for_timeout(400);pg.set_input_files('#file','tests/berg.json');pg.wait_for_timeout(600)
    pg.click('g[aria-label^="Jon Berg"]');pg.wait_for_timeout(400);pg.click('#scb');pg.wait_for_timeout(500);print('nytt utsnitt',sum(map(len,pg.evaluate(V).values())),pg.inner_text('#scb').replace('\n',' '),'meny',pg.locator('#scMenu').is_visible());rett=pg.evaluate(V);assert pg.get_attribute('#sside','aria-checked')=='false';pg.click('#sside');pg.wait_for_timeout(450);med=pg.evaluate(V);print('med sidegrener',sum(map(len,med.values())),pg.get_attribute('#sside','aria-checked'));assert sum(map(len,med.values()))>sum(map(len,rett.values()));pg.screenshot(path='tests/ut/s3.png');pg.click('#sside');pg.wait_for_timeout(450);assert pg.evaluate(V)==rett;pg.screenshot(path='tests/ut/s0.png');pg.evaluate('App.closeMenus()');pg.click('g[aria-label^="Clara Berg"] .bx',modifiers=['Control'],position={'x':14,'y':14});pg.wait_for_timeout(500);print('ctrl+klikk',pg.inner_text('#scb').replace('\n',' '),pg.evaluate("document.querySelector('.n.sc0').getAttribute('aria-label')"));pg.click('g[aria-label^="Jon Berg"] .bx',modifiers=['Control'],position={'x':14,'y':14});pg.wait_for_timeout(500);print('merket',pg.evaluate("[...document.querySelectorAll('.n.sc0,.n.sc1')].map(e=>e.getAttribute('class').split(' ').pop()+' '+app.T.people[e.dataset.p].name)"));pg.click('#scb');print('Jon 1/1',pg.evaluate(V));pg.screenshot(path='tests/ut/s1.png')
    pg.click('#scMenu [data-sc=up][data-n="2"]');pg.wait_for_timeout(450);print('2/1',pg.evaluate(V),pg.locator('#scMenu [data-sc=up]').count(),pg.locator('#scMenu').is_visible())
    pg.click('#scMenu [data-sc=down][data-n="0"]');pg.wait_for_timeout(450);print('2/0',pg.evaluate(V));pg.click('#sside');pg.wait_for_timeout(450);print('side',pg.evaluate(V));pg.evaluate('App.closeMenus()')
    pg.click('#acts [data-add=child]');pg.fill('#q0n','Ny');pg.click('dialog .pri');pg.wait_for_timeout(500);print('ny',[n for r in pg.evaluate(V).values() for n in r if n=='Ny']);pg.click('#undo')
    pg.wait_for_timeout(500);pg.click('#gens button >> nth=1');pg.wait_for_timeout(500);pg.click('#scb');pg.click('#scMenu [data-sc=up][data-n="0"]');pg.wait_for_timeout(500);print('ledd',pg.inner_text('#scb').replace('\n',' '),pg.locator('#sside').count(),pg.evaluate(V));pg.screenshot(path='tests/ut/s2.png')
    Vis('tid');pg.wait_for_timeout(700);pg.click('#tclose');pg.wait_for_timeout(400)
    pg.click('#sx');pg.wait_for_timeout(500);print('alle',sum(map(len,pg.evaluate(V).values())));assert pg.locator('#sside').count()==0
    pg.click('g[aria-label^="Jon Berg"]');pg.click('#scb');pg.wait_for_timeout(500);pg.click('#sside');pg.click('#insp [data-do=close]');pg.set_viewport_size({'width':390,'height':780});pg.wait_for_timeout(500);pg.screenshot(path='tests/ut/s4.png')
    b.close()
srv.kill()
