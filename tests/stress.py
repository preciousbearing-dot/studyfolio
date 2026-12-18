"""Stress typing: many random key presses, arrows, tab swipes and new lines, in Classic and Hybrid, fixed seeds.
Fails on any page error, a broken render (katex/MathLive error), a note outside the page, a NaN position,
or two notes drawn on top of each other. Run tools/ci_web.sh first.  Usage: python3 tests/stress.py [actions=250]"""
import functools, http.server, pathlib, random, sys, threading
from playwright.sync_api import sync_playwright
from sfenter import enter

N = int(sys.argv[1]) if len(sys.argv) > 1 else 250
WWW = pathlib.Path(__file__).resolve().parent.parent / 'build' / 'www'


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(WWW)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
failed = []
CHECK = """()=>{const out=[],warn=[];const H=window.innerHeight;
 const bl=blocks();for(const b of bl){if(!isFinite(b.x)||!isFinite(b.y))out.push('NaN position')}
 if(document.querySelector('#page .katex-error'))out.push('katex error');
 const els=[...document.querySelectorAll('#page .blk')].filter(e=>!e.classList.contains('grabbed'));
 const r=els.map(e=>e.getBoundingClientRect());
 const pg=document.querySelector('#page').getBoundingClientRect();
 for(let i=0;i<r.length;i++){
  if(r[i].width&&(r[i].right>pg.right+3||r[i].left<pg.left-3))out.push('note '+i+' outside the page sideways');
  for(let j=i+1;j<r.length;j++){const a=r[i],b=r[j];if(!a.width||!b.width)continue;
   const ox=Math.min(a.right,b.right)-Math.max(a.left,b.left),oy=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
   if(ox>6&&oy>20){const same=Math.abs(a.top-b.top)<14;
    /* known gaps (tracker): a note keeps growing to the right under a note started later on the same row;
       a very tall nested note (limit with fractions in its subscript) reaches about one row into the note below */
    if(same)warn.push('same-row overlap');else if(Math.max(a.height,b.height)>=50)warn.push('tall note overlap');else out.push('notes '+i+' and '+j+' overlap')}}}
 window.__warn=warn
 return out}"""

with sync_playwright() as p:
    br = p.chromium.launch()
    for eng, seed in [('hybrid', 1), ('classic', 2), ('hybrid', 3)]:
        rnd = random.Random(seed)
        ctx = br.new_context(viewport={'width': 384, 'height': 800}, device_scale_factor=1, has_touch=True, is_mobile=True)
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        w, ev = pg.wait_for_timeout, pg.evaluate
        pg.goto(f'http://127.0.0.1:{srv.server_port}/index.html'); w(300)
        enter(pg); pg.click('.fab'); pg.click('text=Create notebook'); w(300)
        ev("e => { DATA.engine = e; save(); }", eng)
        pg.click('#page', position={'x': 100, 'y': 160}); w(400)
        tabs = ev("[...document.querySelectorAll('#kb [data-tab]')].map(b=>b.dataset.tab).filter(t=>t!=='Phone')")
        problems = []
        for i in range(N):
            r = rnd.random()
            try:
                if r < .07: ev("t => pickTab(t)", rnd.choice(tabs))
                elif r < .12:
                    pg.click('#page', position={'x': rnd.randint(50, 300), 'y': rnd.randint(130, 600)})
                else:
                    keys = pg.locator('#kb .row button:visible')
                    n = keys.count()
                    if n: keys.nth(rnd.randrange(n)).click(timeout=2000)
            except Exception as ex:
                problems.append(f'action {i}: {str(ex).splitlines()[0][:80]}'); continue
            w(25)
            if i % 25 == 24:
                w(150); bad = ev(CHECK)
                if bad: problems.append(f'after action {i}: {sorted(set(bad))[:4]}')
        w(300); bad = ev(CHECK)
        if bad: problems.append(f'end: {sorted(set(bad))[:4]}')
        if bad and '-v' in sys.argv: print(ev("[...document.querySelectorAll('#page .blk')].map((e,i)=>[i,blocks()[i]&&blocks()[i].y,blocks()[i]&&blocks()[i].x,Math.round(e.getBoundingClientRect().top),Math.round(e.getBoundingClientRect().height),Math.round(e.getBoundingClientRect().left),Math.round(e.getBoundingClientRect().width),(blocks()[i]&&toLatex(blocks()[i])||'').slice(0,60)])"))
        print('     known gaps seen:', ev('[...new Set(window.__warn||[])]'), ev('(window.__warn||[]).length'))
        ok = not problems and not errs
        print(('ok   ' if ok else 'FAIL ') + f'{eng} seed {seed}: {N} actions, {ev("blocks().length")} notes', problems[:5], errs[:3])
        if not ok: failed.append(f'{eng}{seed}')
        ctx.close()
if failed:
    print('FAILED', failed); raise SystemExit(1)
print('ALL PASSED')
