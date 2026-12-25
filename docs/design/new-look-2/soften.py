"""python soften.py FROM TO: the small objects keep their shadow but never show the edge of their picture; the sun and the moon lose it."""
import sys, glob, os
import numpy as np
from PIL import Image
for f in glob.glob(sys.argv[1] + '/i_*.webp'):
    a = np.asarray(Image.open(f).convert('RGBA')).astype(float); h, w = a.shape[:2]; y, x = np.mgrid[0:h, 0:w]; e = np.minimum.reduce([x, y, w - 1 - x, h - 1 - y]) / (.2 * w); n = os.path.basename(f)
    dark = np.clip((70 - a[..., :3].max(-1)) / 40, 0, 1) * np.clip((235 - a[..., 3]) / 40, 0, 1)   # only the shadow is dark and see-through
    k = np.clip(e, 0, 1) ** 1.5 * (0 if n in ('i_sun.webp', 'i_moon.webp', 'i_dawn.webp', 'i_dusk.webp') else .8); a[..., 3] *= 1 - dark * (1 - k)
    Image.fromarray(a.clip(0, 255).astype('uint8')).save(os.path.join(sys.argv[2], n), quality=88, method=6)
