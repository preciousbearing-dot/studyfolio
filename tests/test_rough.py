"""The side toolbar and rough paper (0.9.5, spec tools.md DESK-01..08, RGH-01..10, TT-01..03, TT-11).
A sheet of rough paper is a page like any other, over the page, and the cursor is on one of the two. The same work done on the
page and on a sheet must give the same document, drawn the same (RGH-04); nothing done on one may ever reach the other.
Run: tools/build_www.sh <node_modules> && python3 tests/test_rough.py"""
import functools, http.server, json, pathlib, threading, sys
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
    print(('ok   ' if ok else 'FAIL ') + name + (f'  [{info}]' if info != '' and not ok else ''), flush=True)
    if not ok: fails.append(name)
OPEN = "S.screen==='book2' && !!document.querySelector('#stage') && !document.querySelector('#shell .sh-fly')"

with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport={'width': 360, 'height': 740}, has_touch=True, is_mobile=True, device_scale_factor=2)
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    reqs = []; pg.on('request', lambda r: reqs.append(r.url))
    w = pg.wait_for_timeout; ev = pg.evaluate; cdp = c.new_cdp_session(pg)
    def tap(x, y): pg.touchscreen.tap(x, y); w(420)
    def touch(t, x=None, y=None): cdp.send('Input.dispatchTouchEvent', {'type': 'touch' + t, 'touchPoints': [] if x is None else [{'x': x, 'y': y}]})
    def drag(x0, y0, x1, y1, n=8, hold=0):
        touch('Start', x0, y0); w(hold or 10)
        for i in range(1, n + 1): touch('Move', x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n); w(14)
        touch('End'); w(350)
    rect = lambda q: ev("(q=>{const e=document.querySelector(q);if(!e)return null;const r=e.getBoundingClientRect();return {l:r.left,t:r.top,r:r.right,b:r.bottom,w:r.width,h:r.height}})(%s)" % json.dumps(q))
    doc = lambda: ev("JSON.stringify(NB2.state.ed.ed.doc)")
    page = lambda: ev("JSON.stringify(book().pages[S.pg])")
    rough = lambda i=0: ev("i=>JSON.stringify((sheetsOf(book(),book().pids[S.pg])[i]||{}).page)", i)
    txt = lambda: ev("NB2.texts().join('|')")
    n_sheets = lambda: ev("sheetsOf(book(),book().pids[S.pg]).length")
    def ty(s):
        for ch in s: ev("c=>NB2.act('ch',c)", ch)
        w(50)
    def nx(): ev('NB2.nextLine()')
    def handle():
        r = rect('.dkh'); return (r['r'] - 5 if ev("document.querySelector('.dkh').classList.contains('r')") else r['l'] + 5), (r['t'] + r['b']) / 2
    def tool(t): tap(*handle()); pg.click(f'.dkbar [data-arg="{t}"]'); w(450)
    # taps on the live paper by its own units
    def at(q, x, y):
        r = rect(q); k = r['w'] / 600; tap(r['l'] + x * k, r['t'] + y * k)
    pg.goto(URL); w(500); enter(pg)
    pg.click('#shell .sh-plus'); w(400); pg.click('#shell >> text=New notebook'); w(500)
    pg.fill('#shell [aria-label="Name of the notebook"]', 'Desk'); pg.click('#shell >> text=Place on the'); w(1500); until(pg, OPEN)

    # ---- DESK
    h = rect('.dkh'); i = rect('.dkh i')
    check('DESK-01 the handle rests on the right edge: 6 by 46 seen, 44 by 80 to touch', round(i['w']) == 6 and round(i['h']) == 46 and round(h['w']) == 44 and round(h['h']) == 80 and h['r'] == 360, (h, i))
    check('DESK-08 no rough paper code until it is wanted', not any('rough.js' in u for u in reqs))
    at('#page', 100, 140); ty('2x+3=11'); w(300)
    r = rect('.dkh'); kb = rect('.tools')
    check('DESK-01 with the keys open it stays above them, at 40%', r['b'] <= kb['t'] and abs(float(ev("getComputedStyle(document.querySelector('.dkh')).opacity")) - .4) < .01, (r, kb))
    before = doc(); tap(*handle()); w(100)
    check('DESK-01 one tap opens the toolbar, with the keys open', ev('S.desk') is True and pg.locator('.dkbar').count() == 1)
    bar = rect('.dkbar'); hs = ev("[...document.querySelectorAll('.dkl button:not(.dkm)')].map(b=>b.offsetHeight)")
    check('DESK-02 only the tools that are built, each with its name and at least 44 high', ev("[...document.querySelectorAll('.dkl button:not(.dkm)')].map(b=>b.textContent.trim()).join()") == 'Rough,Tables,Calculate,Check,Shapes,Ruler,Formulas,Log tables,Question,Exercise' and min(hs) >= 44, hs)
    check('DESK-02 ... and it stays above the keys', bar['b'] <= kb['t'] and bar['t'] >= 0 and bar['r'] <= 360, bar)
    tap(60, 200); check('DESK-02 a tap outside closes it, and does nothing else', not ev('S.desk') and doc() == before and ev('S.kb'))
    tap(*handle()); ev('goBack()'); w(100); check('DESK-05 Back closes the toolbar first', not ev('S.desk') and ev('S.kb'))
    pg.set_viewport_size({'width': 360, 'height': 640}); w(400); tap(*handle()); bar = rect('.dkbar'); t = rect('.tools')
    check('DESK-02 it fits above open keys at 360 by 640', bar['t'] >= 0 and bar['b'] <= t['t'], (bar, t))
    n_ = ev("[...document.querySelectorAll('.dkl button:not(.dkm)')].filter(e=>{const r=e.getBoundingClientRect(),b=document.querySelector('.dkbar').getBoundingClientRect();return r.top>=b.top&&r.bottom<=b.bottom&&r.height>=44&&r.width>=44}).length")
    check('DESK-10 the new look shows every tool at once, there too, each big enough to touch', n_ == ev("document.querySelectorAll('.dkl button:not(.dkm)').length") and n_ >= 10, n_)
    ev("goBack();DATA.look={nb:'old'};render()"); w(200); tap(*handle())   # the notebook as it was: one column that scrolls
    # the bar grows no longer: the rest of the tools are scrolled to, and an arrow says so (DESK-10)
    look = lambda: ev("(()=>{const l=document.querySelector('.dkl'),q=s=>!document.querySelector('.dkm.'+s).hidden,r=l.getBoundingClientRect();return {up:q('up'),down:q('down'),top:l.scrollTop,seen:r.height/58,more:l.scrollHeight-l.clientHeight,cut:[...l.querySelectorAll('button:not(.dkm)')].some(b=>{const x=b.getBoundingClientRect();return x.top<r.bottom-10&&x.bottom>r.bottom+10})}})()")
    pg.screenshot(path='/tmp/claude-0/s/905283288481/scratchpad/bar.png') if 'pic' in sys.argv else None; a = look(); check('DESK-10 more tools than fit: an arrow down, none up, and a tool cut through its middle', a['down'] and not a['up'] and a['cut'] and a['more'] > 10, a)
    r = rect('.dkl'); drag((r['l'] + r['r']) / 2, r['b'] - 12, (r['l'] + r['r']) / 2, r['t'] + 6, 8, 0); w(500); a = look(); first = a['top']
    if a['down']: drag((r['l'] + r['r']) / 2, r['b'] - 12, (r['l'] + r['r']) / 2, r['t'] + 6, 8, 0); w(500); a = look()   # nine tools: two swipes
    check('DESK-10 a finger scrolls them: the last tool is reached, the arrow is above now, nothing was opened', first > 100 and a['up'] and not a['down'] and ev('S.desk') is True and not ev('S.kit') and not ev('S.sheet'), (a, ev('[S.desk,S.kit,S.sheet]')))
    top0 = a['top']; pg.click('.dkm.up'); w(700); a = look(); check('DESK-10 a tap on the arrow scrolls back two tools', a['down'] and 100 <= top0 - a['top'] <= 130 and ev('S.desk') is True, (top0, a))
    n = 1
    while a['up'] and n < 6: pg.click('.dkm.up'); w(700); a = look(); n += 1
    check('DESK-10 ... and tap by tap to the first tool, where the arrow goes', not a['up'] and a['top'] <= 4 and n == -(-(top0 - 4) // 116) and ev('S.desk') is True, (top0, n, a))
    ev('goBack()'); w(100); pg.set_viewport_size({'width': 360, 'height': 900}); w(400); tap(*handle()); a = look(); check('DESK-10 on a tall screen too it stops at four tools and a half', 4 <= a['seen'] <= 4.7 and a['down'], a)
    ev("DATA.look={};render()")
    ev('goBack()'); pg.set_viewport_size({'width': 360, 'height': 740}); w(400)
    ev('S.kb=false;S.cur=false;render()'); w(200)
    for k in range(5):
        x, y = handle(); drag(x, y, 60, y, 7); w(800); bad = ev('S.desk') or ev('S.pg') != 1
        if bad: break
        drag(10, y, 330, y, 7); w(800)
        if ev('S.pg') != 0 or ev('S.desk'): bad = True; break
    check('DESK-03 a swipe that starts on the handle turns the page and opens nothing', not bad, ev('[S.desk,S.pg]'))
    x, y = handle(); drag(x, y, x, y - 150, 8, 520); y2 = handle()[1]
    check('DESK-04 held and dragged, it goes up', abs(y - 150 - y2) < 14 and not ev('S.desk'), (y, y2))
    drag(x, y2, 40, y2 + 60, 8, 520); check('DESK-04 ... and to the left edge', rect('.dkh')['l'] == 0 and ev('DATA.desk.side') == 'l', rect('.dkh'))
    tool('tables'); check('DESK-04 it opens from there too', ev('S.sheet') == 'tables'); ev('goBack()'); w(200)
    ev("DATA.desk={side:'r',y:.5};render()"); w(100)

    # ---- RGH-01: the sheet
    at('#page', 100, 140); d0 = page(); st0 = ev("document.querySelector('.pgst').scrollTop"); tool('rough')
    r = rect('#rough'); s = rect('.rgst .paper'); m = rect('.pgst .paper')
    check('RGH-01 three quarters wide the first time, against the right side', abs(r['w'] - 270) <= 1 and abs(r['r'] - 360) <= 1, r)
    check('RGH-01 the same size and scale as the page', abs(s['w'] - m['w']) < .6 and ev("document.querySelector('.rgst .paper').offsetHeight") == 1408, (s, m))
    check('RGH-05 squared at first', 'grid' in ev("document.querySelector('.rgst .paper').className") and ev('S.paper') == 'grid')
    check('one live paper: the sheet has the cursor', ev("document.querySelectorAll('#page').length") == 1 and ev("!!document.querySelector('.rgst #page') && !!document.querySelector('.rgst #caret') && S.rg==='r1'"))
    check('no title or date on a sheet', pg.locator('#rough .pdate').count() == 0)
    at('#page', 100, 140); ty('56*4=224'); w(500)
    check('writing goes on the sheet, never on the page', page() == d0 and txt() == '56*4=224', txt())
    # RGH-08
    ev('NB2.undo()'); w(60); check('RGH-08 Undo acts on the paper with the cursor', page() == d0 and txt() != '56*4=224'); ev('NB2.redo()'); w(60)
    while ev('NB2.can.undo ? true : !!NB2.state.ed.ed.history.undo.length'):
        ev('NB2.undo()')
        if not ev('NB2.state.ed.ed.history.undo.length'): break
    check('RGH-08 all of the sheet\'s Undo leaves the page alone', page() == d0 and txt() == '')
    for _ in range(12): ev('NB2.redo()')
    check('... and Redo brings the sheet back', txt() == '56*4=224', txt())
    # RGH-02
    was = ev("[...document.querySelectorAll('.rgst .blk')].map(b=>b.style.left+b.style.top+b.offsetWidth).join()"); wd = doc(); ok = True; ws = []
    y = rect('#rough')['t'] + 200
    for k in range(20):
        e = rect('.rg-edge'); drag(e['l'] + 9, y, 30 if k % 2 else 236, y, 4); ws.append(round(rect('#rough')['w']))
        ok = ok and ev("[...document.querySelectorAll('.rgst .blk')].map(b=>b.style.left+b.style.top+b.offsetWidth).join()") == was and doc() == wd
    check('TT-02 its edge pulled from side to side 20 times: no writing moves', ok and max(ws) == 316 and min(ws) <= 140, ws)
    e = rect('.rg-edge'); drag(e['l'] + 9, y, -60, y, 6); check('RGH-02 as wide as it goes, 44 of the page still shows', round(rect('#rough')['l']) == 44, rect('#rough'))
    e = rect('.rg-edge'); drag(e['l'] + 9, y, 356, y, 6); check('RGH-02 at its least, a third of the screen', round(rect('#rough')['w']) == 120, rect('#rough'))
    ty('+1234567'); w(300); q, r = rect('#caret'), rect('.rgst')
    check('RGH-02 the sheet slides sideways to keep the cursor in sight', q['l'] >= r['l'] and q['r'] <= r['r'], (q, r)); 
    ev('DATA.rgw=.75;render()'); w(200)
    # RGH-03
    ev("document.querySelector('.pgst').scrollTop=0"); s0 = ev("[document.querySelector('.pgst').scrollTop,document.querySelector('.rgst').scrollTop]")
    drag(45, 300, 45, 180); s1 = ev("[document.querySelector('.pgst').scrollTop,document.querySelector('.rgst').scrollTop]")
    check('RGH-03 the page beside it is dragged on its own', s1[0] > s0[0] + 60 and s1[1] == s0[1] and ev('S.rg') == 'r1', (s0, s1))
    ev("document.querySelector('.pgst').scrollTop=0"); pr = ev("[...document.querySelectorAll('.pgst .blk .c')][1].getBoundingClientRect().left"); py = rect('.pgst .blk')
    tap(pr + 1, (py['t'] + py['b']) / 2)
    check('RGH-03 a tap on the page moves the cursor there; the sheet stays', ev('S.rg') is None and pg.locator('#rough').count() == 1 and ev("!!document.querySelector('.pgst #caret')"))
    rs = rough(); ty('9'); w(500); check('... and he writes on the page again', txt().startswith('29x+3=11') and rough() == rs, txt())
    ev('NB2.undo()'); w(60); check('RGH-08 Undo is the page\'s now', txt() == '2x+3=11' and rough() == rs, txt())
    # back
    tap(250, 300); check('a tap on the sheet: the cursor is there again', ev('S.rg') == 'r1')
    check('no page turning over the sheet', (drag(200, 300, 60, 300, 6) or ev('S.pg') == 0) and ev('S.rg') == 'r1')
    if not ev('S.kb'): tap(250, 300)
    ev('goBack()'); w(200); a = ev('[S.kb,NB2.rough.on]'); ev('goBack()'); w(500); z = ev('[NB2.rough.on,S.screen]')
    check('DESK-05 Back: the keyboard, then the rough paper, the notebook stays open', a == [False, True] and z == [False, 'book2'], (a, z))
    check('TT-01 closed, the page is as it was, where it was', json.loads(page())['blocks'] == json.loads(d0)['blocks'] and ev("!!document.querySelector('.pgst#stage #page') && document.querySelectorAll('.rgst').length===0"), txt())

    # ---- RGH-04: the same work on the page and on a sheet
    WORK = """async () => {
      const N = NB2, wait = ms => new Promise(r => setTimeout(r, ms)), out = [];
      let seed = 11; const rnd = n => (seed = Number((BigInt(seed) * 1103515245n + 12345n) % 2147483648n), Math.floor(seed / 4096) % n);
      N.act('ch','1');
      for (let i = 0; i < 170; i++) {
        const x = rnd(24);
        if (x < 11) for (const ch of ['3x+4=7','the area is ','12.5','y=','- 9 ','LCM'][rnd(6)]) N.act('ch', ch);
        else if (x < 14) N.nextLine(); else if (x < 16) N.act(['left','right','up','down'][rnd(4)]);
        else if (x === 16) N.state.ed.structure('frac'); else if (x === 17) N.state.ed.structure('root'); else if (x === 18) N.act('del');
        else if (x === 19) N.undo(); else if (x === 20) N.redo(); else if (x === 21) N.act('right'); else if (x === 22) { N.nextLine(); N.addTable('ladder', { cols: 3 }); for (const v of [4, 6, 8, 2]) { N.act('ch', String(v)); N.nextLine(); } }
        else N.act('up');
        N.follow();
        if (i % 20 === 0) await wait(5);
      }
      await wait(60);
      const p = document.querySelector('#page').getBoundingClientRect(), k = p.width / 600;
      const d = N.state.ed.ed.doc;
      return { n: d.order.length, doc: JSON.stringify(d, (k, v) => typeof v === 'number' ? Math.round(v * 100) / 100 : v), h: Math.round(document.querySelector('#page').offsetHeight), box: d.order.map(id => { const r = document.querySelector('#page .blk[data-b="' + id + '"]').getBoundingClientRect(); return [(r.left - p.left) / k, (r.top - p.top) / k, r.width / k, r.height / k].map(v => Math.round(v)).join(); }).join(' ') };
    }"""
    ev("NB2.turn(1)"); w(900); at('#page', 72, 112); one = ev(WORK)
    ev("NB2.leave();S.kb=false;render()"); ev("NB2.turn(1)"); w(900); tool('rough'); at('#page', 72, 112); two = ev(WORK)
    check('RGH-04 170 pieces of the same work on a page and on a sheet give the same document', one['doc'] == two['doc'] and one['n'] > 10, (one['n'], two['n'], one['doc'][:200], two['doc'][:200]))
    check('RGH-04 ... drawn in the same places', one['box'] == two['box'] and one['h'] == two['h'], (one['h'], two['h']))
    ev('NB2.roughClose()'); w(400); ev("NB2.turn(-1)"); w(900); ev("NB2.turn(-1)"); w(900)

    # ---- RGH-06, RGH-05
    tool('rough'); check('opened again, it is the sheet he was on', txt().startswith('56*4=224'), txt())
    pg.click('[data-arg="add"]'); w(400)
    check('RGH-06 New sheet: 2 of 2, empty', n_sheets() == 2 and '2 of 2' in pg.locator('.rg-head').inner_text() and txt() == '', pg.locator('.rg-head').inner_text())
    at('#page', 100, 140); ty('second'); hd = rect('.rg-head'); drag(hd['l'] + 60, hd['t'] + 20, hd['l'] + 200, hd['t'] + 20, 6)
    check('RGH-06 a swipe on its heading goes to the sheet before', '1 of 2' in pg.locator('.rg-head').inner_text() and txt().startswith('56*4'), pg.locator('.rg-head').inner_text())
    pp = ev("sheetOf(book(),0).paper"); ev("DO.tools()"); w(300); pg.click('.pgtools [data-set="paper"][data-v="dotted"]'); w(200)
    check('RGH-05 its paper is changed in Aa, the page keeps its own', ev("[S.paper,sheetOf(book(),0).paper,sheetsOf(book(),book().pids[0]).map(s=>s.paper).join('+')].join()") == f'dotted,{pp},dotted+grid' and 'dotted' in ev("document.querySelector('.rgst .paper').className") and pp in ev("document.querySelector('.pgst .paper').className"))
    ev("S.panel=null;render()") ; w(200)
    pg.click('[data-arg="next"]'); w(300)
    for _ in range(8):
        pg.click('[data-arg="add"]'); w(120); ev("NB2.act('ch','1')")
    check('RGH-06 ten sheets, and New sheet is off', n_sheets() == 10 and ev("document.querySelector('.rb-add').disabled"), n_sheets())
    for _ in range(8): pg.click('[data-arg="del"]'); w(60); pg.click('[data-arg="delok"]'); w(120)
    check('a sheet is thrown away only after he says so', n_sheets() == 2 and pg.locator('.rg-head [data-arg="del"]').count() == 1)

    # ---- RGH-09: to the page
    while '1 of 2' not in pg.locator('.rg-head').inner_text(): pg.click('[data-arg="prev"]'); w(200)
    tap(45, 200); 
    ev("(()=>{const e=NB2.state.ed,d=e.ed.doc,b=d.blocks[d.order[0]];e.setCursor({block:b.id,row:'root',after:b.row[b.row.length-1].id,hint:b.row.length})})()"); ev('NB2.nextLine()'); w(100)
    p0, r0 = page(), rough(); hp = ev('NB2.state.ed.ed.history.undo.length')
    tap(200, 300); ev("NB2.state.ed.selectNote(NB2.state.ed.ed.doc.order[0]);render()"); w(300)
    check('RGH-09 on a sheet the selection bar offers Copy and Move to the page', pg.locator('.sb-page [data-a="toCopy"]').is_visible() and pg.locator('.sb-page [data-a="toMove"]').is_visible())
    bx = rect('.sb-page'); check('... inside the screen', bx and bx['l'] >= 0 and bx['r'] <= 360, bx)
    pg.click('.sb-page [data-a="toCopy"]'); w(400)
    p1 = ev("(d=>d.order.map(k=>d.blocks[k].row.map(n=>n.v).join('')+'@'+d.blocks[k].y))(book().pages[0])")
    check('RGH-09 Copy: it lands on the page, at its cursor, as writing; the sheet is unchanged', len(p1) == 2 and p1[1].startswith('56*4=224') and int(p1[1].split('@')[1]) == int(p1[0].split('@')[1]) + 32 and rough() == r0 and ev('S.rg') == 'r1', p1)
    ev("NB2.state.ed.selectNote(NB2.state.ed.ed.doc.order[0]);render()"); w(300); pg.click('.sb-page [data-a="toMove"]'); w(400)
    p2 = ev("book().pages[0].order.length"); check('RGH-09 Move: on the page, and off the sheet', p2 >= 2 and txt() == '', (p2, txt()))
    ev('NB2.undo()'); w(100); check('RGH-09 the sheet\'s Undo brings back what was moved', txt().startswith('56*4=224'), txt())
    tap(45, 200); ev('NB2.undo()'); w(60); ev('NB2.undo()'); w(100); check('RGH-09 one Undo for each on the page takes them off', json.loads(page())['blocks'] == json.loads(p0)['blocks'], page()[:300])

    # ---- RGH-07: with its page; kept
    tap(300, 300); ev('flush()'); w(500); r0 = rough(0); r1 = rough(1)
    ev('NB2.roughClose()'); w(400); ev("NB2.pages.open()"); w(700)
    check('RGH-07 a page with writing on a rough sheet shows a folded corner in Pages', ev("[...document.querySelectorAll('#pnav .pnt')].map(e=>!!e.querySelector('.pnrg')).join()") == 'true,false,true' and 'with rough paper' in ev("document.querySelector('#pnav .pnt').getAttribute('aria-label')"))
    pg.click('#pnav .pnt[data-i="0"]'); w(500); pg.click('#pnav [data-pn="dup"]'); w(400)
    check('RGH-07 a copy of the page has copies of its sheets', ev("sheetsOf(book(),book().pids[1]).length") == 2 and ev("allSheets(book()).map(s=>s.sid).filter((s,i,a)=>a.indexOf(s)!==i).length") == 0)
    pg.click('#pnav .pnt[data-i="0"]'); w(500); gone = ev("book().pids[0]"); pg.click('#pnav [data-pn="del"]'); w(200); pg.click('#pnav [data-pn="delok"]'); w(500); ev('flush()'); w(400)
    pg.reload(); w(500); enter(pg); ev("SHELL.openBook(DATA.books[0].id,0)"); w(1300); until(pg, OPEN)
    check('a restart keeps the sheets of a page in Recently deleted', ev("p=>sheetsOf(book(),p).length", gone) == 2)
    ev("NB2.pages.open()"); w(700); pg.click('#pnav [data-pn="bin"]'); w(400); pg.click('#pnav [data-pn="restore"]'); w(400)
    check('TT-03 deleted and restored: both sheets are back, dot for dot', ev("p=>book().pids.includes(p)&&JSON.stringify(sheetsOf(book(),p)[0].page)", gone) == r0 and ev("p=>JSON.stringify(sheetsOf(book(),p)[1].page)", gone) == r1)
    ev("NB2.pages.close()"); w(300)
    text = ev("libraryFile([book()])"); inv = ev("(t=>{const f=JSON.parse(t),n=cleanBook(f.books[0]);return JSON.stringify([allSheets(n).map(s=>JSON.stringify(s.page.order.map(k=>s.page.blocks[k].row.map(n=>n.v||n.type).join('')))).sort(),allSheets(n).length])})(%s)" % json.dumps(text))
    now = ev("JSON.stringify([allSheets(book()).map(s=>JSON.stringify(s.page.order.map(k=>s.page.blocks[k].row.map(n=>n.v||n.type).join('')))).sort(),allSheets(book()).length])")
    live = json.loads(now); got = json.loads(inv)
    check('TT-11 a saved copy opened again has the sheets of every page in it', got[1] >= 4 and all(x in live[0] for x in got[0]), (got[1], live[1]))
    bad = ev("""(t=>{const f=JSON.parse(t),b=f.books[0];b.sheets={[b.pids[0]]:[{sid:'../x',page:{}},{sid:'r1',paper:'x" onload=1',page:{order:['z'],blocks:3}},{sid:'r1',page:null},null,7],nope:[{sid:'r9'}],[b.pids[1]]:'no'};const n=cleanBook(b);return JSON.stringify([Object.keys(n.sheets||{}).length,allSheets(n).map(s=>[s.sid,s.paper,s.page.order.length].join())])})(%s)""" % json.dumps(text))
    check('a file cannot bring in anything else as a sheet', bad == '[1,["r1,grid,0"]]', bad)

    # ---- DESK-06, 07: turned, dark, InkHand, both papers
    tool('rough') if ev('S.pg') == 0 else (ev('NB2.turn(-1)'), w(900), tool('rough'))
    at('#page', 100, 300); sid = ev('S.rg'); d = doc(); pd = page()
    pg.set_viewport_size({'width': 740, 'height': 360}); w(900); r, st = rect('#rough'), rect('.pgst')
    check('DESK-06 turned on its side, the sheet stays, over the page and not over the keys', ev('S.rg') == sid and doc() == d and abs(r['r'] - st['r']) < 1.5 and r['b'] <= st['b'] + 1, (r, st))
    ka, kb_ = ev("['.pgst .paper','.rgst .paper'].map(q=>document.querySelector(q).getBoundingClientRect().width)"); check('... at the page\'s scale', abs(ka - kb_) < 1, (ka, kb_))
    pg.set_viewport_size({'width': 360, 'height': 740}); w(900)
    ka, kb_ = ev("['.pgst .paper','.rgst .paper'].map(q=>document.querySelector(q).getBoundingClientRect().width)"); check('... and back again', abs(ka - 360) < 1 and abs(kb_ - 360) < 1 and doc() == d and page() == pd, (ka, kb_))
    ev("DATA.ink={on:1,way:'picture',hand:0};render()"); w(500)
    n = ev("['.pgst','.rgst'].map(q=>[...document.querySelectorAll(q+' .blk')].filter(b=>b.querySelector('canvas.ih')&&b.querySelector('canvas.ih').width>1).length+'/'+document.querySelectorAll(q+' .blk').length)")
    check('InkHand draws on both papers', all(x.split('/')[0] == x.split('/')[1] and x[0] != '0' for x in n), n)
    ev("DATA.ink.on=0;render()"); w(300)
    check('... and is gone from both when turned off', ev("document.querySelectorAll('.pgst .ih,.rgst .ih').length") == 0)
    names = ev("[...document.querySelectorAll('#rough button,.dkh')].filter(b=>!b.getAttribute('aria-label')).length"); check('DESK-07 every button has a spoken name', names == 0)
    # closing the notebook from a sheet
    ev('NB2.roughClose()'); w(300); tool('rough'); ty('last'); ev('closeBook()'); w(1300); ev("SHELL.openBook(DATA.books[0].id,0)"); w(1300); until(pg, OPEN)
    check('closing the notebook with a sheet open keeps what was written on it', ev("allSheets(book()).some(s=>s.page.order.some(k=>s.page.blocks[k].row.map(n=>n.v).join('').includes('last')))") and not ev('NB2.rough.on'))
    # an empty sheet leaves nothing
    ev('NB2.turn(1)'); w(900); ev('NB2.turn(1)'); w(900); ev('NB2.turn(1)'); w(900); n0 = ev('allSheets(book()).length'); tool('rough'); ev('NB2.roughClose()'); w(400)
    check('a sheet with nothing on it is not kept', ev('allSheets(book()).length') == n0, n0)
    check('no script errors', not errs, errs[:3])
    b.close()
print('FAILED ' + str(len(fails)) if fails else 'all ok'); sys.exit(1 if fails else 0)
