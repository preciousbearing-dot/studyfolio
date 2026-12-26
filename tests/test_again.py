"""Wrong answers that come back, topics finished by solving, and "Let Amani explain it" (0.38.0: engine/again.js, shell/src/again.ts, src/js/amani.js explain).
Run after tools/build_www.sh: python3 tests/test_again.py [back solved explain]"""
import os, sys
from playwright.sync_api import sync_playwright
from test_topics import FAR, app
from test_exercise import Ex
from test_shapes import check, fails, until, OPEN
DAY = 86400000
ONE = "(async()=>{const b=DATA.books[0];b.sets={};b.looks={};})()"
SETS = """d=>{const q=(n,t,a,o)=>({id:'q'+n,t,a,st:2,...o}),ago=Date.now()-d*864e5;DATA.books[0].sets={
s1:{topic:'Indices',at:1,key:'indices-factor',sub:ago,qs:[q(1,'x^2 + 5x + 6 = 0','x = -2 or x = -3',{src:'indices/monic-1',mk:'r',first:'w'}),q(2,'x^2 - 9x + 14 = 0','x = 2 or x = 7',{src:'indices/monic-2',mk:'r',first:'r'})]},
s2:{topic:'Quadratic equations',at:1,key:'quad-split',sub:ago+1,qs:[q(1,'2x^2 + 5x + 2 = 0','x = -2 or x = -1/2',{mk:'w',first:'w'})]},
s3:{topic:'Sums',at:1,sub:ago+2,qs:[q(1,'Simplify √50','5√2',{mk:'w',first:'w'})]}};save();SHELL.refresh()}"""
SET = "Object.values(DATA.books[0].sets).find(s=>s.key==='again')"

def lesson(A): A.school(); A.topic(); A.tap('Get the lesson', 1200); A.back(); A.back()

def back(p):
    A = app(p, FAR['1']); ev = A.ev; pg = A.pg; lesson(A); check('nothing wrong yet: nothing is said', 'COMING BACK' not in A.txt().upper(), A.txt()[:300])
    ev(SETS, 1); A.w(700); t = A.txt(); check('School says when they come', '3 questions come back, the first on ' in t or '3 questions come back, the first tomorrow' in t, t[:500]); check('Home does not ask yet', ev("import('./js/lesson.js').then(m=>m.LESSONS.again.state()).then(s=>s.now)") == 0); A.pic('a1')
    ev(SETS, 5); A.w(800); t = A.txt(); check('they have come', '3 questions came back' in t and 'more' in t or 'and Sums' in t, t[:500]); A.pic('a2'); pg.click('#shell .sh-tab >> text=Home'); A.w(1200); t = A.txt(); check('and stand on Home, for today', '3 questions came back' in t, t[:700]); A.pic('a3')
    check('the message of the day may say so', any('questions are back' in l['title'] for l in ev('WORK.lines()')), ev('WORK.lines()')[:3]); pg.locator('#shell >> text=3 questions came back').first.click(); until(pg, OPEN); A.w(900); s = ev(SET)
    check('three questions on a real page', s and len(s['qs']) == 3 and s['topic'] == 'Questions that came back' and 'Questions that came back' in pg.inner_text('#page .ptitle'), s); q = {x.get('on'): x for x in s['qs']}
    check('another one of its kind, from the topic', q['Indices']['src'].startswith('indices/monic-') and q['Indices']['src'] not in ('indices/monic-1', 'indices/monic-2') and q['Indices']['a'], q); check('new numbers for one the app makes', q['Quadratic equations']['of'] == 'quad-split' and q['Quadratic equations']['t'] != '2x^2 + 5x + 2 = 0', q); check('his own comes as it was', q['Sums']['t'] == 'Simplify √50', q); A.pic('a4')
    ev('closeBook()'); A.w(900); pg.click('#shell .sh-tab >> text=School'); A.w(700); check('not handed in: he goes on with it', 'Go on with the ones that came back' in A.txt()); pg.locator('#shell >> text=Go on with the ones').click(); until(pg, OPEN); A.w(700); check('the same set, not another', ev("Object.keys(DATA.books[0].sets).length") == 4)
    ev(f"(()=>{{const s={SET};s.sub=Date.now();s.qs.forEach((q,i)=>{{q.st=2;q.mk=q.first=q.on==='Sums'?'w':'r'}});save()}})()"); ev('closeBook()'); A.w(1000); t = A.txt(); check('right ones rest for a week, the wrong one for three days', '3 questions come back, the first ' in t, t[:500])
    c = ev("import('./engine/again.js').then(A=>A.coming(DATA.books,s=>s.startsWith('indices/monic')?'monic':'').map(x=>[x.topic,x.lv,Math.round((x.due-A.morning(Date.now()))/864e5)]))"); check('each on its own day', c == [['Sums', 0, 3], ['Indices', 1, 7], ['Quadratic equations', 1, 7]], c)
    pg.click('#shell .sh-tab >> text=Home'); A.w(900); check('Home strikes it through', ev("document.querySelectorAll('#shell .sh-today .done, #shell li.done, #shell .sh-home .done').length") >= 1 or 'came back' not in A.txt(), A.txt()[:500]); A.pic('a5')
    ev("SHELL.open('progress')"); A.w(700); t = A.txt(); check('each counts for its own topic', 'Questions that came back' not in t and 'Sums' in t, t[:600]); A.back()
    ev('SHELL.go("again")'); A.w(500); check('a message touched late does no harm', not ev("S.screen==='book2'")); A.done('back')

def solved(p):
    A = app(p, FAR['1']); ev = A.ev; pg = A.pg; lesson(A); ev(SETS, 0); A.w(300); pg.click('#shell .sh-mathtile'); A.w(900); row = lambda t: pg.locator('.sh-topic', has_text=t).first; check('one part of six right is not solved', 'solved' not in row('Indices').inner_text(), row('Indices').inner_text())
    ev("(()=>{const q=DATA.books[0].sets.s2.qs[0];q.mk=q.first='r';save();SHELL.refresh()})()"); A.tap('SS2', 900); r = row('Quadratic equations').inner_text(); check('how many parts, in the list', '1 of 14 parts solved' in r, r); A.pic('s1'); A.topic('Quadratic equations'); t = A.txt(); check('on its page', '1 of 14 parts solved' in t and 'two of every three' in t, t[-900:]); A.pic('s2'); A.back(); A.tap('SS1', 700)
    n = ev("import('./js/lesson.js').then(m=>m.LESSONS.load('Indices')).then(l=>l.parts.map(p=>[p.id,p.n,p.test]))"); parts = [x[0] for x in n if x[1] and x[2] is None]
    ev("l=>{l.forEach((k,i)=>{DATA.books[0].sets['s'+(10+i)]={topic:'Indices',at:1,key:'indices-'+k,sub:5,qs:[1,2,3].map(j=>({id:'q'+j,t:k+j,st:2,mk:j<3?'r':'w',first:j<3?'r':'w'}))}});save();SHELL.refresh()}", parts); A.w(900); check('all of them: the topic is done by itself', 'Solved' in row('Indices').inner_text() and row('Indices').locator('.sh-tick').get_attribute('aria-checked') == 'true', row('Indices').inner_text()); check('and is counted', '1 of ' in pg.inner_text('.sh-progress'), pg.inner_text('.sh-progress'))
    row('Indices').locator('.sh-tick').click(); A.w(300); check('that tick stays', row('Indices').locator('.sh-tick').get_attribute('aria-checked') == 'true' and 'by solving it' in A.txt()); A.topic(); check('the topic is his', 'This topic is yours' in A.txt()); A.pic('s3'); A.back()
    row('Surds').locator('.sh-tick').count() and row('Surds').locator('.sh-tick').click(); A.w(300); r = pg.locator('.sh-topic .sh-tick[aria-checked=false]').first; r.click(); A.w(300); check('he can still tick one himself', len(ev('Object.keys(DATA.topics||{})')) >= 1); A.done('solved')

def explain(p):
    A = app(p, FAR['1']); ev = A.ev; pg = A.pg; lesson(A); ev("DATA.amani.bub='speech'") if ev('!!DATA.amani') else 0; ev("SHELL.openBook(DATA.books[0].id)"); until(pg, OPEN); A.w(2200); A.tap = lambda at: Ex.tap(A, at); A.put('1. x^2 - 5x + 6 = 0\n2. 2x + 3 = 11\n3. Simplify √50'); A.answer(1, 'x=2', 'x=3'); A.answer(2, '2x=14', 'x=7')
    A.ask(2); check('before it is marked she does not offer it', 'Amani' not in pg.inner_text('#app > .sheet')); ev('S.sheet=null;render()'); A.do('submit', 300); A.do('mark', 1200); ev('S.sheet=null;render()'); A.ask(2); t = pg.inner_text('#app > .sheet'); check('marked: she does', 'Let Amani explain it' in t and 'Where it turns' in t, t); A.pic('x1'); A.do('amani', 700)
    until(pg, "AMANI.state()==='idle'&&!!AMANI.talk()&&AMANI.talk().msgs.length>1&&!AMANI.talk().msgs.at(-1).busy"); A.w(700); t = pg.inner_text('.am-sheet') if pg.locator('.am-sheet').count() else A.txt(); check('she begins at the line where it turns', 'is where it turns' in t and '2x' in t, t[-700:]); check('then the solution, a line at a time', 'Next step' in t and ev("AMANI.talk().msgs.at(-1).by") == 'phone', t[-500:]); A.pic('x2')
    pg.locator('.am-a').last.locator('.am-chip >> text="Show it all"').click(); A.w(900); w = ev("AMANI.talk().msgs.at(-1).parts.filter(p=>p.k==='work').flatMap(p=>p.l.map(r=>r[0])).join(' ')"); check('to the end', '4' in w, w); A.back(); A.w(700)
    check('his page is as it was', ev("Object.values(book().sets)[0].qs[1].mk") == 'w' and ev("EXER.now().kind") == 'list'); A.ask(3); check('one not done is not explained', 'Let Amani' not in pg.inner_text('#app > .sheet')); ev('S.sheet=null;render()')
    ev("(()=>{const b=book(),s=Object.values(b.sets)[0];s.qs.push({id:'q9',t:'x^2 + 5x + 6 = 0',a:'x = -2 or x = -3',src:'indices/monic-1',st:2,mk:'w',first:'w'});save();NB2.sheet.reopen();render()})()"); ev("EXER.act('pick q9')"); A.w(300); A.do('amani', 900); until(pg, "AMANI.state()==='idle'&&!AMANI.talk().msgs.at(-1).busy"); A.w(400); m = ev("AMANI.talk().msgs.at(-1)"); check('one of a topic: its own solution, with the reasons', m['by'] == 'phone' and any(q['k'] == 'work' and q['l'][-1][1] for q in m['parts']), m); A.pic('x3'); A.done('explain')

if __name__ == '__main__':
    P = dict(back=back, solved=solved, explain=explain)
    with sync_playwright() as p:
        for n in sys.argv[1:] or P: P[n](p)
    print('FAILED ' + ', '.join(fails) if fails else 'ALL PASSED'); sys.exit(bool(fails))
