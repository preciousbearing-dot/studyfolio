"""The Classroom (0.25.0): a lesson at the board. The way in, writing and voice in step, pause, back and on, the end, every board whole on a small
phone, dark, and a phone with no voice. The voice is a stand-in that takes a moment for each sentence.
Run after tools/build_www.sh: python3 tests/test_board.py [play keys all look]"""
import os, sys
from playwright.sync_api import sync_playwright
from test_lesson import Le
from test_shapes import check, fails, until, OPEN

PIC = os.environ.get('PIC')
VOICE = """window.__said=[];window.__awake=null;{const heard=[];let t=0;window.Capacitor={Plugins:{StudyFolioVoice:{
  addListener:async(n,f)=>{heard.push(f)},speak:async o=>{window.__said.push(o);clearTimeout(t);t=setTimeout(()=>heard.forEach(f=>f({id:o.id,type:window.__novoice?'none':'end'})),window.__long||60)},
  stop:async()=>{clearTimeout(t);window.__stopped=(window.__stopped||0)+1},awake:async o=>{window.__awake=o.on}}}}}"""
class Bo(Le):
    def room(self, w=600): self.ev('goBack()'); self.w(300); self.ev("S.screen==='book2'&&goBack()"); self.w(1700); self.pg.click('#shell >> text=Classroom'); self.w(900)
    def st(self): return self.ev('BOARD.state()')
    def wait(self, js, ms=20000): until(self.pg, js, ms)
    def inked(self):
        """lines whose canvas holds ink now"""
        return self.ev("[...document.querySelectorAll('.bd-line')].filter(l=>l.style.visibility!=='hidden').map(l=>{const c=l.querySelector('canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>120)n++;return n})")
    def whole(self):
        """every line and picture of this board stands inside it, and no line runs into the next"""
        return self.ev("""()=>{const B=document.querySelector('.sh-board').getBoundingClientRect(),bad=[],ls=[...document.querySelectorAll('.bd-line')].map(l=>{const g=[...l.querySelectorAll('.c,.pl,.pq,.bar,.rs')].map(e=>e.getBoundingClientRect()).filter(r=>r.width);return [l.innerText.replace(/\\s/g,''),Math.min(...g.map(r=>r.left)),Math.min(...g.map(r=>r.top)),Math.max(...g.map(r=>r.right)),Math.max(...g.map(r=>r.bottom))]});
          for(const [t,l,a,r,b] of ls)if(l<B.left||r>B.right+1||a<B.top-1||b>B.bottom+1)bad.push(['out',t,l,a,r,b].join());ls.forEach((x,i)=>{const y=ls[i+1];if(y&&y[2]<x[4]-7)bad.push(['meets',x[0],y[0],x[4]-y[2]].join())});
          for(const s of document.querySelectorAll('.bd-pic:not(.bd-over)')){const r=s.getBoundingClientRect();if(r.bottom>B.bottom+2)bad.push('picture')}return bad}""")

def play(p):
    A = Bo(p, init=VOICE); ev = A.ev; pg = A.pg; A.school(); pg.tap('.sh-lescard'); A.w(500); pg.locator('.sh-part').nth(1).click(); A.w(600); check('a part can be watched', pg.locator('.sh-watch').count() == 1); ev('window.__long=1500'); pg.tap('.sh-watch'); A.wait('!!window.BOARD&&BOARD.state().playing'); A.w(400)
    check('the first sentence is said', ev('__said.length') == 1 and 'two numbers' in ev('__said[0].text'), ev('__said')); check('its words are under the board', 'two numbers' in pg.inner_text('.sh-bdsay')); check('the screen stays on', ev('__awake') is True); A.w(700); a = A.inked(); A.w(900); c = A.inked(); check('the writing grows', sum(c) > sum(a) > 0, [a, c]); A.pic('b1')
    check('one step waits for the voice', A.st()['step'] == 0); A.wait('BOARD.state().step===1'); check('then the next is said', ev('__said.length') == 2); A.w(300); n = ev('__said.length'); pg.locator('.sh-bdkeys .play').click(); A.w(600); check('Pause stops the voice and the pen', A.st()['playing'] is False and ev('__stopped') > 0 and ev('__awake') is False); a = A.inked(); A.w(700); check('nothing moves', a == A.inked() and ev('__said.length') == n)
    pg.locator('.sh-bdkeys .play').click(); A.w(300); check('Play says the sentence again', ev('__said.length') == n + 1 and ev('__said[__said.length-1].text') == ev('__said[__said.length-2].text')); ev('window.__long=60'); A.wait('BOARD.state().board===1', 40000); check('board after board', True); A.w(300); A.pic('b2'); ev('BOARD.go(2,4)'); A.wait('BOARD.state().over', 30000); A.w(400); check('at the end: what next', 'Practise in my notebook' in pg.inner_text('.sh-bdend') and ev('__awake') is False); A.pic('b3')
    check('it is remembered as watched', ev("DATA.room.seen['quad-zero']>0")); pg.click('.sh-bdend >> text=Next lesson'); A.w(900); check('on to the next lesson', 'Solving by factors' in pg.inner_text('.sh-boardbar')); ev('BOARD.go(1,2)'); A.w(400); A.back(); check('Back leaves the board and stops the voice', pg.locator('.sh-boardwrap').count() == 0 and ev('__awake') is False); m = ev('__said.length'); A.w(600); check('it is quiet', ev('__said.length') == m)
    A.done('play')

def keys(p):
    A = Bo(p, init=VOICE); ev = A.ev; pg = A.pg; ev('window.__long=4000'); A.room(); check('the Classroom lists the twelve parts', pg.locator('.sh-classroom .sh-part').count() == 12 and 'about 2 min' in pg.inner_text('.sh-classroom')); A.pic('b4'); pg.locator('.sh-classroom .sh-part').nth(2).click(); A.wait('!!window.BOARD&&BOARD.state().playing'); A.w(200)
    k = lambda n: pg.locator(f'.sh-bdkeys [aria-label="{n}"]').click(); k('On one step'); k('On one step'); A.w(200); s = A.st(); check('on, step by step', s['step'] == 2, s); a = A.inked(); check('what came before stands whole', len(a) >= 3 and all(x > 40 for x in a[:3]), a); k('Back one step'); A.w(200); check('and back', A.st()['step'] == 1)
    pg.click('.sh-bdkeys >> text=This board'); A.w(200); check('from the start of this board', A.st()['step'] == 0); pg.click('.sh-bdkeys >> text=Normal'); A.w(200); check('faster', ev('__said[__said.length-1].rate') == 1.2 and 'Faster' in pg.inner_text('.sh-bdkeys')); n = ev('__said.length'); pg.locator('.sh-boardbar [aria-label="Voice"]').click(); A.w(300); check('without the voice', ev('__said.length') == n and A.st()['playing']); A.wait('BOARD.state().step===1', 15000); check('it keeps its own time', True)
    pg.locator('.sh-boardbar [aria-label="Dark board"]').click(); A.w(300); check('the dark board', pg.locator('.sh-boardwrap.night').count() == 1); A.pic('b5'); ev('BOARD.go(1,3)'); A.w(300); ev("Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))"); A.w(200); check('it waits when the app is put away', A.st()['playing'] is False); ev("delete document.hidden"); A.back(); A.w(400); check('and is carried on later', 'Carry on where you stopped' in pg.inner_text('.sh-classroom')); A.pic('b6'); pg.locator('.sh-watch').click(); A.w(900); s = A.st(); check('from the same step', [s['board'], s['step']] == [1, 3], s); A.back(); A.w(700); pg.reload(); A.w(1500); check('also after the app was closed', ev("JSON.stringify(DATA.room.at['quad-factor'])") == '[1,3]' and ev('DATA.room.night') is True); A.done('keys')

def every(p):
    A = Bo(p, w=320, h=640, init=VOICE); ev = A.ev; pg = A.pg; ev('window.__long=9e5'); A.room(); bad = []; n = 0
    for i in range(12):
        pg.locator('.sh-classroom .sh-part').nth(i).click(); A.wait("!!window.BOARD&&!!document.querySelector('.bd-line')"); A.w(150)
        for b in range(A.st()['boards']):
            ev(f'BOARD.whole({b})'); A.w(60); n += 1; w = A.whole(); f = ev('BOARD.lines().filter(x=>x[0]!==x[1])'); z = ev("new DOMMatrix(getComputedStyle(document.querySelector('.bd-page')).transform).a"); k = min(A.inked()); m = ev("[...document.querySelectorAll('.bd-draw')].filter(e=>e.style.visibility==='hidden').length")
            if w or f or z < 0.55 or k < 20 or m: bad.append([i, b, w, f, round(z, 2), k, m])
            A.pic(f'q{i}_{b}')
        A.back(); A.w(200)
    check('every board is whole on a small phone, its letters as the engine has them', bad == [], bad); check('all of them', n == 36, n); A.done('all')

def look(p):
    A = Bo(p); ev = A.ev; pg = A.pg; A.room(); pg.locator('.sh-classroom .sh-part').nth(9).click(); A.wait('!!window.BOARD'); A.w(300); check('a phone with no voice: it goes on by itself', A.st()['playing']); ev('BOARD.go(0,3)'); A.w(2600); A.pic('b7'); A.w(2500); A.pic('b8'); pg.set_viewport_size({'width': 740, 'height': 360}); A.w(400); ev('BOARD.whole(0)'); check('on its side', A.whole() == [], A.whole()); A.pic('b9'); A.done('look')

if __name__ == '__main__':
    P = dict(play=play, keys=keys, all=every, look=look)
    with sync_playwright() as p:
        for n in sys.argv[1:] or P: P[n](p)
    print('FAILED ' + ', '.join(fails) if fails else 'ALL PASSED'); sys.exit(bool(fails))
