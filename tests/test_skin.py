"""The new look (0.31.0, docs/design/brand.md): the notebook opens smoothly, Home follows the clock, the themes and letters are kept, and the
notebook's two looks are one notebook: every key, tab, dot and button in both, in its place, and the writing the same size.
Run: tools/build_www.sh <node_modules> && python3 tests/test_skin.py"""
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
def check(name, ok, info=''):
    print(('ok   ' if ok else 'FAIL ') + name + (f'  [{info}]' if info != '' else ''))
    if not ok: fails.append(name)
OPEN = "S.screen==='book2' && !!document.querySelector('#stage') && !document.querySelector('#shell .sh-fly')"
AT = lambda h: "(()=>{const D=Date,off=new D(2026,11,28,%d,30).getTime()-D.now();class X extends D{constructor(...a){if(a.length)super(...a);else super(D.now()+off)}static now(){return D.now()+off}};window.Date=X})()" % h
CON = """sel=>{const L=c=>{const a=c.map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*a[0]+.7152*a[1]+.0722*a[2]},P=s=>{const m=s.match(/[\\d.]+/g).map(Number);if(s.startsWith('color('))return[...m.slice(0,3).map(v=>v*255),m[3]??1];return[m[0],m[1],m[2],m[3]??1]};
  const bg=e=>{let st=[];for(let x=e;x;x=x.parentElement){const c=P(getComputedStyle(x).backgroundColor);if(c[3]>0)st.push(c);if(c[3]>=1)break}let o=[255,255,255];for(const c of st.reverse())o=o.map((v,i)=>c[i]*c[3]+v*(1-c[3]));return o};
  const bad=[];for(const e of document.querySelectorAll(sel)){if(!e.offsetParent||e.closest('.bk,.sh-today,.sh-brass,.sh-carved,.sh-tab.on,.sh-newslot,.sh-mini,.sh-face>span,[disabled],[aria-disabled=true]'))continue;if(![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))continue;let o=1;for(let x=e;x;x=x.parentElement)o*=+getComputedStyle(x).opacity;if(o<.9)continue;const c=getComputedStyle(e),f=P(c.color),b=bg(e),a=L(f.slice(0,3).map((v,i)=>v*f[3]+b[i]*(1-f[3]))),d=L(b),r=(Math.max(a,d)+.05)/(Math.min(a,d)+.05);if(r<(parseFloat(c.fontSize)>=22?3:4.2))bad.push(e.textContent.trim().slice(0,24)+' '+r.toFixed(1))}return [...new Set(bad)]}"""

with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    def app(hour=None, w_=390, **kw):
        c = b.new_context(viewport={'width': w_, 'height': 800}, has_touch=True, is_mobile=True, **kw)
        if hour is not None: c.add_init_script(AT(hour))
        pg = c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto(URL); enter(pg); return c, pg, pg.evaluate, pg.wait_for_timeout

    # ---- Home follows the clock
    icons = {}
    for h, want, dark in ((2, 'i_moon', True), (5, 'i_dawn', None), (12, 'i_sun', False), (18, 'i_dusk', None), (22, 'i_moon', True)):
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
    for face in ('paper', 'adire', 'harmattan', 'zobo'):
        for md in ('light', 'dark'):
            ev("([f,m])=>{DATA.look={face:f};DATA.mode=m;render()}", [face, md]); w(330); bad = {}
            for tab in ('Home', 'Library', 'School', 'Classroom'):
                pg.click(f'#shell .sh-tab >> text={tab}'); w(330); bad[tab] = ev(CON, '#shell *')
            ev("SHELL.back()"); w(100); pg.click('#shell .sh-tab >> text=Home'); w(80); pg.click('#shell [aria-label="Settings"]'); w(330); bad['Settings'] = ev(CON, '#shell .sh-panel *')
            pg.click('#shell .sh-panel >> text=Appearance'); w(330); bad['Appearance'] = ev(CON, '#shell .sh-panel:last-child *')
            ev("SHELL.back()"); w(60); ev("SHELL.back()"); w(200); bad = {k: v[:6] for k, v in bad.items() if v}
            check(f'{face} {md}: everything can be read', not bad, bad)

    # ---- the choices on Appearance: taken at once, saved, and back after a restart
    pg.click('#shell [aria-label="Settings"]'); w(330); pg.click('#shell .sh-panel >> text=Appearance'); w(330)
    pg.click('.sh-face:has-text("Zobo")'); pg.click('.sh-type:has-text("Atelier")'); pg.click('#shell [aria-label="The greeting on Home"] >> text=Gloock'); pg.click('#shell [aria-label="Reading a lesson"] >> text=Literata')
    pg.click('#shell [aria-label="Strong colour"] >> text=Plum'); pg.click('#shell [aria-label="The sky on Home"] >> text=No sky'); pg.click('#shell [aria-label="Light or dark"] >> text=Light'); w(100)
    look = {'face': 'zobo', 'type': 'atelier', 'hello': 'gloock', 'read': 'lit', 'accent': 'plum', 'sky': 0}
    got = ev('DATA.look'); check('every choice is saved', all(got.get(k) == v for k, v in look.items()), got)
    ev('flush()'); w(500); pg.reload(); enter(pg); w(200)
    got = ev('DATA.look'); check('... and is there after a restart', all(got.get(k) == v for k, v in look.items()), got)
    check('the greeting is in its letters, with no sky behind it', 'Gloock' in ev("getComputedStyle(document.querySelector('.sh-greet')).fontFamily") and ev("document.querySelector('.sh-sky').hidden"))
    check('the letters are in the app (no internet)', ev("(async()=>{const f=[...document.fonts].map(x=>x);const r=await Promise.all(['Gloock','Literata','Schibsted Grotesk','Newsreader'].map(n=>document.fonts.load('20px \"'+n+'\"')));return r.every(x=>x.length>0)})()"))
    ev("DATA.look={face:'x',accent:7,type:null,hello:'<b>',read:{},nb:'?'};render()"); w(200)
    check('nonsense in the saved look counts as the first of each', ev("document.documentElement.dataset.skin") == 'new' and ev("getComputedStyle(document.documentElement).getPropertyValue('--bg').trim().toLowerCase()") == '#f5f5f3')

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
