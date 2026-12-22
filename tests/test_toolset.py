"""Tool settings and the rough paper's handle (0.9.7, spec tools.md DESK-09, RGH-02, RGH-11), with real touches on a phone-sized
screen: a tool held in the toolbar opens its settings; the handle on the torn edge pulls the same with the keys open or closed,
hides nothing for good, and two quick taps on it close the paper.
Run: tools/build_www.sh <node_modules> && python3 tests/test_toolset.py"""
import functools, http.server, json, pathlib, re, threading, sys
from playwright.sync_api import sync_playwright
from sfenter import enter, until
root = pathlib.Path(__file__).resolve().parent.parent / 'build/www'
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(root)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
fails = []
def check(name, ok, info=''):
    print(('ok   ' if ok else 'FAIL ') + name + (f'  [{info}]' if info != '' and not ok else ''), flush=True)
    if not ok: fails.append(name)
OPEN = "S.screen==='book2' && !!document.querySelector('#stage') && !document.querySelector('#shell .sh-fly')"

with sync_playwright() as p:
    b = p.chromium.launch(); c = b.new_context(viewport={'width': 360, 'height': 740}, has_touch=True, is_mobile=True, device_scale_factor=2)
    pg = c.new_page(); pg.set_default_timeout(6000); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    w = pg.wait_for_timeout; ev = pg.evaluate; cdp = c.new_cdp_session(pg)
    def touch(t, *pts): cdp.send('Input.dispatchTouchEvent', {'type': 'touch' + t, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(pts)]})
    rect = lambda q: ev("(q=>{const e=document.querySelector(q);if(!e)return null;const r=e.getBoundingClientRect();return {l:r.left,t:r.top,r:r.right,b:r.bottom,w:r.width,h:r.height}})(%s)" % json.dumps(q))
    mid = lambda q: (lambda r: ((r['l'] + r['r']) / 2, (r['t'] + r['b']) / 2))(rect(q))
    def bar():
        r = rect('.dkh'); pg.touchscreen.tap(r['r'] - 5, (r['t'] + r['b']) / 2); w(450)
    def hold(t, ms=700, dx=0):
        x, y = mid(f'.dkbar [data-arg="{t}"]'); touch('Start', (x, y)); w(60)
        if dx: touch('Move', (x + dx, y))
        w(ms); touch('End'); w(350)
    def pick(a): pg.tap(f'#app > .sheet [data-arg="{a}"]'); w(200)
    head = lambda: ev("(document.querySelector('#app > .sheet h3')||{}).textContent||''")
    pressed = lambda: ev("[...document.querySelectorAll('#app > .sheet [aria-pressed=true]')].map(e=>e.textContent).join('|')")
    kb = lambda on: (ev("k=>{S.kb=k;render();if(k)kbOpened()}", on), w(400))
    pg.goto(f'http://127.0.0.1:{srv.server_port}/index.html'); w(500); enter(pg)
    pg.click('#shell .sh-plus'); w(400); pg.click('#shell >> text=New notebook'); w(500)
    pg.fill('#shell [aria-label="Name of the notebook"]', 'Tools'); pg.click('#shell >> text=Place on the'); w(1500); until(pg, OPEN)

    # ---- DESK-09: a tool held
    bar(); hold('calc')
    check('DESK-09 the calculator held: its settings, not the calculator', head() == 'Calculator' and not ev('S.calc') and not ev('S.desk'), (head(), ev('S.calc')))
    check('... as they are now', pressed() == 'The Slip|Degrees|3', pressed())
    check('... each choice 44 high at least', ev("[...document.querySelectorAll('.dks .chip')].every(e=>e.offsetHeight>=44)"))
    pick('set skin dial'); pick('set deg 0'); pick('set dp 2')
    check('... chosen, kept and shown, before the calculator was ever opened', pressed() == 'The Night Dial|Radians|2' and ev('[DATA.calc.skin,DATA.calc.deg,DATA.calc.dp].join()') == 'dial,0,2', (pressed(), ev('DATA.calc')))
    ev('goBack()'); w(200); check('Back closes the settings', head() == '' and ev("S.screen") == 'book2')
    bar(); pg.tap('.dkbar [data-arg="calc"]'); w(900)
    check('a tap still opens the tool, in the design chosen', ev('S.calc') == 'open' and 'dial' in ev("document.querySelector('#calc').className"), ev("(document.querySelector('#calc')||{}).className"))
    ev("for(const k of ['2','÷','3','='])CALC.press(k)"); w(200)
    ap = lambda: ''.join(re.findall('"v":"([^"]*)"', ev("JSON.stringify(CALC.result().approx)")))
    check('decimal places: 2 of them', '0.67' in ap(), ap())
    bar(); hold('calc'); pick('set dp 4'); pick('set skin slip'); pick('set deg 1')
    check('changed while it is open: the sum stays, the answer and the design follow', '0.6667' in ap() and 'slip' in ev("document.querySelector('#calc').className") and ev('CALC.state.deg') is True and len(ev('DATA.calc.sum')) == 3, (ap(), ev('DATA.calc')))
    ev('DATA.calc.x=.2;DATA.calc.y=.1'); pick('set home 1')
    check('its place: back to the corner', ev('[DATA.calc.x,DATA.calc.y].join()') == '1,1' and head() == '', ev('[DATA.calc.x,DATA.calc.y]'))
    ev('CALC.close()'); w(300)
    bar(); hold('tables'); check('the tables held: their sheet, where their choices are', head() == 'Working tables', head()); ev('goBack()'); w(200)
    bar(); hold('rough', 300); w(700); check('a press of a third of a second is a tap: rough paper opens', ev('NB2.rough.on') and head() == '', head()); ev('NB2.roughClose()'); w(450)
    bar(); hold('calc', 700, 30); check('a finger that slides off does nothing', head() == '' and not ev('S.calc'), (head(), ev('S.calc')))
    if ev('S.desk'): ev('goBack()'); w(200)
    bar(); hold('rough'); check('rough paper held: its settings', head() == 'Rough paper' and pressed() == 'Squared|Three quarters' and not ev('NB2.rough.on'), (head(), pressed()))
    pick('set paper dotted'); pick('set width 0.5'); check('... chosen', pressed() == 'Dotted|Half', pressed()); ev('goBack()'); w(200)
    bar(); pg.tap('.dkbar [data-arg="rough"]'); w(900)
    check('a new sheet has that paper and that width', ev('roughNow().paper') == 'dotted' and round(rect('#rough')['w']) == 180, (ev('roughNow().paper'), rect('#rough')))
    bar(); hold('rough'); pick('set width 0.75'); ev('goBack()'); w(300)
    check('the width changed with the paper open', round(rect('#rough')['w']) == 270, rect('#rough'))

    # ---- RGH-02: pulled with the keys open and closed
    ev("()=>{for(let i=0;i<12;i++){for(const ch of ('x'+i+'+34=5'))NB2.act('ch',ch);NB2.nextLine()}for(const ch of '12345678+90123456')NB2.act('ch',ch)}"); w(400)
    d0 = ev('JSON.stringify(roughNow().page)')
    pos = lambda: ev("(()=>{const s=document.querySelector('.rgst'),r=document.querySelector('#rough').getBoundingClientRect(),c=document.querySelector('#caret').getBoundingClientRect(),o=s.getBoundingClientRect();return {l:r.left,sl:s.scrollLeft,st:s.scrollTop,in:c.left>=o.left&&c.right<=o.right}})()")
    def pull(x1, n=16):
        x, y = mid('.rg-edge'); x0 = x; touch('Start', (x, y)); w(10); out = []; s = pos()
        for i in range(1, n + 1):
            x = x0 + (x1 - x0) * i / n; touch('Move', (x, y + i)); w(20); out.append((x, pos()))
        touch('End'); w(20); a = out[-1][1]; w(400); return s, out, a, pos()
    for on in (True, False):
        kb(on); name = 'keys open' if on else 'keys closed'; ev("document.querySelector('.rgst').scrollLeft=0")
        s0, o1, a1, z1 = pull(235); s1, o2, a2, z2 = pull(100)
        steps = [abs(q[1]['l'] - p_[1]['l']) for o in (o1, o2) for p_, q in zip(o, o[1:])]
        check(f'RGH-02 {name}: the edge goes with the finger, step by step', max(steps) < 13 and abs(z1['l'] + 9 - 235) < 12 and abs(z2['l'] + 9 - 100) < 12, (max(steps), z1, z2))
        jump = [abs(q[1]['sl'] - p_[1]['sl']) for o in (o1, o2) for p_, q in zip(o, o[1:])]
        check(f'... {name}: the writing never jumps sideways, nor when the finger lifts', max(jump) < 13 and a1['sl'] == z1['sl'] and a2['sl'] == z2['sl'], (max(jump), a1, z1, a2, z2))
        if on: check('... the cursor stays in sight all the way', all(q['in'] for _, q in o1 + o2) and z1['sl'] > 20, [q for _, q in o1 if not q['in']][:2])
        check(f'... {name}: made wide again, nothing is left hidden at the left', z2['sl'] <= s0['sl'] + 1, (s0, z2))
        check(f'... {name}: not moved up or down', len({round(q['st']) for _, q in o1 + o2}) == 1)
    check('... and the writing is what it was', ev('JSON.stringify(roughNow().page)') == d0)
    # as wide as it goes the handle is clear of Android's own Back swipe, and it always comes back
    pull(-80); e = rect('.rg-edge'); check('RGH-02 at its widest the handle is 44 from the side of the screen', round(e['l']) == 44, e)
    pull(200); check('... and can be pulled back', 180 < rect('#rough')['l'] < 212, rect('#rough'))
    # a slow phone tells of the last stretch only with the lift itself (seen on Android in CI, 0.9.7)
    lift = lambda dx: ev("dx=>{const e=document.querySelector('.rg-edge'),r=e.getBoundingClientRect(),x=r.left+9,y=r.top+200,p=(t,x)=>e.dispatchEvent(new PointerEvent(t,{pointerId:77,isPrimary:true,bubbles:true,cancelable:true,clientX:x,clientY:y}));p('pointerdown',x);if(dx[0])p('pointermove',x+dx[0]);p('pointerup',x+dx[1]);return x+dx[1]}", dx)
    for dx, how in (([-20, -70], 'heard late'), ([0, 60], 'heard only at the lift')):
        to = lift(dx); w(100); check(f'the edge ends where the finger lifted, {how}', abs(rect('#rough')['l'] + 9 - to) < 9 and not ev("document.querySelector('.pulling,.pull')"), (to, rect('#rough')))
    # Android takes the touch away in the middle of a pull; a second finger comes down
    x, y = mid('.rg-edge'); touch('Start', (x, y)); touch('Move', (x - 30, y)); touch('Move', (x - 60, y)); touch('Cancel'); w(100)
    check('a pull that Android breaks off leaves nothing behind', not ev("document.querySelector('.pulling,.pull')") and ev('NB2.rough.on'))
    pull(120); check('... and the next pull works', abs(rect('#rough')['l'] + 9 - 120) < 12, rect('#rough'))
    x, y = mid('.rg-edge'); touch('Start', (x, y)); touch('Move', (x + 30, y)); touch('Start', (x + 30, y), (x + 100, y + 60)); touch('Move', (x + 60, y), (x + 120, y + 60)); touch('End'); w(150)
    check('a second finger does not leave it stuck', not ev("document.querySelector('.pulling,.pull')")); pull(100); check('... and the next pull works', abs(rect('#rough')['l'] + 9 - 100) < 12, rect('#rough'))

    # ---- RGH-11: two quick taps
    for on in (True, False):
        kb(on); x, y = mid('.rg-edge')
        pg.touchscreen.tap(x, y); w(700); check(f'RGH-11 one tap leaves it open (keys {"open" if on else "closed"})', ev('NB2.rough.on'))
        pg.touchscreen.tap(x, y); w(600); check('... and so does another, later', ev('NB2.rough.on'))
        pg.touchscreen.tap(x, y); w(90); pg.touchscreen.tap(x, y); w(60)
        going = ev("!!document.querySelector('.rgout')"); w(600)
        check('... two quick taps close it, sliding away', going and not ev('NB2.rough.on') and not ev("document.querySelector('#rough,.rgout')"), going)
        check('... the page has the cursor again and the keys stay as they were', ev('S.rg') is None and ev('!!S.kb') == on, ev('S.kb'))
        bar(); pg.tap('.dkbar [data-arg="rough"]'); w(900)
        check('... opened again, its writing is there', ev('JSON.stringify(roughNow().page)') == d0 and rect('.rb-close')['r'] <= 360)
    x, y = mid('.rg-edge'); pg.touchscreen.tap(x, y); w(60); pull(150); check('a tap and then a pull is a pull', ev('NB2.rough.on') and abs(rect('#rough')['l'] + 9 - 150) < 12, rect('#rough'))
    check('no script errors', not errs, errs[:3])
    b.close()
print('FAILED ' + str(len(fails)) if fails else 'all ok'); sys.exit(1 if fails else 0)
