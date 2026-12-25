"""The rest of the family: sculptures that move, the welcome tour, the daylight beside the date, and the small objects of menus and settings.
python motion.py OUT SCALE SAMPLES [names...]   (same python as scenes.py)"""
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scenes import *
T = 0.0; N = 32
ease = lambda t: t * t * (3 - 2 * t)
SUN, OCH = '#F0A23A', '#EBA58F'
def book(x, y, z, sx, sy, sz, c, rz=0, band=None):
    box(x, y, z + sz / 2, sx * .97, sy * .95, sz * .72, WH, .02, rz); [box(x, y, z + sz * k, sx, sy, sz * .14, c, .03, rz) for k in (.07, .93)]
    box(x - sx * .49 * cos(rz), y - sx * .49 * sin(rz), z + sz / 2, sz * .14, sy, sz, c, .03, rz)
    if band: box(x + sx * .3 * cos(rz), y + sx * .3 * sin(rz), z + sz / 2, .1, sy * 1.02, sz * 1.03, band, .01, rz)
def pencil(p, q, r=.2):
    p, q = V(p), V(q); d = (q - p).normalized(); rod(p + d * .62, q - d * .5, r, RED, .02); rod(q - d * .5, q - d * .3, r * 1.04, WH); rod(q - d * .3, q, r, BK, .06)
    bpy.ops.mesh.primitive_cone_add(vertices=64, radius1=r, radius2=.05, depth=.45, location=p + d * .4, rotation=(-d).to_track_quat('Z', 'Y').to_euler()); keep(A(), SAND)
    bpy.ops.mesh.primitive_cone_add(vertices=64, radius1=.055, radius2=0, depth=.18, location=p + d * .09, rotation=(-d).to_track_quat('Z', 'Y').to_euler()); keep(A(), BK)
# ---- they move: T goes from 0 to 1
def m_quad():
    quad(); o = [o for o in bpy.context.scene.objects if abs(o.location.z - 2.93) < .01 and o.type == 'MESH'][0]; x = -1.45 + 2.9 * T; s = -2 * 2.35 * x / 1.45 ** 2; n = V((-s, 0, 1)).normalized() * .38; o.location = (x + n.x, 0, 2.55 - 2.35 * (x / 1.45) ** 2 + n.z)
def m_fractions():
    k = int(T * 5.999); f = T * 6 - k if T < 1 else 1
    for i in range(6):
        a = i * pi / 3 + .02; g = .035 + (.42 * ease(min(1, T * 2.4)) if i == 5 else .16 * ease(max(0, min(1, T * 2.2 - .75 - i * .09)))); m = a + pi / 6; prism(wedge(1.45, a, a + pi / 3 - .04, g * cos(m), g * sin(m)), 0, .62, RED if i == 5 else WH)
def m_indices():
    x = -1.75
    for n, s in enumerate((.3, .55, 1.0, 1.75)):
        g = ease(max(0, min(1, T * 3.4 - n * .8))); h = max(.02, s * g); box(x + s / 2, 0, h / 2, s, s, h, RED if n == 3 else WH if n % 2 else BK, min(.045, h / 3)); x += s + .13
def m_maths(): maths()
# ---- the tour: what he does with the app, as objects
def tour1():
    for s in (-1, 1): [box(s * 1.32, 0, .06 + i * .05, 2.6 - i * .03, 3.3 - i * .03, .045, WH if i % 2 else SAND, .015) for i in range(5)]
    box(0, 0, .03, 5.5, 3.55, .07, RED, .03)
    for s in (-1, 1): [box(s * 1.36, 1.15 - i * .38, .295, 2.1, .02, .012, '#8FA8D8', 0) for i in range(7)]
    box(-2.35, 0, .3, .02, 3.1, .012, RED, 0)
    P = [(-2.0 + 1.5 * i / 40, .15, .4 + 1.55 * (1 - (2 * i / 40 - 1) ** 2)) for i in range(41)]; tube(P, .09, BL); ball(-1.25, .15, 2.2, .17, RED)
    box(1.05, .75, .66, .72, .72, .72, BK, .05, .35); cone(2.05, .55, .3, .45, 1.25, RED); ball(1.55, -.55, .68, .38, SKY); prism([(.55 + .4 * cos(k * pi / 3), -.75 + .4 * sin(k * pi / 3)) for k in range(6)], .3, .3, PLUM); pencil((-1.75, -1.15, .32), (-.1, -.55, 1.15), .12)
def tour2():
    for i in range(4):
        z = i * .62; box(-.55 + i * .5, 1.5 - i * .02 + i * .55, z / 2 + .31 - .31, 3.5, 1.0, z + .62, WH if i % 2 else SAND, .05) if False else box(0, -1.35 + i * .95, (z + .5) / 2, 3.4, .9, z + .5, (WH, SKY)[i % 2], .05)
        tube([(-1.35, -1.35 + i * .95, z + .56), (.2 + .25 * (i % 2), -1.35 + i * .95, z + .56)], .055, BK if i < 3 else BL)
        y = -1.35 + i * .95; tube([(.95, y, z + .62), (1.12, y - .16, z + .6), (1.42, y + .2, z + .62)], .07, RED if i == 3 else BK)
    pencil((.55, 1.5, 2.5), (1.75, .9, 4.35), .19)
def tour3():
    box(0, 0, .02, 5.4, 1.7, .16, SAND, .04); box(0, .82, 1.6, 5.4, .1, 3.4, '#D9E2EC', .03); box(0, 0, 3.32, 5.4, 1.7, .16, SAND, .04)
    x = -2.3
    for i, (c, h, w) in enumerate(((BL, 2.35, .42), (RED, 2.05, .34), (WH, 2.5, .3), (BK, 2.2, .46))): box(x + w / 2, 0, h / 2, w, 1.3, h, c, .05); box(x + w / 2, -.655, h * .72, w * .6, .02, .28, WH if c != WH else RED, .005); x += w + .05
    o = box(x + .5, 0, 1.0, .34, 1.3, 2.1, SKY, .05, ry=-.24); ball(1.0, -.1, .5, .5, RED); cone(1.95, .1, 0, .45, 1.35, WH); book(-1.2, 0, 3.4, 1.9, 1.3, .32, PLUM, .05); book(-1.1, 0, 3.72, 1.7, 1.2, .28, WH, -.1, RED); ring(1.3, .1, 4.05, .5, .13, BL, (pi / 2, 0, .5)); box(2.2, 0, 3.7, .6, .6, .6, BK, .04, .5)
# ---- the daylight
def sun(z=1.3, n=12, c=SUN):
    ball(0, 0, z, .78, c)
    for i in range(n): a = 2 * pi * i / n; tube([(1.12 * cos(a), 0, z + 1.12 * sin(a)), ((1.5 if i % 2 else 1.36) * cos(a), 0, z + (1.5 if i % 2 else 1.36) * sin(a))], .1, c)
def i_sun(): sun(1.8)
def rising(c, up):
    ball(0, .2, .35, 1.0, c); box(0, 0, .16, 3.6, .7, .32, BL if up else PLUM, .1)
    for i in range(1, 6): a = pi * i / 6; tube([(1.35 * cos(a), .2, .35 + 1.35 * sin(a)), (1.68 * cos(a), .2, .35 + 1.68 * sin(a))], .1, c)
def i_dawn(): rising(SUN, 1)
def i_dusk(): rising(RED, 0)
def i_moon():
    c, r, k, q = (0, 1.4), 1.3, (.62, 1.72), 1.08; d = ((k[0] - c[0]) ** 2 + (k[1] - c[1]) ** 2) ** .5; t = math.atan2(k[1] - c[1], k[0] - c[0]); a = math.acos((d * d + r * r - q * q) / (2 * d * r)); b = math.acos((d * d + q * q - r * r) / (2 * d * q))
    P = [(c[0] + r * cos(t + a + (2 * pi - 2 * a) * i / 60), c[1] + r * sin(t + a + (2 * pi - 2 * a) * i / 60)) for i in range(61)] + [(k[0] + q * cos(t + pi + b - 2 * b * i / 60), k[1] + q * sin(t + pi + b - 2 * b * i / 60)) for i in range(1, 60)][::-1]
    if ((P[61][0] - P[60][0]) ** 2 + (P[61][1] - P[60][1]) ** 2) > .2: P = P[:61] + P[61:][::-1]
    prism(P, -.3, .6, '#F1DFA8', .06); o = bpy.context.scene.objects[-1]; o.rotation_euler = (pi / 2, 0, 0); ball(.95, 0, 2.15, .15, SKY); ball(.5, 0, 1.5, .1, SKY)
# ---- small objects for menus and settings
def i_book(): book(0, 0, 0, 1.9, 2.5, .5, BL, .3, RED)
def i_page(): box(0, 0, .05, 1.9, 2.5, .1, WH, .02, .3); [box(.1 - .3 * (.7 - i * .4), .7 - i * .4, .115, 1.3 - (i == 3) * .5, .06, .03, BL if i else RED, .005, .3) for i in range(4)]; pencil((.35, -.6, .15), (1.5, .3, 1.35), .15)
def i_cam(): box(0, 0, .75, 2.2, .9, 1.4, BK, .16); box(-.5, 0, 1.55, .6, .6, .3, BK, .08); rod((.1, -.4, .75), (.1, -.72, .75), .55, WH, .05); rod((.1, -.7, .75), (.1, -.76, .75), .38, BL, .02); ball(.8, -.42, 1.2, .1, RED)
def i_file(): box(0, .25, .8, 2.3, .1, 1.6, BL, .06); box(-.6, .25, 1.68, 1.0, .1, .3, BL, .06); box(.05, .1, .95, 1.9, .05, 1.5, WH, .02); o = box(0, -.12, .65, 2.3, .1, 1.3, SKY, .06)
def i_look(): ball(-.75, 0, .62, .62, RED); ball(.6, .35, .5, .5, BL); ball(.35, -.75, .36, .36, SUN); ball(-.05, .75, .95, .28, SKY)
def i_pen(): pencil((-1.2, -.3, .1), (1.2, .3, 1.9), .3); tube([(-1.2 - .9 * i / 30, -.3 + .22 * sin(i / 3.2), .05) for i in range(31)], .06, BL)
def i_board(): box(0, 0, 1.25, 2.7, .12, 1.7, BK, .05); [rod((x, .15, 0), (x * .7, .1, 2.3), .06, SAND) for x in (-1.1, 1.1)]; box(0, -.12, .37, 2.7, .3, .1, SAND, .02); tube([(-.9 + 1.5 * i / 30, -.1, 1.1 + .55 * (1 - (2 * i / 30 - 1) ** 2)) for i in range(31)], .045, WH); ball(-.15, -.1, 1.75, .11, RED)
def i_safe(): box(0, 0, 1.0, 2.0, 1.6, 2.0, WH, .12); box(0, -.82, 1.0, 1.6, .08, 1.6, SKY, .06); rod((0, -.85, 1.0), (0, -.98, 1.0), .42, BK, .04); [rod((0, -1.0, 1.0), (.55 * cos(a), -1.0, 1.0 + .55 * sin(a)), .05, RED) for a in (pi / 2, pi / 2 + 2 * pi / 3, pi / 2 - 2 * pi / 3)]
def i_cap(): box(0, 0, 1.15, 2.2, 2.2, .14, BK, .03, pi / 4); disc(0, 0, .45, .72, .68, BL, .05); tube([(0, 0, 1.26), (1.0, -.75, 1.26), (1.15, -.86, .5)], .04, RED); ball(1.15, -.86, .42, .13, RED); ball(0, 0, 1.26, .1, RED)
def i_down(): box(0, 0, .15, 2.4, 1.4, .3, SKY, .08); rod((0, 0, 1.2), (0, 0, 2.5), .26, RED, .04); bpy.ops.mesh.primitive_cone_add(vertices=96, radius1=.72, depth=.8, location=(0, 0, .85), rotation=(pi, 0, 0)); keep(A(), RED, .03)
def i_key(): ring(-.8, 0, .75, .5, .15, SUN, (pi / 2, 0, 0)); rod((-.3, 0, .75), (1.5, 0, .75), .13, SUN, .03); box(1.05, 0, .5, .16, .2, .4, SUN, .03); box(1.38, 0, .45, .16, .2, .5, SUN, .03)
def i_gear():
    disc(0, 0, 0, .95, .4, BK, .05); disc(0, 0, .4, .4, .12, RED, .03)
    for i in range(8): a = i * pi / 4; box(1.0 * cos(a), 1.0 * sin(a), .2, .42, .34, .4, BK, .05, a)
def i_chart(): [box(-.9 + i * .6, 0, h / 2, .46, .46, h, RED if i == 3 else (WH, BL)[i % 2], .05) for i, h in enumerate((.6, 1.0, 1.4, 2.1))]
def i_find(): ring(0, 0, 1.4, .82, .16, BK, (pi / 2, 0, 0)); rod((0, .02, 1.4), (0, .08, 1.4), .78, SKY, glass=.6); rod((.62, 0, .78), (1.35, 0, .05), .19, RED, .04)
def i_calc(): box(0, 0, .2, 1.9, 2.6, .4, BK, .12, .25); T_ = lambda x, y: (x * cos(.25) - y * sin(.25), x * sin(.25) + y * cos(.25)); [box(*T_(0, .8), .43, 1.5, .55, .06, SKY, .03, .25)] + [box(*T_(-.52 + .52 * i, .2 - .45 * j), .47, .38, .32, .16, RED if i == 2 and j == 2 else BL if i == 2 else WH, .05, .25) for i in range(3) for j in range(3)]
def i_talk():
    P = [(1.45 * cos(2 * pi * i / 90), 1.5 + .95 * sin(2 * pi * i / 90)) for i in range(90)]; Q = [P[i] for i in range(90) if not 74 <= i <= 80]; Q.insert(74, (1.05, .12)); stand([(x + .12, z - .12) for x, z in Q], .22, .3, BL, .05); stand(Q, 0, .34, WH, .06); [ball(-.6 + .6 * i, -.24, 1.5, .17, RED if i == 1 else BK) for i in range(3)]
if __name__ == '__main__':
    out, k, smp = sys.argv[1], float(sys.argv[2]), int(sys.argv[3]); want = sys.argv[4:]; G = dict(globals()); px = lambda n: int(n * k); ok = lambda n: not want or n in want
    for n, bg in (('tour1', '#2C40CF'), ('tour2', '#EBA58F'), ('tour3', '#C6D6E6')):
        if ok(n): frame(G[n], f'{out}/{n}.webp', bg, (px(800), px(1060)), smp, margin=1.16, up_=.03, dirn=(.36, -1, .85 if n == 'tour1' else .6)); print('MADE', n, flush=True)
    for n in [n for n in G if n.startswith('i_')]:
        if ok(n): frame(G[n], f'{out}/{n}.webp', '#FFFFFF', px(220), smp, clear=True, margin=1.12 if n in ('i_sun', 'i_dawn', 'i_dusk', 'i_moon') else 1.22, dirn=(.18, -1, .3) if n in ('i_sun', 'i_dawn', 'i_dusk', 'i_moon') else (.42, -1, .62)); print('MADE', n, flush=True)
    for n, bg in (('m_quad', 'alg'), ('m_fractions', 'num'), ('m_indices', 'num'), ('m_maths', 'maths')):
        if not ok(n): continue
        T = 1.0 if n != 'm_quad' else .5; still = getattr(sys.modules['scenes'], n[2:]); v = None; os.makedirs(f'{out}/f_{n}', exist_ok=True)
        v = frame(still, f'{out}/f_{n}/still.webp', BG[bg], 64, 1, up_=.13 if n == 'm_maths' else 0)
        fr = range(N) if k >= 1 else (0, 12, 24)
        for i in fr:   # every turn begins and ends at the still picture
            w = 2 * pi * i / N; T = .5 + .5 * sin(w) if n == 'm_quad' else .5 + .5 * cos(w); frame(G[n], f'{out}/f_{n}/{i:02d}.webp', BG[bg], px(480), smp, view=v, turn=2 * pi * i / N if n == 'm_maths' else 0, quality=90)
        print('MADE', n, flush=True)
