"""The ear of the kit, with made-up sound: nothing is recorded or listened to. python3 tools/voice/test_klass.py (setup.sh runs it, so a kit that is deaf never uses the voice)"""
import os, sys, tempfile
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import klass as k, record as r
bad = 0
def ok(w, v, more=''):
    global bad; bad += not v; print('ok  ' if v else 'FAIL', w, '' if v else more)
def W(t):       # each word half a second; what a listener wrote
    return [[i / 2, i / 2 + .4, w] for i, w in enumerate(t.split())]
gone = lambda a, w: [h for h in k.lost(a.split(), k.heard(W(w), a.split())[0]) if k.grave(a.split(), h[4])]
for a, w in [('they give you two five zero degrees', 'They give you 250 degrees'), ('forty plus one eight zero is two two zero', '40 plus 180 is 220.'), ('three zero zero minus zero two zero two eight zero', '300 minus 020, 280.'), ('so c is on zero eight six point nine from a', 'So C is on 086.9 from A'), ('back to p forty plus one eight zero', 'back to P, 40 plus 1-8-0'), ('two hundred and fifty steps', '250 steps'), ('walk two hundred and fifty then turn two five zero', 'walk 250 then turn 250'), ('turn two five zero then walk two hundred and fifty', 'turn 250 then walk 250'), ('it is one five zero south', 'It is 1 50 south'), ('so three hundred and seventy five million three hundred thousand put the point', 'So 375,300,000. Put the point'), ('so three hundred and seventy five million three hundred thousand put', 'So 375 ,300 ,000. Put'), ('that one is forty two thousand', 'That one is 42 ,000.'), ('six hundred and two thousand and more', '602 ,000 and more'), ('ada has eighteen hundred naira more', 'Ada has 1,800 naira more'), ('ada has one thousand eight hundred naira more', 'Ada has 1800 naira more'), ('two twos on top and three sixes', 'Two 2s on top, and three 6s'), ('it is on zero four zero turn until forty degrees and then say zero four zero', 'It is on 040, turn until 40 degrees, and then say 0 40')]: ok(f'"{a}" heard as "{w}"', not gone(a, w), gone(a, w))
for a, w in [('they give you two five zero degrees', 'They give you 240 degrees'), ('they give you two five zero degrees', 'They give you degrees'), ('on one five zero then back', 'on 115 then back'), ('two hundred and fifty steps', '205 steps'), ('ada has eighteen hundred naira more', 'Ada has 1600 naira more'), ('that one is forty two thousand', 'That one is 42'), ('three hundred and seventy five million steps', '375 steps')]: ok(f'"{a}" heard as "{w}" is missed', gone(a, w))
ok('050 is said figure by figure, whatever is written', r.norm('050') == ['zero', 'five', 'zero'] and r.norm('50') == ['fifty'] and r.norm('0.5') == ['zero', 'point', 'five'], [r.norm('050'), r.norm('0.5')])
ok('two 2s is no word said twice', not k.over('two twos on top five below'.split(), W('Two 2s on top, five below.')))
# a first word that the listener began long before the sound does: this broke the class "back"
with tempfile.TemporaryDirectory() as d:
    sr = 24000; z = np.zeros(sr * 3, np.float32); t = np.arange(sr // 3) / sr
    for s in (.1, .6, 1.1, 1.6): z[int(s * sr):int(s * sr) + len(t)] = 3000 * np.sin(1400 * t)
    words = 'go back to north'.split(); r.write(z, sr, f'{d}/x.wav'); r.save([[-2.9, .4, 'go'], [-.1, .3, "back"], [1.1, 1.4, 'to'], [1.6, 1.9, 'north']], f'{d}/x.words.json'); r.save({'parts': ['x'], 'sign': {'x': 1}}, f'{d}/x.req.json'); was = r.node; r.node = lambda *a: {'x': {'sign': 1, 'turns': [{'words': words, 'laughs': [], 'text': '', 'style': ''}]}}
    try: on = [r.lay('', d, ['x'])[3](i) for i in range(4)]; ok('a word whose time lies before the sound is taken to its beginning', all(x >= 0 for x in on), on)
    except ValueError as e: ok('a word whose time lies before the sound is taken to its beginning', False, e)
    r.node = was
print(f'{bad} FAILED' if bad else 'ALL PASSED'); sys.exit(1 if bad else 0)
