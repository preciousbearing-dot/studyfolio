"""Stage S4, part 1 (0.8.3): the keyboard bar, the keys and their hold strips, log, sets, Aa Style, Phone, judged on what is
drawn at 360 x 800. The acceptance scenarios of the stage (AT-02, AT-03, AT-11, AT-19, AT-20) are in test_at.py.
Run: tools/build_www.sh <node_modules> && python3 tests/test_keys.py"""
import functools, http.server, io, json, os, pathlib, sys, threading
from playwright.sync_api import sync_playwright
from sfenter import enter
root = pathlib.Path(__file__).resolve().parent.parent / 'build/www'
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(root)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/index.html'

fails = []
def check(name, ok):
    print(('ok   ' if ok else 'FAIL ') + name)
    if not ok: fails.append(name)

with sync_playwright() as p:
    br = p.chromium.launch()
    c = br.new_context(viewport={'width': 360, 'height': 800}, has_touch=True, is_mobile=True, device_scale_factor=2)
    pg = c.new_page(); w = pg.wait_for_timeout; ev = pg.evaluate
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); enter(pg)
    box = lambda sel: pg.locator(sel).first.bounding_box() if pg.locator(sel).count() else None
    boxes = lambda sel: [pg.locator(sel).nth(i).bounding_box() for i in range(pg.locator(sel).count())]
    k = lambda l: (pg.click(f'#kb [data-k="{l}"]'), w(60))
    tab = lambda t: (w(450), ev(f"document.querySelector('#kb [data-tab=\"{t}\"]').click()"), w(150))   # after a pick, a click with no finger down is swallowed for 400 ms
    doc = lambda: ev('NB2.state.ed.ed.doc')
    rows = lambda: [doc()['blocks'][i]['row'] for i in doc()['order']]
    def flat(row):
        out = ''
        for n in row:
            if n['type'] == 'char': out += n['v']
            elif n['type'] == 'space': out += ' '
            elif n['type'] == 'paren': out += n.get('open', '(') + flat(n['body']) + n.get('close', ')')
            elif n['type'] == 'frac': out += '[' + flat(n['num']) + '/' + flat(n['den']) + ']'
            else: out += '<' + n['type'] + '>'
            if 'sub' in n: out += '_{' + flat(n['sub']) + '}'
            if 'sup' in n: out += '^{' + flat(n['sup']) + '}'
        return out
    text = lambda: [flat(r) for r in rows()]
    def book(pages=None, title='Keys'):
        if ev("S.screen==='book2'"): ev('closeBook()'); w(900)
        src = {'format': 'studyfolio-library', 'version': 1, 'books': [{'title': title, 'engine': 2, 'pages': pages or [{'nextId': 1, 'blocks': {}, 'order': []}]}]}
        i = ev('t=>importText(t).added[0].id', json.dumps(src))
        for _ in range(20):
            ev(f'S.z=1;SHELL.openBook({i},0)'); w(400)
            if ev(f"S.screen==='book2'&&S.bookId==={i}"): break
        w(700)
        return i
    def at(x, y):
        r = box('#page'); kk = ev('NB2.state.R.scale()')
        return r['x'] + x * kk, r['y'] + y * kk
    def tap(x, y): pg.touchscreen.tap(x, y); w(350)
    def hold(label, ms=600):
        r = box(f'#kb [data-k="{label}"]'); pg.mouse.move(r['x'] + r['width'] / 2, r['y'] + r['height'] / 2); pg.mouse.down(); w(ms)
    def pick(label):
        b = box(f'#fpop [data-k="{label}"]'); pg.mouse.move(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2, steps=3); pg.mouse.up(); w(120)

    # ================= KEY-03: one bar that fits 360 px =================
    book(); tap(*at(120, 224))
    tl = box('.tools'); parts = boxes('.tools > *')
    check(f'KEY-03 the bar never scrolls sideways at 360 px', ev("(()=>{const t=document.querySelector('.tools');return t.scrollWidth<=t.clientWidth+1})()"))
    check(f'KEY-03 every tool is fully on screen ({len(parts)} parts)', all(b['x'] >= 0 and b['x'] + b['width'] <= 360.5 for b in parts) and len(parts) == 9)
    labels = ev("[...document.querySelectorAll('.tools > button')].map(e=>e.getAttribute('aria-label'))")
    check(f'KEY-03 ▾ on the left, then Undo, Redo, Box, Underline, Highlight, the inks, Aa, and the menu on the right (0.8.8) ({labels})',
          labels[:6] == ['Close the keys', 'Undo', 'Redo', 'Box', 'Underline', 'Highlight'] and labels[-2].startswith('Aa') and labels[-1].startswith('Show the top bar') and pg.locator('.tools .dots [data-ink]').count() == 4)
    check('KEY-03 Paper is no longer in the bar (it is in Aa)', pg.locator('.tools [data-do="paper"]').count() == 0)
    kbx = box('.tools [data-do="kb"]')
    check(f'KEY-04 ▾ is a 44 x 44 target ({kbx})', kbx['width'] >= 43.5 and kbx['height'] >= 43.5)
    check('A11Y-01 every tool in the bar is 44 px tall', all(b['height'] >= 43.5 for b in boxes('.tools > button')))
    check('KEY-15 A11Y-01 the keys are at least 44 px tall, and 40 px wide on Basic (the arrow row too since 0.8.5; space and next line share the rest)', all(b['height'] >= 43.5 for b in boxes('#kb .row .k')) and all(b['width'] >= 39.5 for b in boxes('#kb .row:not(:last-child) .k')) and all(b['width'] >= 39.5 for b in boxes('#kb .row.nav .k:not([data-k="space"])')))

    # ================= KEY-12: Undo and Redo greyed when there is nothing =================
    none = lambda d: pg.locator(f'.tools [data-do="{d}"]').get_attribute('data-none') is not None
    check('KEY-12 a new page shows Undo and Redo greyed', none('undo') and none('redo'))
    k('7')
    check('KEY-12 after typing, Undo is live and Redo still greyed', not none('undo') and none('redo'))
    pg.click('.tools [data-do="undo"]'); w(150)
    check('KEY-12 after Undo, Redo is live and Undo greyed again', none('undo') and not none('redo'))
    pg.click('.tools [data-do="undo"]'); w(100)
    check('KEY-12 a tap on a greyed Undo does nothing', not doc()['order'] and not none('redo'))

    # ================= KEY-04: ▾ closes the keys, the cursor stays (shown, still), the page does not move =================
    book([{'nextId': 9, 'order': ['b1', 'b2'], 'blocks': {'b1': {'id': 'b1', 'x': 68, 'y': 160, 'row': [{'id': 'n1', 'type': 'char', 'v': '5', 'mode': 'math'}]},
                                                       'b2': {'id': 'b2', 'x': 68, 'y': 320, 'row': [{'id': 'n2', 'type': 'char', 'v': '9', 'mode': 'math'}]}}}])
    tap(*at(300, 340)); ys = [b['y'] for b in boxes('#page .blk')]; cur = ev('JSON.stringify(NB2.state.ed.ed.cursor)')
    pg.click('.tools [data-do="kb"]'); w(350)
    cr = ev("(()=>{const c=document.querySelector('#caret'),s=getComputedStyle(c);return {d:s.display,a:s.animationName,h:c.getBoundingClientRect().height}})()")
    check(f'KEY-04 ▾ closes the keys, the cursor is still shown and does not blink ({cr})', not ev('S.kb') and cr['d'] != 'none' and cr['a'] == 'none' and cr['h'] > 4)
    check('KEY-04 VIEW-10 the page did not move, the cursor is where it was', [b['y'] for b in boxes('#page .blk')] == ys and ev('JSON.stringify(NB2.state.ed.ed.cursor)') == cur)
    tap(*at(300, 340))
    check('KEY-04 a tap on the page opens the keys again', ev('S.kb'))
    # the same with the phone keyboard (its box loses the focus: Gboard closes)
    tab('Phone')
    check('PHONE-01 the Phone tab gives the focus to the phone keyboard\'s box', ev("document.activeElement.id") == 'phonein')
    pg.click('.tools [data-do="kb"]'); w(300)
    check('KEY-04 ▾ closes the phone keyboard the same way: no focus, cursor shown', ev("document.activeElement.id") != 'phonein' and not ev('S.kb') and ev("getComputedStyle(document.querySelector('#caret')).display") != 'none')

    # ================= PHONE-02, PHONE-03: the bar on top of Gboard; Gboard stays open =================
    tap(*at(300, 340))
    check(f'KEY-02 KEY-14 after reopening, Phone is still the tab, marked and in view', ev("S.tab") == 'Phone' and pg.locator('#kb .tscroll .on[data-tab="Phone"]').count() == 1)
    kb, tl = box('#kb'), box('.tools')
    check(f'PHONE-02 with Phone, only the bar and a slim tab strip sit above Gboard ({kb["height"]:.0f} px)', pg.locator('#kb .row').count() == 0 and kb['height'] <= 56 and abs(tl['y'] + tl['height'] - kb['y']) < 1.5 and abs(kb['y'] + kb['height'] - 800) < 1.5)
    focus = lambda: ev("document.activeElement.id") == 'phonein'
    seen = []
    pg.keyboard.type('the area is '); seen.append(focus())
    tap(*at(200, 500)); seen.append(focus())                      # a tap on the page moves the cursor
    pg.keyboard.type('x'); seen.append(focus())
    pg.click('.tools [data-arg="box"]'); w(150); seen.append(focus())
    pg.click('.tools [data-ink="red"]'); w(150); seen.append(focus())
    ev('render()'); w(150); seen.append(focus())                  # the app drawn again
    pg.click('#kb .phint button'); w(100); seen.append(focus())
    check(f'PHONE-03 the phone keyboard keeps the focus through typing, taps on the page and tools, a redraw and Show ({seen})', all(seen))
    pg.click('.tools [data-do="kb"]'); w(200); ev("S.tab='Basic';DATA.tab='Basic'")

    # ================= KEY-06, MATH-10: log =================
    book(); tap(*at(120, 224)); tab('Basic')
    check('KEY-06 log took the place of xⁿ on Basic', pg.locator('#kb .row [data-k="log"]').count() == 1 and pg.locator('#kb .row [data-k="xⁿ"]').count() == 0)
    k('log'); k('1'); k('0'); k('0')
    check(f'KEY-06 a tap on log, then 100, writes log 100 ({text()})', text() == ['log 100'])
    tap(*at(120, 288)); hold('log')
    opts = ev("[...document.querySelectorAll('#fpop .k')].map(b=>b.dataset.k)")
    check(f'D-07 holding log gives log, log₁₀, log₂, log base b, ln, eˣ, 10ˣ ({opts})', opts == ['log', 'log₁₀', 'log₂', 'log base b', 'ln', 'eˣ', '10ˣ'])
    pick('log base b'); k('2'); k('▶'); k('8'); k('='); k('3')
    check(f'MATH-10 log base b, 2, ▶, 8 = 3 writes log₂ 8 = 3 ({text()[-1]})', text()[-1] == 'log_{2}8=3')
    g = ev("(()=>{const f=document.querySelector('#page .fnw');if(!f)return null;const r=f.getBoundingClientRect(),n=f.nextElementSibling.getBoundingClientRect();return n.left-r.right})()")
    check(f'MATH-10 log₂ and 8 are drawn apart, not touching ({g})', g is not None and g > 1.5)
    tap(*at(120, 352)); hold('x²')
    check('x² hold group: x², x³, xⁿ, x⁻¹, xₙ, x₀', ev("[...document.querySelectorAll('#fpop .k')].map(b=>b.dataset.k)") == ['x²', 'x³', 'xⁿ', 'x⁻¹', 'xₙ', 'x₀'])
    pick('xⁿ'); k('x')
    check(f'D-07 xⁿ is still there, in the x² strip ({text()[-1]})', text()[-1] == '<gap>^{x}')
    tap(*at(120, 416)); hold('log'); pick('eˣ'); k('2')
    check(f'MATH-10 eˣ starts in the power ({text()[-1]})', text()[-1] == 'e^{2}')

    # ================= MATH-15: sets and statistics =================
    book(); tap(*at(120, 224)); tab('Sets & stats')
    check('MATH-15 every Sets & stats key can be used (none greyed)', pg.locator('#kb .k.off').count() == 0)
    k('n(A)'); ev("NB2.act('ch','A')"); k('∪'); ev("NB2.act('ch','B')"); k('▶'); k('='); k('1'); k('2')
    check(f'MATH-15 n(A ∪ B) = 12 can be written ({text()})', text() == ['n(A∪B)=12'])
    tap(*at(120, 288)); k('x\u0304'); k('=')
    hold('σ'); pick('Σfx'); tab('Basic'); k('a⁄b'); tab('Sets & stats'); hold('σ'); pick('Σf')
    r = rows()[-1]
    check(f'MATH-15 x̄ = Σfx/Σf can be written ({text()[-1]})', text()[-1] == 'x\u0304=[Σfx/Σf]')
    hold('⊂')
    check('KEY-05 ⊂ holds ⊆ ⊄ ⊃ ⊇', ev("[...document.querySelectorAll('#fpop .k')].map(b=>b.dataset.k)")[1:] == ['⊆', '⊄', '⊃', '⊇'])
    pg.mouse.up(); w(100); ev('closePop()')

    # ================= brackets: ( ) holds [ ], { }, | | =================
    book(); tap(*at(120, 224)); tab('Basic'); hold('( )'); pick('[ ]'); k('2'); k('▶'); hold('( )'); pick('| |'); k('3')
    check(f'MATH-11 the ( ) strip makes [ ] and | | pairs ({text()})', text() == ['[2]|3|'])
    marks = ev("[...document.querySelectorAll('#page .pl,#page .pq')].map(e=>e.dataset.m+(e.getBoundingClientRect().width>1?'':'?'))")
    check(f'MATH-11 the brackets are drawn as their own marks ({marks})', marks == ['[', ']', '|', '|'])

    # ================= TYPE-09: operator spacing =================
    book(); tap(*at(120, 224)); tab('Basic')
    for x in '8×6+3=51': k(x)
    tap(*at(120, 288)); k('−'); k('5')
    gaps = ev("""(()=>{const b=[...document.querySelectorAll('#page .blk')];const g=bl=>{const c=[...bl.querySelectorAll(':scope>.row>[data-id]')].map(e=>e.getBoundingClientRect());return c.slice(1).map((r,i)=>Math.round((r.left-c[i].right)*10)/10)};return b.map(g)})()""")
    opg = min(gaps[0][:6])
    check(f'TYPE-09 8×6+3=51: each operator has air on both sides, more than between two digits ({gaps[0]})', opg >= 1.5 and opg > gaps[0][6] + 1)
    check(f'TYPE-09 −5: a minus that signs a number stays tight ({gaps[1]})', gaps[1][0] < opg - 1)

    # ================= TYPE-03: hold ⌫ =================
    book(); tap(*at(72, 224)); tab('ABC')
    ev("(()=>{for(const ch of 'it is a big box so we can put it in the van at six')NB2.act('tx',ch)})()"); w(200)
    total = lambda: sum(len(t) for t in text())
    n0 = total(); hold('⌫', 700); n1 = total()
    w(1300); pg.mouse.up(); w(100)
    check(f'TYPE-03 holding ⌫ deletes one at a time first ({n0} -> {n1} in 0.7 s)', 2 <= n0 - n1 <= 8)
    check(f'TYPE-03 a 15-word sentence clears in under 2 s of holding ({text()})', not doc()['order'])
    k('a'); hold('⌫', 1500); pg.mouse.up(); w(100)
    check('TYPE-02 holding ⌫ past the start of the note stops there (nothing else deleted, no error)', not doc()['order'] and not errs)

    # ================= KEY-08: every strip on screen, clear of the tabs =================
    bad = []
    book(); tap(*at(120, 224))
    for t in ['Basic', 'Algebra', 'Geometry & trig', 'Sets & stats', 'Calculus']:
        tab(t)
        keys_ = pg.locator('#kb .row .k')
        rights = ev("(()=>{const all=[...document.querySelectorAll('#kb .row .k')];return [...document.querySelectorAll('#kb .row')].map(r=>{const m=[...r.querySelectorAll('.k.more')];return m.length?all.indexOf(m[m.length-1]):-1}).filter(i=>i>=0)})()")
        for i in rights:
            kb_ = keys_.nth(i).bounding_box(); lab = keys_.nth(i).get_attribute('data-k')
            pg.mouse.move(kb_['x'] + kb_['width'] / 2, kb_['y'] + kb_['height'] / 2); pg.mouse.down(); w(500)
            fp, tb = box('#fpop'), box('#tabs')
            ok = fp and fp['x'] >= 7.5 and fp['x'] + fp['width'] <= 352.5 and fp['y'] >= 7.5 and fp['y'] + fp['height'] <= kb_['y'] + 1 and not (fp['y'] < tb['y'] + tb['height'] and tb['y'] < fp['y'] + fp['height'])
            if not ok: bad.append((t, lab, fp))
            pg.mouse.up(); w(80); ev('closePop()')
    check(f'KEY-08 the strip of the rightmost marked key of every row, on every tab, is on screen and clear of the tabs {bad}', not bad)

    # ================= KEY-14: the last tab is remembered for the whole app =================
    tab('Calculus'); b2 = book(title='Another')
    tap(*at(120, 224))
    check(f'KEY-14 another notebook opens on the last tab (Calculus) ({ev("S.tab")})', ev('S.tab') == 'Calculus' and ev('DATA.tab') == 'Calculus')
    tab('Phone'); pg.click('.tools [data-do="kb"]'); w(150); book(title='Third')
    check('KEY-14 Phone is not remembered between notebooks (it opens the phone keyboard by itself)', ev('S.tab') == 'Calculus')
    ev("S.tab='Basic';DATA.tab='Basic'")

    # ================= STYLE-01, STYLE-03, STYLE-04, INK-05: Aa =================
    book([{'nextId': 3, 'order': ['b1'], 'blocks': {'b1': {'id': 'b1', 'x': 68, 'y': 160, 'row': [{'id': 'n1', 'type': 'char', 'v': '5', 'mode': 'math'}]}}}])
    tap(*at(300, 340)); pg.click('.tools [data-do="tools"]'); w(300)
    heads = ev("[...document.querySelectorAll('.pgtools h4')].map(h=>h.textContent)")
    check(f'STYLE-01 Aa has Writing style, Text size, Zoom, Page (with the papers in its row, PAGE-14) and Page turn ({heads})', all(x in heads for x in ['Writing style', 'Text size', 'Zoom', 'Page', 'Page turn']) and pg.locator('.pgtools [data-set="paper"]').count() == 5)
    reach = ev("[...document.querySelectorAll('.pgtools button')].every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=360||!!b.closest('.chips')})")
    check('STYLE-01 every control in Aa is within the 360 px screen (chip rows slide sideways, D-25)', reach)
    pg.click('.pgtools [data-set="writing"][data-v="Caveat"]'); w(250)
    check('STYLE-01 a change shows live behind the open panel', 'Caveat' in ev("document.querySelector('#app').style.getPropertyValue('--hand')") and pg.locator('.pgtools').count() == 1)
    pg.click('.pgtools [data-set="paper"][data-v="grid"]'); w(200)
    check('STYLE-01 Paper is in Aa', ev('S.paper') == 'grid')
    tick = ev("getComputedStyle(document.querySelector('.pgtools .chip.on'),'::before').content")
    check(f'STYLE-04 the active choice is ticked, not only coloured ({tick})', '✓' in tick)
    pg.click('.pgtools [data-set="writing"][data-v="InkHand"]'); w(250)
    check('INK-05 with InkHand, Aa offers its speed: Off, Normal, Fast', ev("[...document.querySelectorAll('.pgtools [data-set=speed]')].map(b=>b.dataset.v)") == ['off', 'normal', 'fast'])
    pg.click('.pgtools [data-set="speed"][data-v="off"]'); w(200)
    check('INK-05 speed Off is kept', ev('DATA.ink.speed') == 'off' and ev('NB2.inkhand.prefs().speed') == 'off')
    pg.click('.pgtools [data-do="larger"]'); w(150); pg.click('.pgtools [data-set="flip"][data-v="off"]'); w(150)
    before = json.dumps(doc())
    pg.click('.pgtools [data-do="lookReset"]'); w(300)
    check(f'STYLE-03 Reset puts the look back (Kalam, size 18, curl, InkHand off) and leaves the writing alone ({ev("[S.hand,DATA.fs,DATA.flip,DATA.ink.on]")})',
          ev("[S.hand,DATA.fs,DATA.flip,DATA.ink.on,DATA.ink.speed]") == ["'Kalam'", 18, 'curl', 0, 'normal'] and json.dumps(doc()) == before)
    ev('S.panel=false;render()'); w(150)
    on = ev("(()=>{const t=document.querySelector('#kb .tscroll .on'),s=getComputedStyle(t);return [s.fontWeight,s.borderBottomStyle,s.borderBottomWidth,s.backgroundColor,s.color,getComputedStyle(document.querySelector('#kb .tscroll button:not(.on)')).backgroundColor]})()")
    check(f'STYLE-04 KEY-02 the active tab is marked by shape (bold, in a filled shape; a line under it in the old look) ({on})', int(on[0]) >= 600 and on[3] != on[5] and on[3] != 'rgba(0, 0, 0, 0)')
    ev("NB2.state.ed.setCursor({block:'b1',row:'root',after:'n1',hint:1});NB2.relayout()"); w(150); pg.click('.tools [data-arg="box"]'); w(200)
    check(f"STYLE-04 Box on the note is pressed ({pg.locator('.tools [data-arg=box]').get_attribute('aria-pressed')})", pg.locator('.tools [data-arg="box"]').get_attribute('aria-pressed') == 'true')
    sh = ev("(n=>[...document.querySelectorAll('.tools [data-arg]')].filter(b=>['box','ul'].includes(b.dataset.arg)||b.dataset.do==='lk').slice(0,2).map(b=>getComputedStyle(b).backgroundColor))()")
    check(f'STYLE-04 Box on is a filled button, the one beside it is not ({sh})', len(sh) == 2 and sh[0] != sh[1] and sh[0].startswith('rgb') and sh[1] == 'rgba(0, 0, 0, 0)')
    ev("DATA.look={nb:'old'};render()"); w(100); sh = ev("getComputedStyle(document.querySelector('.tools [data-arg=box]')).boxShadow"); check(f'STYLE-04 in the old look: a ring inside the button ({sh})', 'inset' in sh); ev("DATA.look={};render()"); w(100)

    # ================= D-25 (0.8.4): Aa docks in the keyboard's place, frosted, with the page live above it =================
    ev("S.tab='Basic';DATA.tab='Basic'")
    book([{'nextId': 3, 'order': ['b1'], 'blocks': {'b1': {'id': 'b1', 'x': 68, 'y': 480, 'row': [{'id': 'n1', 'type': 'char', 'v': '5', 'mode': 'math'}]}}}])
    tap(*at(300, 470)); w(200)
    tl0, kb0 = box('.tools'), box('#kb')
    pg.click('.tools [data-do="tools"]'); w(400)
    tl1, pb = box('.tools'), box('.pgtools')
    check(f'D-25 Aa takes the keys\' place: same top, to the foot of the screen, the bar stays put (keys {kb0}, Aa {pb})',
          pb and abs(pb['y'] - kb0['y']) < 3 and abs(pb['y'] + pb['height'] - 800) < 2 and abs(tl1['y'] - tl0['y']) < 2 and pg.locator('#kb').count() == 0)
    cb = box('#caret')
    check(f'D-25 the line being written stays in view above Aa ({cb}, Aa from {pb["y"]:.0f})', cb and cb['height'] > 4 and 0 < cb['y'] and cb['y'] + cb['height'] <= pb['y'] - 4)
    fx = ev("(()=>{const s=getComputedStyle(document.querySelector('.pgtools'));return [s.backdropFilter||s.webkitBackdropFilter,s.backgroundColor]})()")
    check(f'D-25 Aa is frosted glass: blurred and see-through ({fx})', 'blur' in fx[0] and ('rgba' in fx[1] or 'color(' in fx[1] or ' / ' in fx[1]))
    fs0 = ev("parseFloat(getComputedStyle(document.querySelector('#page .blk')).fontSize)")
    pg.click('.pgtools [data-do="larger"]'); w(300)
    fs1 = ev("parseFloat(getComputedStyle(document.querySelector('#page .blk')).fontSize)"); cb = box('#caret'); pb = box('.pgtools')
    check(f'D-25 a size change shows on the page at once, Aa still open, the line still above it ({fs0} -> {fs1})', fs1 > fs0 and pg.locator('.pgtools').count() == 1 and cb and cb['y'] + cb['height'] <= pb['y'] - 4)
    ev("document.querySelector('.pgtools').scrollTop=1e4"); w(100); st0 = ev("document.querySelector('.pgtools').scrollTop")
    pg.click('.pgtools [data-set="paper"][data-v="grid"]'); w(250)
    st1 = ev("document.querySelector('.pgtools').scrollTop")
    check(f'D-25 a choice low in Aa keeps the panel where it was scrolled ({st0} -> {st1})', st0 > 20 and abs(st1 - st0) < 2 and ev('S.paper') == 'grid')
    reach = ev("[...document.querySelectorAll('.pgtools button')].every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=360||b.closest('.chips')})")
    check('D-25 every control fits the 360 px width (chip rows slide sideways)', reach)
    tap(180, 150)
    check('D-25 a tap on the page closes Aa and the same keys come back, the bar where it was', pg.locator('.pgtools').count() == 0 and pg.locator('#kb [data-k="7"]').count() == 1 and abs(box('.tools')['y'] - tl0['y']) < 2)
    ev("setSize(18);S.paper='ruled';render()"); w(150)

    check('no page errors ' + '; '.join(errs[:3]), not errs)
    br.close()
print('ALL PASSED' if not fails else f'{len(fails)} FAILED')
sys.exit(1 if fails else 0)
