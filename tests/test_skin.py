"""The new look (0.31.0, docs/design/brand.md): the notebook opens smoothly, Home follows the clock, the themes and letters are kept, and the
notebook's two looks are one notebook: every key, tab, dot and button in both, in its place, and the writing the same size.
Run: tools/build_www.sh <node_modules> && python3 tests/test_skin.py [colours|rest]   (colours: every screen in every theme; both when nothing is said)"""
import functools, http.server, json, pathlib, sys, threading
from playwright.sync_api import sync_playwright
from sfenter import enter, until
root = pathlib.Path(__file__).resolve().parent.parent / 'build/www'
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(root)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/index.html'
fails = []
PART = sys.argv[1] if len(sys.argv) > 1 else ''
def check(name, ok, info=''):
    print(('ok   ' if ok else 'FAIL ') + name + (f'  [{info}]' if info != '' else ''))
    if not ok: fails.append(name)
OPEN = "S.screen==='book2' && !!document.querySelector('#stage') && !document.querySelector('#shell .sh-fly')"
AT = lambda h: "(()=>{const D=Date,off=new D(2026,11,28,%d,30).getTime()-D.now();class X extends D{constructor(...a){if(a.length)super(...a);else super(D.now()+off)}static now(){return D.now()+off}};window.Date=X})()" % h
# the words in a bubble stand on a drawing (its white is an SVG), which this cannot see: they are left out, and looked at by eye
CON = """sel=>{const L=c=>{const a=c.map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*a[0]+.7152*a[1]+.0722*a[2]},P=s=>{const m=s.match(/[\\d.]+/g).map(Number);if(s.startsWith('color('))return[...m.slice(0,3).map(v=>v*255),m[3]??1];return[m[0],m[1],m[2],m[3]??1]};
  const bg=e=>{let st=[];for(let x=e;x;x=x.parentElement){const c=P(getComputedStyle(x).backgroundColor);if(c[3]>0)st.push(c);if(c[3]>=1)break}let o=[255,255,255];for(const c of st.reverse())o=o.map((v,i)=>c[i]*c[3]+v*(1-c[3]));return o};
  const bad=[];for(const e of document.querySelectorAll(sel)){if(!e.offsetParent||e.closest('.am-bubs b,.bk,.sh-today,.sh-brass,.sh-carved,.sh-tab.on,.sh-newslot,.sh-mini,.sh-face>span,.sh-mathtile,.sh-watch.board,.sh-boardmini,.sh-seg [aria-checked=true],[disabled],[aria-disabled=true]'))continue;if(![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))continue;let o=1;for(let x=e;x;x=x.parentElement)o*=+getComputedStyle(x).opacity;if(o<.9)continue;const c=getComputedStyle(e),f=P(c.color),b=bg(e),a=L(f.slice(0,3).map((v,i)=>v*f[3]+b[i]*(1-f[3]))),d=L(b),r=(Math.max(a,d)+.05)/(Math.min(a,d)+.05);if(r<(parseFloat(c.fontSize)>=22?3:4.2))bad.push(e.textContent.trim().slice(0,24)+' '+r.toFixed(1))}return [...new Set(bad)]}"""

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    def app(hour=None, w_=390, **kw):
        c = b.new_context(viewport={'width': w_, 'height': 800}, has_touch=True, is_mobile=True, **kw)
        if hour is not None: c.add_init_script(AT(hour))
        pg = c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto(URL); enter(pg); return c, pg, pg.evaluate, pg.wait_for_timeout

    # ---- Home follows the clock
    icons = {}
    for h, want, dark in () if PART == 'colours' else ((2, 'i_moon', True), (5, 'i_dawn', None), (12, 'i_sun', False), (18, 'i_dusk', None), (22, 'i_moon', True)):
        c, pg, ev, w = app(h)
        ic = ev("document.querySelector('.sh-date img').getAttribute('src')"); dk = ev("document.querySelector('.sh-today').classList.contains('dk')")
        check(f'at {h}:30 the picture is {want}' + ('' if dark is None else ', the sky is ' + ('dark' if dark else 'light')), want in ic and (dark is None or dk == dark), (ic, dk))
        if h == 12:
            top = ev("getComputedStyle(document.querySelector('.sh-today')).getPropertyValue('--s1')")
            pg.click('.sh-date'); w(1500)
            check('a touch on the sun lets the day pass', ev("getComputedStyle(document.querySelector('.sh-today')).getPropertyValue('--s1')") != top and ':' in pg.inner_text('.sh-date'), pg.inner_text('.sh-date'))
            pg.click('.sh-date'); w(150)
            check('a second touch brings back this hour', ev("getComputedStyle(document.querySelector('.sh-today')).getPropertyValue('--s1')") == top and 'December' in pg.inner_text('.sh-date'))
            ev("DATA.mode='day';render()"); check('With the day is light at noon', not ev("document.documentElement.hasAttribute('data-dark')"))
        if h == 22: ev("DATA.mode='day';render()"); check('With the day is dark at night', ev("document.documentElement.hasAttribute('data-dark')"))
        c.close()

    # ---- every theme, light and dark: the words can be read on every screen
    c, pg, ev, w = app(12)
    ev("SAFE_API.loadTestBook()"); until(pg, OPEN); ev("closeBook()"); w(900)
    for face in () if PART == 'rest' else ('paper', 'adire', 'harmattan', 'zobo'):
        for md in ('light', 'dark'):
            con = lambda sel: ev(CON, sel) and (w(500) or ev(CON, sel))   # a colour that is still fading is measured again
            ev("([f,m])=>{DATA.look={face:f};DATA.mode=m;render()}", [face, md]); w(330); bad = {}
            for tab in ('Home', 'Library', 'School', 'Class'):
                pg.click(f'#shell .sh-tab >> text={tab}'); w(330); bad[tab] = con('#shell *')
            ev("SHELL.back()"); w(100); pg.click('#shell .sh-tab >> text=Home'); w(80); pg.click('#shell [aria-label="Settings"]'); w(330); bad['Settings'] = con('#shell .sh-panel *')
            pg.click('#shell .sh-sets >> text=Look'); w(330); bad['Look'] = con('#shell .sh-panel:last-child *'); ev("SHELL.back()"); w(60)
            for x in ('Letters', 'Handwriting', 'Notebook', 'Tools', 'Classroom', 'Amani', 'Copies', 'On this phone', 'The app'):
                pg.click(f'#shell .sh-sets button:has(b:text-is("{x}"))'); w(120); bad[x] = con('#shell .sh-panel:last-child *'); ev("SHELL.back()"); w(60)
            ev("SHELL.back()"); w(80); pg.click('#shell .sh-plus'); w(200); bad['＋'] = con('#shell .sh-bsheet *'); pg.click('#shell .sh-plusitem >> text=New notebook'); w(330); bad['New notebook'] = con('#shell .sh-newbook *'); ev("SHELL.back()")
            pg.click('#shell .sh-tab >> text=School'); w(250); pg.click('#shell .sh-mathtile'); w(330); bad['Mathematics'] = con('#shell .sh-overpic *'); pg.click('#shell .sh-topicgo >> text=Quadratic equations'); w(500); bad['Topic'] = con('#shell .sh-panel:last-child .sh-overpic *'); pg.click('#shell .sh-lescard'); w(330); bad['Lesson'] = con('#shell .sh-panel:last-child *'); pg.click('#shell .sh-part >> nth=1'); w(400); bad['Part'] = con('#shell .sh-panel:last-child *')
            for _ in range(5): ev("SHELL.back()")
            w(150); bad = {k: v[:6] for k, v in bad.items() if v}
            check(f'{face} {md}: everything can be read', not bad, bad)

    if PART == 'colours': print(f'{len(fails)} FAILED' if fails else 'ALL PASS'); sys.exit(bool(fails))

    # ---- the choices on Appearance: taken at once, saved, and back after a restart
    pg.click('#shell [aria-label="Settings"]'); w(330); pg.click('#shell .sh-sets >> text=Look'); w(330); pg.click('.sh-face:has-text("Zobo")')
    pg.click('#shell [aria-label="Strong colour"] >> text=Plum'); pg.click('#shell [role=switch][aria-label="The sky on Home"]'); pg.click('#shell [aria-label="Light or dark"] >> text=Light'); w(100)
    ev("SHELL.back()"); w(200); pg.click('#shell .sh-sets >> text=Letters'); w(330); pg.click('.sh-type:has-text("Atelier")'); pg.click('#shell [aria-label="The greeting on Home"] >> text=Gloock'); pg.click('#shell [aria-label="Reading a lesson"] >> text=Literata'); w(100)
    look = {'face': 'zobo', 'type': 'atelier', 'hello': 'gloock', 'read': 'lit', 'accent': 'plum', 'sky': 0}
    got = ev('DATA.look'); check('every choice is saved', all(got.get(k) == v for k, v in look.items()), got)
    ev('flush()'); w(500); pg.reload(); enter(pg); w(200)
    got = ev('DATA.look'); check('... and is there after a restart', all(got.get(k) == v for k, v in look.items()), got)
    check('the greeting is in its letters, with no sky behind it', 'Gloock' in ev("getComputedStyle(document.querySelector('.sh-greet')).fontFamily") and ev("document.querySelector('.sh-sky').hidden"))
    check('the letters are in the app (no internet)', ev("(async()=>{const f=[...document.fonts].map(x=>x);const r=await Promise.all(['Gloock','Literata','Schibsted Grotesk','Newsreader'].map(n=>document.fonts.load('20px \"'+n+'\"')));return r.every(x=>x.length>0)})()"))
    ev("DATA.look={face:'x',accent:7,type:null,hello:'<b>',read:{},nb:'?'};render()"); w(200)
    check('nonsense in the saved look counts as the first of each', ev("document.documentElement.dataset.skin") == 'new' and ev("getComputedStyle(document.documentElement).getPropertyValue('--bg').trim().toLowerCase()") == '#f5f5f3')

    # ---- Settings in the brand's own arrangement: cards, a page for each matter, a search; and nothing he could set before is gone
    ev("DATA.look={};DATA.mode='light';DATA.ink={...DATA.ink,on:1};render()"); pg.click('#shell [aria-label="Settings"]'); w(330)
    check('eleven cards, each with its picture, and none of the old list of rows', pg.locator('#shell .sh-sets button img').count() == 11 and pg.locator('#shell .sh-panel .sh-row').count() == 0)
    WANT = {'Look': ['Theme', 'Light or dark', 'Strong colour', 'The sky on Home'], 'Letters': ['Letters', 'The greeting on Home', 'Reading a lesson'],
            'Handwriting': ['Handwriting', 'Smaller writing', 'Larger writing', 'The hand', 'Show the hand', 'Hand size', 'Writing hand', 'Speed', 'Pace', 'InkHand drawing'], 'Notebook': ['Your notebook', 'The keyboard', 'The Night Dial', 'The page', 'Turning a page', 'Words while you write'],
            'Tools': ['Calculator design', 'Angles', 'Decimal places', 'Rough paper', 'How wide it opens', 'Shapes are drawn', 'Unit to start with', 'Size on the page', 'Corner names', 'Drawn with a finger'], 'Classroom': ['Teach me on', 'Her voice', 'Speed'],
            'Amani': ['She speaks up', 'In a bubble', 'Hear from her now', 'She answers with', 'How she teaches', 'What she remembers', 'AI keys'], 'Copies': ['Save a copy of all', 'Send a copy', 'Open a saved copy', 'Daily copies on this phone', 'Recently deleted'], 'Messages': ['When something is ready', 'Amani, once a day', 'At what time'], 'On this phone': ['Download every topic', 'Make every class', 'Look for newer lessons'], 'The app': ['Updates', 'Watch the welcome again', 'Load test notebook', 'Load stress notebook', 'Key speed']}
    if ev('APP_CHANNEL') != 'test': WANT['The app'] = ['Updates', 'Watch the welcome again', 'Show me round a notebook']   # the rows for testing are only in the test app
    for x, names_ in WANT.items():
        pg.click(f'#shell .sh-sets button:has(b:text-is("{x}"))'); w(250); t = pg.inner_text('#shell .sh-panel:last-child'); gone = [n for n in names_ if n not in t and not pg.locator(f'#shell .sh-panel:last-child [aria-label="{n}"]').count()]
        check(f'Settings, {x}: all of it is here', not gone, gone); ev("SHELL.back()"); w(80)
    pg.fill('#shell [aria-label="Find a setting"]', 'decimal'); w(100); pg.click('#shell .sh-row >> text=Decimal places'); w(300); check('the search leads to it', pg.locator('#sh-set-tools').count() == 1)
    pg.click('#shell [aria-label="Decimal places"] >> text=4'); pg.click('#shell [aria-label="Rough paper"] >> text=Dotted'); pg.click('#shell [aria-label="Unit to start with"] >> text=None'); check('what is chosen here is what the page uses', ev("[DATA.calc.dp,DATA.rgpaper,DATA.shapes.unit]") == [4, 'dotted', ''], ev("[DATA.calc,DATA.rgpaper,DATA.shapes]"))
    ev("SHELL.back()"); w(60); ev("SHELL.back()"); w(60); pg.click('#shell .sh-me') if pg.locator('#shell .sh-me').count() else None; ev("SHELL.back()"); ev("SHELL.back()"); w(200)
    ev("DATA.ink={...DATA.ink,on:0};DATA.lib={wall:'classic',wood:'classic',plate:'brass',space:'roomy'};SHELL.refresh()"); pg.click('#shell .sh-tab >> text=Library'); w(300); check('a library he never dressed gets the new shelves', 'tx-walnut' in ev("document.querySelector('.sh-library .sh-niche').style.background"))
    ev("DATA.lib={wall:'navy',wood:'classic',plate:'brass',space:'roomy'};SHELL.refresh()"); w(200); check('one he did dress keeps his', 'tx-navy' in ev("document.querySelector('.sh-library .sh-niche').style.background")); pg.click('#shell .sh-tab >> text=Home'); w(200)

    # ---- one notebook, two looks
    ev("DATA.look={};DATA.mode='light';render()"); bid = ev("DATA.books[0].id")
    ev(f"SHELL.openBook({bid},0)"); until(pg, OPEN); w(300)
    R = "s=>[...document.querySelectorAll(s)].filter(e=>e.offsetParent).map(e=>{const r=e.getBoundingClientRect();return [e.dataset.k||e.dataset.do||e.dataset.t||e.dataset.lk||e.getAttribute('aria-label')||e.textContent.trim(),Math.round(r.left+r.width/2),Math.round(r.top+r.height/2)]})"
    def facts():
        o = {'writing': ev("[...document.querySelectorAll('#page .blk')].map(e=>[e.style.left,e.style.top,e.offsetWidth,e.offsetHeight].join()).join(';')"), 'page': ev("(()=>{const r=document.querySelector('#page').getBoundingClientRect();return [r.left,r.top,r.width].map(Math.round)})()")}
        ev('S.kb=true;render()'); w(150); o['tools'] = ev(R, '.tools button')
        o['tabs'] = ev(R, '#kb .tscroll button'); o['keys'] = {}
        for t in range(len(o['tabs'])):
            ev(f"document.querySelectorAll('#kb .tscroll button')[{t}].click()"); w(60); o['keys'][t] = ev(R, '#kb .k')
        ev("document.querySelectorAll('#kb .tscroll button')[0].click();S.kb=false;render()"); w(100); return o
    ev("DATA.look={nb:'new'};render()"); w(200); new = facts(); ev("DATA.look={nb:'old'};render()"); w(200); old = facts()
    # the Night Dial (KEYS-S1): the same keys, in both looks and any theme
    for lk, was in (('new', new), ('old', old)):
        ev(f"DATA.look={{nb:'{lk}',keys:'dial'}};render()"); w(200); d = facts(); ev('S.kb=true;render()'); w(120)
        moved = [t for t in was['keys'] if [k[0] for k in was['keys'][t]] != [k[0] for k in d['keys'][t]] or any(abs(x[1] - y[1]) > 1 or abs(x[2] - y[2]) > 1 for x, y in zip(was['keys'][t], d['keys'][t]))]
        check(f'the Night Dial, {lk} look: not a key moved, the writing neither', not moved and d['writing'] == was['writing'] and [t[0] for t in d['tools']] == [t[0] for t in was['tools']], moved)
        col = ev("(()=>{const c=k=>getComputedStyle(document.querySelector('#kb .k[data-k=\"'+k+'\"]'));const o=[];for(const th of ['harmattan','x']){DATA.look={...DATA.look,face:th};render();o.push(getComputedStyle(document.querySelector('#kb')).backgroundColor,c('=').backgroundColor,c('7').color)}return [...new Set(o)]})()")
        check(f'the Night Dial, {lk} look: black, orange and white', col == ['rgb(27, 27, 29)', 'rgb(255, 149, 0)', 'rgb(255, 255, 255)'], col)
        dim = ev("""(()=>{const rgb=s=>s.match(/[\\d.]+/g).map(Number),lum=c=>{const [r,g,b]=c.map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b};const out=[];for(const b of document.querySelectorAll('#kb .tscroll button')){b.click();for(const k of document.querySelectorAll('#kb .k,#kb .tscroll button')){const s=getComputedStyle(k),bg=rgb(s.backgroundColor),f=lum(rgb(s.color)),g=lum(bg.length>3&&bg[3]===0?[27,27,29]:bg);const r=(Math.max(f,g)+.05)/(Math.min(f,g)+.05);if(r<4.5)out.push([k.dataset.k||k.textContent,+r.toFixed(1)])}}document.querySelector('#kb .tscroll button').click();return out})()""")
        check(f'the Night Dial, {lk} look: every key can be read', not dim, dim[:8]); ev('S.kb=false;render()')
    ev("DATA.look={nb:'old'};render()"); w(100)
    tall = {}
    for lk in ('old', 'new'):
        ev(f"DATA.look={{nb:'{lk}'}};render()"); w(150)
        for sk in ('slip', 'dial'):
            ev(f"DATA.calc={{...(DATA.calc||{{}}),skin:'{sk}'}};DESK.act('calc')"); until(pg, "S.calc==='open'"); w(450)
            for md in ('basic', 'sci', 'smart'):
                ev(f"(document.querySelector('#calc [data-cx=\"mode {md}\"]')||(document.querySelector('#calc [data-cx=menu]').click(),document.querySelector('#calc [data-cx=\"mode {md}\"]'))).click()"); w(250); tall[lk, sk, md] = ev("Math.round(document.querySelector('.cx').getBoundingClientRect().height)")
            ev("CALC.close(true);render()"); w(150)
    ev("DATA.look={nb:'old'};render()"); w(200)
    high = {k[1:]: (tall['old', *k[1:]], v) for k, v in tall.items() if k[0] == 'new' and v > tall['old', *k[1:]] + 1}; check('the calculator covers no more of the page than before', not high and len(tall) == 12, high)
    dif = [(x, y) for x, y in zip(new['writing'].split(';'), old['writing'].split(';')) if x != y]
    check('the writing is the same size, in the same places', not dif and len(new['writing']) > 50, dif[:5]); check('the page is as wide', new['page'] == old['page'], (new['page'], old['page']))
    names = lambda l: [x[0] for x in l]; far = lambda a, b_: [(x, y) for x, y in zip(a, b_) if abs(x[1] - y[1]) > 6 or abs(x[2] - y[2]) > 12]
    check('the bar of tools holds the same buttons, dots and undo and redo, in the same places', len(new['tools']) >= 10 and names(new['tools']) == names(old['tools']) and not far(new['tools'], old['tools']), (names(new['tools']), far(new['tools'], old['tools'])[:4]))
    check('the same tabs in the same order', len(new['tabs']) >= 5 and names(new['tabs']) == names(old['tabs']), (names(new['tabs']), names(old['tabs'])))
    for t in new['keys']: check(f"tab {new['tabs'][t][0]}: the same keys in the same places", names(new['keys'][t]) == names(old['keys'][t]) and not far(new['keys'][t], old['keys'][t]), (len(new['keys'][t]), far(new['keys'][t], old['keys'][t])[:4]))
    check('as it was: the old green is back in the notebook only', ev("getComputedStyle(document.querySelector('#app')).getPropertyValue('--forest').trim().toLowerCase()") == '#153c32' and ev("getComputedStyle(document.querySelector('#shell')).getPropertyValue('--forest').trim().toLowerCase()") == '#2b3fd0')
    ev("DATA.look={nb:'new'};S.kb=true;render()"); w(150)
    blur = ev("[...document.querySelectorAll('#app *')].filter(e=>e.offsetParent&&getComputedStyle(e).backdropFilter!=='none').map(e=>e.className)")
    check('nothing over the page blurs it while he writes (speed)', not blur, blur)
    c.close()

    # ---- the notebook opens and closes smoothly: only transform and opacity move, and the page is there when the cover is
    c, pg, ev, w = app(12); ev("SAFE_API.loadTestBook()"); until(pg, OPEN); w(300); ev('closeBook()'); w(1000)
    WATCH = """(()=>{const o=window.__f={gap:[],props:[],t:performance.now(),end:0};let l=performance.now();const seen=new Set();const f=t=>{const y=!!document.querySelector('#shell .sh-fly');if(y){o.gap.push(t-l);for(const a of document.getAnimations()){const k=a.effect&&a.effect.target&&a.effect.target.closest('.sh-flylayer');if(k)for(const fr of a.effect.getKeyframes())for(const p of Object.keys(fr))if(!['offset','computedOffset','easing','composite'].includes(p))seen.add(p)}}l=t;if(!y&&o.gap.length&&!o.end){o.end=t-o.t;o.props=[...seen];return}if(t-o.t<5000)requestAnimationFrame(f)};requestAnimationFrame(f)})()"""
    ev(WATCH); pg.click('#shell .sh-continue-book'); until(pg, OPEN); w(100); f = ev('window.__f')
    check('opening: only transform and opacity move', f['props'] and set(f['props']) <= {'transform', 'opacity'}, f['props'])
    check('opening takes less than a second', 0 < f['end'] < 1000, round(f['end']))
    check('the page is drawn when the book has opened', ev("document.querySelectorAll('#page .blk').length") > 3)
    ev(WATCH); ev('closeBook()'); until(pg, "S.screen==='home'&&window.__f.end>0"); f = ev('window.__f')
    check('closing: the same, in less than a second', f['props'] and set(f['props']) <= {'transform', 'opacity'} and f['end'] < 1000, (f['props'], round(f['end'])))
    check('Home stands still when he comes back', ev("[...document.getAnimations()].filter(a=>a.effect.target&&a.effect.target.matches&&a.effect.target.matches('.sh-view')).length") == 0)
    c.close()
    # a very narrow phone: the bar's words fit
    c, pg, ev, w = app(12, 320)
    cut = ev("[...document.querySelectorAll('.sh-tab')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.textContent)"); check('on a 320 px phone the four names fit in the bar', not cut, cut); c.close()
    check('no page errors', not errs, errs[:3]); b.close()
srv.shutdown()
print('\n' + ('ALL PASS' if not fails else f'{len(fails)} FAILED: ' + ', '.join(fails)))
sys.exit(1 if fails else 0)
