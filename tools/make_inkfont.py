#!/usr/bin/env python3
"""Makes src/fonts/inkhand.woff2 from InkHand's own strokes (src/js/inkdata.js): InkHand's third way of drawing (spec INK-08).
Run it again whenever a stroke in inkdata.js changes (tests/test_ink.py fails if a character is missing):
    pip install fonttools brotli shapely && python3 tools/make_inkfont.py
Every character has five hands-on variants, each turned a little differently, so a word does not look stamped. They stand in the
private area from U+E000: 0xE000 + 5 * (place of the character in STROKES) + variant. The bold face is the same writing with a
slightly thicker pen, for the smallest letters (a power, an index), as the other two ways draw them.
The drawing sums are those of groupFor() in src/js/inkpen.js: em 1000, one stroke unit = 6.6, pen 11.8 (0.078 / 0.0066) units wide."""
import json, math, os, subprocess
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from shapely.geometry import LineString, Point
from shapely.ops import unary_union
from shapely.affinity import rotate, affine_transform

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
UNIT, TURNS = 6.6, [-1.2, -0.6, 0, 0.6, 1.2]
JS = """const fs=require('fs');const src=fs.readFileSync(process.argv[1],'utf8');
const r=new Function(src+';return Object.keys(STROKES).map(c=>{const g=glyph(c);return {c,w:g.w,sk:g.items[0].sk.map(k=>k.pts.map(p=>[p[0],p[1]]))}})')();
console.log(JSON.stringify(r))"""
chars = json.loads(subprocess.run(['node', '-e', JS, os.path.join(ROOT, 'src/js/inkdata.js')], check=True, capture_output=True, text=True).stdout)

def shape(g, pen):
    parts = []
    for pts in g['sk']:
        line = [p for i, p in enumerate(pts) if not i or math.dist(p, pts[i - 1]) > 1e-6]
        parts.append(Point(line[0]).buffer(pen / 2, 12) if len(line) < 2 else LineString(line).buffer(pen / 2, 12, cap_style='round', join_style='round'))
    return unary_union(parts).simplify(0.06)

def build(pen, weight):
    order, cmap, glyphs, metrics = ['.notdef'], {}, {'.notdef': TTGlyphPen(None).glyph()}, {'.notdef': (500, 0)}
    for i, g in enumerate(chars):
        base = shape(g, pen)
        for v, turn in enumerate(TURNS):
            # the page turns clockwise (y down); here y is flipped at the same time as the units
            s = affine_transform(rotate(base, turn, origin=(g['w'] / 2, 100)), [UNIT, 0, 0, -UNIT, 0, 100 * UNIT])
            p = TTGlyphPen(None)
            for poly in getattr(s, 'geoms', [s]):
                for k, ring in enumerate([poly.exterior, *poly.interiors]):
                    pts = [(round(x), round(y)) for x, y in ring.coords[:-1]]
                    pts = [q for j, q in enumerate(pts) if q != pts[j - 1]]
                    area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1]))
                    if len(pts) < 3 or not area: continue
                    if (area > 0) == (k == 0): pts.reverse()      # outside clockwise, holes the other way
                    p.moveTo(pts[0]); [p.lineTo(q) for q in pts[1:]]; p.closePath()
            n = f'i{i}.{v}'; order.append(n); cmap[0xE000 + 5 * i + v] = n; glyphs[n] = p.glyph(); metrics[n] = (round(g['w'] * UNIT), 0)
    fb = FontBuilder(1000, isTTF=True)
    fb.setupGlyphOrder(order); fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs)
    glyf = fb.font['glyf']
    fb.setupHorizontalMetrics({n: (w, getattr(glyf[n], 'xMin', 0) or 0) for n, (w, _) in metrics.items()})
    fb.setupHorizontalHeader(ascent=900, descent=-900)      # equal, so with line-height 0 the baseline is exactly at the top of the box
    fb.setupNameTable({'familyName': 'StudyFolio InkHand', 'styleName': 'Bold' if weight > 400 else 'Regular'})
    fb.setupOS2(sTypoAscender=900, sTypoDescender=-900, sTypoLineGap=0, usWinAscent=900, usWinDescent=900, usWeightClass=weight)
    fb.setupPost(keepGlyphNames=False)
    fb.font['head'].created = fb.font['head'].modified = 0      # the same strokes give the same file
    fb.font.recalcTimestamp = False
    fb.font.flavor = 'woff2'
    out = os.path.join(ROOT, 'src/fonts', 'inkhand.woff2' if weight == 400 else 'inkhand-small.woff2')
    fb.save(out); print(os.path.relpath(out, ROOT), len(chars), 'characters', os.path.getsize(out), 'bytes')

os.makedirs(os.path.join(ROOT, 'src/fonts'), exist_ok=True)
build(0.078 / 0.0066, 400)
build(14.5, 700)
