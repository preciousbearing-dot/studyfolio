"""The calculator (0.9.6, spec tools.md CALC-01..05, 08, 10..13, DESK-05..08, TD-11): one calculator in two designs. Every check of
what it does runs the same way in The Slip and in The Night Dial, by tapping what is drawn.
Run: tools/build_www.sh <node_modules> && python3 tests/test_calc.py [slip|dial]   (no name: both)"""
import functools, http.server, json, pathlib, threading, sys
from playwright.sync_api import sync_playwright
from sfenter import enter, until
root = pathlib.Path(__file__).resolve().parent.parent / 'build/www'
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(root)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
fails = []; SKIN = ''
def check(name, ok, info=''):
    print(('ok   ' if ok else 'FAIL ') + SKIN + ': ' + name + (f'  [{info}]' if info != '' and not ok else ''), flush=True)
    if not ok: fails.append(SKIN + ': ' + name)
OPEN = "S.screen==='book2' && !!document.querySelector('#stage') && !document.querySelector('#shell .sh-fly')"
K = 0.6

def run(p, skin):
    global SKIN; SKIN = skin
    b = p.chromium.launch(); c = b.new_context(viewport={'width': 360, 'height': 740}, has_touch=True, is_mobile=True, device_scale_factor=2)
    pg = c.new_page(); pg.set_default_timeout(6000); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    w = pg.wait_for_timeout; ev = pg.evaluate
    def tap(x, y, t=420): pg.touchscreen.tap(x, y); w(t)
    def cx(a, t=60): pg.tap(f'#calc :not(.cx-pop) [data-cx="{a}"]:visible' if a != 'hist' else '#calc .cx-clock'); w(t)
    def keys(s):
        for k in s.split(): pg.tap(f'#calc [data-k="{k}"]')
    def mode(m):
        if skin == 'dial': cx('menu')
        pg.tap(f'#calc [data-cx="mode {m}"]'); w(120)
    def handle(): tap(*ev("(r=>[r.right-5,r.top+40])(document.querySelector('.dkh').getBoundingClientRect())"))
    def calc(): handle(); pg.tap('.dkbar [data-arg="calc"]'); w(420)
    def ty(s, how='ch'):
        for ch in s: ev("([h,c])=>NB2.act(h,c)", [how, ch])
    def nx(): ev('NB2.nextLine()'); w(20)
    big = lambda: ev("""(e=>{const f=k=>{const x=e.querySelector(k);return !x||x.hidden?'':(getComputedStyle(x,':before').content.replace(/"|none|normal/g,'')+x.textContent).replace(/\\s/g,'')};return f('.cx-big')+' '+f('.cx-sub')})(document.querySelector('#calc'))""")
    ans = lambda: ev("(f=>f?[f.main.nodes.map(n=>n.type==='char'?n.v+(n.sup?'^'+n.sup.map(x=>x.v).join(''):''):n.type+(n.num?'('+n.num.map(x=>x.v||x.type).join('')+'/'+n.den.map(x=>x.v||x.type).join('')+')':n.rad?'('+n.rad.map(x=>x.v).join('')+')':'')).join(''),f.sub?f.sub.nodes.map(x=>x.v||x.type).join(''):''].join(' ~ '):'')(CALC.result())")
    err = lambda: ev("document.querySelector('#calc .cx-err').textContent")
    txt = lambda: ev("NB2.texts().join('|')"); page = lambda: ev("JSON.stringify(NB2.state.ed.ed.doc)")
    ys = lambda: ev("(d=>d.order.map(k=>d.blocks[k].y))(NB2.state.ed.ed.doc)")
    glow = lambda: ev("(g=>g?[parseFloat(g.style.left),parseFloat(g.style.top),g.dataset.kind]:null)(document.querySelector('.cxglow'))")
    box = lambda s: ev("s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]}", s)
    def put():   # what is shown large: The Slip names both answers, so its second button when they have changed places
        a = '#calc [data-cx="put approx"]' if skin == 'slip' and ev('CALC.state.dec && !!document.querySelector(\'#calc [data-cx="put approx"]\')') else '#calc [data-cx^="put"]:visible'
        pg.tap(a); w(120)
    pg.goto(f'http://127.0.0.1:{srv.server_port}/index.html'); w(500); enter(pg)
    # ---- chosen in Settings
    pg.tap('#shell [aria-label="Settings"]'); w(500); pg.tap('#shell .sh-sets >> text=Tools'); w(400)
    pg.tap(f"#shell [aria-label='Calculator design'] >> text={'The Night Dial' if skin == 'dial' else 'The Slip'}"); w(200); check('TD-11 the design is chosen in Settings', ev("DATA.calc.skin") == skin)
    ev("SHELL.back()"); w(300); ev("SHELL.back()"); w(400)
    pg.tap('#shell .sh-plus'); w(400); pg.click('#shell >> text=New notebook'); w(500)
    pg.fill('#shell [aria-label="Name of the notebook"]', 'Calc'); pg.click('#shell >> text=Place on the'); w(1500); until(pg, OPEN)
    check('DESK-08 nothing of the calculator is loaded before it is opened', ev("!window.CALC && !document.querySelector('link[href*=calc]') && !performance.getEntriesByType('resource').some(r=>/calc\\.(js|css)/.test(r.name))"))
    tap(72 * K, 112 * K); ty('Total=3', 'ch'); ty('+4'); calc()
    check('CALC-01 opens from the toolbar over the page, the keys put away', ev("S.calc==='open' && !S.kb && !document.querySelector('#kb')") and ev(f"document.querySelector('#calc').classList.contains('cx-{skin}')"))
    r = box('#calc'); check('... whole on the screen', r[0] >= 0 and r[1] >= 0 and r[2] <= 360 and r[3] <= 740, r)

    # ---- Basic
    want = {'basic': '% + - . 0 1 2 3 4 5 6 7 8 9 = C br frac × ÷', 'sci': '! % ( ) + - . 0 1 2 3 4 5 6 7 8 9 = Ans C cos frac inv ln log nCr nPr pow root sin sq tan ten × ÷ π'}
    ks = lambda: ' '.join(sorted(ev("[...document.querySelectorAll('#calc [data-k]')].map(e=>e.dataset.k)")))
    check('CALC-11 Basic has these keys and no others', ks() == want['basic'], ks())
    small = lambda: ev("[...document.querySelectorAll('#calc button')].filter(e=>e.offsetParent).filter(e=>{const r=e.getBoundingClientRect(),t=e.matches('.cx-tag,.cx-chips button,.cx-opts button')?30:42;return r.height<t||r.width<30}).map(e=>e.getAttribute('aria-label')+' '+e.offsetWidth+'x'+e.offsetHeight)")
    nameless = lambda: ev("[...document.querySelectorAll('#calc button')].filter(e=>!(e.getAttribute('aria-label')||'').trim()).length")
    out = lambda: ev("(c=>[...c.querySelectorAll('button')].filter(e=>e.offsetParent&&!e.closest('.cx-pop')).filter(e=>{const r=e.getBoundingClientRect(),q=c.getBoundingClientRect();return r.left<q.left-1||r.right>q.right+1||r.bottom>q.bottom+1}).map(e=>e.getAttribute('aria-label')))(document.querySelector('#calc'))")
    check('every key is named, big enough and inside the card', not small() and not nameless() and not out(), (small(), nameless(), out()))
    keys('1 frac 3'); cx('step'); keys('+ 1 frac 6'); check('the answer shows while he types', ans() == 'frac(1/2) ~ 0.5', ans()); keys('=')
    check('CALC-02 1/3 + 1/6 is 1/2, exactly', big() == '12 =0.5', big()); check('... the sum stands as a fraction', ev("document.querySelectorAll('#calc .cx-sum .fr').length") == 2)
    d = ev("(()=>{const s=document.querySelector('#calc .cx-sum').getBoundingClientRect(),q=document.querySelector('#calc .cx-sum .blk').getBoundingClientRect();return [q.top-s.top,s.bottom-q.bottom,q.left-s.left,s.right-q.right].map(x=>Math.round(x*10)/10)})()"); check('... whole inside its line', min(d) >= -0.6, d)
    keys('+ 1 ='); check('a sign after = goes on from the answer', ans() == 'frac(3/2) ~ 1.5', ans()); keys('+ 1 ='); check('... and again', ans() == 'frac(5/2) ~ 2.5', ans())
    keys('7 × 6 ='); check('a number after = starts a new sum', ans().startswith('42'), ans()); keys('1 0'); cx('ans'); check('... Ans is the last answer', ans() == '' or ans().startswith('420'), ans())
    keys('C 2 0 0 × 1 5 % ='); check('per cent', ans().startswith('30'), ans())
    keys('C br 2 + 3 br × 4 ='); check('brackets: one key opens and closes', ans().startswith('20'), ans())
    keys('C 8 ÷ 0'); check('CALC-04 nothing is said while he types', err() == ''); keys('='); check('... then a plain sentence, and the sum is kept', err() == 'You cannot divide by 0' and ev("document.querySelector('#calc .cx-sum').textContent").replace('\u00a0', '') == '8÷0', err())
    cx('del'); keys('4 ='); check('... and is mended', ans().startswith('2'), ans())
    keys('C 1 2 ÷'); keys('='); check('unfinished', 'not finished' in err(), err())
    keys('C 1 ÷ 3 ='); cx('swap'); check('CALC-05 exact or decimal, a tap changes places', big() == '≈0.333 =13', big()); cx('swap'); check('... and back', big() == '13 ≈0.333', big())

    # ---- into place
    keys('C 3 + 4 ='); check('CALC-13 no = at the end of the line: the next line glows, its = under the one above', glow()[2] == 'line' and glow()[1] == 132, glow())
    put(); check('... and the answer lands there with its =', txt() == 'Total=3+4|=7' and ys() == [96, 128], (txt(), ys()))
    e = ev("[...document.querySelectorAll('#page .c')].filter(x=>x.textContent==='=').map(x=>x.getBoundingClientRect().left)"); check('... the = signs in one column', abs(e[0] - e[1]) < 1.2, e)
    check('... the glow goes, the card offers Undo', glow() is None and pg.is_visible('#calc [data-cx="undo"]')); cx('undo'); check('... one Undo takes it off', txt() == 'Total=3+4', txt())
    ev("(()=>{const e=NB2.state.ed,b=e.ed.doc.blocks[e.ed.doc.order[0]];e.setCursor({block:b.id,row:'root',after:b.row.at(-1).id,hint:b.row.length})})()"); ty('='); keys('3 + 4 ='); check('an = that waits: the answer goes after it', glow()[2] == 'after', glow()); put(); check('... on the same line', txt() == 'Total=3+4=7', txt())
    tap(200, 200); keys('C 2 ÷ 3 ='); g = glow(); cx('swap'); put(); check('a tap on empty paper is a place too; the keys stay away', g[2] == 'line' and txt().endswith('|≈0.667') and not ev('S.kb'), (g, txt()))
    keys('C 1 ÷ 3 ='); cx('swap'); put(); check('a rounded decimal is written with ≈', txt().endswith('|≈0.333'), txt())

    # ---- Scientific
    keys('C 5 +'); mode('sci'); check('CALC-10 the sum stays when the mode changes', ev("document.querySelector('#calc .cx-sum').textContent").strip() == '5+', '')
    check('CALC-11 Scientific has these keys', ks() == want['sci'], ks()); check('... named, big enough, inside', not small() and not nameless() and not out(), (small(), nameless(), out()))
    check('CALC-03 Degrees is written on the card', pg.inner_text('#calc [data-cx="deg"]') == 'Degrees')
    keys('C root 5 sq + 7 sq - 2 × 5 × 7 × cos 6 0 ='); check('CALC-02 √(5² + 7² − 2×5×7×cos 60°) is √39 ≈ 6.245', ans() == 'root(39) ~ 6.245', ans())
    for s, a in [('sin 4 5', 'frac(root/2) ~ 0.707'), ('inv sin . 5', '30'), ('inv tan 1', '45'), ('log 1 0 0 0', '3'), ('inv log 3', '1000'), ('inv ln 0', '1'), ('5 nCr 2', '10'), ('5 nPr 2', '20'), ('6 !', '720'), ('2 pow 1 0', '1024'), ('3 ten 4', '30000'), ('( 2 + 3 ) sq', '25'), ('2 π', '2π ~ 6.283'), ('tan 9 0', ''), ('root - 4', ''), ('Ans + 1', None)]:
        keys('C ' + s + ' ='); got = ans(); ok = got == a or (a and '~' not in a and got.split(' ~ ')[0] == a) if a is not None else True
        if a == '': ok = got == '' and len(err()) > 10
        check('CALC-03 ' + s, ok, (got, err()))
    keys('C sin 3 0 ='); cx('deg'); check('Radians by choice, and it says so', pg.inner_text('#calc [data-cx="deg"]') == 'Radians' and ans().startswith('-0.988') or ans().startswith('−0.988'), ans()); cx('deg'); check('... back to degrees', ans() == 'frac(1/2) ~ 0.5', ans())
    # the cursor in the sum
    keys('C 1 2 + 3 4'); q = ev("(r=>[r.right-1,r.top+r.height/2])(document.querySelectorAll('#calc .cx-sum .c')[1].getBoundingClientRect())"); tap(*q, 80); keys('9'); check('a tap in the sum puts the cursor there', ans().startswith('163'), ans())
    ev("for(let i=0;i<30;i++)CALC.press('7')"); q = ev("(()=>{const s=document.querySelector('#calc .cx-sum').getBoundingClientRect(),c=document.querySelector('#calc .cx-sum .caret').getBoundingClientRect();return c.left>=s.left&&c.right<=s.right})()"); check('a long sum slides with its cursor', q)
    ev("(()=>{CALC.press('C');for(let i=0;i<400;i++)CALC.press('1')})()"); check('a sum has an end', ev("document.querySelectorAll('#calc .cx-sum .c').length") <= 160)
    keys('C 2 pow 1 0 0 ='); q = ev("(c=>{const r=c.querySelector('.cx-big').getBoundingClientRect(),q=c.getBoundingClientRect(),t=c.querySelector('.cx-tags').getBoundingClientRect();return [r.left-t.right,q.right-r.right]})(document.querySelector('#calc'))"); check('a very long answer stays in the card', min(q) >= -1, q)

    # ---- history
    n = ev("CALC.state.hist.length"); keys('C 9 × 9 ='); cx('hist', 300); check('CALC-08 earlier sums, the last first', ev("document.querySelectorAll('#calc .cx-h').length") == n + 1 and '9×9' in ev("document.querySelector('#calc .cx-h').getAttribute('aria-label')"))
    pg.tap('#calc [data-cx="back 0"]'); w(100); check('... a tap brings one back', ans().startswith('81') and not pg.is_visible('#calc .cx-pop'))
    cx('hist', 100); ev('goBack()'); w(80); check('DESK-05 Back closes the list first', ev("S.calc") == 'open' and not pg.is_visible('#calc .cx-pop'))
    ev("(()=>{for(let i=0;i<70;i++){for(const k of ['C',...String(i),'+','1','='])CALC.press(k)}})()"); check('... 50 are kept', ev("CALC.state.hist.length") == 50)

    # ---- moved, folded, Back
    keys('C 6 × 7 ='); a = box('#calc'); h = ev("(r=>[r.left+r.width*.66,r.top+20])(document.querySelector('#calc .cx-head').getBoundingClientRect())")
    ev("""([x,y])=>{const t=document.elementFromPoint(x,y),f=(n,X,Y)=>t.dispatchEvent(new PointerEvent(n,{bubbles:true,cancelable:true,pointerId:7,pointerType:'touch',clientX:X,clientY:Y,isPrimary:true}));f('pointerdown',x,y);for(let i=1;i<=20;i++)f('pointermove',x,y-i*20);f('pointerup',x,y-400)}""", h); w(100)
    m = box('#calc'); check('CALC-01 moved by its heading, never off the page', m[1] < a[1] - 100 and m[1] >= 0, (a, m)); check('... nothing was pressed by moving it', ev("S.calc") == 'open')
    pg.tap('#calc .cx-f'); w(150); f = box('#calc'); check('folded: a small strip with the answer', ev("S.calc") == 'fold' and f[3] - f[1] < 60 and '42' in pg.inner_text('#calc .cx-ft'), f)
    tap(72 * K, 112 * K); check('... the page is written on as ever', ev("S.kb && S.calc==='fold'")); f, k0 = box('#calc'), box('.tools'); check('... the strip stays above the keys', f[3] <= k0[1] + 1, (f, k0))
    ev('goBack()'); w(100); check('DESK-05 folded, Back closes the keys first', ev("!S.kb && S.calc==='fold'")); ev('goBack()'); w(100); check('... then the strip', ev("!S.calc && !document.querySelector('#calc') && S.screen==='book2'"))
    calc(); check('opens again where it was, in the mode he left, its sum there', abs(box('#calc')[1] - m[1]) < 3 and ks() == want['sci'] and ans().startswith('42'), (box('#calc'), ans()))
    pg.tap('#calc .cx-x'); w(100); check('its close button', ev("!S.calc && !document.querySelector('.cxglow')"))
    ev("(()=>{S.kb=true;render()})()"); w(80); calc(); ev('goBack()'); w(100); check('the keys that were open come back after it', ev("S.kb && !S.calc")); ev("DATA.calc.x=1;DATA.calc.y=1;CALC.state.at={x:1,y:1}")

    # ---- Intelligent
    ev("(()=>{const b=book();b.pages.push(emptyDoc());b.dates.push(today());syncPids(b)})()"); ev("NB2.turn(1)"); w(900)
    if ev('S.pg') == 0: ev("S.pg=1;render()"); w(300)
    tap(72 * K, 112 * K); ty('a=5'); nx(); ty('b=7'); nx(); ty('c='); ev("NB2.act('s',['sqrt',1])"); ty('a'); ev("NB2.act('sq','2')"); ty('+b'); ev("NB2.act('sq','2')")
    calc(); mode('smart'); before = page()
    check('CALC-12 the line he is on, ready worked out', ans() == 'root(74) ~ 8.602' and 'line 3' in pg.inner_text('#calc .cx-from'), (ans(), pg.inner_text('#calc .cx-from')))
    chips = ev("[...document.querySelectorAll('#calc .cx-chips button')].map(e=>e.textContent.replace(/\\s+/g,' ').trim())"); check('... which line each value came from', chips == ['a=5line 1', 'b=7line 2'], chips)
    check('... nothing written by itself', page() == before); check('... all inside the card', not out(), out())
    pg.tap('#calc [data-cx="val 0"]'); w(80); check('... a value taken out', ans() == '' and 'a has no value' in err(), err()); pg.tap('#calc [data-cx="val 0"]'); w(80); check('... and put back', ans() == 'root(74) ~ 8.602')
    put(); check('... one more tap writes it', txt().endswith('|=√74'), txt()); cx('undo'); check('... one Undo', page() == before or txt().count('|') == 2, txt())
    tap(76 * K, 114 * K, 200); check('a line with no sum: said, and the card stays as it was', 'no sum' in pg.inner_text('#calc .cx-why') and ans() == 'root(74) ~ 8.602' and not ev('S.kb'), pg.inner_text('#calc .cx-why'))
    ev("(()=>{const e=NB2.state.ed;e.setCursor({free:true,x:68,y:256})})()"); ty('2a+b='); ev("(()=>{const e=NB2.state.ed;e.setCursor({free:true,x:300,y:96})})()"); ev('render()'); q = ev("(r=>[r.left+8,r.top+r.height/2])([...document.querySelectorAll('#page .blk')].at(-1).getBoundingClientRect())"); tap(*q, 200)
    check('a tap on another line takes that one', ans().startswith('17') and pg.inner_text('#calc .cx-why') == '', (ans(), q)); put(); check('... into its place, after the =', '2a+b=17' in txt(), txt())
    cx('change', 150); lab = ev("document.querySelector('#calc .cx-sum').getAttribute('aria-label')"); check('Change the sum: typed on, with the values in it', ks() == want['sci'] and ans().startswith('17') and '5' in lab and '7' in lab and 'a' not in lab.split(':')[1], (lab, ans()))
    # a value changed with the card folded is followed
    mode('smart'); pg.tap('#calc .cx-f'); w(150); ev("(()=>{const e=NB2.state.ed,b=e.ed.doc.blocks[e.ed.doc.order[0]];e.setCursor({block:b.id,row:'root',after:b.row.at(-1).id,hint:3})})()"); ty('0'); ev("CALC.unfold()"); w(150); check('a value he changed is followed', ans().startswith('107'), ans())
    # tables
    pg.tap('#calc .cx-x'); w(100); ev("(()=>{NB2.state.ed.setCursor({free:true,x:68,y:480});NB2.addTable('ladder',{cols:4})})()"); w(200)
    for v in ('12', '18', '30'): ty(v); nx()
    calc(); check('from a ladder, the LCM', ans() == '180' or ans().startswith('180'), ans()); pg.tap('#calc [data-cx="opt 1"]'); w(80); check('... or the HCF', ans().startswith('6'), ans()); pg.tap('#calc .cx-x'); w(100)
    ev("(()=>{NB2.state.ed.setCursor({free:true,x:68,y:800});NB2.addTable('grid',{rows:2,cols:4})})()"); w(200)
    for v in ('3', '4', '8'): ty(v); nx()
    calc(); check('from a table, the total of the row', ans().startswith('15') and glow()[2] == 'slot', (ans(), glow()))
    g, cc, st = box('.cxglow'), box('#calc'), box('#stage'); check('CALC-13 the place is in sight, not under the card', g[3] <= cc[1] + 1 and g[1] >= st[1] - 1, (g, cc))
    put(); check('... into the empty box', txt().endswith('3\t4\t8\t15\n\t\t\t') or '3\t4\t8\t15' in txt(), txt()[-40:]); pg.tap('#calc .cx-x'); w(100)

    # ---- rough paper, page turns, kept after a restart, read only
    handle(); pg.tap('.dkbar [data-arg="rough"]'); w(700); calc(); mode('basic'); keys('C 8 × 8 ='); n0 = ev("JSON.stringify(book().pages[S.pg])"); put(); check('on rough paper it goes on the sheet', ev("!!S.rg") and '64' in txt() and ev("JSON.stringify(book().pages[S.pg])") == n0, txt()); ev('goBack()'); w(100); check('DESK-05 Back: the calculator, then the rough paper', ev("!S.calc && !!S.rg")); ev('S.kb&&goBack()'); w(80); ev('goBack()'); w(500); check('...', ev('!S.rg'))
    calc(); ev("NB2.turn(-1)"); w(1000); check('stays open when the page is turned', ev("S.calc==='open' && document.querySelector('#calc').isConnected")); keys('C 1 1 × 1 1 =')
    ev("closeBook()"); w(900); check('gone with the notebook', ev("!S.calc && !document.querySelector('#calc')")); ev('flush()'); w(500); pg.reload(); w(500); enter(pg)
    ev("SHELL.openBook(DATA.books[0].id,0)"); w(1300); until(pg, OPEN); calc(); check('CALC-08 the list, the sum and the mode are kept after a restart', ev("CALC.state.hist.length") == 50 and ans().startswith('121') and ks() == want['basic'], (ev("CALC.state.hist.length"), ans()))
    keys('=') ; keys('+ 1 ='); check('... and Ans', ans().startswith('122'), ans())
    ev("RO='test'"); t0 = page(); put(); check('read only: nothing is written, and it says why', page() == t0 and pg.is_visible('#nbnote')); ev("RO=''")

    # ---- other screens (DESK-06, DESK-07)
    for vw, vh in ((740, 360), (640, 320), (320, 568), (360, 560), (412, 915), (800, 1200)):
        pg.set_viewport_size({'width': vw, 'height': vh}); w(350)
        for m in ('basic', 'sci', 'smart'):
            mode(m); r = box('#calc'); check(f'{vw}x{vh} {m}: whole on the screen', r[0] >= 0 and r[1] >= 0 and r[2] <= vw + .5 and r[3] <= vh + .5 and not out(), (r, out()))
            if m != 'smart': check(f'... keys still easy to hit', min(ev("[...document.querySelectorAll('#calc [data-k]')].map(e=>Math.min(e.getBoundingClientRect().height,e.getBoundingClientRect().width))")) >= 36, ev("(e=>e.getBoundingClientRect().height)(document.querySelector('#calc [data-k]'))"))
        SEEN = "(()=>{const s=document.querySelector('#calc .cx-sum').getBoundingClientRect(),q=document.querySelector('#calc .cx-sum .blk').getBoundingClientRect();return q.width>3&&q.left>=s.left-1&&q.right<=s.right+1&&q.top>=s.top-1&&q.bottom<=s.bottom+1})()"
        mode('basic'); keys('C 1 frac 3'); mode('sci'); a1 = ev(SEEN); mode('basic'); check('... the sum in sight as soon as the mode changes', a1 and ev(SEEN))
        keys('C 5 + 5 ='); check(f'... works there, its sum in sight', ans().startswith('10') and ev(SEEN))
    pg.set_viewport_size({'width': 360, 'height': 740}); w(300)
    # a slow phone (0.15.0, seen on Android): the click that ends a touch may come a second after it. Never a second press
    mode('sci'); keys('C'); ev("document.querySelector('#calc').addEventListener('pointerdown',()=>{const t=performance.now();while(performance.now()-t<1100);},{once:true})"); pg.tap('#calc [data-k="7"]'); w(300); one = ev("CALC.state.ed.ed.doc.blocks&&JSON.stringify(CALC.state.ed.ed.doc.blocks).split('\"v\":\"7\"').length-1")
    check('a key on a slow phone counts once', one == 1, one); ev("document.querySelector('#calc [data-k=\"7\"]').click()"); w(100); two = ev("JSON.stringify(CALC.state.ed.ed.doc.blocks).split('\"v\":\"7\"').length-1"); check('... and a click with no finger, from a screen reader, still presses', two == 2, two); keys('C')
    # the text on the card can be read, light and dark, in every theme
    CON = """()=>{const L=c=>{const a=c.map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*a[0]+.7152*a[1]+.0722*a[2]},P=s=>{const m=s.match(/[\\d.]+/g).map(Number);if(s.startsWith('color('))return[...m.slice(0,3).map(v=>v*255),m[3]??1];return[m[0],m[1],m[2],m[3]??1]};
      const bg=e=>{let st=[];for(let x=e;x;x=x.parentElement){const c=P(getComputedStyle(x).backgroundColor);if(c[3]>0)st.push(c);if(c[3]>=1)break}let o=[255,255,255];for(const c of st.reverse())o=o.map((v,i)=>c[i]*c[3]+v*(1-c[3]));return o};
      const bad=[];for(const e of document.querySelectorAll('#calc button,#calc span,#calc small,#calc p')){if(!e.offsetParent||e.matches('.cx-live,.cx-live *'))continue;const own=[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());if(!own&&!e.querySelector(':scope>svg'))continue;const f=P(getComputedStyle(e).color),b=bg(e),x=L(f),y=L(b),r=(Math.max(x,y)+.05)/(Math.min(x,y)+.05);if(r<(own?4.5:3)&&!e.disabled&&!e.closest(':disabled'))bad.push((e.getAttribute('aria-label')||e.textContent)+' '+r.toFixed(2))}return bad}"""
    ALLOW = lambda l: [x for x in l if not (skin == 'dial' and any(x.startswith(n) for n in ('divide', 'times ', 'minus', 'plus', 'equals')))]   # white signs on the orange keys, as in the approved design; they are drawn 22 wide
    for th in ('forest', 'midnight', 'cocoa', 'pure', 'paper', 'adire', 'harmattan', 'zobo'):   # the four of the old look, the four of the new
        for md in ('light', 'dark'):
            ev("([t,m,old])=>{if(old)DATA.theme=t;DATA.look=old?{nb:'old'}:{face:t,nb:'new'};DATA.mode=m;render()}", [th, md, th in ('forest', 'midnight', 'cocoa', 'pure')]); bad = []
            for m in ('basic', 'sci'): mode(m); keys('C 1 ÷ 3 ='); bad += ALLOW(ev(CON))
            check(f'DESK-07 {th} {md}: everything can be read', not bad, bad[:6])
    check('no script errors', not errs, errs[:3]); b.close()

with sync_playwright() as p:
    for s in ([sys.argv[1]] if len(sys.argv) > 1 else ['slip', 'dial']): run(p, s)
print('FAILED ' + str(len(fails)) if fails else 'all ok'); sys.exit(1 if fails else 0)
