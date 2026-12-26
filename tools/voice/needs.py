"""How long the pen needs for every mark of a lesson, from the board that will draw it, and whether each board can be drawn whole on a small phone:
  python3 tools/voice/needs.py <lesson> <work>        <lesson> as in from.mjs
Run after tools/build_www.sh. Writes <work>/needs.json. Ends with 1 when a board cannot be drawn as it should."""
import json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../tests')); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
import record as r
JS = """async L=>{const {ROOM}=await import('./js/room.js'),o={},bad=[],make=(w,h)=>{const d=document.createElement('div');d.style.cssText=`position:fixed;left:0;top:0;width:${w}px;height:${h}px;visibility:hidden`;document.body.append(d);return d},big=make(360,560),small=make(320,430);await document.fonts.ready;
for(const k in L){const b=ROOM.create(big,L[k],{say(){}}),say=(n,t)=>bad.push(`${k} board ${n+1}: ${t}`);if(b.lost())bad.push(`${k}: her pen does not know ${b.lost()}`);o[k]=b.needs();b.lines().filter(x=>x[0]!==x[1]).forEach(x=>bad.push(`${k}: ${x[1]} is drawn as ${x[0]}`));
b.pages().forEach((p,n)=>p.boxes.forEach((a,i)=>{if(a.box[2]>352)say(n,`"${a.t}" is too wide for the board: make two lines of it`);else if(a.box[0]<14||a.box[1]<0||a.box[3]>p.h+2)say(n,`"${a.t}" stands outside the board`);p.boxes.slice(i+1).forEach(c=>{if(a.box[0]<c.box[2]&&c.box[0]<a.box[2]&&a.box[1]+3<c.box[3]&&c.box[1]+3<a.box[3])say(n,`"${a.t}" lies on "${c.t}"`)})}));b.end();
const s=ROOM.create(small,L[k],{say(){}});L[k].forEach((_,n)=>{s.whole(n);const z=parseFloat(small.style.getPropertyValue('--bd-row'))/36;if(z<0.62)say(n,'too much on it for a small phone: make two boards of it')});s.end()}
big.remove();small.remove();return [o,bad]}"""
def needs(les, work):
    """→ what is wrong; the times are written"""
    from test_board import Bo, INIT
    with sync_playwright() as p:
        A = Bo(p, init=INIT); d, bad = A.pg.evaluate(JS, r.node('boards', les))
    r.save(d, f'{work}/needs.json'); return bad
if __name__ == '__main__':
    bad = needs(*sys.argv[1:3]); print('\n'.join(bad) or 'every board can be drawn'); sys.exit(1 if bad else 0)
