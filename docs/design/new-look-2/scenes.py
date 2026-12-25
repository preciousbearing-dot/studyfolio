"""The topic pictures: a small sculpture for each topic, rendered with Blender (python 3.13, pip install bpy).
python scenes.py OUT SIZE SAMPLES [names...]"""
import bpy, bmesh, math, sys, os
from mathutils import Vector as V
pi, sin, cos = math.pi, math.sin, math.cos
lin = lambda h: tuple((c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))) + (1,)
RED, WH, BK, BL, SKY, PLUM, SAND = '#E2452B', '#F4F2EE', '#17181C', '#2B3FD0', '#BFD2F2', '#43264F', '#E3DDD3'
BG = dict(num='#E6E1D9', alg='#2C40CF', geo='#C6D6E6', tri='#EBA58F', sta='#CFC4E0', sci='#1B1C21', maths='#2C40CF', english='#EBA58F', chemistry='#C6D6E6')
mats = {}
def mat(c, rough=.42, glass=0):
    k = (c, rough, glass)
    if k in mats: return mats[k]
    m = bpy.data.materials.new(str(k)); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = lin(c); b.inputs['Roughness'].default_value = rough
    if glass: b.inputs['Transmission Weight'].default_value = glass; b.inputs['IOR'].default_value = 1.25; b.inputs['Roughness'].default_value = .06
    mats[k] = m; return m
def keep(o, c, bev=0, smooth=True, **k):
    o.data.materials.append(mat(c, **k))
    if bev: x = o.modifiers.new('b', 'BEVEL'); x.width = bev; x.segments = 4; x.limit_method = 'ANGLE'
    if smooth and o.type == 'MESH':
        for p in o.data.polygons: p.use_smooth = True
        w = o.modifiers.new('w', 'WEIGHTED_NORMAL'); w.keep_sharp = True
        o.data.set_sharp_from_angle(angle=.6)
    return o
A = lambda: bpy.context.active_object
def box(x, y, z, sx, sy, sz, c, bev=.05, rz=0, ry=0, **k):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z), rotation=(0, ry, rz)); o = A(); o.scale = (sx, sy, sz); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); return keep(o, c, bev, **k)
def ball(x, y, z, r, c, **k): bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=r, location=(x, y, z)); return keep(A(), c, **k)
def rod(a, b, r, c, bev=0, **k):
    a, b = V(a), V(b); d = b - a; bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=r, depth=d.length, location=(a + b) / 2, rotation=d.to_track_quat('Z', 'Y').to_euler()); return keep(A(), c, bev, **k)
def disc(x, y, z, r, h, c, bev=.04, **k): return rod((x, y, z), (x, y, z + h), r, c, bev, **k)
def cone(x, y, z, r, h, c, r2=0): bpy.ops.mesh.primitive_cone_add(vertices=96, radius1=r, radius2=r2, depth=h, location=(x, y, z + h / 2)); return keep(A(), c, .03)
def ring(x, y, z, r, t, c, rot=(0, 0, 0), **k): bpy.ops.mesh.primitive_torus_add(major_segments=128, minor_segments=24, major_radius=r, minor_radius=t, location=(x, y, z), rotation=rot); return keep(A(), c, **k)
def tube(pts, r, c, cyc=False):
    d = bpy.data.curves.new('t', 'CURVE'); d.dimensions = '3D'; d.bevel_depth = r; d.bevel_resolution = 10; d.use_fill_caps = True; s = d.splines.new('POLY'); s.points.add(len(pts) - 1); s.use_cyclic_u = cyc
    for p, q in zip(s.points, pts): p.co = (*q, 1)
    s.use_smooth = True; o = bpy.data.objects.new('t', d); bpy.context.collection.objects.link(o); d.materials.append(mat(c))
    for q in ((pts[0], pts[-1]) if not cyc else ()): ball(*q, r, c)
    return o
def prism(poly, z, h, c, bev=.04, **k):
    m = bpy.data.meshes.new('p'); b = bmesh.new(); f = b.faces.new([b.verts.new((x, y, z)) for x, y in poly]); r = bmesh.ops.extrude_face_region(b, geom=[f]); bmesh.ops.translate(b, vec=(0, 0, h), verts=[g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(m); o = bpy.data.objects.new('p', m); bpy.context.collection.objects.link(o); return keep(o, c, bev, **k)
def stand(poly, y, t, c, bev=.03):
    """a flat shape standing up, facing the camera's front"""
    o = prism(poly, 0, t, c, bev); o.rotation_euler = (pi / 2, 0, 0); o.location = (0, y + t / 2, 0); return o
wedge = lambda r, a, b, x=0, y=0, n=48: [(x, y)] + [(x + r * cos(a + (b - a) * i / n), y + r * sin(a + (b - a) * i / n)) for i in range(n + 1)]
def word(t, x, y, z, s, c, d=.12):
    bpy.ops.object.text_add(location=(x, y, z), rotation=(pi / 2, 0, 0)); o = A(); o.data.body = t; o.data.size = s; o.data.extrude = d; o.data.bevel_depth = .02; o.data.align_x = 'CENTER'; return keep(o, c)

def bases():
    for i in range(5):
        for j in range(5): box(-.95 + i * .37, .75 - j * .37, .17, .34, .34, .34, WH if (i, j) != (4, 4) else RED, .04)
    for i in range(5): box(1.25, .75 - i * .37, .17, .34, .34, .34, BK, .04)
    for z in range(2): box(1.75, -.55, .17 + .36 * z, .34, .34, .34, RED, .04)
def fractions():
    for i in range(6):
        a = i * pi / 3 + .02; g = .42 if i == 5 else .035; m = a + pi / 6; prism(wedge(1.45, a, a + pi / 3 - .04, g * cos(m), g * sin(m)), 0, .62, RED if i == 5 else WH)
def modular():
    disc(0, 0, 0, 1.75, .16, WH)
    for i in range(12): a = pi / 2 - i * pi / 6; ball(1.42 * cos(a), 1.42 * sin(a), .3, .15, RED if i == 5 else BK)
    a = pi / 2 - 5 * pi / 6; rod((0, 0, .32), (1.12 * cos(a), 1.12 * sin(a), .32), .055, BK); disc(0, 0, .1, .17, .32, RED)
def indices():
    x = -1.75
    for n, s in enumerate((.3, .55, 1.0, 1.75)): box(x + s / 2, 0, s / 2, s, s, s, RED if n == 3 else WH if n % 2 else BK, .045); x += s + .13
def logs():
    for i in range(26): t = i * .36; r = .2 * math.exp(.215 * t); s = .055 * math.exp(.2 * t); ball(r * cos(t) * 1.02 + .1, r * sin(t) * 1.02 + .1, s, s, RED if i == 25 else WH if i % 2 else BK)
def sets():
    disc(-.62, 0, 0, 1.25, .34, RED, glass=.72); disc(.62, 0, .36, 1.25, .34, BL, glass=.72)
    for x, y, c in ((-1.3, .3, BK), (-1.15, -.45, WH), (1.3, .2, WH), (0, .1, BK)): ball(x, y, .9 if x > -.5 else .5, .16, c)
def balance():
    prism([(-.55, -.4), (.55, -.4), (0, .45)], 0, .01, BK, 0); o = stand([(-.5, 0), (.5, 0), (0, .95)], 0, .7, BK); box(0, 0, 1.03, 3.9, .75, .13, WH, .04)
    box(-1.3, 0, 1.5, .8, .6, .8, RED)
    for x, y, z in ((1.0, 0, 1.36), (1.55, 0, 1.36), (1.28, 0, 1.82)): ball(x, y, z, .27, WH if z > 1.5 else SKY)
def variation():
    for i in range(8): h = .3 + i * .3; rod((-1.75 + i * .5, .6 - i * .1, 0), (-1.75 + i * .5, .6 - i * .1, h), .17, RED if i == 7 else (WH, SKY)[i % 2], .05)
def quad():
    P = [(-1.45 + 2.9 * i / 60, 0, 2.55 - 2.35 * (2 * i / 60 - 1) ** 2) for i in range(61)]; tube(P, .13, WH); box(0, 0, .06, 4.3, .95, .12, SKY, .05); ball(0, 0, 2.93, .25, RED)
    for x in (-1.45, 1.45): disc(x, 0, .1, .3, .1, RED)
def logic():
    for i in range(7): t = max(0, .95 - i * .22); box(-1.7 + i * .55 + .5 * sin(t) * .8, 0, .62 * cos(t) + .08 * sin(t), .15, .72, 1.25, RED if i == 6 else BK if i % 2 else WH, .04, ry=t)
def compass():
    top = (.15, 0, 2.5); rod((-.7, .1, .05), top, .15, BK, .03); rod((.95, -.25, .1), top, .15, WH, .03); ball(*top, .32, RED); rod(top, (.15, 0, 3.05), .1, BK, .03)
    tube([(-.7 + 1.7 * cos(a), .1 + 1.7 * sin(a), .06) for a in (-1.25 + 2.2 * i / 50 for i in range(51))], .085, RED); tube([(-1.9, .1, .05), (1.6, .1, .05)], .06, BL)
def polygons():
    for i, (n, c) in enumerate(((8, BK), (6, WH), (5, BL), (4, SKY), (3, RED))): r = 1.55 - i * .27; prism([(r * cos(2 * pi * k / n + .3 + i * .25), r * sin(2 * pi * k / n + .3 + i * .25)) for k in range(n)], i * .4, .37, c)
def proof():
    a, b = .9, 1.2; k = 1; ox, oy = -.35, -.35
    prism([(ox, oy), (ox + b, oy), (ox, oy + a)], 0, .62, RED); prism([(ox, oy - b), (ox + b, oy - b), (ox + b, oy - .04), (ox, oy - .04)], 0, .3, WH); prism([(ox - a, oy), (ox - .04, oy), (ox - .04, oy + a), (ox - a, oy + a)], 0, .3, BK)
    p, q = (ox + b + .02, oy + .03), (ox + .02, oy + a + .03); d = (a, b); prism([p, (p[0] + a, p[1] + b), (q[0] + a, q[1] + b), q], 0, .3, BL)
def trig():
    stand([(-1.7, 0), (1.35, 0), (1.35, 1.9)], 0, .9, WH); u = V((3.05, 0, 1.9)).normalized(); n = V((-u.z, 0, u.x)); p = V((-1.7, 0, 0)) + u * 2.2 + n * .36; ball(*p, .36, PLUM); box(1.52, 0, .95, .12, .9, 1.9, RED, .03)
def lengths():
    prism(wedge(1.75, .1, 1.75, -.6, -.9), 0, .34, RED); tube([(-.6 + 2.0 * cos(a), -.9 + 2.0 * sin(a), .12) for a in (.1 + 1.65 * i / 40 for i in range(41))], .09, BK); prism(wedge(1.0, 1.95, 3.6, -.7, -.85), 0, .34, WH); disc(1.25, -.95, 0, .42, .34, BL)
def bars():
    for i, h in enumerate((.8, 1.45, 2.3, 1.7, 1.05)): box(-1.5 + i * .75, 0, h / 2, .56, .56, h, RED if i == 2 else (WH, PLUM)[i % 2], .05)
def coins():
    for i, n in enumerate((3, 6, 10)):
        for k in range(n): disc(-1.25 + i * 1.2 + .03 * sin(k * 5 + i), .25 - i * .1 + .03 * cos(k * 3), k * .19, .5, .165, RED if (i, k) == (2, 9) else (WH, BK, WH)[i], .03)
def die(x, y, z, s, c, p, rz, up=5):
    q = .26 * s; pat = {1: [(0, 0)], 2: [(-q, -q), (q, q)], 3: [(-q, -q), (0, 0), (q, q)], 5: [(-q, -q), (q, q), (q, -q), (-q, q), (0, 0)]}
    box(x, y, z + s / 2, s, s, s, c, .14 * s, rz); f = lambda a, b: (x + a * cos(rz) - b * sin(rz), y + a * sin(rz) + b * cos(rz))
    for u, w in pat[up]: disc(*f(u, w), z + s - .02, .085 * s, .03, p, .008)
    for u, w in pat[3]: rod((*f(u, -s * .485), z + s / 2 + w), (*f(u, -s * .507), z + s / 2 + w), .085 * s, p, .008)
    for u, w in pat[2]: rod((*f(s * .485, u), z + s / 2 + w), (*f(s * .507, u), z + s / 2 + w), .085 * s, p, .008)
def dice(): die(-.75, .25, 0, 1.35, WH, PLUM, .35); die(1.0, -.35, 0, 1.0, RED, WH, -.3, 1)
def sequence():
    x = -2.0
    for i, r in enumerate((.12, .18, .27, .4, .6)): x += r; ball(x, 0, r, r, RED if i == 4 else (WH, SKY)[i % 2]); x += r + .09
def simult():
    a, b = ((-1.7, 0, .25), (1.7, 0, 2.3)), ((-1.7, 0, 2.0), (1.7, 0, .5)); rod(*a, .11, WH); rod(*b, .11, SKY); ball(-.0 - .155, 0, 1.18, .3, RED)
    for p in (*a, *b): ball(*p, .11, WH if p in a else SKY)
    box(0, 0, .05, 4, .8, .1, BK, .03)
def poly():
    f = lambda x: 1.25 + .62 * (x + 1.35) * x * (x - 1.35) * 1.15; tube([(x, 0, f(x)) for x in (-1.78 + 3.56 * i / 80 for i in range(81))], .13, WH); rod((-2, 0, 1.25), (2, 0, 1.25), .035, SKY)
    for x in (-1.35, 0, 1.35): ball(x, 0, 1.25, .22, RED)
def binary(): box(-1.35, 0, .5, 1, 1, 1, WH, .08); ball(0, 0, .5, .3, RED); disc(1.3, 0, 0, .58, 1, SKY, .06); ring(0, 0, 1.95, .55, .12, WH, (pi / 2, 0, 0)); rod((0, 0, 1.4), (0, 0, 2.5), .09, WH); rod((-.55, 0, 1.95), (.55, 0, 1.95), .09, WH); rod((0, 0, .8), (0, 0, 1.4), .04, SKY)
def ineq(): ball(-.95, 0, .98, .98, RED); ball(1.35, 0, .38, .38, WH); o = tube([(.25, 0, 1.45), (.72, 0, .95), (.25, 0, .45)], .06, SKY)
def circle():
    R = 1.45; z = 1.62; ring(0, 0, z, R, .1, BK, (pi / 2, 0, 0)); P = [(R * cos(a), 0, z + R * sin(a)) for a in (2.05, -.55, -2.6)]
    for i in range(3): rod(P[i], P[(i + 1) % 3], .055, WH); ball(*P[i], .16, RED if i == 0 else WH)
    rod((0, 0, z), P[1], .04, BL); rod((0, 0, z), P[2], .04, BL); ball(0, 0, z, .12, BL)
def bearing():
    disc(0, 0, 0, 1.7, .2, WH); ring(0, 0, .2, 1.68, .07, PLUM)
    for i in range(12): a = i * pi / 6; box(1.38 * cos(a), 1.38 * sin(a), .22, .22 if i % 3 else .34, .05, .04, PLUM, .01, a)
    a = pi / 2 - pi / 3 - .1; n = lambda t, s: (t * cos(a) - s * sin(a), t * sin(a) + s * cos(a)); prism([n(1.2, 0), n(0, .24), n(0, -.24)], .34, .13, RED); prism([n(-1.2, 0), n(0, -.24), n(0, .24)], .34, .13, PLUM); disc(0, 0, .2, .14, .4, WH)
def sinecos():
    P = [(-1.6, 0, .2), (1.65, 0, .2), (.55, 0, 2.35)]
    for i in range(3): rod(P[i], P[(i + 1) % 3], .1, (PLUM, WH, WH)[i]); ball(*P[i], .24, RED if i == 2 else PLUM)
def waves():
    for k, (c, y) in enumerate(((PLUM, .7), (WH, 0), (RED, -.7))): tube([(x, y, 1.0 + .72 * sin(x * 2.1 + k * .9)) for x in (-1.9 + 3.8 * i / 90 for i in range(91))], .13, c)
def averages():
    for i, n in enumerate((2, 5, 3, 4, 1)):
        x = -1.4 + i * .7; rod((x, 0, 0), (x, 0, 2.6), .035, PLUM)
        for k in range(n): ball(x, 0, .25 + k * .5, .25, (WH, PLUM)[i % 2])
    box(0, 0, 1.55, 3.7, .06, .06, RED, .01); box(0, 0, .0, 3.7, .7, .06, WH, .02)
def spread():
    for i in range(11): x = (i - 5) * .33; h = .22 + 2.3 * math.exp(-(i - 5) ** 2 / 6.5); rod((x, 0, 0), (x, 0, h), .145, RED if i == 5 else PLUM if abs(i - 5) < 3 else WH, .05)
def arrange():
    import itertools
    for r, p in enumerate(itertools.permutations((WH, RED, PLUM))):
        for c, m in enumerate(p): x, y = -1.0 + (r % 2) * 1.0 + c * .0, 0; ball(-1.45 + (r % 2) * 1.65 + c * .56, 1.05 - (r // 2) * .95, .25, .25, m)
        box(-.89 + (r % 2) * 1.65, 1.05 - (r // 2) * .95, .02, 1.6, .62, .05, SAND, .02)
def surds():
    a = -.4; r = .62
    for i in range(1, 12): r1, r2 = .62 * math.sqrt(i), .62 * math.sqrt(i + 1); b = a + math.atan(1 / math.sqrt(i)); prism([(0, 0), (r1 * cos(a), r1 * sin(a)), (r2 * cos(b), r2 * sin(b))], 0, .12 + i * .1, RED if i == 11 else (WH, BK)[i % 2], .02); a = b
def matrix():
    H = ((.5, 1.1, .35), (.9, .45, 1.4), (.3, .75, .55))
    for i in range(3):
        for j in range(3): h = H[i][j]; box(-.72 + j * .72, .72 - i * .72, h / 2, .6, .6, h, RED if i == j else (WH, SKY)[(i + j) % 2], .05)
    for s in (-1, 1): box(s * 1.5, 0, .08, .13, 2.5, .16, WH, .03); box(s * 1.36, 1.19, .08, .4, .13, .16, WH, .03); box(s * 1.36, -1.19, .08, .4, .13, .16, WH, .03)
def line():
    for i in range(6): box(-1.5 + i * .6, 0, .16 + i * .16, .55, .9, .32 + i * .32, WH if i % 2 else BK, .03)
    rod((-1.75, 0, .5), (1.75, 0, 2.36), .06, RED); ball(-1.2, 0, .79, .15, RED); ball(1.2, 0, 2.07, .15, RED)
def deriv():
    f = lambda x: .35 + .42 * (x + 1.6) ** 2 * .75; tube([(x, 0, f(x)) for x in (-1.6 + 3.1 * i / 60 for i in range(61))], .12, WH); x = .35; s = .42 * .75 * 2 * (x + 1.6); d = V((1, 0, s)).normalized(); p = V((x, 0, f(x))); n = V((s, 0, -1)).normalized() * .22; rod(p + n - d * 1.45, p + n + d * 1.35, .055, RED); ball(*p, .22, RED); box(0, 0, .05, 3.9, .8, .1, SKY, .03)
def peak():
    f = lambda x: .3 + 1.9 * math.exp(-(x * .95) ** 2); P = [(-2, 0)] + [(-2 + 4 * i / 60, f(-2 + 4 * i / 60)) for i in range(61)] + [(2, 0)]; stand(P, 0, .9, WH); ball(0, 0, 2.5, .3, RED); box(0, 0, 2.195, 1.5, .92, .035, SKY, .01)
def integ():
    f = lambda x: .55 + 1.75 * sin((x + 1.8) * .72) ** 2
    for i in range(12): x = -1.65 + i * .3; h = f(x); box(x, 0, h / 2, .255, .8, h, (WH, SKY)[i % 2] if i not in (6,) else RED, .025)
    tube([(x, -.5, f(x) + .05) for x in (-1.8 + 3.6 * i / 60 for i in range(61))], .055, RED)
def globe():
    z = 1.5; ball(0, 0, z, 1.3, WH)
    for a in range(0, 6): ring(0, 0, z, 1.305, .014, BK, (pi / 2, 0, a * pi / 6))
    for l in (-.9, -.45, 0, .45, .9): ring(0, 0, z + 1.305 * sin(l), 1.305 * cos(l), .03 if l == 0 else .014, RED if l == 0 else BK)
    a, l = -1.0, .45; ball(1.34 * cos(l) * cos(a), 1.34 * cos(l) * sin(a), z + 1.34 * sin(l), .1, RED); disc(0, 0, 0, .55, .22, BK)
def solids(): cone(-1.25, .3, 0, .72, 1.75, WH); disc(.35, .55, 0, .62, 1.45, BL, .05); ball(1.35, -.35, .55, .55, RED); box(-.15, -.95, .33, .66, .66, .66, BK, .04, .5)
def revise(): 
    for i, c in enumerate((BK, WH, BL, WH, RED)): box(.05 * sin(i * 4), .04 * cos(i * 3), .18 + i * .37, 2.5 - i * .12, 1.75 - i * .06, .32, c, .05, .12 * sin(i * 2.3))
def maths(): box(-.95, .55, .6, 1.2, 1.2, 1.2, WH, .05, .3); cone(.75, .75, 0, .75, 1.9, RED); ball(1.0, -.75, .52, .52, SKY); ring(-.5, -.95, .2, .6, .2, BK); tube([(-1.7 + 3.6 * i / 60, 1.6, 1.75 + .6 * sin(i / 60 * 9)) for i in range(61)], .12, SKY)
def english(): word('Aa', 0, 0, .05, 2.6, WH, .3); ball(1.75, -.55, .2, .2, RED)
def physics():
    for y in (-.6, .6): rod((-1.7, y, 2.6), (1.7, y, 2.6), .05, WH); [rod((x, y, 0), (x, y, 2.6), .05, WH) for x in (-1.7, 1.7)]
    for i in range(5):
        x = -.96 + i * .48; p = (x, 0, .75) if i else (x - 1.85 * sin(.65), 0, 2.6 - 1.85 * cos(.65)); ball(*p, .24, RED if i == 0 else WH)
        for y in (-.6, .6): rod(p, (x, y, 2.6), .012, SKY)
def chemistry():
    P = [(0, 0, 1.5, .55, RED), (1.2, -.2, 2.1, .36, WH), (-1.1, -.3, 2.2, .36, WH), (.35, -.9, .55, .36, BL), (-.5, .9, .55, .36, WH)]
    for p in P[1:]: rod(P[0][:3], p[:3], .09, BK)
    for p in P: ball(*p)
ALL = {'num': [bases, fractions, modular, indices, logs, coins, surds], 'geo': [sets, compass, polygons, proof, lengths, circle, line, globe, solids], 'alg': [balance, variation, quad, logic, sequence, simult, poly, binary, ineq, matrix, deriv, peak, integ], 'tri': [trig, bearing, sinecos, waves], 'sta': [bars, dice, averages, spread, arrange, revise], 'sci': [maths, english, physics, chemistry]}

def frame(fn, path, bg, size, smp, clear=False, margin=1.42, view=None, up_=0, turn=0, quality=84, dirn=(.42, -1, .62)):
    """one picture. view: a camera kept from an earlier frame, so that a moving sculpture stays put"""
    w_, h_ = size if isinstance(size, tuple) else (size, size)
    bpy.ops.wm.read_factory_settings(use_empty=True); mats.clear(); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = smp; s.cycles.use_denoising = True; s.cycles.max_bounces = 7; s.render.resolution_x, s.render.resolution_y = w_, h_; s.view_settings.view_transform = 'Standard'; s.render.image_settings.file_format = 'WEBP'; s.render.image_settings.quality = quality
    if clear: s.render.film_transparent = True; s.render.image_settings.color_mode = 'RGBA'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.93, .95, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
    fn()
    if turn:
        e = bpy.data.objects.new('e', None); s.collection.objects.link(e); e.rotation_euler = (0, 0, 0)
        for o in list(s.objects):
            if o is not e and o.parent is None: o.parent = e
        e.rotation_euler = (0, 0, turn)
    bpy.context.view_layer.update()
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(cam); s.camera = cam; d = V(dirn).normalized(); cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); bpy.context.view_layer.update(); R = cam.rotation_euler.to_matrix(); ri, up = R @ V((1, 0, 0)), R @ V((0, 1, 0))
    if view is None:
        dg = bpy.context.evaluated_depsgraph_get(); X, Y = [], []
        for o in s.objects:
            if o.type in ('MESH', 'CURVE', 'FONT'):
                e = o.evaluated_get(dg); me = e.to_mesh(); W = o.matrix_world
                for q in me.vertices: p = W @ q.co; X.append(p @ ri); Y.append(p @ up)
                e.to_mesh_clear()
        mx, my = (min(X) + max(X)) / 2, (min(Y) + max(Y)) / 2; k = max((max(X) - min(X)) / min(1, w_ / h_), (max(Y) - min(Y)) / min(1, h_ / w_)) * margin; view = (mx, my - k * up_, k)
    mx, my, k = view; cam.data.type = 'ORTHO'; cam.data.ortho_scale = k; cam.location = ri * mx + up * my + d * 30; cam.data.clip_end = 200
    bpy.ops.mesh.primitive_plane_add(size=200); f = keep(A(), bg, rough=.9, smooth=False)
    if clear: f.is_shadow_catcher = True
    for loc, e, sz in (((-6, -5, 9), 900, 4), ((7, 2, 5), 130, 5)):
        l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = sz; o = bpy.data.objects.new('l', l); s.collection.objects.link(o); o.location = loc; o.rotation_euler = (-V(loc) + V((0, 0, .8))).to_track_quat('-Z', 'Y').to_euler()
    s.render.filepath = path; bpy.ops.render.render(write_still=True); return view
if __name__ == '__main__':
    out, size, smp = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); want = sys.argv[4:]
    for br, L in ALL.items():
        for fn in L:
            if want and fn.__name__ not in want: continue
            frame(fn, os.path.join(out, fn.__name__ + '.webp'), BG.get(fn.__name__, BG[br]), size, smp, up_=.13 if fn is maths else 0); print('MADE', fn.__name__, flush=True)
