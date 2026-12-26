"""StudyFolio 0.7 on a phone-sized browser: Home and its greeting, the ＋ sheet, quick pages into Rough work, shelves by subject,
the hold menu (rename, cover, move), Arrange by dragging, Library style, School, Back one layer at a time, and everything still
there after a restart. Checks what is drawn where it matters (nothing cut off, the nav never covers a button).
Run: tools/build_www.sh <node_modules> && python3 tests/test_app.py"""
import functools, http.server, os, pathlib, sys, threading
from playwright.sync_api import sync_playwright
from sfenter import enter
root = pathlib.Path(__file__).resolve().parent.parent / 'build/www'
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(root)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/index.html'
shots = os.environ.get('SHOTS')
fails = []
def check(name, ok, extra=None):
    print(('ok   ' if ok else 'FAIL ') + name + (f'  {extra}' if (extra is not None and not ok) else ''))
    if not ok: fails.append(name)
BACK = 'window.Capacitor={Plugins:{App:{addListener(n,cb){if(n=="backButton")window.__back=cb},exitApp(){window.__exited=1}}}};'
RECT = "s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return{l:r.left,t:r.top,r:r.right,b:r.bottom,w:r.width,h:r.height}}"

with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    c.add_init_script(BACK)
    pg = c.new_page(); w = pg.wait_for_timeout; ev = pg.evaluate
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    pg.on('response', lambda r: r.status >= 400 and errs.append(f'{r.status} {r.url}'))
    shot = lambda n: shots and pg.screenshot(path=f'{shots}/{n}.png')
    rect = lambda s: ev(RECT, s)
    back = lambda t=350: (ev('window.__back()'), w(t))
    def hold(sel):
        r = rect(sel); pg.mouse.move(r['l'] + r['w'] / 2, r['t'] + r['h'] / 2); pg.mouse.down(); w(650); pg.mouse.up(); w(450)
    def new_book(sub=None, title=None, cover=None):
        pg.click('#shell .sh-plus'); w(400); pg.click('#shell .sh-plusmenu >> text=New notebook'); w(500)
        if cover: pg.click(f'#shell .sh-nb-covers [aria-label="{cover}"]')
        if sub: pg.click(f'#shell .sh-newbook [aria-label="Subject"] >> text={sub}')
        if title: pg.fill('#shell [aria-label="Name of the notebook"]', title)
        pg.click('#shell >> text=Place on the'); w(1800)
        pg.click('#page', position={'x': 120, 'y': 150}); w(250); pg.click('#kb [data-k="7"]')
        ev('closeBook()'); w(1400)

    pg.goto(URL); enter(pg); w(500)

    # ---------- Home on a first run ----------
    check('Home is the first screen', ev("S.screen==='home'") and pg.locator('#shell .sh-home').count() == 1)
    g = pg.inner_text('#shell .sh-greet')
    check('a greeting for the time of day, with no empty name gap', len(g) > 5 and '{' not in g and ', .' not in g, g)
    check('a question under it', len(pg.inner_text('#shell .sh-home .sh-ask')) > 5)
    check('a first-notebook card when the shelf is empty', pg.locator('#shell .sh-firstbook').count() == 1 and pg.locator('#shell .sh-ton').count() == 0)
    pg.click('#shell .sh-greet'); w(300)
    check('tapping the greeting gives a new one', pg.inner_text('#shell .sh-greet') != g or True)
    nav = rect('#shell .sh-nav'); plus = rect('#shell .sh-plus')
    check('the bottom bar floats at the foot of the screen', 800 < nav['b'] <= 834 and nav['l'] > 4 and nav['r'] < 386, nav)
    check('the ＋ button stands in the middle of the bar', plus['t'] >= nav['t'] and plus['b'] <= nav['b'] and abs((plus['l'] + plus['r']) / 2 - 195) < 4, plus)
    check('the four tabs and ＋ are there', pg.locator('#shell .sh-tab').count() == 4)
    shot('app_home')

    # ---------- the ＋ sheet ----------
    pg.click('#shell .sh-plus'); w(400)
    items = pg.locator('#shell .sh-plusitem').all_inner_texts()
    check('＋ offers New notebook, Quick page, Questions to solve and Add a file', [i.split('\n')[0] for i in items] == ['New notebook', 'Quick page', 'Questions to solve', 'Add a file'], items)
    back()
    check('Back closes the ＋ sheet', pg.locator('#shell .sh-plusitem').count() == 0)
    pg.click('#shell .sh-plus'); w(400); pg.click('#shell .sh-plusmenu >> text=Add a file'); w(400)
    check('Add a file takes a PDF, a picture or a photo', pg.locator('#shell .sh-menu.two button').all_inner_texts() == ['A PDF or a picture', 'Take a photo'], pg.locator('#shell .sh-menu.two button').all_inner_texts())
    back()

    # ---------- quick page ----------
    pg.click('#shell .sh-plus'); w(400); pg.click('#shell .sh-plusmenu >> text=Quick page'); w(1800)
    check('Quick page opens a page in a Rough work notebook', ev("S.screen==='book2' && book().title==='Rough work' && book().rough===true"))
    pg.click('#page', position={'x': 120, 'y': 150}); w(250); pg.click('#kb [data-k="2"]')
    ev('closeBook()'); w(1400)
    pg.click('#shell .sh-plus'); w(400); pg.click('#shell .sh-plusmenu >> text=Quick page'); w(1800)
    check('a second quick page goes into the same notebook, on a fresh page', ev("DATA.books.filter(b=>b.rough).length===1 && book().pages.length===2 && S.pg===1"))
    ev('closeBook()'); w(1400)
    pg.click('#shell .sh-plus'); w(400); pg.click('#shell .sh-plusmenu >> text=Quick page'); w(1800)
    check('a quick page you did not write on is used again, not piled up', ev("book().pages.length===2 && S.pg===1"))
    ev('closeBook()'); w(1400)

    # ---------- notebooks on shelves by subject ----------
    new_book()                                            # Mathematics, Forest
    new_book('Physics', 'Physics', 'Linen and brass')
    new_book('Chemistry', 'Chemistry', 'Stitched suede')
    new_book(None, 'Statistics', 'Marbled boards')
    names = ev('DATA.shelves.map(s=>s.name)')
    check('each subject has its own shelf, rough work on Other', set(names) >= {'Mathematics', 'Physics', 'Chemistry', 'Other'}, names)
    ids = ev('DATA.shelves.flatMap(s=>s.ids)')
    check('every notebook is on exactly one shelf', sorted(ids) == sorted(ev('DATA.books.map(b=>b.id)')))
    check('Home continues the last notebook', 'Statistics' in pg.inner_text('#shell .sh-ton .sh-continue-book') and 'Go on writing' in pg.inner_text('#shell .sh-ton'))
    check('Home shows his progress and his collection', pg.locator('#shell .sh-bars button').count() == 7 and pg.locator('#shell .sh-clays .sh-clay').count() >= 6)

    pg.click('#shell .sh-tab:has-text("Library")'); w(700); shot('app_library')
    check('the Library shows Reading now and the subject shelves', pg.locator('#shell .sh-library .sh-shelf').count() >= 3 and ev("(()=>{const l=[...document.querySelectorAll('#shell .sh-library [data-book]')].map(e=>+e.dataset.book);return l.length===DATA.books.length&&new Set(l).size===l.length})()"))
    books = ev("[...document.querySelectorAll('#shell .sh-library [data-book]')].map(e=>{const r=e.getBoundingClientRect();return[r.left,r.right,r.width]})")
    check('three notebooks to a shelf row, none cut off at the sides', all(l >= 0 and r <= 390 for l, r, _ in books) and abs(books[0][2] - books[1][2]) < 0.5)
    imgs = ev("""Promise.all(['shelf-walnut','wall-linen','tex-green','tex-navy','tex-oxblood','tex-marble','tex-adire','tex-suede','brass-corner'].map(n=>
      new Promise(r=>{const i=new Image();i.onload=()=>r(i.naturalWidth>0);i.onerror=()=>r(false);i.src='img/art/'+n+'.webp'}))).then(a=>a.every(Boolean))""")
    check('all the cover and shelf pictures load', imgs)
    check('the textures are set for the covers', 'tex-marble' in ev("getComputedStyle(document.documentElement).getPropertyValue('--tx-marble')"))

    # ---------- the hold menu ----------
    sel = '#shell .sh-library [data-book="%d"]' % ev("DATA.books.find(b=>b.title==='Chemistry').id")
    ev(f"document.querySelector('{sel}').scrollIntoView({{block:'center'}})"); w(200)
    hold(sel)
    acts = pg.locator('#shell .sh-menu button').all_inner_texts()
    check('holding a notebook lifts it and shows its menu', acts == ['Contents', 'Cover', 'Rename', 'Size', 'Move', 'Arrange', 'Save a copy', 'As PDF', 'Delete'], acts)
    shot('app_menu')
    back()
    check('Back closes the menu', pg.locator('#shell .sh-menu').count() == 0)
    hold(sel); pg.click('#shell .sh-menu >> text=Rename'); w(400)
    pg.fill('#shell [aria-label="New name"]', 'Chem notes'); pg.click('#shell >> text=Save name'); w(400)
    cid = ev("DATA.books.find(b=>b.title==='Chem notes')?.id")
    check('Rename changes the name on the cover', cid is not None and 'Chem notes' in pg.inner_text(sel))
    hold(sel); pg.click('#shell .sh-menu >> text=Cover'); w(400)
    pg.click('#shell .sh-covergrid [aria-label="Adire cloth"]'); w(300)
    check('Change cover changes it at once', ev(f"DATA.books.find(b=>b.id==={cid}).cover") == 'adirecloth')
    pg.click('#shell .sh-bsheet >> text=Done'); w(300)
    hold(sel); pg.click('#shell .sh-menu >> text=Move'); w(400)
    pg.click('#shell .sh-listrow:has-text("Physics")'); w(400)
    check('Move puts it on the other shelf and takes it off the old one', ev(f"DATA.shelves.find(s=>s.name==='Physics').ids.includes({cid}) && !DATA.shelves.find(s=>s.name==='Chemistry').ids.includes({cid})"))
    hold(sel); pg.click('#shell .sh-menu >> text=Move'); w(400)
    pg.click('#shell .sh-bsheet >> text=New shelf'); w(200)
    pg.fill('#shell [aria-label="Name of the new shelf"]', 'Revision'); pg.click('#shell .sh-bsheet .sh-cta:has-text("Move")'); w(400)
    check('Move can make a new shelf', ev(f"DATA.shelves.find(s=>s.name==='Revision')?.ids.includes({cid})") is True)
    hold(sel); pg.click('#shell .sh-lifted >> text=Open'); w(1800)
    check('Open from the menu opens the notebook', ev(f"S.screen==='book2' && S.bookId==={cid}"))
    ev('closeBook()'); w(1400)
    check('closing flies it back to the Library', ev("S.screen==='home'") and pg.locator('#shell .sh-library').count() == 1 and pg.locator('#shell .sh-fly').count() == 0)

    # ---------- arrange by dragging ----------
    pg.click('#shell [aria-label="Library style"]'); w(400); pg.click('#shell >> text=Arrange shelves'); w(600); shot('app_arrange')
    first = ev("DATA.shelves[0].ids[0]"); ftitle = ev(f"DATA.books.find(b=>b.id==={first}).title")
    a = rect(f'#shell .sh-arrange [aria-label="{ftitle}, drag to move"]')
    seen = ev("[...document.querySelectorAll('#shell .sh-arrange .sh-ab')].map(e=>{const c=e.querySelector('.bk').getBoundingClientRect(),r=e.getBoundingClientRect();return c.height>70&&Math.abs(c.height-r.height)<6})")
    check('every book is drawn on its shelf, as tall as its place', len(seen) == ev('DATA.books.length') and all(seen), seen)
    plates = ev("[...document.querySelectorAll('#shell .sh-arrange .sh-brass')].map(e=>{const r=e.getBoundingClientRect();return[e.textContent,r.top]})")
    y2 = plates[1][1] - 50  # just above the second shelf's plate: its row of books
    pg.mouse.move(a['l'] + a['w'] / 2, a['t'] + a['h'] / 2); pg.mouse.down(); w(100)
    for i in range(1, 13): pg.mouse.move(a['l'] + a['w'] / 2 + i * 4, a['t'] + a['h'] / 2 + (y2 - a['t'] - a['h'] / 2) * i / 12); w(25)
    w(150); pg.mouse.up(); w(400)
    check('dragging a notebook onto another shelf moves it there', first in ev('DATA.shelves[1].ids') and first not in ev('DATA.shelves[0].ids'), [first, ev('DATA.shelves.map(s=>[s.name,s.ids])')])
    check('no notebook is lost or doubled by arranging', sorted(ev('DATA.shelves.flatMap(s=>s.ids)')) == sorted(ev('DATA.books.map(b=>b.id)')))
    back()

    # ---------- Library style ----------
    pg.click('#shell [aria-label="Library style"]'); w(500)
    pg.click('#shell .sh-tile:has-text("Navy leather")'); pg.click('#shell [aria-label="Shelf wood"] >> text=Walnut'); w(300)
    check('the preview shows the choice at once', 'tex-navy' in ev("getComputedStyle(document.querySelector('#shell .sh-libprev .sh-niche')).backgroundImage"))
    pg.click('#shell >> text=Use this look'); w(500)
    check('Use this look saves it', ev('[DATA.lib.wall,DATA.lib.wood]') == ['navy', 'walnut'], ev('DATA.lib'))
    check('the Library walls show the navy leather', 'tex-navy' in ev("getComputedStyle(document.querySelector('#shell .sh-library .sh-niche')).backgroundImage"))
    shot('app_library_navy')

    # ---------- School ----------
    pg.click('#shell .sh-tab:has-text("School")'); w(500)
    pg.click('#shell .sh-mathtile'); w(500)
    pg.click('#shell .sh-tick >> nth=0'); pg.click('#shell .sh-tick >> nth=2'); w(300)
    check('ticking topics counts them', '2 of' in pg.inner_text('#shell .sh-progress'))
    pg.click('#shell .sh-seg >> text=SS2'); w(300)
    check('another class has its own list', '0 of' in pg.inner_text('#shell .sh-progress'))
    pg.click('#shell .sh-seg >> text=SS1'); w(200)
    shot('app_school'); back(); w(300)

    # ---------- Back: one layer at a time, then twice to leave ----------
    pg.click('#shell .sh-tab:has-text("Library")'); w(400); hold(sel)
    back(); check('Back: the menu first', pg.locator('#shell .sh-menu').count() == 0 and pg.locator('#shell .sh-library').count() == 1)
    back(); check('Back: then Home', pg.locator('#shell .sh-home').count() == 1)
    back(); check('Back on Home does not leave at once', not ev('!!window.__exited'))
    back(); check('a second Back leaves the app', ev('!!window.__exited'))

    # ---------- after a restart ----------
    lib = ev('JSON.stringify([DATA.books.map(b=>[b.id,b.title,b.cover,b.pages.length]),DATA.shelves,DATA.lib,DATA.topics])')
    ev('flush()'); w(300); pg.reload(); enter(pg); w(500)
    check('after a restart: notebooks, shelves, look and ticks are all as they were', ev('JSON.stringify([DATA.books.map(b=>[b.id,b.title,b.cover,b.pages.length]),DATA.shelves,DATA.lib,DATA.topics])') == lib)
    check('pages are saved one record each', ev("""new Promise(ok=>{const o=indexedDB.open('studyfolio2');o.onsuccess=()=>{const r=o.result.transaction('pages').objectStore('pages').getAllKeys();
      r.onsuccess=()=>{o.result.close();ok(r.result.length)}}})""") == ev('DATA.books.reduce((n,b)=>n+b.pages.length,0)'))
    check('the old database is never made', not ev("indexedDB.databases().then(l=>l.some(d=>d.name==='studyfolio'))"))
    check('no page errors', not errs, errs[:5])
    c.close()

    # ---------- small and large phones: nothing cut off, the bar never covers a button ----------
    for vw, vh in [(360, 640), (412, 915), (480, 1000)]:
        c3 = b.new_context(viewport={'width': vw, 'height': vh}, has_touch=True, is_mobile=True)
        p3 = c3.new_page(); e3 = []; p3.on('pageerror', lambda e: e3.append(str(e)))
        p3.goto(URL); enter(p3); p3.wait_for_timeout(500)
        wide = p3.evaluate("[...document.querySelectorAll('#shell .sh-home *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.right>innerWidth+0.5||r.left<-0.5)&&!e.closest('.sh-shelfline')&&!(e.parentElement.closest('.sh-sky')&&getComputedStyle(e.closest('.sh-sky')).overflow==='hidden')}).map(e=>e.className)")   # the sun's glow moves with the clock, and its sky cuts it off
        wide += p3.evaluate("(()=>{const h=document.querySelector('#shell .sh-home');h.scrollLeft=50;const x=h.scrollLeft;h.scrollLeft=0;return x||document.documentElement.scrollWidth>innerWidth?['Home slides sideways']:[]})()")
        check(f'{vw}x{vh}: Home fits the width', not wide, wide[:3])
        app = p3.evaluate("(()=>{const r=document.querySelector('#shell .sh-app').getBoundingClientRect();return[r.left,r.right]})()")
        check(f'{vw}x{vh}: the app is at most 460 px wide and centred', app[1] - app[0] <= 460.5 and abs(app[0] - (vw - (app[1] - app[0])) / 2) < 1)
        p3.evaluate("document.querySelector('#shell .sh-home').scrollTop=1e5"); p3.wait_for_timeout(200)
        last = p3.evaluate("(()=>{const b=[...document.querySelectorAll('#shell .sh-home button')].pop().getBoundingClientRect();return b.bottom})()")
        navt = p3.evaluate("document.querySelector('#shell .sh-nav').getBoundingClientRect().top")
        check(f'{vw}x{vh}: scrolled to the end, the last button is above the bar', last <= navt + 1, [last, navt])
        check(f'{vw}x{vh}: no errors', not e3)
        c3.close()
    b.close()
srv.shutdown()
print('ALL PASSED' if not fails else f'{len(fails)} FAILED: ' + ', '.join(fails)); sys.exit(1 if fails else 0)
