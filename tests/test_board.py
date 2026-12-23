"""The Classroom (0.25.0; her recorded voice and the live pen since 0.26.0): the way in, the pen in step with the sound, pause, back and on, the end,
every board whole on a small phone, dark, on its side, and a part whose recording cannot be had.
Run after tools/build_www.sh: python3 tests/test_board.py [play keys all look]"""
import os, sys
from playwright.sync_api import sync_playwright
from test_lesson import Le
from test_shapes import check, fails, until, OPEN

PIC = os.environ.get('PIC')
INIT = "window.__awake=null;window.Capacitor={Plugins:{StudyFolioVoice:{addListener:async()=>{},speak:async()=>{window.__phone=1},stop:async()=>{},awake:async o=>{window.__awake=o.on}}}}"
class Bo(Le):
    def room(self, w=600): self.ev('goBack()'); self.w(300); self.ev("S.screen==='book2'&&goBack()"); self.w(1700); self.pg.click('#shell >> text=Classroom'); self.w(900)
    def st(self): return self.ev('BOARD.state()')
    def wait(self, js, ms=20000): until(self.pg, js, ms)
    def ink(self):
        """dots of ink on the page now"""
        return self.ev("(()=>{const c=document.querySelector('.bd-cv'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>200)n++;return n})()")
    def nib(self): return self.ev("(()=>{const m=/translate\\(([-\\d.e+]+)px, ?([-\\d.e+]+)px\\)/.exec(document.querySelector('.bd-hand').style.transform);return [+m[1],+m[2]]})()")
    def faults(self):
        """what stands outside its board, or on another thing of it"""
        return self.ev("BOARD.pages().flatMap((p,n)=>p.boxes.flatMap((a,i)=>{const o=[];if(a.box[2]>352||a.box[0]<14||a.box[1]<0||a.box[3]>p.h+2)o.push([n,'out',a.t]);p.boxes.slice(i+1).forEach(b=>{if(a.box[0]<b.box[2]&&b.box[0]<a.box[2]&&a.box[1]+3<b.box[3]&&b.box[1]+3<a.box[3])o.push([n,'touch',a.t,b.t])});return o}))")

def play(p):
    A = Bo(p, init=INIT); ev = A.ev; pg = A.pg; A.school(); pg.tap('.sh-lescard'); A.w(500); pg.locator('.sh-part').nth(1).click(); A.w(600); check('a part can be watched', pg.locator('.sh-watch').count() == 1); pg.tap('.sh-watch'); A.wait('!!window.BOARD&&BOARD.state().playing&&BOARD.now()>.4'); check('her recording plays', ev('BOARD.voice()') == 'here'); check('her words are under the board', 'secret of zero' in pg.inner_text('.sh-bdsay'), pg.inner_text('.sh-bdsay')); check('the screen stays on', ev('__awake') is True)
    A.wait('BOARD.now()>2'); a = A.ink(); off = []
    for _ in range(12): A.w(250); off.append(ev('BOARD.now()-BOARD.heard()'))
    check('the picture keeps with the sound', max(map(abs, off)) < 0.2, off); c = A.ink(); check('the writing grows', c > a > 0, [a, c]); A.pic('b1'); check('the phone\'s own voice says nothing', not ev('window.__phone'))
    pg.locator('.sh-bdkeys .play').click(); A.w(200); check('Pause stops the voice and the pen', A.st()['playing'] is False and ev('__awake') is False); s = [ev('BOARD.now()'), ev('BOARD.heard()'), A.ink(), A.nib()]; A.w(700); check('nothing moves', s == [ev('BOARD.now()'), ev('BOARD.heard()'), A.ink(), A.nib()]); pg.locator('.sh-bdkeys .play').click(); A.w(700); check('Play goes on from there', 0.2 < ev('BOARD.now()') - s[0] < 1.6)
    ev('BOARD.seek(BOARD.take.boards[1].t-.6)'); A.wait('BOARD.state().board===1&&BOARD.now()>BOARD.take.boards[1].t+1.5'); check('begun in its middle, the sound is there too', abs(ev('BOARD.now()-BOARD.heard()')) < 0.2, ev('[BOARD.now(),BOARD.heard()]')); A.pic('b2'); ev('BOARD.seek(BOARD.length-1.5)'); A.wait('BOARD.state().over', 9000); A.w(400); check('at the end: what next', 'Practise in my notebook' in pg.inner_text('.sh-bdend') and ev('__awake') is False); A.pic('b3')
    check('it is remembered as watched', ev("DATA.room.seen['quad-zero']>0")); pg.click('.sh-bdend >> text=Next lesson'); A.w(900); check('on to the next lesson', 'Solving by factors' in pg.inner_text('.sh-boardbar')); ev('BOARD.go(1,2)'); A.w(400); ev('window.__b=BOARD'); A.back(); check('Back leaves the board', pg.locator('.sh-boardwrap').count() == 0 and ev('__awake') is False); m = ev('__b.now()'); A.w(500); check('it is quiet', ev('__b.now()') == m and ev('__b.heard()') == 0)
    A.done('play')

def keys(p):
    A = Bo(p, init=INIT); ev = A.ev; pg = A.pg; A.room(); check('the Classroom lists the twelve parts', pg.locator('.sh-classroom .sh-part').count() == 12 and 'about 3 min' in pg.inner_text('.sh-classroom')); check('it says her voice is made by AI', 'made by AI' in pg.inner_text('.sh-classroom')); A.pic('b4'); pg.locator('.sh-classroom .sh-part').nth(2).click(); A.wait('!!window.BOARD&&BOARD.state().playing&&BOARD.now()>.2')
    k = lambda n: pg.locator(f'.sh-bdkeys [aria-label="{n}"]').click(); k('On one step'); k('On one step'); A.w(200); s = A.st(); check('on, step by step', s['step'] == 2, s); check('what came before stands whole', A.ink() > 500, A.ink()); k('Back one step'); A.w(200); check('and back', A.st()['step'] == 1, A.st())
    A.w(1700); k('Back one step'); A.w(200); check('later in a step, back is to its own start', A.st()['step'] == 1, A.st()); pg.click('.sh-bdkeys >> text=This board'); A.w(200); check('from the start of this board', A.st()['step'] == 0); pg.click('.sh-bdkeys >> text=Normal'); A.w(1200); t = ev('BOARD.now()'); u = ev('performance.now()'); A.w(3000); v = (ev('BOARD.now()') - t) / ((ev('performance.now()') - u) / 1000); check('faster', 1.1 < v < 1.3 and 'Faster' in pg.inner_text('.sh-bdkeys'), v); pg.locator('.sh-boardbar [aria-label="Voice"]').click(); A.w(300); t = ev('BOARD.now()'); A.w(800); check('without the voice it goes on', A.st()['playing'] and ev('BOARD.now()') > t + .5)
    pg.locator('.sh-boardbar [aria-label="Dark board"]').click(); A.w(300); check('the dark board', pg.locator('.sh-boardwrap.night').count() == 1); A.pic('b5'); ev('BOARD.go(1,3)'); A.w(300); ev("Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))"); A.w(200); check('it waits when the app is put away', A.st()['playing'] is False); ev("delete document.hidden"); A.back(); A.w(400); check('and is carried on later', 'Carry on where you stopped' in pg.inner_text('.sh-classroom')); A.pic('b6'); pg.locator('.sh-watch').click(); A.w(900); s = A.st(); check('from the same step', [s['board'], s['step']] == [1, 3], s); A.back(); A.w(700); pg.reload(); A.w(1500); check('also after the app was closed', ev("JSON.stringify(DATA.room.at['quad-factor'])") == '[1,3]' and ev('DATA.room.night') is True); A.done('keys')

def every(p):
    A = Bo(p, w=320, h=640, init=INIT); ev = A.ev; pg = A.pg; A.room(); bad = []; n = 0; wild = []
    for i in range(12):
        ev('window.BOARD=null'); pg.locator('.sh-classroom .sh-part').nth(i).click(); A.wait("!!window.BOARD"); A.w(150); ev('BOARD.pause()'); f = ev('BOARD.lines().filter(x=>x[0]!==x[1])'); f = f + A.faults() + ([ev('BOARD.lost()')] if ev('BOARD.lost()') else []) + ([] if ev('BOARD.voice()') == 'here' else ['no recording'])
        if f: bad.append([i, f])
        for b in range(A.st()['boards']):
            ev(f'BOARD.whole({b})'); A.w(40); n += 1; k = A.ink(); z = ev("parseFloat(document.querySelector('.sh-board').style.getPropertyValue('--bd-row'))/36")
            if k < 900 or z < 0.62: bad.append([i, b, k, round(z, 2)])
            A.pic(f'q{i}_{b}')
        # wherever the lesson stands, the nib is on the page or just beside it, and never jumps
        far = ev("(()=>{const h=document.querySelector('.bd-hand'),W=innerWidth,out=[];let was=null;for(let t=0;t<BOARD.length-1.5;t+=.1){BOARD.seek(t);const m=/translate\\(([-\\d.e+]+)px, ?([-\\d.e+]+)px\\)/.exec(h.style.transform),x=+m[1],y=+m[2];if(!(x>-20&&x<W+190&&y>-30&&y<700))out.push([t,x,y]);if(was&&Math.hypot(x-was[0],y-was[1])>260)out.push([t,'jump',Math.hypot(x-was[0],y-was[1])]);was=[x,y]}return out.slice(0,3)})()")
        if far: wild.append([i, far])
        A.back(); A.w(200)
    check('every board is whole on a small phone, its letters as the engine has them', bad == [], bad); check('all of them', n == 43, n); check('her hand never flies off', wild == [], wild); A.done('all')

def look(p):
    A = Bo(p, init=INIT); ev = A.ev; pg = A.pg; pg.route('**/voice/**', lambda r: r.abort()); A.room(); pg.locator('.sh-classroom .sh-part').nth(9).click(); A.wait('!!window.BOARD'); A.w(1200); t = ev('BOARD.now()'); check('no recording to be had: it goes on by itself', A.st()['playing'] and t > .5 and ev('BOARD.voice()') == 'none'); check('the hand is on the page even then', abs(A.nib()[0]) < 900, A.nib()); A.back(); A.w(300)
    pg.unroute('**/voice/**'); pg.locator('.sh-classroom .sh-part').nth(5).click(); A.w(900); ev('BOARD.seek(BOARD.take.boards[1].a[8][0]+.3)'); A.w(500); ev('BOARD.pause()'); A.pic('b7'); pg.set_viewport_size({'width': 740, 'height': 360}); A.w(400); ev('BOARD.whole(1)'); A.w(100); b = ev("(()=>{const r=document.querySelector('.sh-board').getBoundingClientRect(),p=BOARD.pages()[1];return [parseFloat(document.querySelector('.sh-board').style.getPropertyValue('--bd-row'))/36*p.h,r.height]})()"); check('on its side it is whole', b[0] <= b[1] + 1, b); A.pic('b8'); r = ev("['.sh-board','.sh-bdsay','.sh-bdkeys','.sh-boardbar'].map(q=>{const r=document.querySelector(q).getBoundingClientRect();return [r.left,r.top,r.right,r.bottom].map(Math.round)})"); check('the page has the whole height, the keys beside it', r[0][1] == 0 and r[0][3] == 360 and all(x[0] >= r[0][2] - 1 and x[2] <= 741 and x[3] <= 361 for x in r[1:]), r); A.back(); A.done('look')
    A = Bo(p, init=INIT); pg = A.pg; pg.emulate_media(reduced_motion='reduce'); A.room(); pg.locator('.sh-classroom .sh-part').nth(0).click(); A.wait('!!window.BOARD'); A.w(600); check('with less motion asked for there is no moving hand', A.ev("document.querySelector('.bd-hand').style.opacity") == '0'); A.done('calm')

if __name__ == '__main__':
    P = dict(play=play, keys=keys, all=every, look=look)
    with sync_playwright() as p:
        for n in sys.argv[1:] or P: P[n](p)
    print('FAILED ' + ', '.join(fails) if fails else 'ALL PASSED'); sys.exit(bool(fails))
