"""How long the pen needs for every mark of a lesson, from the board that will draw it: python3 tools/voice/needs.py <lesson> <work>
Run after tools/build_www.sh. Writes <work>/needs.json."""
import json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../tests'))
from playwright.sync_api import sync_playwright
from test_board import Bo
les, work = sys.argv[1:3]
with sync_playwright() as p:
    A = Bo(p); A.room()
    d = A.pg.evaluate("""async les=>{const {ROOM}=await import('./js/room.js'),h=document.createElement('div');h.style.cssText='position:fixed;left:0;top:0;width:360px;height:560px;visibility:hidden';document.body.append(h);await document.fonts.ready;const L=await ROOM.load(les),o={};for(const k in L){const b=ROOM.create(h,L[k],{say(){}});if(b.lost())throw Error(k+' has a sign her pen does not know: '+b.lost());o[k]=b.needs();b.end()}h.remove();return o}""", les)
    json.dump(d, open(f'{work}/needs.json', 'w')); print({k: sum(len(x) for x in v) for k, v in d.items()})
