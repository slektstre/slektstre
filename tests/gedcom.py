# python3 tests/gedcom.py          datoer, import, eksport, fletting og sidepanel mot en oppdiktet slekt (felt.ged)
# python3 tests/gedcom.py ekte     tall fra slekt.GED og slekt.json. Skriver aldri navn. Filene endres ikke.
# Avslutter med kode 1 hvis noe er feil.
import subprocess,sys,time,os,json,hashlib,tempfile,shutil,glob,tjener
from playwright.sync_api import sync_playwright
ekte=len(sys.argv)>1 and sys.argv[1]=='ekte';feil=[]
if ekte and not(os.path.exists('slekt.GED') and os.path.exists('slekt.json')): print('Hopper over: slekt.GED eller slekt.json mangler');sys.exit(0)
def lik(navn,fikk,skal):
    ok=fikk==skal;print('ok  ' if ok else 'FEIL',navn,'' if ok else f'\n     fikk {fikk}\n     skal {skal}')
    if not ok: feil.append(navn)
sum_=lambda f:hashlib.sha256(open(f,'rb').read()).hexdigest()
HJELP='''()=>{window.strip=T=>{const k=Object.keys(T.people),m=Object.fromEntries(k.map((x,i)=>[x,i]));return JSON.stringify([k.map(x=>{const{ged,o,...r}=T.people[x];if(r.altPar)r.altPar=r.altPar.map(l=>l.map(y=>m[y]));return r}),Object.values(T.unions).map(({ged,o,...u})=>({...u,partners:u.partners.map(x=>m[x]),children:u.children.map(x=>m[x]).sort((a,b)=>a-b)}))])};
window.grunn=T=>JSON.stringify([Object.entries(T.people).map(([k,p])=>[k,p.name,p.born,p.died]),Object.entries(T.unions).map(([k,u])=>[k,u.partners,u.children,u.together,u.married,u.divorced,u.ex])]);
window.tell=T=>{const n={},a=k=>n[k]=(n[k]||0)+1;for(const P of Object.values(T.people)){for(const t of['birth','death']){const e=Core.eventOf(P,t);if(e){a(t);e.place&&a(t+'.sted')}}for(const e of P.ev||[])if(!['birth','death'].includes(e.t))a('p.'+e.t);if(P.sex)a(P.sex);for(const k of['dead','aka','src','altPar'])if(P[k])a(k);n.rest=(n.rest||0)+(P.rest?.length||0)}for(const U of Object.values(T.unions)){const e=Core.eventOf(U,'marr');if(e){a('u.marr');e.place&&a('u.marr.sted')}for(const e of U.ev||[])if(e.t=='anul')a('anul');n.rest+=U.rest?.length||0}return n}}'''
srv=tjener.Tjener()
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome');pg=b.new_page(viewport={'width':1400,'height':950});pg.add_init_script("localStorage.setItem('slekt.edit','1')");V=lambda k:(pg.click('#viewBtn'),pg.click(f'#viewMenu [data-adv={k}]'),pg.evaluate('App.closeMenus()'));pg.on('pageerror',lambda e:feil.append(str(e)) or print('ERR',e))
    pg.goto(srv.url);pg.wait_for_timeout(500);pg.evaluate(HJELP);ev=pg.evaluate
    if ekte:
        for_=[sum_('slekt.GED'),sum_('slekt.json')];g=open('slekt.GED',encoding='utf8').read();j=json.load(open('slekt.json',encoding='utf8'))
        r=ev('''([g,j])=>{const{T:G,report:R}=Core.readGedcom(g,'x'),T=Core.clean(j),m=Core.matchGedcom(T,G),p=Core.mergePlan(T,G,m),N=Core.applyMerge(T,p),q=Core.mergePlan(N,G,Core.matchGedcom(N,G)),d=[...g.matchAll(/^2 DATE (.*?)\\r?$/gm)].map(x=>Core.parseDate(x[1]));
          const e=Core.toGedcom(G),G2=Core.fromGedcom(e,'x');return{n:[R.people,R.unions],t:tell(G),utolket:d.filter(x=>!x||x.raw).length,datoer:d.length,koblet:Object.keys(m.map).length,uklare:m.unsure.length,likt:grunn(T)===grunn(N),igjen:q.add.length,rundtur:strip(G)===strip(G2),stabil:e===Core.toGedcom(G2),byte:new Blob([JSON.stringify(N)]).size}}''',[g,j])
        lik('personer og par',r['n'],[809,353])
        lik('opplysninger',r['t'],dict(sorted({'m':439,'f':370,'birth':577,'death':399,'p.bapt':10,'p.farm':17,'p.buri':2,'p.resi':16,'p.occu':120,'p.event':3,'p.single':1,'u.marr':90,'p.marr':1,'dead':6,'birth.sted':182,'death.sted':53,'u.marr.sted':6,'aka':1,'src':2,'altPar':1,'anul':1,'rest':3}.items())))
        lik('datoer uten tolkning',[r['datoer'],r['utolket']],[1052,0]);lik('koblet minst 806',r['koblet']>=806,True);lik('navn, årstall og koblinger uendret',r['likt'],True);lik('andre fletting er tom',r['igjen'],0);lik('rundtur',[r['rundtur'],r['stabil']],[True,True]);lik('under lagringsgrensen',r['byte']<250000,True);print('uklare',r['uklare'],'byte',r['byte'])
        ut=subprocess.run(['node','verktoy/flett.js','slekt.json','slekt.GED','--tall'],capture_output=True);lik('skriptet',ut.returncode,0);lik('filene er uendret',[sum_('slekt.GED'),sum_('slekt.json')],for_)
    else:
        # Datoer
        D={'1859':{'y':1859},'24.03.1851':{'y':1851,'m':3,'d':24},'6.04.1827':{'y':1827,'m':4,'d':6},'10..08.1888':{'y':1888,'m':8,'d':10},'0.04.1883':{'y':1883,'m':4},'NOV.1898':{'y':1898,'m':11},'NOV 1904':{'y':1904,'m':11},'26.07':{'m':7,'d':26},'2.10.':{'m':10,'d':2},
         **{s:{'y':1688,'q':'ca'} for s in['1688 (CA)','1688    (CA.)','CA 1688','CA. 1688','~ 1688','1688 (OMKR)','1688 (OMKR.)','ABT 1688','EST 1688','ca. 1688','omkring 1688']},**{s:{'y':1769,'q':'før'} for s in['FøR 1769','BEF 1769','før 1769','< 1769']},**{s:{'y':1720,'q':'etter'} for s in['ETT 1720','> 1720','AFT 1720','etter 1720']},
         **{s:{'y':1666,'q':'mellom','y2':1677} for s in['(1666 - 1677)','(1666 . 1677)','BET 1666 AND 1677','mellom 1666 og 1677','1666-1677']},'1698 / 1720':{'y':1698,'alt':1720,'unsure':True},'1768 / 70':{'y':1768,'alt':1770,'unsure':True},'1780  (1790 ?)':{'y':1780,'alt':1790,'unsure':True},'1642  (1644)':{'y':1642,'alt':1644,'unsure':True},
         '1736  (?)':{'y':1736,'unsure':True},'1948?':{'y':1948,'unsure':True},'4.04.1857 (?)':{'y':1857,'m':4,'d':4,'unsure':True},'CA 1732 (?)':{'y':1732,'q':'ca','unsure':True},'24 MAR 1851':{'y':1851,'m':3,'d':24},'MAY 1850':{'y':1850,'m':5},'24. mars 1851':{'y':1851,'m':3,'d':24},'mai 1850':{'y':1850,'m':5},'1851-03-24':{'y':1851,'m':3,'d':24},'29.02.2000':{'y':2000,'m':2,'d':29},
         '31.02.1850':{'y':1850,'raw':'31.02.1850'},'12.13.1850':{'y':1850,'raw':'12.13.1850'},'høsten 1850':{'y':1850,'raw':'høsten 1850'},'FROM 1700 TO 1710':{'y':1700,'q':'mellom','y2':1710,'raw':'FROM 1700 TO 1710'},'ukjent':{'raw':'ukjent'},'':None,'   ':None,'@#DGREGORIAN@ 1850':{'y':1850}}
        fikk=ev('l=>l.map(s=>Core.parseDate(s))',list(D));gale={s:f for s,f in zip(D,fikk) if f!=D[s]};lik(f'{len(D)} datoformer',gale,{})
        lik('datoer tur og retur',ev('l=>l.filter(s=>{const d=Core.parseDate(s),j=JSON.stringify;return d&&(j(Core.parseDate(Core.fmtDate(d)))!==j(d)||j(Core.parseDate(Core.gedDate(d)))!==j(d))})',list(D)),[])
        lik('rare datoer krasjer ikke',ev("[null,undefined,0,{},'(((','INT','INT 1 (','BET AND','99999','-5','FROM'].every(s=>{Core.parseDate(s);return true})"),True)
        # Import
        g=open('tests/felt.ged',encoding='utf8').read();ev('''g=>{const r=Core.readGedcom(g,'felt');window.G=r.T;window.R=r.report;window.p=i=>Object.values(G.people).find(x=>x.ged===`@I${i}@`);window.u=i=>Object.values(G.unions).find(x=>x.ged===`@F${i}@`)}''',g)
        X=lambda s:ev(f'(()=>{{const c=v=>JSON.parse(JSON.stringify(v??null));return c({s})}})()')
        lik('person 1',X("[p(1).born,p(1).died,p(1).sex,p(1).aka,p(1).src,p(1).ev]"),[1650,1720,'m',['Aslak Tunet'],[{'title':'Bok II:1;2'}],[{'t':'birth','date':{'y':1650,'q':'ca'},'place':'Fjell'},{'t':'occu','v':'Bonde'},{'t':'occu','v':'Smed'},{'t':'farm','date':{'y':1690}},{'t':'death','date':{'y':1720,'q':'før'}}]])
        lik('død uten år',X('[p(2).died,p(2).dead,Core.isDead(p(2))]'),[None,True,True]);lik('ca. i stedfeltet og bosted ved dåpen',X('p(3).ev'),[{'t':'birth','date':{'y':1680,'m':3,'d':24,'q':'ca'}},{'t':'resi','place':'Li br.2','note':'Ved dåpen'}])
        lik('andre foreldre',X('p(3).altPar.map(l=>l.map(x=>G.people[x].ged))'),[['@I9@']]);lik('annet år, opphav og merknad',X('p(4).ev'),[{'t':'birth','date':{'y':1682,'alt':1683,'unsure':True}},{'t':'event','v':'Fra Dalen ?'},{'t':'death','date':{'y':1740,'q':'etter'},'note':'Straks etter 1740'}])
        lik('dåp, begravelse og dato uten år',X('[p(5).born,p(5).ev]'),[None,[{'t':'birth','date':{'m':7,'d':26}},{'t':'bapt','place':'Dal kirke'},{'t':'bapt','date':{'y':1700}},{'t':'buri','date':{'y':1750,'m':11,'d':12}}]])
        lik('resten',X('[p(6).ev.map(e=>[e.t,e.v,e.place]),p(6).rest]'),[[['birth',None,None],['resi',None,'Dal'],['single',None,'Dal'],['event','Borger av byen',None]],['1 _UKJENT hei @@ deg','2 DATE 1 JAN 1700']])
        lik('notat og kilde',X('[p(9).note,p(9).src]'),['Linje en\nLinje to og mer',[{'title':'Kirkebok','page':'12'}]]);lik('vielse uten ektefelle',X('p(9).ev'),[{'t':'marr','date':{'y':1727}}])
        lik('par',X('[u(1).married,u(1).divorced,u(1).ex,u(1).ev,u(2).wed,u(2).rest,Object.keys(G.unions).length]'),[1679,1700,True,[{'t':'marr','date':{'y':1679,'m':8,'d':18},'note':'(Enkemann og enke)'},{'t':'anul','date':{'y':1700}}],True,['1 _MSTAT Partners'],2])
        lik('rundtur',X("(()=>{const e=Core.toGedcom(G),H=Core.fromGedcom(e,'felt');return [strip(G)===strip(H),e===Core.toGedcom(H)]})()"),[True,True]);lik('andre programmer: CHR er dåp',ev("g=>{const T=Core.fromGedcom(g.replace('BROSKEEP','ANNET'),'x');return Object.values(T.people).flatMap(p=>p.ev||[]).filter(e=>e.t==='farm'||e.t==='resi'&&e.note).length}",g),0)
        lik('lang tekst og krøllalfa',X("(()=>{const T=Core.clean({people:{a:{name:'A B',note:('ord @ab@ '.repeat(80)).trim()+'\\n\\nslutt'}}}),e=Core.toGedcom(T);return [strip(T)===strip(Core.fromGedcom(e,'x')),Math.max(...e.split('\\r\\n').map(l=>l.length))<=255]})()"),[True,True])
        lik('kvinne alene blir WIFE',X("Core.toGedcom(Core.clean({people:{a:{name:'A',sex:'f'},b:{name:'B'}},unions:{u:{partners:['a'],children:['b']}}})).includes('1 WIFE @I1@')"),True)
        berg=json.load(open('tests/berg.json',encoding='utf8'));lik('gammel fil er uendret',ev("j=>{const T=Core.clean(j);return Object.values(T.people).every(p=>Object.keys(p).join()==='name,born,died,o')&&Object.values(T.unions).every(u=>Object.keys(u).join()==='partners,children,together,married,divorced,ex,o')}",berg),True)
        # Årstall og hendelser
        lik('årstall og hendelser',X("(()=>{const o=structuredClone(p(3)),r=[];Core.setDate(o,'born',1681);r.push(o.born,o.ev[0].date);o.ev[0].place='Li';Core.setDate(o,'born',null);r.push(o.born,o.ev[0]);return r})()"),[1681,{'y':1681},None,{'t':'birth','place':'Li'}])
        lik('dåp og gård gir ikke fødselsår',X("(T=>T.people.a.born)(Core.clean({people:{a:{name:'A',ev:[{t:'bapt',date:{y:1700}},{t:'farm',date:{y:1730}}]}}}))"),None)
        # Slektskap
        K='''s=>{const T=Core.clean({people:Object.fromEntries('abcdefgh'.split('').map((k,i)=>[k,{name:k.toUpperCase(),sex:s[i]==='-'?undefined:s[i],o:i+1}])),unions:{u:{partners:['a','b'],children:['c','d']},v:{partners:['c','g'],children:['e']},w:{partners:['d','h'],children:['f']}}});return [['a','c'],['c','a'],['a','e'],['c','d'],['c','f'],['f','c'],['e','f'],['g','a'],['g','d']].map(([x,y])=>{const k=Core.kinship(T,x,y);return k.title+'|'+k.text})}'''
        lik('slektskap med kjønn',ev(K,'mfmffmfm'),['Far og sønn|A er far til C.','Far og sønn|A er far til C.','Bestefar og barnebarn|A er bestefar til E.','Søsken|C og D er søsken.','Onkel og nevø|C er onkel til F.','Onkel og nevø|C er onkel til F.','Fetter og kusine|E og F er søskenbarn.','Svigerfar og svigerdatter|A er svigerfar til G.','Svigerinner|G og D er svigerinner.'])
        lik('slektskap uten kjønn',ev(K,'--------'),['Forelder og barn|A er forelder til C.','Forelder og barn|A er forelder til C.','Besteforelder og barnebarn|A er besteforelder til E.','Søsken|C og D er søsken.','Onkel/tante og nevø/niese|C er onkel/tante til F.','Onkel/tante og nevø/niese|C er onkel/tante til F.','Fetter/kusine|E og F er søskenbarn.','Svigerforelder og svigerbarn|A er svigerforelder til G.','Svoger/svigerinne|G og D er svoger/svigerinne.'])
        # Fletting: treet er rettet for hånd, og filen er den samme som før
        ev('''()=>{const old=structuredClone(G);for(const P of Object.values(old.people)){for(const k of['ev','sex','aka','src','note','altPar','ged','rest','dead'])delete P[k]}for(const v of Object.values(old.unions)){for(const k of['ev','wed','ged','rest','src','note'])delete v[k];v.divorced=null;v.ex=false}
          window.T0=Core.rekey(old);const by=n=>Object.keys(T0.people).find(k=>T0.people[k].name===n);T0.people[by('Kari')].name='Kari Fjell';T0.people[by('Aslak Fjell')].born=1651;T0.people.ny={name:'Ny Person',born:1720,died:null,o:99};T0.unions.nyu={partners:[by('Ola Fjell'),'ny'],children:[],together:null,married:null,divorced:null,ex:true,o:100};window.T0=Core.clean(T0);window.for0=JSON.stringify([T0,G]);window.M=Core.matchGedcom(T0,G);window.M0=Core.applyMerge(T0,Core.mergePlan(T0,G,M));window.uns=M.unsure.map(x=>[G.people[x.g].name,x.c.map(t=>T0.people[t].name)]);for(const x of M.unsure)M.map[x.g]=x.c[0];window.PL=Core.mergePlan(T0,G,M);window.N=Core.applyMerge(T0,PL)}''')
        lik('koblet, og bare i treet',X('[Object.keys(M.map).length,M.onlyFile.length,M.onlyTree.length]'),[9,0,2]);lik('rettet årstall må avklares',X('uns'),[['Aslak Fjell',['Aslak Fjell']]]);lik('planen endrer ingenting',X('for0===JSON.stringify([T0,G])'),True);lik('treet vinner',X('grunn(T0)===grunn(N)'),True)
        lik('avvik',X('PL.diff.map(d=>d.what).sort()'),['anul','birth.date','name']);lik('andre gang er tom',X('(m=>[m.unsure.length,Core.mergePlan(N,G,m).add.length])(Core.matchGedcom(N,G))'),[0,0]);lik('valgt avvik tas inn',X("(i=>Object.values(Core.applyMerge(T0,PL,{diff:new Set([i])}).unions).filter(u=>u.divorced===1700&&u.ex).length)(PL.diff.findIndex(d=>d.what==='anul'))"),1)
        lik('ulike tvillinger gjettes ikke',X("(()=>{const H=structuredClone(G),t=Object.values(H.people).filter(p=>/^Død/.test(p.name));t[0].note='en';return Core.matchGedcom(T0,H).unsure.filter(x=>/^Død/.test(H.people[x.g].name)).length})()"),2)
        lik('ny person fra filen',X("(()=>{const H=structuredClone(G),k=Object.keys(H.people).find(k=>H.people[k].name==='Ola Fjell');H.people.q={name:'Tora Fjell',born:1715,died:null,o:50};Object.values(H.unions).find(u=>u.children.includes(k)).children.push('q');const m=Core.matchGedcom(T0,H),N=Core.applyMerge(T0,Core.mergePlan(T0,H,m),{people:new Set(m.onlyFile)},H,m.map),n=Object.keys(N.people).find(k=>N.people[k].name==='Tora Fjell');return [m.onlyFile.length,Core.index(N).par[n]!==undefined]})()"),[1,True])
        # Skriptet, i en midlertidig mappe
        d=tempfile.mkdtemp()
        try:
            open(d+'/t.json','w',encoding='utf8').write(json.dumps(X('T0')));shutil.copy('tests/felt.ged',d+'/f.ged');s0=[sum_(d+'/t.json'),sum_(d+'/f.ged')];run=lambda *a:subprocess.run(['node','verktoy/flett.js',d+'/t.json',d+'/f.ged',*a],capture_output=True).returncode
            lik('skript uten --skriv',[run(),len(os.listdir(d))],[0,2]);lik('skript med --skriv',[run('--skriv'),len(os.listdir(d)),[sum_(d+'/t.json'),sum_(d+'/f.ged')]==s0,sum_(glob.glob(d+'/t.sikkerhetskopi-*.json')[0])==s0[0]],[0,4,True,True]);lik('nekter å overskrive',[run('--skriv'),len(os.listdir(d))],[1,4]);lik('flettet fil som i programmet',ev('j=>JSON.stringify(Core.clean(j))===JSON.stringify(M0)',json.load(open(d+'/t.flettet.json',encoding='utf8'))),True)
        finally: shutil.rmtree(d)
        # Sidepanel og dialog
        json.dump(X('T0'),open('tests/ut/felt.json','w',encoding='utf8'));pg.set_input_files('#file','tests/ut/felt.json');pg.wait_for_timeout(900);pg.click('#fileBtn')
        with pg.expect_file_chooser() as fc: pg.click('[data-x=merge]')
        fc.value.set_files('tests/felt.ged');pg.wait_for_selector('dialog[open]');pg.wait_for_timeout(200);pg.screenshot(path='tests/ut/g_flett.png');pg.select_option('[data-uns]',index=1)
        with pg.expect_download() as dl: pg.click('dialog .pri')
        pg.wait_for_timeout(900);lik('sikkerhetskopi lastet ned','sikkerhetskopi' in dl.value.suggested_filename,True);lik('flettet i programmet',ev("Object.values(app.T.people).filter(p=>p.sex).length"),9)
        gaa=lambda n:(ev("n=>App.goTo(Object.keys(app.T.people).find(p=>app.T.people[p].name===n))",n),pg.wait_for_timeout(500),pg.evaluate("document.querySelectorAll('.liv details:not([open])>summary').forEach(e=>e.click())"));P=lambda n:ev("n=>JSON.parse(JSON.stringify(Object.values(app.T.people).find(p=>p.name===n)))",n)
        def sett(id,v): pg.fill(id,v);pg.press(id,'Tab');pg.wait_for_timeout(250)
        gaa('Ola Fjell');sett('#iBorn','24. mars 1711');sett('#iBornP','Vik');lik('dato og sted i panelet',P('Ola Fjell')['ev'][0],{'t':'birth','date':{'y':1711,'m':3,'d':24},'place':'Vik'});sett('#iBorn','tull');lik('uleselig dato avvises',[P('Ola Fjell')['born'],pg.input_value('#iBorn')],[1711,'24. mars 1711'])
        pg.click('[data-do=evnew][data-p]');pg.select_option('#eT','occu');pg.fill('#eV','Skredder');pg.fill('#eD','ca. 1735');pg.click('[data-do=src]');pg.fill('#eS [data-s=title]','Tingbok');pg.click('dialog .pri');pg.wait_for_timeout(300);lik('nytt yrke',[e for e in P('Ola Fjell')['ev'] if e['t']=='occu'],[{'t':'occu','date':{'y':1735,'q':'ca'},'v':'Skredder','src':[{'title':'Tingbok'}]}]);pg.screenshot(path='tests/ut/g_panel.png')
        n=len(P('Ola Fjell')['ev']);pg.click('.facts [aria-label="Endre yrke"]');pg.click('dialog [data-do=evdel]');pg.wait_for_timeout(300);lik('fjernet',len(P('Ola Fjell')['ev']),n-1);pg.click('#undo');pg.wait_for_timeout(300);lik('angret',len(P('Ola Fjell')['ev']),n)
        pg.check('#iDead');pg.wait_for_timeout(300);lik('død, ukjent år',P('Ola Fjell').get('dead'),True);pg.uncheck('#iDead');pg.wait_for_timeout(300);lik('ikke død',P('Ola Fjell').get('dead'),None)
        pg.fill('#find','tunet');pg.wait_for_timeout(200);lik('søk i andre navn',pg.locator('#findMenu [data-s]').count(),1);pg.fill('#find','')
        gaa('Kari Fjell');pg.click('[data-do=altpar]');pg.wait_for_timeout(400);lik('bytt foreldre',ev("(()=>{const T=app.T,k=Object.keys(T.people).find(p=>T.people[p].name==='Kari Fjell');return [T.unions[Core.index(T).par[k]].partners.map(p=>T.people[p].name),T.people[k].altPar[0].length]})()"),[['Nils Vik'],2]);pg.click('#undo');pg.wait_for_timeout(300)
        gaa('Aslak Fjell');pg.click('[data-do=split]');pg.wait_for_timeout(400);lik('fjern koblingen tar med vielsen',ev("Object.values(app.T.unions).filter(v=>v.married===1679||v.ev?.some(e=>e.t==='anul')).length"),0);pg.click('#undo');pg.wait_for_timeout(300)
        # Flytting, sletting, tidslinje og varsler
        gaa('Berit Li');f=ev("JSON.stringify(app.T)");pg.click('[data-do=del]');pg.wait_for_timeout(400)
        if pg.locator('dialog[open] .pri').count(): pg.click('dialog .pri');pg.wait_for_timeout(400)
        lik('sletting beholder de andre',ev("[app.T.people].map(P=>Object.values(P)).map(l=>[l.some(p=>p.name==='Berit Li'),l.find(p=>p.name==='Aslak Fjell').ev.length])[0]"),[False,5]);pg.click('#undo');pg.wait_for_timeout(300);lik('angring gir samme tre',ev("JSON.stringify(app.T)")==f,True)
        lik('ingen falske varsler',ev("document.querySelector('#insp').innerText.includes('Gift før')"),False);gaa('Aslak Fjell');sett('#iBorn','1675');lik('varsel om årstall','Gift før fylte tolv' in pg.inner_text('#insp'),True);pg.click('#undo');pg.wait_for_timeout(300)
        V('tid');pg.wait_for_timeout(500);pg.evaluate("(()=>{const s=document.querySelector('#slide');s.value=1679;s.dispatchEvent(new Event('input',{bubbles:true}))})()");pg.wait_for_timeout(300);lik('dato i tidslinjen','18. august' in pg.inner_text('#ev'),True);pg.keyboard.press('Escape');pg.wait_for_timeout(400)
        # Windows-1252
        d=tempfile.mkdtemp()
        try:
            open(d+'/w.ged','wb').write(open('tests/felt.ged',encoding='utf8').read().replace('UTF-8','ANSI').encode('cp1252'));pg.set_input_files('#file',d+'/w.ged');pg.wait_for_timeout(1200);lik('Windows-1252',ev("Object.values(app.T.people).filter(p=>p.name==='Dødfødt gutt').length"),2);lik('rapport etter åpning',pg.locator('dialog[open] details').count()>0,True);pg.click('dialog .pri')
        finally: shutil.rmtree(d)
        for m,w in[('light',1400),('dark',1400),('light',390)]: pg.emulate_media(color_scheme=m);pg.set_viewport_size({'width':w,'height':900});gaa('Aslak Fjell');pg.screenshot(path=f'tests/ut/g_{m}{w}.png')
    b.close()
finally: srv.kill()
print(f'{len(feil)} feil' if feil else 'Alt stemmer');sys.exit(1 if feil else 0)
