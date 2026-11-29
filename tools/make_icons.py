"""Draws the launcher icons and the plain start screen from the logo in src/js/covers.js."""
import pathlib, re
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parent.parent
src = (root / 'src/js/covers.js').read_text()
logo = src[src.index('<svg class="logo'):src.index('</svg>`};') + 6]
logo = logo.replace('${cls}', '').replace('${w}', '100%').replace('${g}', 'g')
BG = 'radial-gradient(circle at 50% 30%,#1c5143,#0d3027 55%,#051a15)'
SIZES = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page()
    def draw(path, w, h, logo_px, bg, radius='0'):
        pg.set_viewport_size({'width': w, 'height': h})
        pg.set_content(f'<body style="margin:0;width:{w}px;height:{h}px;display:grid;place-items:center;background:transparent">'
                       f'<div style="grid-area:1/1;width:{w}px;height:{h}px;background:{bg};border-radius:{radius}"></div>'
                       f'<div style="grid-area:1/1;width:{logo_px}px">{logo if logo_px else ""}</div></body>')
        path.parent.mkdir(parents=True, exist_ok=True)
        pg.screenshot(path=str(path), omit_background=True)
    for d, k in SIZES.items():
        out = root / f'android/res/mipmap-{d}'
        a, s = round(108 * k), round(48 * k)
        draw(out / 'ic_launcher_background.png', a, a, 0, BG)
        draw(out / 'ic_launcher_foreground.png', a, a, round(a * .54), 'transparent')
        draw(out / 'ic_launcher.png', s, s, round(s * .74), BG, '22%')
        draw(out / 'ic_launcher_round.png', s, s, round(s * .70), BG, '50%')
    b.close()
