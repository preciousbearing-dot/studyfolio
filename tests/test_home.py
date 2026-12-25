"""The brand's screens of 0.33.0: books with their pages and small print that fits, today's three steps, progress, the collection, the question to sleep on,
the Sunday letter, Find anything, the pages of a notebook, the bar over inner pages. Run after tools/build_www.sh: python3 tests/test_home.py [books home find rest]"""
import functools, http.server, os, pathlib, sys, threading
from playwright.sync_api import sync_playwright
from sfenter import enter, until

ROOT = pathlib.Path(os.environ.get('WWW') or pathlib.Path(__file__).resolve().parent.parent / 'build/www')
PIC, fails = os.environ.get('PIC'), []
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/index.html'
OPEN = "S.screen==='book2' && !!document.querySelector('#stage') && !document.querySelector('#shell .sh-fly')"
def check(name, ok, info=''):
    print(('ok   ' if ok else 'FAIL ') + name + (f'  [{info}]' if info != '' else ''), flush=True)
    if not ok: fails.append(name)
def pic(pg, n):
    if PIC: pg.screenshot(path=f'{PIC}/{n}.png')
AT = "(()=>{const D=Date,off=new D(%s).getTime()-D.now();class X extends D{constructor(...a){if(a.length)super(...a);else super(D.now()+off)}static now(){return D.now()+off}};window.Date=X})()"
# six notebooks with real writing, pages dated over the last days, two marked exercises
SEED = """(()=>{const pad=n=>String(n).padStart(2,'0'),dm=i=>{const d=new Date();d.setDate(d.getDate()-i);return pad(d.getDate())+'/'+pad(d.getMonth()+1)+'/'+d.getFullYear()};
const D=(n,t)=>Array.from({length:n},(_,i)=>({nextId:3,order:['1'],blocks:{'1':{id:'1',x:68,y:96,row:[...(t+i)].map((v,j)=>({type:'char',v,id:'c'+j,mode:'math'}))}}}));
const B=[['Algebra','Mathematics','calf',7,'x+3='],['Quadratic equations','Mathematics','pure',4,'x='],['Rough work','Rough work','exercise',3,'2+'],['Geometry','Mathematics','marbled',3,'a='],['Past questions','Mathematics','suede',2,'b='],['Statistics','Physics','adirecloth',2,'c=']];
B.forEach((b,i)=>DATA.books.push({id:70+i,title:b[0],meta:{who:'',sub:b[1],cls:'SS1',date:''},dates:Array.from({length:b[3]},(_,k)=>i?'':dm(k)),leaves:40,cover:b[2],paper:'ruled',engine:2,geo:2,pages:D(b[3],b[4]),last:i?0:3,used:Date.now()-(i+1)*36e5}));
const q=(n,r)=>Array.from({length:n},(_,i)=>({id:'q'+i,t:'x='+i,st:2,mk:i<r?'r':'w',first:i<r?'r':'w'}));
DATA.books[1].sets={s1:{topic:'Quadratic equations',at:1,sub:Date.now()-6e4,qs:q(12,8)},s2:{topic:'Sets',at:1,sub:Date.now()-6e4,qs:q(20,20)}};DATA.name='Tobi';DATA.shelves.length=0;SHELL.refresh()})()"""

# what of the writing on the covers is outside its label, or a label off its cover
IN = """[...document.querySelectorAll('#shell .sh-library .bk')].flatMap(k=>{const f=k.querySelector('.card0,.plate,.cband,.cv-forest .rule,.cv-cocoa .band')||k,o=k.getBoundingClientRect(),r=f.getBoundingClientRect(),out=[];
          if(r.right>o.right+.5&&!f.matches('.cband,.band'))out.push('its label runs off the cover: '+k.className);
          for(const t of k.querySelectorAll('.t,.s,.head')){if(!t.textContent||!t.offsetHeight)continue;const g=document.createRange();g.selectNodeContents(t);const q=g.getBoundingClientRect(),m=t.getBoundingClientRect(),a=getComputedStyle(t).overflow==='visible'?q:{left:q.left,top:q.top,right:Math.min(q.right,m.right),bottom:Math.min(q.bottom,m.bottom)},z=t.matches('.head')?o:r;if(a.right>z.right+1||a.left<z.left-1||a.bottom>z.bottom+2||a.top<z.top-1)out.push(k.className+': '+t.textContent+' '+[a.left-z.left,z.right-a.right,z.bottom-a.bottom].map(Math.round))}return out})"""
def books(new):
    # Android swells every letter under 8 px unless the app says no (MainActivity.smallPrint): the covers must hold even so
    for px, args in ((390, []), (360, ['--blink-settings=minimumFontSize=8,minimumLogicalFontSize=8'])):
        b, c, pg, ev, w = new(px, args); ev(SEED); pg.click('#shell .sh-tab >> text=Library'); w(700); pic(pg, f'lib{px}')
        n = ev("""[...document.querySelectorAll('#shell .sh-library .vb')].map(v=>{const r=v.getBoundingClientRect(),p=getComputedStyle(v,'::before'),b=v.firstElementChild.getBoundingClientRect();return p.content!=='none'&&parseFloat(p.right)<0&&b.width>70})""")
        check(f'{px}: every book shows the edge of its pages', len(n) == 6 and all(n), n)
        bad = ev(IN)
        check(f'{px}: the name and the small print stay inside', not bad, bad)
        kinds = ['forest', 'midnight', 'cocoa', 'ivory', 'oxblood', 'marble', 'adire', 'exercise', 'pure', 'linen', 'calf', 'pebble', 'marbled', 'adirecloth', 'suede']
        for per in ('wide', 'roomy', 'cosy') if px == 360 else ():
            bad = []
            for k in range(0, len(kinds), 6): ev("([l,p])=>{DATA.lib={...(DATA.lib||{}),space:p};DATA.books.forEach((b,i)=>b.cover=l[i]||'calf');SHELL.refresh()}", [kinds[k:k + 6], per]); w(200); bad += ev(IN); pic(pg, f'covers{per}{k}')
            check(f'all fifteen covers, {per} shelves: name and small print inside their labels', len(kinds) == 15 and not bad, bad)
        if px == 360: ev("delete DATA.lib.space;['calf','pure','exercise','marbled','suede','adirecloth'].forEach((c,i)=>DATA.books[i].cover=c);SHELL.refresh()"); w(200)
        s = ev("[...document.querySelectorAll('#shell .sh-shelf')].map(e=>[e.getAttribute('aria-label'),[...e.querySelectorAll('[data-book]')].map(x=>+x.dataset.book),e.querySelector('.sh-brass')?.textContent])")
        check(f'{px}: Reading now first, no book twice, plates without numbers', s[0][0] == 'Reading now, 3' and s[0][1] == [70, 71, 72] and sorted(sum((x[1] for x in s), [])) == [70, 71, 72, 73, 74, 75] and not any(any(d.isdigit() for d in x[2]) for x in s), s)
        c.close(); b.close()

def home(new):
    b, c, pg, ev, w = new(390); w(200)
    check('the first day: a first notebook, a topic, his homework', pg.locator('.sh-firstbook').count() == 1 and pg.locator('.sh-firstrows .sh-row').count() == 2 and 'first day' in pg.inner_text('.sh-date')); pic(pg, 'first')
    ev(SEED); w(900); pic(pg, 'home')
    seen = [ev(f"document.querySelector('.sh-home').innerText.indexOf('{t}')") for t in ('Your progress', 'Your collection', 'Your week, in a letter')]
    check('Home in the order of the design', seen == sorted(seen) and min(seen) > 0 and pg.locator('.sh-ton').count() == 1, seen)
    old = [t for t in ('Go on writing', 'From your shelf', 'Learn something') if ev(f"[...document.querySelectorAll('.sh-home h2')].some(e=>e.textContent==='{t}')")]; check('nothing of the old Home is left', not old and pg.locator('.sh-strip,.sh-continue').count() == 0, old)
    check('she calls him by name', 'Tobi' in pg.inner_text('.sh-greet'))
    big = ev("performance.getEntriesByType('resource').map(r=>r.name.split('/').slice(3).join('/')).filter(n=>/lessonquad|boardquad|voice\\/|calc|solver|pic(data|shapes)/.test(n))"); check('Home brings in no lesson, no recording and no calculator', not big, big)
    st = ev("[...document.querySelectorAll('.sh-ton li')].map(e=>e.innerText)"); check('three steps: his page, a class, questions on it', len(st) == 3 and 'Algebra, page 4' in st[0] and 'class' in st[1] and 'min' in st[2], st)
    pg.click('.sh-begin'); until(pg, OPEN); w(400); check('Begin opens the page he stopped on', ev('[book().id,S.pg]') == [70, 3]); ev('closeBook()'); w(1500)
    check('back home the first step is struck through and the second is next', pg.locator('.sh-ton li.done').count() == 1 and 'step 2' in pg.inner_text('.sh-begin'), pg.inner_text('.sh-ton'))
    pg.click('.sh-begin'); w(700); check('... which is her class', pg.locator('.sh-boardwrap').count() == 1); ev('SHELL.back()'); w(300)
    ev("(()=>{const p=DATA.plan;DATA.room=DATA.room||{};DATA.room.seen={...(DATA.room.seen||{}),[p.steps[1].key]:Date.now()};SHELL.refresh()})()"); w(300); check('a class watched to its end is done', pg.locator('.sh-ton li.done').count() == 2)
    pg.click('.sh-begin'); w(500); pg.click('.sh-homelist button >> nth=0'); until(pg, OPEN); check('the last step puts its questions into his notebook', ev("Object.values(book().sets||{}).some(s=>s.key===DATA.plan.steps[2].key)")); ev('closeBook()'); w(1500)
    # progress
    pg.click('.sh-home .sh-mets >> text=Pages'); w(100); n = int(pg.inner_text('.sh-num strong')); days = ev("(new Date().getDay()+6)%7+1"); check('his pages of this week are counted by their dates', n >= min(7, days), (n, days))
    pg.click('.sh-home .sh-mets >> text=Questions'); w(100); check('and the questions that were marked', pg.inner_text('.sh-num strong') == '32', pg.inner_text('.sh-num strong'))
    h = ev("[...document.querySelectorAll('.sh-bars i')].map(e=>e.getBoundingClientRect().height)"); check('today has the tallest bar', max(h) == h[days - 1] > 100, h)
    pg.click('.sh-home .sh-mets >> text=Time'); pg.click('.sh-homeprog .sh-link'); w(500); pic(pg, 'progress'); f = pg.inner_text('.sh-facts').split('\n'); check('the page of figures', '32' in f and '28' in f, f)
    t = pg.inner_text('.sh-panel'); check('by topic, right the first time', '8 of 12 questions' in t and '20 of 20 questions' in t); pg.click('.sh-panel [role=radio]:has-text("Month")'); w(200); check('four weeks, three months', pg.locator('.sh-panel .sh-bars button').count() == 4); pg.click('.sh-panel [role=radio]:has-text("Term")'); w(200); check('... of the term', pg.locator('.sh-panel .sh-bars button').count() == 3)
    check('the bar stays over a page of its tab, and over nothing else', ev("(()=>{const r=document.querySelector('.sh-nav').getBoundingClientRect();return !!document.elementFromPoint(r.left+40,r.top+30).closest('.sh-nav')})()"))
    last = ev("(()=>{const s=document.querySelector('.sh-panel .sh-scroll');s.scrollTop=1e6;return [s.querySelector('.sh-note').getBoundingClientRect().bottom,document.querySelector('.sh-nav').getBoundingClientRect().top]})()"); check('and hides nothing at the foot', last[0] <= last[1], last); ev('SHELL.back()'); w(300)
    # the collection
    pg.locator('.sh-link >> text=See all').nth(1).click(); w(500); pic(pg, 'collection')
    g = ev("Object.fromEntries([...document.querySelectorAll('.sh-col .sh-clay')].map(e=>[e.querySelector('b').textContent,[e.querySelector('span').style.getPropertyValue('--g'),e.querySelectorAll('img').length]]))"); check('solving colours a sculpture from the bottom up; the rest are clay', g['Sets'] == ['100%', 2] and g['Quadratic equations'] == ['40%', 2] and g['Logarithms'] == ['0%', 1], [g.get(k) for k in ('Sets', 'Quadratic equations', 'Logarithms')]); check('one is finished', pg.inner_text('.sh-stand >> nth=-1').startswith('1 of ')); ev('SHELL.back()'); w(300)
    # his time
    ev("DATA.days={};SHELL.refresh()"); ev("document.body.dispatchEvent(new Event('pointerdown',{bubbles:true}))"); until(pg, "Object.values(DATA.days||{})[0]>=15", 20000); check('the time is counted while he uses it', True)
    c.close(); b.close()

def find(new):
    b, c, pg, ev, w = new(390); ev(SEED); w(300); pg.click('[aria-label="Find anything"]'); w(500)
    check('the field is ready to type in', ev("document.activeElement.getAttribute('aria-label')") == 'Find anything'); F = '.sh-findbox input'
    hit = lambda: ev("[...document.querySelectorAll('.sh-found .sh-row')].map(e=>e.innerText.replace(/\\n+/g,' | '))")
    pg.fill(F, 'quad'); until(pg, "[...document.querySelectorAll('.sh-found small')].some(e=>/^Lesson/.test(e.textContent))"); h = hit(); check('a topic, his notebook, a part of the lesson, a formula', any('| Topic' in x for x in h) and any('| Notebook' in x for x in h) and any('Lesson, Quadratic' in x for x in h) and any('formula' in x.lower() for x in h), h); pic(pg, 'find')
    pg.fill(F, 'x² − 7x + 12 = 0'); until(pg, "!!document.querySelector('.sh-solved')"); w(200); check('an equation is worked out here', ev("document.querySelector('.sh-solved').textContent").replace(' ', '').count('=') >= 1 and not ev("!!window.PHONE"), pg.inner_text('.sh-solved')); pic(pg, 'solved')
    pg.fill(F, '17*23'); w(500); check('... a sum too', '391' in ev("document.querySelector('.sh-solved')?.textContent||''"))
    pg.fill(F, 'dark'); w(200); check('a setting', any('Look' in x for x in hit()), hit()); pg.click('.sh-found >> text=Look'); w(400); check('... opens over Settings', pg.locator('.sh-panel').count() == 2); [ev('SHELL.back()') for _ in range(2)]; w(300)
    pg.click('[aria-label="Find anything"]'); w(300); pg.fill(F, 'logar'); w(200); pg.press(F, 'Enter'); w(500); check('Enter goes to the first one', pg.inner_text('#sh-topic-title') == 'Logarithms'); [ev('SHELL.back()') for _ in range(3)]; pg.click('#shell .sh-tab >> text=Home'); w(300)
    pg.click('[aria-label="Find anything"]'); w(300); pg.fill(F, 'zzqq why'); w(200); check('what is not found can be asked of Amani', hit() and 'Ask Amani' in hit()[0]); ev('SHELL.back()'); w(300); check('Back closes it', pg.locator('.sh-findwrap').count() == 0)
    c.close(); b.close()

def rest(new):
    # to sleep on: the question at night, the answer from seven
    b, c, pg, ev, w = new(390, at='2026,11,16,21,30'); ev(SEED); w(400); q = pg.inner_text('.sh-sleep p'); check('at night a question, no answer yet', pg.locator('.sh-answer').count() == 0 and q.endswith('?'), q)
    pg.click('.sh-sleep .sh-cta'); w(400); pg.fill('.sh-area', 'Because of the debt'); pg.click('.sh-sheetwrap .sh-cta'); w(400); check('his idea is kept', 'Because of the debt' in pg.inner_text('.sh-sleep')); st = ev("JSON.stringify(DATA.sleep)")
    check('on Wednesday the letter is about the week that is over', '13 December' in pg.inner_text('.sh-lettered')); ev("DATA.books.splice(0,2);SHELL.refresh()"); w(200); check('after a week with nothing in it no letter is offered', pg.locator('.sh-lettered .sh-row.still').count() == 1); c.close(); b.close()
    b, c, pg, ev, w = new(390, at='2026,11,17,8,0'); ev(SEED); ev(f"DATA.sleep={st};SHELL.refresh()"); w(300); check('in the morning the same question, his idea and the answer', pg.inner_text('.sh-sleep p') == q and 'Because of the debt' in pg.inner_text('.sh-sleep') and len(pg.inner_text('.sh-answer')) > 30); c.close(); b.close()
    # the letter, on Sunday evening
    b, c, pg, ev, w = new(390, at='2026,11,20,18,0'); ev(SEED); w(400); pg.click('.sh-lettered .sh-row'); w(500); t = pg.inner_text('.sh-letter'); pic(pg, 'letter')
    check('the letter tells what was really done', 'Sunday 20 December' in t and 'Dear Tobi,' in t and 'seven pages' in t and '32 questions' in t and '28 of 32' in t and 'Amani' in t, t[:400]); check('no scolding, no exam', not any(x in t.lower() for x in ('streak', 'exam', 'only', 'should'))); pg.click('.sh-letter .sh-cta'); w(300); check('Begin the week goes home', pg.locator('.sh-panel').count() == 0)
    d = [ev("(()=>{const a=document.createRange();a.selectNodeContents(document.querySelector('.sh-date'));return document.querySelector('[aria-label=\"Find anything\"]').getBoundingClientRect().left-a.getBoundingClientRect().right})()") for _ in range(2) if not pg.set_viewport_size({'width': (360, 320)[_], 'height': 720})]; pg.set_viewport_size({'width': 390, 'height': 800}); check('the date leaves room before the buttons on a narrow phone', min(d) >= 6, d)
    # inside a notebook
    pg.click('#shell .sh-tab >> text=Library'); w(400); ev("SHELL.refresh()"); o = pg.locator('.sh-library [data-book="70"]').bounding_box(); pg.mouse.move(o['x'] + 40, o['y'] + 60); pg.mouse.down(); w(650); pg.mouse.up(); w(400); pg.click('.sh-menu >> text=Contents'); until(pg, "document.querySelectorAll('.sh-pages .sh-row').length===7"); w(500); pic(pg, 'contents')
    check('each page has its first line in his hand', ev("document.querySelector('.sh-pagepic').textContent.replace(/\\s/g,'')").startswith('x+3=0') and 'Page 4' in pg.inner_text('.sh-pages')); pg.fill('.sh-infind input', 'x+3=5'); w(150); check('and can be found by it', pg.locator('.sh-pages .sh-row').count() == 1, pg.inner_text('.sh-pages')); pg.click('.sh-pages .sh-row'); until(pg, OPEN); check('a touch opens that page', ev('[book().id,S.pg]') == [70, 5]); ev('closeBook()'); w(1500)
    # the new notebook has no name until he gives one
    pg.click('.sh-plus'); w(300); pg.click('#shell >> text=New notebook'); w(500); check('the cover asks for its name', 'Name it' in pg.inner_text('.sh-nb-big')); pg.click('.sh-nb-go .sh-cta'); until(pg, OPEN); check('left empty it takes the name of its subject', ev('book().title') == 'Mathematics'); ev('closeBook()'); w(1500)
    # the pages of a subject and a topic: the picture moves once
    pg.click('#shell .sh-tab >> text=School'); w(300); pg.click('.sh-mathtile'); w(600); check('the sculpture of the subject moves', ev("(()=>{const m=document.querySelector('.sh-heropic .mv');return !!m&&m.complete&&m.naturalWidth>100})()")); check('the bar stays, on School', ev("document.querySelector('.sh-tab.on').innerText.trim()") == 'School')
    c.close(); b.close()

if __name__ == '__main__':
    P = dict(books=books, home=home, find=find, rest=rest); errs = []
    with sync_playwright() as p:
        def new(px, args=(), at=None):
            b = p.chromium.launch(args=list(args)); c = b.new_context(viewport={'width': px, 'height': 800}, has_touch=True, is_mobile=True, device_scale_factor=2 if PIC else 1, timezone_id=os.environ.get('TZ') or 'Africa/Lagos'); at and c.add_init_script(AT % at)
            pg = c.new_page(); pg.set_default_timeout(8000); pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto(URL); enter(pg); return b, c, pg, pg.evaluate, pg.wait_for_timeout
        for n in sys.argv[1:] or P: P[n](new)
    check('no errors', not errs, errs[:3]); print(f'{len(fails)} FAILED: {fails}' if fails else 'ALL PASSED'); sys.exit(1 if fails else 0)
