"""The new shell: splash, welcome tour, Appearance and themes, checked on what is drawn.
Run: tools/ci_web.sh && python3 tests/test_shell.py"""
import functools, http.server, io, os, pathlib, threading, time
from PIL import Image
from playwright.sync_api import sync_playwright
from sfenter import enter, until
root = pathlib.Path(__file__).resolve().parent.parent / 'build/www'
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(root)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/index.html'
shots = os.environ.get('SHOTS')
fails = []
def check(name, ok):
    print(('ok   ' if ok else 'FAIL ') + name)
    if not ok: fails.append(name)

def pixel(pg, x, y):
    """The colour actually drawn at (x, y), as (r, g, b)."""
    return Image.open(io.BytesIO(pg.screenshot())).convert('RGB').getpixel((x, y))

def near(a, b, tol=6):
    return all(abs(p - q) <= tol for p, q in zip(a, b))

def hexrgb(h):
    h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))

BACK = 'window.Capacitor={Plugins:{App:{addListener(n,cb){if(n=="backButton")window.__back=cb},exitApp(){window.__exited=1}}}};'

with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport={'width': 384, 'height': 800}, has_touch=True, is_mobile=True)
    c.add_init_script(BACK)
    pg = c.new_page(); w = pg.wait_for_timeout; ev = pg.evaluate
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    shot = lambda n: shots and pg.screenshot(path=f'{shots}/{n}.png')

    # ---------- splash ----------
    pg.goto(URL); t0 = time.monotonic(); w(250)
    check('the splash is drawn at once', ev("!!document.querySelector('#shell .sh-splash')"))
    check('the plain start cover is gone once the splash is drawn', ev("!document.querySelector('#boot')"))
    check('the splash says StudyFolio', ev("document.querySelector('.sh-splash-name').textContent") == 'StudyFolio')
    w(900); shot('splash')
    top = pixel(pg, 192, 20)
    check('the splash background is deep green', top[1] > top[0] and top[1] > top[2] and sum(top) < 150)
    bx = ev("(()=>{const r=document.querySelector('.sh-splash-book img').getBoundingClientRect();return [r.width,r.height,r.left+r.width/2]})()")
    check('the gold book is 220 px wide and centred', abs(bx[0] - 220) < 1 and abs(bx[2] - 192) < 1)
    check('the book picture has loaded', ev("document.querySelector('.sh-splash-book img').naturalWidth") > 0)
    gold = Image.open(io.BytesIO(pg.screenshot())).convert('RGB').crop((100, 230, 290, 360))
    check('the book is drawn in gold', any(r > 170 and g > 130 and bb < 120 for r, g, bb in list(gold.getdata())))
    ev('window.__back()')
    check('back does nothing on the splash', ev('SHELL.phase()') == 'splash' and not ev('!!window.__exited'))

    # ---------- welcome tour (first run) ----------
    until(pg, "SHELL.phase()==='tour'", 5000)
    check('the splash takes under 3 seconds', time.monotonic() - t0 < 3)
    w(700)
    check('the welcome tour shows on the first run', ev("!!document.querySelector('.sh-tour')"))
    title = lambda: ev("document.querySelector('.sh-sheet h1').textContent")
    check('slide 1 title', title() == 'Think clearly. Learn deeply.')
    check('all three pictures loaded', ev("Promise.all(['img/art/desk.webp','img/art/hand.webp','img/art/books.webp'].map(s=>new Promise(r=>{const i=new Image();i.onload=()=>r(i.naturalWidth>0);i.onerror=()=>r(false);i.src=s}))).then(a=>a.every(Boolean))"))
    shot('tour1')
    # the writing sits on the left and right pages of the picture (inside the visible picture, not under the sheet)
    hero = ev("(()=>{const r=document.querySelector('.sh-hero').getBoundingClientRect();return [r.top,r.bottom]})()")
    sheet_top = ev("document.querySelector('.sh-sheet').getBoundingClientRect().top")
    for sel in ['.sh-desk-left', '.sh-desk-right']:
        r = ev(f"(()=>{{const r=document.querySelector('{sel}').getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]}})()")
        check(f'{sel} writing is on screen above the sheet', r[0] >= 0 and r[2] <= 384 and r[1] >= hero[0] and r[3] < sheet_top)
    # the ink is navy on paper: sample under the first written line
    r = ev("(()=>{const r=document.querySelector('.sh-desk-right>div').getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]})()")
    crop = Image.open(io.BytesIO(pg.screenshot())).convert('RGB').crop(tuple(round(v) for v in r))
    check('the handwriting is drawn in navy ink', any(bb > r_ + 25 and r_ < 110 for r_, g_, bb in crop.getdata()))
    pg.click('.sh-next'); w(700)
    check('Next goes to slide 2', title() == 'Work through every idea.')
    check('slide 2 has the check card', ev("!!document.querySelector('.sh-check')"))
    pen = ev("(()=>{const r=document.querySelector('.sh-pencil').getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]})()")
    check('the pencil working is on the page, above the sheet', pen[0] >= 0 and pen[2] <= 384 and pen[3] < sheet_top)
    shot('tour2')
    ev('window.__back()'); w(500)
    check('back goes to the previous slide', title() == 'Think clearly. Learn deeply.')
    # swipe left with a finger
    pg.mouse.move(300, 300); pg.mouse.down(); pg.mouse.move(200, 305, steps=4); pg.mouse.move(80, 310, steps=4); pg.mouse.up(); w(600)
    check('swiping left goes to the next slide', title() == 'Work through every idea.')
    pg.click('.sh-next'); w(700)
    check('slide 3 title', title() == 'Keep knowledge within reach.')
    check('slide 3 has no Skip, only Get started', not ev("!!document.querySelector('.sh-skip')") and 'Get started' in ev("document.querySelector('.sh-next').textContent"))
    check('slide 3 names the books', ev("document.querySelector('.sh-plate-maths').textContent").startswith('Mathematics'))
    shot('tour3')
    pg.click('text=Get started'); w(500)
    check('Get started opens Home', ev('SHELL.phase()') == 'app' and ev('S.screen') == 'home' and ev("!!document.querySelector('#shell .sh-home')"))
    check('the old app screen stays hidden until a notebook opens', ev("document.querySelector('#app').hidden"))
    w(400)
    pg.reload(); w(200)
    until(pg, "SHELL.phase()!=='splash'", 5000)
    check('the tour shows only once', ev('SHELL.phase()') == 'app')
    enter(pg)

    # ---------- themes ----------
    check('new installs start on Forest, light', ev('[DATA.theme,DATA.mode]') == ['forest', 'light'])
    check('Home is drawn on the Paper of the new look', near(pixel(pg, 4, 780), hexrgb('#F5F5F3')))
    pg.click('#shell [aria-label="Settings"]'); w(400)
    pg.click('#shell .sh-sets >> text=Look'); w(500); shot('appearance')
    check('Appearance opens over Settings', ev("document.querySelectorAll('#shell .sh-panel').length") == 2)
    check('it lists four themes', ev("document.querySelectorAll('.sh-face').length") == 4)
    cases = [('Adire', 'Light', '#E3EAF7'), ('Harmattan', 'Dark', None), ('Zobo', 'Light', None), ('Paper', 'Dark', '#000000')]
    for theme, mode, bg in cases:
        pg.click(f'.sh-face:has-text("{theme}")'); pg.click(f'#shell [aria-label="Light or dark"] >> text={mode}'); w(300)
        want = hexrgb(bg) if bg else [int(x) for x in ev("getComputedStyle(document.querySelector('#shell .sh-panel:last-child')).backgroundColor.match(/\\d+/g).slice(0,3)")]
        check(f'{theme} {mode}: the panel is drawn in its colours', near(pixel(pg, 5, 780), want))
    shot('appearance-dark')
    ev('window.__back()'); w(400)
    check('back closes Appearance and leaves Settings', ev("document.querySelectorAll('#shell .sh-panel').length") == 1 and ev("document.querySelectorAll('.sh-face').length") == 0)
    check('the choice is saved', ev('[DATA.look.face,DATA.mode]') == ['paper', 'dark'])
    check('Settings is drawn in Paper dark', near(pixel(pg, 4, 790), hexrgb('#000000')))
    # InkHand is a handwriting choice; its hand's options show only when it is chosen
    pg.click('#shell .sh-sets >> text=Handwriting'); w(400)
    check('hand options are hidden until InkHand is chosen', pg.locator('#shell [aria-label="The hand"]').count() == 0)
    pg.click('#shell [aria-label="Handwriting"] >> text=InkHand'); w(250)
    check('choosing InkHand shows the hand, its size, side, speed, pace and way of drawing', ev('DATA.ink.on') == 1 and pg.locator('#shell .sh-panel:last-child [role="radiogroup"]').count() == 8)
    pg.click('#shell [aria-label="The hand"] >> text=Outline'); w(150); pg.click('#shell [aria-label="Writing hand"] >> text=Left'); w(150)
    check('the hand and side are saved', ev('[DATA.ink.skin,DATA.ink.left]') == ['line', 1])
    shot('settings-inkhand')
    pg.click('#shell [aria-label="Handwriting"] >> text=Kalam'); w(250)
    check('choosing a font turns InkHand off and keeps the hand', ev('[DATA.ink.on,DATA.ink.skin,DATA.hand]') == [0, 'line', "'Kalam'"] and pg.locator('#shell [aria-label="The hand"]').count() == 0)
    # the welcome can be watched again, from the splash to the last picture, and he is back where he asked for it
    ev('window.__back()'); w(300); pg.click('#shell .sh-sets >> text=The app'); w(400)
    def again(): pg.click('#shell >> text=Watch the welcome again'); w(300)
    again(); check('the splash comes again', ev('SHELL.phase()') == 'splash' and pg.locator('#shell .sh-splash').count() == 1)
    until(pg, "SHELL.phase()==='tour'", 5000); w(500); check('then the tour, from its first picture', pg.locator('#shell .sh-tour [aria-label="Step 1 of 3"]').count() == 1)
    pg.click('#shell .sh-next'); w(200); pg.click('#shell .sh-next'); w(200); pg.click('#shell >> text=Get started'); w(400)
    check('at its end he is back in Settings', ev('SHELL.phase()') == 'app' and pg.locator('#sh-set-app').count() == 1 and ev('DATA.tour') == 1)
    again(); until(pg, "SHELL.phase()==='tour'", 5000); w(400); ev('window.__back()'); w(300)
    check('Back leaves it too, not the app', ev('SHELL.phase()') == 'app' and pg.locator('#sh-set-app').count() == 1 and not ev('!!window.__exited'))
    # a notebook page at night
    ev('window.__back()'); w(300); ev('window.__back()'); w(400)
    pg.click('#shell .sh-plus'); w(400); pg.click('#shell >> text=New notebook'); w(500); pg.click('#shell >> text=Place on the'); w(1800)
    check('the notebook page is dark in dark mode', near(pixel(pg, 200, 500), hexrgb('#08090B'), 10))
    check('the writing is light in dark mode', ev("getComputedStyle(document.querySelector('#page')).color") == 'rgb(207, 216, 255)')
    shot('page-dark')
    ev("closeBook()"); w(1400)
    # Auto follows the phone
    ev("DATA.mode='auto'; render()"); pg.emulate_media(color_scheme='dark'); w(300)
    check('Auto is dark when the phone is dark', ev("document.documentElement.hasAttribute('data-dark')"))
    pg.emulate_media(color_scheme='light'); w(300)
    check('Auto is light when the phone is light', not ev("document.documentElement.hasAttribute('data-dark')"))
    check('no errors', not errs)
    if errs: print(errs[:5])
    c.close()

    # ---------- settings from the app before 0.7.0 (and themes from before 0.6.0) carry over ----------
    OLD = '''v=>new Promise(ok=>{const o=indexedDB.open('studyfolio');o.onupgradeneeded=()=>o.result.createObjectStore('kv');
      o.onsuccess=()=>{const t=o.result.transaction('kv','readwrite');t.objectStore('kv').put(v,'state');t.oncomplete=()=>{o.result.close();ok(1)}}})'''
    for old, mode, want in [('midnight', None, ['midnight', 'dark']), ('library', None, ['forest', 'dark']), ('ivory', None, ['forest', 'light']), ('cocoa', 'dark', ['cocoa', 'dark'])]:
        c2 = b.new_context(viewport={'width': 384, 'height': 800})
        p2 = c2.new_page(); p2.goto(URL.replace('index.html', 'version.json'))
        st = {'v': 6, 'books': [], 'uid': 1, 'theme': old, 'tour': 1, 'hand': "'Caveat'"}
        if mode: st['mode'] = mode
        p2.evaluate(OLD, st)
        p2.goto(URL); enter(p2)
        check(f'an old {old}{" " + mode if mode else ""} theme becomes {want[0]} {want[1]}', p2.evaluate('[DATA.theme,DATA.mode]') == want)
        check(f'the old handwriting choice is kept ({old})', p2.evaluate('DATA.hand') == "'Caveat'")
        c2.close()

    # ---------- the splash always ends, even if the first drawing fails ----------
    c5 = b.new_context(viewport={'width': 384, 'height': 800})
    p5 = c5.new_page(); p5.goto(URL); enter(p5)
    p5.evaluate("DATA.books=[{id:1,title:'Broken',pages:[[]]}]; flush()"); p5.wait_for_timeout(300)  # no cover or meta
    p5.reload(); until(p5, "SHELL.phase()!=='splash'", 6000)
    check('a notebook that cannot be drawn does not lock the app on the splash', p5.evaluate("SHELL.phase()") == 'app')
    c5.close()

    # ---------- every phone size: nothing cut off on the tour ----------
    for vw, vh in [(360, 640), (360, 800), (412, 915), (480, 1000)]:
        c3 = b.new_context(viewport={'width': vw, 'height': vh}, has_touch=True, is_mobile=True)
        p3 = c3.new_page(); e3 = []; p3.on('pageerror', lambda e: e3.append(str(e)))
        p3.goto(URL); until(p3, "SHELL.phase()==='tour'", 6000); p3.wait_for_timeout(900)
        for i in range(3):
            fit = p3.evaluate("""(()=>{const s=document.querySelector('.sh-sheet'),n=document.querySelector('.sh-next').getBoundingClientRect(),
              p=document.querySelector('.sh-sheet p').getBoundingClientRect();
              return {over:s.scrollHeight>s.clientHeight+1, next:n.bottom<=innerHeight&&n.right<=innerWidth, text:p.bottom<=n.top}})()""")
            check(f'{vw}x{vh} slide {i+1}: text and button fit', not fit['over'] and fit['next'] and fit['text'])
            if shots and i == 0: p3.screenshot(path=f'{shots}/tour-{vw}x{vh}.png')
            if i < 2: p3.click('.sh-next'); p3.wait_for_timeout(700)
        check(f'{vw}x{vh}: no errors', not e3)
        c3.close()

    # ---------- reduced motion: a short splash ----------
    c4 = b.new_context(viewport={'width': 384, 'height': 800}, reduced_motion='reduce')
    p4 = c4.new_page(); p4.goto(URL); t4 = time.monotonic()
    until(p4, "SHELL.phase()!=='splash'", 3000)
    check('with reduced motion the splash is short', time.monotonic() - t4 < 1.5)
    c4.close()
    b.close()
srv.shutdown()
print('FAILED: ' + ', '.join(fails) if fails else 'all passed')
raise SystemExit(1 if fails else 0)
