"""Draws the Android launcher icons from Precious's icon artwork (tools/art, see docs/design/ART.md).
Run after changing the artwork, then commit android/res. Needs Pillow: python3 tools/make_icons.py"""
import pathlib
from PIL import Image, ImageDraw

root = pathlib.Path(__file__).resolve().parent.parent
fg_src = Image.open(root / 'tools/art/icon-foreground.png').convert('RGBA')
bg_src = Image.open(root / 'tools/art/icon-background.png').convert('RGBA')
# The book itself, without the transparent space around it.
book = fg_src.crop(fg_src.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())
SIZES = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}


def with_book(size, width_share, background):
    """A square of `size` px with the book centred, `width_share` of the square wide."""
    canvas = background.resize((size, size), Image.LANCZOS) if background else Image.new('RGBA', (size, size), (0, 0, 0, 0))
    w = round(size * width_share)
    h = round(book.height * w / book.width)
    canvas.alpha_composite(book.resize((w, h), Image.LANCZOS), ((size - w) // 2, (size - h) // 2))
    return canvas


def masked(img, radius_share):
    """Cuts the square to rounded corners (0.5 makes a circle), drawn at 4x for smooth edges."""
    s = img.width
    mask = Image.new('L', (s * 4, s * 4), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, s * 4 - 1, s * 4 - 1), radius=round(s * 4 * radius_share), fill=255)
    out = img.copy()
    out.putalpha(mask.resize((s, s), Image.LANCZOS))
    return out


for d, k in SIZES.items():
    out = root / f'android/res/mipmap-{d}'
    out.mkdir(parents=True, exist_ok=True)
    a, s = round(108 * k), round(48 * k)
    # Adaptive icon (Android 8+): the launcher crops the 108 dp layers to its own shape and keeps the middle 66 dp,
    # so the book is a little under half the layer wide and stays whole inside the 66 dp circle.
    bg_src.resize((a, a), Image.LANCZOS).convert('RGB').save(out / 'ic_launcher_background.png', optimize=True)
    with_book(a, 0.48, None).save(out / 'ic_launcher_foreground.png', optimize=True)
    # Older phones draw these as they are.
    masked(with_book(s, 0.72, bg_src), 0.22).save(out / 'ic_launcher.png', optimize=True)
    masked(with_book(s, 0.66, bg_src), 0.5).save(out / 'ic_launcher_round.png', optimize=True)
print('icons written to android/res/mipmap-*')
