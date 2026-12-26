"""A sheet from an exercise book, folded five times, and a sixth that will not go. Every frame is worked out from the time alone.
python paper.py OUT W SAMPLES t0 t1 fps [part parts]      (python 3.13 with bpy)"""
import bpy, numpy as np, math, sys, os
from mathutils import Vector as V
from PIL import Image, ImageDraw
OUT, WID, SMP, T0, T1, FPS = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), *map(float, sys.argv[4:7]); PART, PARTS = (int(sys.argv[7]), int(sys.argv[8])) if len(sys.argv) > 8 else (0, 1)
os.makedirs(OUT, exist_ok=True); HERE = os.path.dirname(os.path.abspath(__file__))
L, B, TH, GAP = 2.97, 2.1, .0022, .0012      # the sheet, its thickness (thicker than true, so that layers can be counted) and the air in a crease
PILE = [TH]
for _ in range(6): PILE.append(2 * (PILE[-1] + GAP))
FOLDS = [('x', 2.75, 4.35), ('y', 5.25, 6.55), ('x', 7.05, 7.98), ('y', 9.85, 10.95), ('x', 11.1, 12.15)]
TRY = ('y', 16.2, 18.6)
ease = lambda t: (lambda t: t * t * t * (t * (6 * t - 15) + 10))(min(1, max(0, t)))
def bend(s, z, H, u, flap):
    """one fold of a pile: s is the way from the crease (s > 0 moves), z the height in the pile, u how far it has gone"""
    R = H + GAP; e = np.clip(u, 0, 1); ang = math.pi * e; soft = np.clip((1 - e) / .55, 0, 1); soft = soft * soft * (3 - 2 * soft); w0, w1 = min(1.05 * flap, 1.5), math.pi * R; w = np.maximum(w1, w1 + (w0 - w1) * soft)
    n = 40; x = np.zeros_like(s); y = np.zeros_like(s); m = s > 0; ss = np.where(m, s, 0); q = np.minimum(ss, w); k = ang / w; a = k * q; small = np.abs(k) < 1e-6; kk = np.where(small, 1, k)
    x = np.where(small, q, np.sin(a) / kk); y = np.where(small, 0, (1 - np.cos(a)) / kk); rest = ss - q; x = x + rest * np.cos(a); y = y + rest * np.sin(a)
    return np.where(m, x - z * np.sin(a), s), np.where(m, y + z * np.cos(a), z)
NX, NY = 361, 255; gx, gy = np.meshgrid(np.linspace(-L / 2, L / 2, NX), np.linspace(-B / 2, B / 2, NY), indexing='ij'); base = np.stack([gx, gy, np.zeros_like(gx)], -1)
def place(t):
    P = base.copy(); size = [L, B]
    for i, (ax, a, b) in enumerate(FOLDS):
        if t <= a: break
        g = ease((t - a) / (b - a)); k = 0 if ax == 'x' else 1; o = 1 - k; H = PILE[i]; R = H + GAP; side = 1 if ax == 'x' else -1
        still = (size[k] - math.pi * R) / 2; crease = still - size[k] / 2                                      # laid edge on edge, as a hand does it
        lead = .07 * math.sin(math.pi * g) * (P[..., o] / size[o]); ns, nz = bend(P[..., k] * side - crease, P[..., 2], H, g + lead, size[k] - still); new = still + R
        P[..., k] = (ns + crease + (still - new / 2 - crease) * g) * side; P[..., 2] = nz; size[k] = new
    ax, a, b = TRY
    if t > a:                                   # the sixth: it gives a little, trembles, and springs back
        x = (t - a) / (b - a); u = .3 * ease(x / .38) * (1 - ease((x - .62) / .16)) + (.006 * math.sin(x * 95) if .3 < x < .64 else 0) + (.02 * math.exp(-(x - .78) * 16) * math.sin((x - .78) * 60) if x > .78 else 0)
        ns, nz = bend(-P[..., 1], P[..., 2], PILE[5], np.full_like(P[..., 2], max(0, u)), size[1] / 2); P[..., 1] = -ns; P[..., 2] = nz
    return P
def ruled(path):
    k = 700; im = Image.new('RGB', (int(L * k), int(B * k)), '#FBF9F4'); d = ImageDraw.Draw(im)
    for i in range(4, 40):
        y = int((i * .078) * k)
        if y < B * k - 60: d.rectangle([0, y, L * k, y + 4], fill='#A9C3E6')
    d.rectangle([int(.33 * k), 0, int(.33 * k) + 5, B * k], fill='#E58A80'); im.transpose(Image.FLIP_LEFT_RIGHT).save(path)
bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; r = s.render; r.engine = 'CYCLES'; s.cycles.samples = SMP; s.cycles.use_denoising = True; s.cycles.denoising_quality = 'FAST'; s.cycles.denoising_prefilter = 'NONE'; s.cycles.use_light_tree = False; s.cycles.max_bounces = 3; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .04; r.resolution_x, r.resolution_y = WID, round(WID * .84); s.view_settings.view_transform = 'Standard'; r.film_transparent = True; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.image_settings.compression = 40; r.use_persistent_data = True; r.threads_mode = 'FIXED'; r.threads = max(1, 4 // PARTS)
tex = os.path.join(HERE, f'ruled{os.getpid()}.png'); ruled(tex); import atexit; atexit.register(lambda: os.path.exists(tex) and os.remove(tex))
m = bpy.data.meshes.new('p'); idx = np.arange(NX * NY).reshape(NX, NY); F = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1).reshape(-1, 4); m.from_pydata(base.reshape(-1, 3).tolist(), [], F.tolist()); uv = m.uv_layers.new(name='u'); li = F.reshape(-1); uv.data.foreach_set('uv', np.stack([gx.reshape(-1)[li] / L + .5, gy.reshape(-1)[li] / B + .5], -1).reshape(-1).astype('f')); m.polygons.foreach_set('use_smooth', np.ones(len(F), bool))
o = bpy.data.objects.new('p', m); s.collection.objects.link(o); mod = o.modifiers.new('t', 'SOLIDIFY'); mod.thickness = .0014; mod.offset = 0
def mat(name):
    a = bpy.data.materials.new(name); a.use_nodes = True; return a, a.node_tree, a.node_tree.nodes['Principled BSDF']
a, nt, b = mat('paper'); im = nt.nodes.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(tex); nt.links.new(im.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .78; b.inputs['Subsurface Weight'].default_value = 0
no = nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 60; no.inputs['Detail'].default_value = 6; bu = nt.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = .05; bu.inputs['Distance'].default_value = .02; nt.links.new(no.outputs[0], bu.inputs['Height']); nt.links.new(bu.outputs[0], b.inputs['Normal'])
tr = nt.nodes.new('ShaderNodeBsdfTranslucent'); tr.inputs[0].default_value = (1, .95, .88, 1); mx = nt.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value = .16; out = nt.nodes['Material Output']; nt.links.new(b.outputs[0], mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs[0]); m.materials.append(a)
a, nt, b = mat('desk'); b.inputs['Base Color'].default_value = (.011, .0115, .015, 1); b.inputs['Roughness'].default_value = .85; b.inputs['Specular IOR Level'].default_value = .18; bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, -.006)); bpy.context.active_object.data.materials.append(a); bpy.context.active_object.is_shadow_catcher = True
for loc, e, sz, c in (((-3.2, 1.2, 4.8), 420, 2.0, (1, .965, .91)), ((3.8, 2.6, 2.0), 80, 1.6, (.66, .68, 1)), ((.5, -4.5, 3), 40, 4, (1, 1, 1))):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = sz; l.color = c; q = bpy.data.objects.new('l', l); s.collection.objects.link(q); q.location = loc; q.rotation_euler = (-V(loc)).to_track_quat('-Z', 'Y').to_euler()
w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.02, .021, .028, 1)
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(cam); s.camera = cam; cam.data.lens = 62
KEY = [(0, 8.5, .3, .62), (3.75, 8.5, .3, .62), (5.3, 6.9, .2, 0), (6.8, 5.6, .13, 0), (8.4, 4.2, .08, 0), (12.4, 2.75, .06, 0), (30, 2.75, .06, 0)]     # when, how far, how high and how far aside it looks: room for her hand first
def look(t):
    for (a, *p), (b, *q) in zip(KEY, KEY[1:]):
        if t <= b: k = ease((t - a) / (b - a)); d, h, x = (u + (w - u) * k for u, w in zip(p, q)); break
    n = V((-.34, -1, .92)).normalized(); at = V((x, 0, h + .13)); cam.location = at + n * d; cam.rotation_euler = (-n).to_track_quat('-Z', 'Y').to_euler()
import json
def shot(p):
    R = cam.rotation_euler.to_matrix().transposed(); q = R @ (V(p) - cam.location); k = 62 / 36 * WID / -q.z; return [round(WID / 2 + q.x * k, 3), round(round(WID * .84) / 2 - q.y * k, 3), round(k, 3)]
E = {}
n = int(round((T1 - T0) * FPS)); did = None
for i in range(n + 1):
    if i % PARTS != PART: continue
    t = T0 + i / FPS; p = place(t); m.vertices.foreach_set('co', p.reshape(-1).astype('f')); m.update(); look(t); E[round(t * 1000)] = [shot(p[-1, int(f * (NY - 1))]) for f in (0, .2, .3, .4, .5, .6, 1)]; r.filepath = os.path.join(OUT, f'{round(t * 1000):06d}.png'); os.environ.get('DRY') or bpy.ops.render.render(write_still=True)

json.dump(E, open(f'{OUT}-e{PART}.json', 'w'))
