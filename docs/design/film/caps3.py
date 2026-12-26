import json,http.server,threading,functools,os,sys
S='/tmp/claude-0/s/905283288481/scratchpad';sys.path.insert(0,'tests')
from playwright.sync_api import sync_playwright
from sfenter import enter,until
O=S+'/film/app/ui/';os.makedirs(O,exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
sv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=S+'/try/build/www'));threading.Thread(target=sv.serve_forever,daemon=True).start()
import datetime
with sync_playwright() as p:
    b=p.chromium.launch();c=b.new_context(viewport=dict(width=390,height=844),device_scale_factor=2,has_touch=True,is_mobile=True,timezone_id='Etc/GMT%+d'%(datetime.datetime.utcnow().hour-19));g=c.new_page();ev=g.evaluate;w=g.wait_for_timeout
    g.goto(f'http://127.0.0.1:{sv.server_port}/index.html');until(g,"!!window.SHELL&&SHELL.phase()!=='splash'");enter(g);w(400)
    seed=json.load(open(S+'/seed.json'))
    ev('''([s])=>{canSave=false;save=()=>{};DATA.books=s.books;DATA.name='Amara';DATA.lastExport=Date.now();DATA.books.forEach((b,i)=>b.used=Date.now()-i*36e5);DATA.ink={on:1,way:'picture',speed:'normal'};
      const k=n=>{const d=new Date(Date.now()-n*864e5);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};DATA.days={};[52,71,38,64,45,29,33,41,22,35,18,30,26,37].forEach((m,i)=>DATA.days[k(i)]=m*60);
      DATA.room={...(DATA.room||{}),seen:{'quad/what':Date.now()-2*864e5,'quad/factor':Date.now()-864e5}};SHELL.refresh()}''',[seed]);w(1200)
    if ev("S.screen")=='book2':ev("goBack()");w(1500)
    def shot(k):g.screenshot(path=O+k+'.png')
    part=sys.argv[1]
    cd=c.new_cdp_session(g)
    def pinch(cx,cy,a,b,n=14):
        P=lambda d:[{'x':cx-d,'y':cy,'id':0},{'x':cx+d,'y':cy,'id':1}]
        cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':P(a)})
        for i in range(1,n+1):cd.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':P(a+(b-a)*i/n)});w(16)
        cd.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});w(900)
    if part=='chart':
        ev("(()=>{const e=[...document.querySelectorAll('#shell *')].find(x=>x.scrollHeight>x.clientHeight+80&&/auto|scroll/.test(getComputedStyle(x).overflowY)&&x.offsetHeight>400);e.scrollTop=430;return 0})()");w(1200);shot('chart');b.close();sys.exit()
    if part=='themes':
        for th in('paper','adire','harmattan','zobo'):
            for m in('light','dark'):
                ev("([t,m])=>{DATA.look={...(DATA.look||{}),face:t};DATA.mode=m;SHELL.applyTheme&&SHELL.applyTheme();SHELL.refresh()}",[th,m]);w(700);shot(f'th-{th}-{m}')
        print(ev("JSON.stringify(DATA.look)"));b.close();sys.exit()
    if part=='nbthemes':
        i=0
        for th,m in(('adire','light'),('harmattan','light'),('zobo','light'),('paper','dark')):
            ev("([t,m])=>{DATA.look={...(DATA.look||{}),face:t};DATA.mode=m;DATA.look.keys=undefined;SHELL.applyTheme&&SHELL.applyTheme();SHELL.refresh()}",[th,m])
            if i==0:g.click('#shell .sh-begin');w(2600);ev("S.pg&&NB2.turn(-S.pg)");w(1200);ev("S.kb||DO.kb()");w(700)
            i+=1;w(500);shot(f'nk-{th}-{m}')
        b.close();sys.exit()
    g.click('#shell .sh-begin');w(2600);ev("S.pg&&NB2.turn(-S.pg)");w(1100)
    def to(n):ev(f"S.pg==={n}||NB2.turn({n}-S.pg)");w(1400)
    if part=='write':
        pinch(105,64,45,78);n=ev("document.querySelectorAll('#page .blk').length")
        for i in range(n+1):
            ev("i=>{[...document.querySelectorAll('#page .blk')].forEach((b,k)=>b.style.visibility=k<i?'':'hidden')}",i);w(60);shot(f'w{i}')
    if part=='pages':
        for k in(1,2,3):
            to(k)
            if k!=2:pinch(105,64,45,78)
            shot(f'p{k}')
            if k!=2:ev("DO.zfit&&DO.zfit()");w(500)
    if part=='type':
        to(4);pinch(105,64,45,78);ev("S.kb||DO.kb()");w(800);b0=ev("(r=>[r.left,r.top,r.height])(document.querySelector('#page .blk').getBoundingClientRect())");g.touchscreen.tap(b0[0]+10,b0[1]+b0[2]/2+2*32*1.12);w(500)
        i=0;shot('t00a')
        for k in sys.argv[2].split():
            i+=1;POS=globals().setdefault('POS',[]);r=ev("k=>{const e=[...document.querySelectorAll('#kb [data-k]')].find(x=>x.dataset.k===k)||[...document.querySelectorAll('#kb button')].find(x=>x.textContent.trim()===k||x.textContent.includes(k));const r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}",k);POS.append(r);json.dump(POS,open(O+'pos.json','w'))
            cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':r[0],'y':r[1]}]});w(70);shot(f't{i:02d}a');cd.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});w(130);shot(f't{i:02d}b')
        print(i,ev("[...document.querySelectorAll('#page .blk')].map(b=>b.textContent.slice(0,30))"))
    if part=='keys':
        ev("S.kb||DO.kb()");w(800);T=ev("[...document.querySelectorAll('#kb [data-tab]')].map(b=>b.dataset.tab)");print(T)
        for t in T:
            ev("t=>document.querySelector(`#kb [data-tab=\"${t}\"]`).click()",t);w(450);shot('k-'+t.replace(' ','').replace('&','')[:9])
    if part in('slip','dial'):
        ev("s=>{DATA.calc={...(DATA.calc||{}),skin:s}}",part);ev("DESK.act('calc')");w(1500);print(ev("[...document.querySelectorAll('#calc [data-k]')].map(b=>b.dataset.k).join(' ')")[:500]);shot(part+'0')
        for k in sys.argv[2].split():
            g.tap(f'#calc [data-k="{k}"]');w(80)
        w(300);shot(part)
    b.close()
