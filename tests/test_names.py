"""Screen-reader names (spec A11Y-08): every key, strip, tool and button says a word, never a bare sign; what is on or open says
so. Run: python3 tests/test_names.py"""
import functools, http.server, json, pathlib, re, sys, threading
from playwright.sync_api import sync_playwright
from sfenter import enter, until
ROOT = pathlib.Path(__file__).resolve().parent.parent / 'build/www'
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/index.html'
OPEN = "S.screen==='book2'&&!document.querySelector('#shell .sh-fly')"
fails = []
def check(name, ok, why=''):
    print(('ok   ' if ok else 'FAIL ') + name + ('' if ok else f'  [{why}]'))
    if not ok: fails.append(name)
# a name a voice can say: letters or a number in it, and no maths sign, arrow, raised or lowered character left bare
SIGNS = re.compile(r'[^\x20-\x7e’–—…]')
BARE = re.compile(r'[\\{}<>=+*/^_|~√]')
def say(n): return bool(n) and bool(re.search(r'[A-Za-z0-9]', n)) and not SIGNS.search(n) and not BARE.search(n)
# the accessible name of every button in sight, as the browser itself works it out
NAMES = """(root)=>[...document.querySelector(root).querySelectorAll('button,[role=button],input,select,[role=slider]')].filter(e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width&&r.height&&c.visibility!=='hidden'&&!e.closest('[aria-hidden=true],[hidden]')}).map(e=>e.getAttribute('aria-label')||(e.labels&&e.labels[0]&&e.labels[0].textContent)||e.getAttribute('title')||[...e.childNodes].map(function t(n){return n.nodeType===3?n.data:n.nodeType===1&&n.getAttribute('aria-hidden')!=='true'?[...n.childNodes].map(t).join(' '):''}).join(' ').trim()||('?? '+e.outerHTML.slice(0,90)))"""

with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport={'width': 360, 'height': 760}, has_touch=True, is_mobile=True)
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    w = pg.wait_for_timeout; ev = pg.evaluate
    def names(root): return pg.evaluate(NAMES, root)
    def all_said(what, root, sign_ok=False):
        n = names(root); bad = [x for x in n if x.startswith('??') or not (re.search(r'\w', x) if sign_ok else say(x))]
        check(f'{what}: every button says what it is ({len(n)})', len(n) > 0 and not bad, bad[:12])
    pg.goto(URL); w(500); enter(pg)
    # ---- the screens around the notebook
    all_said('Home', '#shell', True)
    for t in ('Library', 'School', 'Classroom'):
        pg.click(f'#shell nav >> text={t}'); w(400); all_said(t, '#shell', True)
    pg.click('#shell nav >> text=Home'); w(300)
    pg.click('#shell .sh-plus'); w(400); all_said('The + sheet', '#shell', True)
    pg.click('#shell >> text=New notebook'); w(500); all_said('New notebook', '#shell', True)
    pg.fill('#shell [aria-label="Name of the notebook"]', 'Names'); pg.click('#shell >> text=Place on the'); w(1500); until(pg, OPEN)
    pg.touchscreen.tap(100, 115); w(400)

    # ---- the keys
    said = {}
    for t in ('Basic', 'Algebra', 'Geometry & trig', 'Sets & stats', 'Calculus', 'ABC'):
        ev(f"pickTab({json.dumps(t)})"); w(60)
        ks = ev("[...document.querySelectorAll('#kb .k')].map(e=>[e.dataset.k,e.getAttribute('aria-label')])"); said.update({(t, a): s for a, s in ks})
        bad = [x for x in ks if not say(x[1])]
        check(f'{t}: every key says a word', ks and not bad, bad)
        names_ = [s for _, s in ks]; check(f'{t}: no two keys say the same', len(set(names_)) == len(names_), [x for x in names_ if names_.count(x) > 1])
        for i in range(pg.locator('#kb .k.more').count()):
            o = ev(f"(()=>{{const b=document.querySelectorAll('#kb .k.more')[{i}];b.dispatchEvent(new PointerEvent('pointerdown',{{bubbles:true,clientX:20,clientY:20}}));return b.dataset.k}})()"); w(330)
            f = ev("[...document.querySelectorAll('#fpop .k')].map(e=>[e.dataset.k,e.getAttribute('aria-label')])"); ev('stopHolds()'); w(20)
            bad = [x for x in f if not say(x[1])]
            if bad or not f: check(f'{t}: the strip of {o} says words', False, bad)
    b_ = lambda x: said[('Basic', x)]
    check('the names are the ones a teacher says', b_('−') == 'Minus. Hold for more' and b_('x²').startswith('Squared') and b_('a⁄b').startswith('Stacked fraction') and b_('√').startswith('Square root') and b_('⌫') == 'Delete' and b_('↵ next line') == 'Next line' and b_('◀') == 'Cursor left', said)
    check('on ABC ! ? . are punctuation', said[('ABC', '.')] == 'Full stop' and said[('ABC', '?')] == 'Question mark')
    ev("pickTab('ABC')"); pg.locator('#kb [data-k="⇧"]').click(); w(60)
    check('capitals: the letters and the ⇧ key say so', ev("[document.querySelector('#kb [data-k=\"A\"]').getAttribute('aria-label'),document.querySelector('#kb [data-k=\"⇧\"]').getAttribute('aria-pressed')].join()") == 'Capital A,true')
    # a screen reader's double tap is a click with no finger: the key still writes
    ev("pickTab('Basic')"); w(300); ev("document.querySelector('#kb [data-k=\"7\"]').click()"); w(80)
    check('a key pressed by the screen reader writes', ev("Object.values(NB2.state.ed.ed.doc.blocks).map(b=>b.row.map(n=>n.v).join('')).join()") == '7')
    pg.touchscreen.tap(20, 200); w(400)
    if ev("S.tab") == 'Num':
        n = ev("[...document.querySelectorAll('#kb .k')].map(e=>e.getAttribute('aria-label'))"); check('Numbering: every key says a word', all(re.search(r'[A-Za-z0-9]', x) and not SIGNS.search(x) for x in n), n)
    else: check('Numbering opened', False)
    pg.touchscreen.tap(150, 260); w(300)

    # ---- the tools, the bar, Aa, Pages, the menus and the title sheet
    all_said('The tools', '.work .tools')
    ev('DO.bars()'); w(300); all_said('The top bar', '.top.over'); ev('DO.bars()'); ev('DO.tools()'); w(300); all_said('Aa', '.pgtools')
    pr = ev("[...document.querySelectorAll('.pgtools .chip[data-set]')].map(e=>[e.classList.contains('on'),e.getAttribute('aria-pressed')])")
    check('Aa: what is chosen says so', pr and all(str(a).lower() == b2 for a, b2 in pr), pr)
    ev('DO.tools()'); w(300); ev('NB2.pages.open()'); w(600); all_said('Pages', '#pnav'); ev('NB2.pages.close()'); w(300)
    ev("DO.title()"); w(300); all_said('The title sheet', '#app > .sheet'); ev('goBack()'); w(200)
    pg.mouse.move(90, 115); r = ev("(r=>[r.left+r.width/2,r.top+r.height/2])(document.querySelector('#page .blk').getBoundingClientRect())")
    pg.mouse.move(*r); pg.mouse.down(); w(700); pg.mouse.up(); w(200); all_said("A held note's menu", '#nbbar')
    check('no page errors', not errs, errs[:3])
    b.close()
print(f'\n{len(fails)} FAILED: ' + ' | '.join(fails) if fails else '\nALL PASS')
sys.exit(1 if fails else 0)
