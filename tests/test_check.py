"""Check my working on the page (src/js/marker.js, engine/workpage.js), with real touches on a phone-sized screen.
Run after tools/build_www.sh: python3 tests/test_check.py [use live pages long look]"""
import os, sys
from playwright.sync_api import sync_playwright
from test_shapes import App, check, fails

PIC = os.environ.get('PIC')
def pic(A, n):
    if PIC: A.pg.screenshot(path=f'{PIC}/{n}.png')
def lines(A, *t): A.ev("async l=>{const {mathify}=await import('./engine/mathify.js');NB2.putLines(l.map(t=>mathify(t)||[...t].map(v=>v===' '?{type:'space'}:{type:'char',v,mode:'math'})))}", list(t)); A.w(300)
def tool(A): A.ev("DESK.toggle()"); A.w(500); A.pg.tap('.dkl [data-arg=check]'); A.w(700)
def marks(A): return A.ev("[...document.querySelectorAll('#page .wmk')].map(m=>[+m.style.top.slice(0,-2),m.className.split(' ')[1]]).sort((a,b)=>a[0]-b[0]).map(m=>m[1]).join(' ')")
def card(A): return A.ev("(c=>c?{b:c.querySelector('b').textContent,s:(c.querySelector('.mkt span')||{}).textContent||'',hint:!!c.querySelector('.mkh'),n:!!c.querySelector('[data-arg=next]')}:null)(document.querySelector('#mkcard'))")
def box(A, s): return A.ev("s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]}", s)
def text(A): return A.ev("JSON.stringify(NB2.calc.doc())")

def use(p):
    A = App(p); A.write(); lines(A, '3(x+2)=21', '3x+2=21', '3x=19', 'x=19/3'); A.ev("S.kb=false;render()"); A.w(300); d = text(A); tool(A)
    check('a mark at the end of each line that was compared', marks(A) == 'wrong ok ok', marks(A)); c = card(A); check('the card says which line, not the answer', c and 'does not follow' in c['b'] and c['hint'] and not any(q.isdigit() for q in c['b']), c); pic(A, 'k1')
    A.pg.tap('#mkcard .mkh'); A.w(250); c = card(A); check('the hint only when he asks', 'number' in c['s'] and not c['hint'], c); check('his writing is not touched', text(A) == d)
    a, b = box(A, '#mkcard'), box(A, '#stage'); check('the card takes its own room', abs(a[3] - b[1]) < 2, [a, b]); check('the line it speaks of is lit', A.ev("!!document.querySelector('#page>.wmglow')"))
    m = A.ev("(()=>{const r=document.querySelector('.wmk.ok').getBoundingClientRect();return [(r.left+r.right)/2,(r.top+r.bottom)/2]})()"); A.tap(m); A.w(300); check('a tap on a mark leaves the page and the keys as they are', text(A) == d and not A.ev('S.kb'))
    A.ev('goBack()'); A.w(400); check('Back stops checking, and nothing of it is left', card(A) is None and A.ev("document.querySelectorAll('.wmk,.wmglow').length") == 0 and A.ev("S.screen") == 'book2'); check('no errors', not A.errs, A.errs[:2])

def live(p):
    A = App(p); A.write(); lines(A, '3x=15'); tool(A); check('one line: nothing to check yet', 'Nothing' in card(A)['b'] and marks(A) == '', [card(A), marks(A)])
    A.ev("S.kb=true;render()"); A.w(300); A.keys('n x = 1'); A.w(1300); check('a line he is still writing is not called wrong', marks(A) == '' and 'does not' not in card(A)['b'], [marks(A), card(A)])
    A.keys('n'); A.w(1100); check('... once he leaves it, it is', marks(A) == 'wrong', [marks(A), card(A)]); pic(A, 'k2')
    A.ev("NB2.undo()"); A.w(100); A.keys('x = 5 n'); A.w(1300); g = marks(A); check('put right, it follows', g == 'ok' and 'Every step' in card(A)['b'], [g, card(A), A.ev('NB2.texts()')]); A.ev("NB2.undo()"); A.w(900); check('undo works with it open, and no errors', not A.errs and card(A) is not None, A.errs[:2])

def pages(p):
    A = App(p); A.write(); lines(A, 'x+2=5', 'x=3'); lines(A, 'x^2=9', 'x=3'); lines(A, '2x-5=9', '2x=9-5'); A.ev("S.kb=false;render()"); tool(A); check('three pieces with no gap between: an old line may be a new question, a slip is still told', 'wrong' in marks(A), [marks(A), card(A)]); c = card(A)
    if c['n']: A.pg.tap('#mkcard [data-arg=next]'); A.w(300); check('the arrows go from one to the next', 'of' in card(A)['s'], card(A))
    A.ev("NB2.turn(1)"); A.w(1300); check('another page: read afresh, no mark left over', marks(A) == '' and (card(A) is None or 'Nothing' in card(A)['b']), [marks(A), card(A), A.ev('S.pg')])
    A.ev("NB2.turn(-1)"); A.w(1500); check('... and back', 'wrong' in marks(A), marks(A)); A.ev("document.querySelector('[data-do=closeBook]')?document.querySelector('[data-do=closeBook]').click():DO.closeBook()"); A.w(1500); check('closing the notebook closes it', not A.ev('S.mark') and not A.errs, A.errs[:2])
    r = A.ev("""async()=>{const {pieces,checkPiece}=await import('./engine/workpage.js'),{mathify}=await import('./engine/mathify.js');let n=1;const doc=(l)=>{const d={nextId:9,order:[],blocks:{}};l.forEach(([t,x,y,o])=>{const id='b'+n++;d.order.push(id);d.blocks[id]={id,x,y,row:mathify(t)||[...t].map(v=>({type:'char',v,mode:'math'})),...o}});return d};
      const go=l=>pieces(doc(l)).map(p=>checkPiece(p).map(v=>v.is).join(' ')).join(' | ');return [go([['x+2=5',68,96],['y+1=9',330,96],['x=3',68,128],['y=8',330,128]]),go([['x+2=5',68,96],['x=3',68,128],['x+3=9',68,192],['x=6',68,224]]),go([['x+2=5',68,96,{num:{list:'La',k:'n',f:'.',at:1}}],['x=3',68,128],['x+3=9',68,160,{num:{list:'La',k:'n',f:'.',at:1}}],['x=6',68,192]]),go([['A=2(3+4)',68,96],['=2×7',120,128],['=14',120,160]])]}""")
    check('columns, a line left empty, numbered questions, = under =', r == ['first ok | first ok', 'first ok first ok', 'first ok first ok', 'first ok ok'], r)

def long(p):
    """a page of 120 lines: his keys stay quick while it is read"""
    A = App(p); A.write(); lines(A, *(['3(x+2)=21', '3x+6=21', '3x=15', 'x=5', 'T=2π√(l/g)', 'T/(2π)=√(l/g)'] * 20)); A.w(500); A.ev("S.kb=true;render();window._gap=0;(function t(l){requestAnimationFrame(n=>{window._gap=Math.max(window._gap,n-l);t(n)})})(performance.now())"); A.w(200); A.ev("window._gap=0;DESK.act('check')"); A.w(4000); n = marks(A).split(); check('a long page is read, a mark for each line that follows', n.count('ok') >= 60 and 'wrong' not in n, len(n)); g = A.ev('window._gap'); check('... with no stop longer than a moment', g < 600, g); A.keys('7'); A.w(1500); check('... and he can write on', not A.errs and card(A) is not None, A.errs[:2])

def look(p):
    A = App(p); A.write(); A.ev("setSheet(book(),S.pg,{q:'Solve x^2 - 5x + 6 = 0.'});render()"); lines(A, 'x^2-5x+6=0', '(x-2)(x-3)=0', 'x=2'); A.ev("S.kb=false;render()"); tool(A); c = card(A); check('a lost answer is told as that', 'missing' in c['b'] and marks(A) == 'ok lost', [c, marks(A)]); a, b, s = box(A, '#qcard'), box(A, '#mkcard'), box(A, '#stage'); check('question, card, page, one under another', abs(a[3] - b[1]) < 2 and abs(b[3] - s[1]) < 2, [a, b, s]); A.w(500); q = box(A, '.pgpill') if A.ev("!!document.querySelector('.pgpill')") else None; check('the page pill is clear of the card', q is None or q[1] >= box(A, '#mkcard')[3], [q, box(A, '#mkcard')]); check('the mark is a round badge', A.ev("getComputedStyle(document.querySelector('.wmk.lost')).borderRadius") == '50%'); pic(A, 'k3')
    A.ev("DATA.mode='dark';render()"); A.w(300); pic(A, 'k4'); A.pg.set_viewport_size({'width': 740, 'height': 360}); A.w(700); a, s = box(A, '#mkcard'), box(A, '#stage'); check('on its side, no keys', abs(a[3] - s[1]) < 2, [a, s]); A.ev("S.kb=true;render()"); A.w(600); a, s = box(A, '#mkcard'), box(A, '#stage'); check('on its side with the keys beside', abs(a[3] - s[1]) < 2 and a[2] <= box(A, '#kb')[0] + 2, [a, s, box(A, '#kb')]); pic(A, 'k5'); check('no errors', not A.errs, A.errs[:2])

def asked(p):
    """the question of the page says which values belong where, on a question card and in an exercise"""
    D = 'y varies directly as x, and y = 12 when x = 3. Find y when x = 5.'
    A = App(p); A.write(); lines(A, 'y=kx', '12=3k', 'k=4', 'y=4×5', 'y=20'); A.ev("S.kb=false;render()"); tool(A); check('no question: the values are not judged', marks(A) == 'skip ok skip ok', marks(A))
    A.ev("q=>{setSheet(book(),S.pg,{q});render()}", D); A.w(1200); check('with its question every step follows', marks(A) == 'ok ok ok ok' and 'Every step follows' in card(A)['b'], [marks(A), card(A)]); pic(A, 'k6')
    A.ev("q=>{setSheet(book(),S.pg,{q});render()}", D.replace('x = 5', 'x = 7')); A.w(1200); check('another question, looked at again', marks(A) == 'ok ok skip ok', marks(A))
    B = App(p); B.write(); lines(B, 'y=k/x', '15=k/8', 'k=120'); B.ev("S.kb=false;setSheet(book(),S.pg,{q:'8 men can clear a farm in 15 days. Working at the same rate, how many days would 12 men take?'});render()"); tool(B); B.w(500); check('a question in words, letters it cannot know', marks(B) == 'skip ok', marks(B))
    B = App(p); B.write(); lines(B, 'Let y = number of days', 'x = number of men', 'y=k/x', '15=k/8', 'k=120'); B.ev("S.kb=false;setSheet(book(),S.pg,{q:'8 men can clear a farm in 15 days. Working at the same rate, how many days would 12 men take?'});render()"); tool(B); B.w(500); check('... and once he says what they stand for', marks(B).endswith('ok ok'), marks(B)); pic(B, 'k7')
    check('no errors', not A.errs, A.errs[:2])

def rows(p):
    """matrices and inequalities: the question drawn with tall brackets, his lines followed"""
    PUT = "async l=>{const m=await import('./engine/mathify.js');NB2.putLines(l.map(t=>m.mathify(t)||[...t].map(v=>({type:'char',v,mode:'math'}))))}"
    A = App(p, w=320, h=640); A.write(); A.ev("setSheet(book(),S.pg,{q:'Find (2 5; 1 3) + (4 0; -6 1/2), and |3 1; 2 4|.'});render()"); A.w(300); q = A.ev("[...document.querySelectorAll('#qcard .qmat')].map(e=>{const r=e.getBoundingClientRect(),k=[...e.children].map(c=>c.getBoundingClientRect());return {n:k.length,two:k[0].top<k[2].top-5&&Math.abs(k[0].left+k[0].width/2-k[2].left-k[2].width/2)<3,in:r.left>=0&&r.right<=320,det:e.classList.contains('qdet')}})")
    check('the matrices of the question stand in rows and columns', len(q) == 3 and all(x['n'] == 4 and x['two'] and x['in'] for x in q) and [x['det'] for x in q] == [False, False, True], q)
    A.ev(PUT, ['(2 5; 1 3)+(4 0; -6 1/2)', '=(6 5; -5 3.5)', '=(6 5; -5 4)']); A.w(500); A.ev("S.kb=false;render()"); tool(A); A.w(500); check('his matrices are followed', marks(A) == 'ok wrong', [marks(A), card(A)]); A.pg.click('#mkcard [data-arg=hint]'); A.w(300); check('and the place of a slip is named', 'row 2, column 2' in card(A)['s'], card(A)); pic(A, 'k8')
    B = App(p); B.write(); B.ev("setSheet(book(),S.pg,{q:'Solve 5 - 2x > 1.'});render()"); B.ev(PUT, ['5-2x>1', '-2x>-4', 'x>2']); B.w(500); B.ev("S.kb=false;render()"); tool(B); B.w(500); B.pg.click('#mkcard [data-arg=hint]'); B.w(300); check('a sign that should have turned', marks(B) == 'ok wrong' and 'turns round' in card(B)['s'], [marks(B), card(B)]); pic(B, 'k9')
    check('no errors', not A.errs and not B.errs, A.errs[:2] + B.errs[:2])

if __name__ == '__main__':
    run = [g for g in (use, live, pages, long, look, asked, rows) if len(sys.argv) < 2 or g.__name__ in sys.argv[1:]]
    with sync_playwright() as p:
        for g in run: g(p)
    print('\n' + ('ALL PASSED' if not fails else f'{len(fails)} FAILED: ' + '; '.join(fails))); sys.exit(1 if fails else 0)
