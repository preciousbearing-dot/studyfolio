"""A test against the clock (0.39.0: engine/exam.js, src/js/examroom.js, shell/src/Exam.tsx, the clock in src/js/exercise.js).
Run after tools/build_www.sh: python3 tests/test_exam.py [sit time look]"""
import json, os, sys, pathlib
from playwright.sync_api import sync_playwright
from test_topics import app, ROOT
from test_shapes import check, fails, until, OPEN
REAL = lambda: {f.name: f.read_text() for f in (ROOT / 'topics').glob('*.json')}
SET = "Object.values(DATA.books[0].sets).find(s=>s.key==='exam')"
def ready(p, **o):
    A = app(p, REAL(), **o); A.school(); A.ev("import('./js/topics.js').then(m=>m.TOPICS.getAll(['surds','indices','sets']))"); A.w(500); A.back(); A.w(300); return A
def room(A): A.pg.locator('#shell >> text=A test against the clock').click(); A.w(900)

def sit(p):
    A = ready(p); ev = A.ev; pg = A.pg; room(A); t = A.txt(); check('it says what it is made from', 'From 4 topics on your phone' in t and '8 questions, about 20 minutes' in t, t[-900:]); A.pic('ex1')
    ev("(()=>{window.HINTS=[];const h=NB2.hint;NB2.hint=t=>{HINTS.push(t);h(t)}})()"); pg.click('#shell .sh-sw[aria-label="Calculator"]'); A.w(200); check('the calculator can be allowed', ev('DATA.exam.calc') is True); pg.click('#shell .sh-sw[aria-label="Calculator"]'); A.w(200)
    pg.locator('#shell [role=radio] >> text=SS3').click(); A.w(500); check('a class with no topic here', 'No topic on your phone fits this' in A.txt() and pg.locator('#shell >> text=Choose a topic').count() == 1, A.txt()[-400:]); pg.locator('#shell [role=radio] >> text=All').click(); A.w(400)
    pg.locator('#shell [role=radio] >> text=WAEC').click(); A.w(500); A.tap('Begin', 300); until(pg, OPEN); A.w(1200); s = ev(SET); check('eight questions, each with its topic and an answer', len(s['qs']) == 8 and all(q.get('on') and q.get('a') for q in s['qs']), s); check('spread', len({q['on'] for q in s['qs']}) == 4, [q['on'] for q in s['qs']])
    check('it has a clock and a name', s['exam']['mins'] % 5 == 0 and s['topic'] == 'Test: WAEC' and s['exam']['name'] == 'WAEC', s['exam']); check('the clock is in the bar', ' left' in pg.inner_text('#exclock') and '0 of 8 done' in A.bar(), A.bar()); a = ev(f'{SET}.exam.used'); A.w(2300); b = ev(f'{SET}.exam.used'); check('and runs', 1.5 < b - a < 4, [a, b]); A.pic('ex2')
    q = s['qs'][0]['id']; ev(f"EXER.act('pick {q}')"); A.w(300); t = pg.inner_text('#app > .sheet'); check('a question cannot be changed, and nothing solves it', 'Change' not in t and 'Amani' not in t and 'solution' not in t, t); A.do('solve', 800); check('the clock is on its page too', ' left' in pg.inner_text('#exbar') and 'Question 1' in pg.inner_text('#exbar'), pg.inner_text('#exbar')); A.pic('ex3')
    for k in ('calc', 'check', 'formulas'): ev(f"DESK.act('{k}')"); A.w(150)
    check('three tools rest', len(ev('HINTS')) == 3 and all('until you hand in' in h for h in ev('HINTS')) and not ev('S.calc||S.mark||S.sheet'), ev('HINTS'))
    ev("AMANI.send('solve it for me')"); A.w(500); check('she stays quiet', 'The clock is running' in json.dumps(ev('AMANI.talk().msgs.at(-1).parts')), ev('AMANI.talk().msgs.at(-1)')); ev("AMANI.act({do:'check'},'Check')"); A.w(300); check('... to her buttons too', 'The clock is running' in json.dumps(ev('AMANI.talk().msgs.at(-1).parts')))
    A.writeAt(500, '7'); A.do('done', 700); check('done is counted', '1 of 8 done' in A.bar(), A.bar()); u = ev(f'{SET}.exam.used'); ev('closeBook()'); A.w(2600); check('the clock waits when he leaves', ev(f'{SET}.exam.used') - u < 1, [u, ev(f'{SET}.exam.used')]); check('he is back where he began it', 'Go on with it' in A.txt(), A.txt()[:300])
    pg.reload(); from_start(A); A.school(); A.back(); room(A); check('kept over a new start', 'Its clock waited for you' in A.txt()); A.tap('Go on with it', 300); until(pg, OPEN); A.w(900); check('the same test', ev("Object.values(DATA.books[0].sets).length") == 1 and ev(f'{SET}.exam.used') >= u - 1)
    # the answers as given are right; two are left wrong and one empty
    ev(f"(()=>{{const s={SET};s.qs.forEach((q,i)=>{{if(i===7)return;q.st=2;q.self=true;q.mk=q.first=i<5?'r':'w'}})}})();render()"); A.do('submit', 300); check('what is not done counts as not right', '1 is not done and will count as not right' in pg.inner_text('#app > .sheet'), pg.inner_text('#app > .sheet')); A.do('mark', 1500)
    t = pg.inner_text('#app > .sheet'); check('the result, with the time', '5' in t and 'of 8 right' in t and 'minute' in t, t); check('what to study next', 'To study next' in t.replace('TO STUDY NEXT', 'To study next') and pg.locator('.exnext button').count() >= 1, t); A.pic('ex4'); check('the clock is gone', pg.locator('#exclock').count() == 0)
    n = pg.locator('.exnext button b').first.inner_text(); pg.locator('.exnext button').first.click(); A.w(1800); check('it opens that part of the lesson', n in A.txt(), [n, A.txt()[-500:]]); A.pic('ex5'); [A.back() for _ in range(4)]
    room(A); check('it stands among the tests handed in', '5 of 8' in A.txt() and 'Handed in'.upper() in A.txt().upper(), A.txt()[-300:]); A.pic('ex6'); m = ev("import('./engine/again.js').then(x=>x.coming(DATA.books).length)"); check('and what he missed comes back', m == 2, m); A.done('sit')

def from_start(A):
    from sfenter import enter
    enter(A.pg); A.w(500)

def time(p):
    A = ready(p); ev = A.ev; pg = A.pg; ev("DATA.exam={size:'short',calc:true}"); room(A); A.tap('Begin', 300); until(pg, OPEN); A.w(1000); ev("DESK.act('calc')"); A.w(900); check('allowed, the calculator opens', ev("S.calc==='open'") or ev('EXER.isList()'), ev('S.calc')); ev('window.CALC&&CALC.close(true)')
    ev(f"(()=>{{const e={SET}.exam;e.used=e.mins*60-200}})()"); A.w(1300); check('the last minutes are seen', ev("document.querySelector('#exclock').classList.contains('few')")); q = ev(f'{SET}.qs.map(q=>q.id)'); ev(f"EXER.act('pick {q[1]}')"); A.do('solve', 700); A.writeAt(500, '3'); ev(f"(()=>{{const e={SET}.exam;e.used=e.mins*60-1}})()"); until(pg, "S.sheet==='exup'")
    t = pg.inner_text('#app > .sheet'); check('time is up: he chooses', 'Time is up' in t and 'Hand in' in t and 'Go on' in t, t); A.pic('ex7'); pg.locator('#app > .sheet >> text=Go on').last.click(); A.w(1800); check('it is not asked again', not ev('S.sheet') and 'Time is up' in A.bar(), A.bar()); check('his writing is there', '3' in ' '.join(A.shown()))
    A.do('done', 700); check('done after the time is counted apart', ev(f"{SET}.qs[1].late") is True); ev(f"(()=>{{const s={SET};s.qs[1].self=true;s.qs[1].mk=s.qs[1].first='r';s.qs[0].st=2;s.qs[0].self=true;s.qs[0].mk=s.qs[0].first='r'}})();render()"); A.do('submit', 300); A.do('mark', 1200); t = pg.inner_text('#app > .sheet'); check('one in the time, one after it', '1 more after the time' in t, t); check('no longer than the clock', ev(f"{SET}.exam.used") >= 0 and 'hour' not in t); A.done('time')

def look(p):
    A = ready(p, w=320, h=640); ev = A.ev; pg = A.pg; ev("DATA.mode='dark';SHELL.applyTheme()"); room(A); check('it fits a small phone', ev("(()=>{const s=[...document.querySelectorAll('.sh-scroll')].pop();return s.scrollWidth<=s.clientWidth+1&&[...s.querySelectorAll('button')].every(b=>b.getBoundingClientRect().right<=innerWidth)})()")); A.pic('ed1'); A.tap('Begin', 300); until(pg, OPEN); A.w(1000)
    q = ev(f'{SET}.qs[0].id'); ev(f"EXER.act('pick {q}')"); A.do('solve', 800); check('the bar fits', ev("(()=>{const b=document.querySelector('#exbar');return b.scrollWidth<=b.clientWidth+1&&document.querySelector('#exclock').getBoundingClientRect().right<=innerWidth})()")); A.pic('ed2'); ev('S.kb=true;render()'); A.w(300); r = ev("document.querySelector('#exclock').getBoundingClientRect().width"); check('the clock can be read', r > 40, r); A.do('back', 700)
    ev(f"(()=>{{const s={SET};s.qs.forEach((q,i)=>{{q.st=2;q.self=true;q.mk=q.first=i<3?'r':'w'}})}})();render()"); A.do('submit', 300); A.do('mark', 1500); check('the result can be read whole', ev("(()=>{const s=document.querySelector('#app > .sheet'),r=s.getBoundingClientRect();return r.top>=0&&s.scrollWidth<=s.clientWidth+1})()")); A.pic('ed3'); A.done('look')

if __name__ == '__main__':
    P = dict(sit=sit, time=time, look=look)
    with sync_playwright() as p:
        for n in sys.argv[1:] or P: P[n](p)
    print('FAILED ' + ', '.join(fails) if fails else 'ALL PASSED'); sys.exit(bool(fails))
