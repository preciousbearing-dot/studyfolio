"""The stress notebook (spec section 7, item 9; S5 part 3, 0.8.8): 100 pages, the first with 500 notes, made by the app itself
(engine/stress.js, the same as Settings > For testing in the test app). AT-18: open, write, zoom, turn, save, reopen.
PERF-03: a 500-note page and a 100-page notebook open and edit without lag (key work at a 4x slower CPU: typical under 16 ms,
slowest 5% under 50 ms, as the Engine lab's speed test). PERF-04: only the open page is drawn, and memory stays flat over 50
page turns. Times are printed so each CI run shows them.
Run: tools/build_www.sh <node_modules> && python3 tests/test_stress.py (the new look), then again with `old` (the notebook as it was)"""
import functools, http.server, json, pathlib, statistics, sys, threading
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
def q(a, p):
    a = sorted(a); return round(a[min(len(a) - 1, int(p * len(a)))], 1) if a else 0

OPEN = "S.screen==='book2' && !!document.querySelector('#stage') && !document.querySelector('#shell .sh-fly')"
# the synchronous work of one key, with the layout it causes (the frame is drawn after it)
KEY = "a=>{const t=performance.now();NB2.act('ch',a);document.body.offsetHeight;return performance.now()-t}"
# the app's content policy allows no eval in the page: the code to time is put into the expression itself
SYNC = lambda code: "(()=>{const t=performance.now();" + code + ";document.body.offsetHeight;return performance.now()-t})()"
# the digits written on the first page (characters only, never the ids of notes or nodes)
DIGITS = "(JSON.stringify(book().pages[0].order.map(i=>book().pages[0].blocks[i].row)).match(/\"v\":\"[0-9]\"/g)||[]).length"

with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport={'width': 384, 'height': 800}, has_touch=True, is_mobile=True)
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    cdp = c.new_cdp_session(pg); cdp.send('Performance.enable')
    w = pg.wait_for_timeout; ev = pg.evaluate
    def metrics():
        for _ in range(3): cdp.send('HeapProfiler.collectGarbage'); w(150)
        m = {x['name']: x['value'] for x in cdp.send('Performance.getMetrics')['metrics']}
        return {'heapMB': round(m['JSHeapUsedSize'] / 1048576, 1), 'nodes': int(m['Nodes']), 'listeners': int(m['JSEventListeners'])}
    def timed(expr):
        return ev("(async()=>{const t=performance.now();await (" + expr + ");return performance.now()-t})()")

    pg.goto(URL); enter(pg); w(300)
    LOOK = 'old' if 'old' in sys.argv[1:] else 'new'; ev(f"DATA.look={{nb:'{LOOK}'}};render()"); w(100); print('the notebook in the', LOOK, 'look')
    # ---- AT-18 open: the stress notebook is made and opened the way the test app's Settings does it
    made = timed("SAFE_API.loadStressBook()")
    until(pg, OPEN, 30000); w(1200)
    bid = ev('S.bookId')
    check('the stress notebook is made and opened: 100 pages, 500 notes on the first', ev('book().pages.length') == 100
          and ev('book().pages[0].order.length') == 500 and ev("document.querySelectorAll('#page .blk').length") == 500, f'{made:.0f} ms to make it')
    ev("DATA.flip='off'")                                      # turns without the curl animation, so each turn is timed alone

    # ---- a 4x slower CPU from here on, as the Engine lab's speed test (spec PERF-01)
    cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
    t_open = [ev(SYNC("S.pg=1;render()"))]   # page 2 (40 notes), then page 1 (500 notes) drawn whole
    t_open500 = ev(SYNC("S.pg=0;render()"))
    check('PERF-03 the 500-note page opens in under 1.5 s at 4x slower CPU', t_open500 < 1500, f'{t_open500:.0f} ms (a 40-note page {t_open[0]:.0f} ms)')
    t_bar = [ev(SYNC("S.bars=!S.bars;render()")) for _ in range(6)]
    t_keys = [ev(SYNC("DO.kb()")) for _ in range(6)]
    check('PERF-03 the top bar and the keys open and close on it without drawing the page again (under 100 ms)',
          q(t_bar, .5) < 100 and q(t_keys, .5) < 100, f'bar {q(t_bar, .5)} ms, keys {q(t_keys, .5)} ms')
    check('the page is drawn once: still 500 notes and one caret', ev("document.querySelectorAll('#page .blk').length") == 500 and ev("document.querySelectorAll('#caret').length") == 1)

    # ---- AT-18 write, PERF-01: 80 keys on the 500-note page, on a free line under the writing (a line wraps after about 50
    # characters, as in ordinary writing)
    ev("S.kb=true;S.bars=false;render()"); w(300)
    ev("NB2.state.ed.setCursor({free:true,x:68,y:96+32*101});render()"); w(200)
    d0, built0 = ev(DIGITS), ev("NB2.state.R.stats.blocksBuilt")
    cdp.send('Performance.enable'); lays = lambda: {x['name']: x['value'] for x in cdp.send('Performance.getMetrics')['metrics']}['LayoutCount']
    lay0 = lays(); work = [ev(KEY, ch) for ch in '1234567890' * 8]; lay1 = lays()
    # true on every machine, however slow: the page is laid out once for a key (0.43.2; it was twice)
    check('PERF-01 ... and the page is laid out once for a key, not twice', (lay1 - lay0) / 80 < 1.5, f'{(lay1 - lay0) / 80:.2f} for each key')
    mine = ev("NB2.state.R.stats.blocksBuilt")      # what the next three checks draw is not his writing
    ev(KEY, '7'); blink = "document.querySelector('#caret').getAnimations().map(a=>[a.animationName,Math.round(a.currentTime||0)])"
    b1 = ev(blink); w(600); b2 = ev(blink); ev(KEY, '8'); b3 = ev(blink); ev("NB2.act('del')"); ev("NB2.act('del')")
    check('the caret blinks, and begins its blink anew at every key', len(b1) == len(b2) == len(b3) == 1 and b2[0][1] > 300 and b3[0][1] < 200 and b2[0][0] != b3[0][0], f'{b1} {b2} {b3}')
    # notes drawn again while he wrote stand where the whole page drawn afresh puts them
    TOPS = "[...document.querySelectorAll('#page .blk')].map(e=>[e.dataset.b,parseFloat(e.style.top)])"
    t1 = dict(ev(TOPS)); ev("NB2.state.R.reset();render()"); t2 = dict(ev(TOPS)); far = max(abs(t1[i] - t2[i]) for i in t2)
    check('what he wrote stands exactly where a fresh drawing of the page puts it', t1.keys() == t2.keys() and far <= 0.06, f'{len(t2)} notes, {far:.3f} at most')
    built0 += ev("NB2.state.R.stats.blocksBuilt") - mine
    check('PERF-01 typing on the 500-note page: typical key under 16 ms at 4x slower CPU', q(work, .5) < 16, f'median {q(work, .5)} ms')
    check('PERF-01 ... and the slowest 5% under 50 ms (wrapping included)', q(work, .95) < 50, f'95th {q(work, .95)} ms, worst {max(work):.0f} ms')
    # the hardest case: keys at the end of a note half way down a full page, where every few keys the line wraps and the
    # 250 notes below are pushed down a line (NOTE-04)
    ev("(()=>{const d=NB2.state.ed.ed.doc;const id=d.order.find(i=>d.blocks[i].y===96+32*50&&d.blocks[i].x===68);const b=d.blocks[id];"
       "NB2.state.ed.setCursor({block:id,row:'root',after:b.row[b.row.length-1].id,hint:b.row.length});render()})()"); w(200)
    push = [ev(KEY, ch) for ch in '1234567890' * 3]
    check('a wrap that pushes the 250 notes below down a line still takes under 100 ms at 4x slower CPU (no visible lag)', max(push) < 100,
          f'median {q(push, .5)} ms, worst {max(push):.0f} ms')
    built = ev("NB2.state.R.stats.blocksBuilt") - built0
    d1 = ev(DIGITS)
    check('the 110 digits are on the page (the notes wrapped onto the lines below)', d1 - d0 == 110, d1 - d0)
    check('only the notes written were built again (spec PERF-02); the ones pushed down were moved', built <= 110 * 3, f'{built} built for 110 keys')

    # ---- zoom
    # three times, and the middle one counts, as with the keys: one single time says more about the machine's moment
    t_all = [(ev(SYNC("setZoom(2.5)")), ev(SYNC("setZoom(1)"))) for _ in range(3)]; t_zoom = [statistics.median(z) for z in zip(*t_all)]
    check('zoom in and back on the 500-note page under 100 ms each', max(t_zoom) < 100, f'{t_zoom[0]:.0f} / {t_zoom[1]:.0f} ms')

    # ---- save: only the page that changed is written, and it is quick
    ev("flush()"); w(1500)
    puts0 = ev("STORE_TEST.puts"); ev("NB2.act('ch','9')")
    t_save = timed("flush()")
    check('SAVE: a key writes one page record, not the notebook', ev("STORE_TEST.puts") - puts0 == 1, ev("STORE_TEST.puts") - puts0)
    check('PERF-03 a save in a 100-page notebook takes under 150 ms at 4x slower CPU', t_save < 150, f'{t_save:.0f} ms')

    # ---- turn: 50 turns, memory flat (PERF-04), only the open page drawn
    turns, mem = [], {}
    for i in range(50):
        turns.append(ev(SYNC("NB2.turn(1)")))
        if i == 9:
            mem['10'] = metrics()
            ev("window.sfOld=[new WeakRef(document.querySelector('#stage')),new WeakRef(document.querySelector('#page'))]")
    mem['50'] = metrics()
    gone = ev("window.sfOld.every(r=>!r.deref())")
    print('memory after 10 and 50 turns:', json.dumps(mem))
    check('turning a page of 40 notes takes under 250 ms at 4x slower CPU', q(turns, .5) < 250, f'median {q(turns, .5)} ms, worst {max(turns):.0f} ms')
    check('PERF-04 only the open page is drawn', ev("document.querySelectorAll('#page .blk').length") == ev("book().pages[S.pg].order.length") and ev("document.querySelectorAll('.blk').length") == ev("book().pages[S.pg].order.length"))
    check('PERF-04 memory is flat after 50 page turns (the heap)', mem['50']['heapMB'] <= mem['10']['heapMB'] * 1.2 + 3, json.dumps(mem))
    check('PERF-04 a page turned away from is let go (its drawing is freed)', gone)

    # ---- Pages in a notebook of 100 pages
    t_pages = timed("(NB2.pages.open(),new Promise(r=>setTimeout(r,400)))")
    drawn = ev("document.querySelectorAll('#pnav .pnpaper .pgcopy').length")
    check('Pages opens on 100 pages and draws only the little pages in view', ev("document.querySelectorAll('#pnav .pnt').length") == 100 and 0 < drawn <= 30, f'{t_pages:.0f} ms, {drawn} drawn')
    ev("NB2.pages.close()"); w(200)
    cdp.send('Emulation.setCPUThrottlingRate', {'rate': 1})

    # ---- AT-18 reopen: everything is still there after the app starts again
    ev("closeBook()"); w(1300); ev("flush()"); w(1500)
    pg.reload(); enter(pg); w(300)
    for _ in range(20):
        ev(f'SHELL.openBook({bid},0)'); w(500)
        if ev(f"S.screen==='book2'&&S.bookId==={bid}"): break
    until(pg, OPEN); w(1000)
    check('AT-18 reopened: 100 pages, the first with its 500 notes and the writing typed', ev('book().pages.length') == 100
          and ev('book().pages[0].order.length') >= 500 and ev(DIGITS) == d1 + 1 and ev("document.querySelectorAll('#page .blk').length") == ev('book().pages[0].order.length'), ev(DIGITS) - d1)
    check('no page errors', not errs, errs[:3])
    print(json.dumps({'make': round(made), 'open500': round(t_open500), 'bar': q(t_bar, .5), 'keys': q(t_keys, .5), 'keyMedian': q(work, .5),
                      'key95': q(work, .95), 'pushWorst': round(max(push)), 'zoom': [round(x) for x in t_zoom], 'save': round(t_save), 'turn': q(turns, .5), 'pages': round(t_pages)}))
    c.close(); b.close()
srv.shutdown()
print('\n' + ('ALL PASS' if not fails else f'{len(fails)} FAILED: ' + ', '.join(fails)))
sys.exit(1 if fails else 0)
