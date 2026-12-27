"""Icon und Logos von Link-Suite Academy aus den Suite-Bausteinen (_tools/make_svgs.py, nur gelesen).
Aufruf: <python mit fonttools> -B design/make_icon.py
Schreibt alle 16 Varianten nach design/brand/ und CD/Link-Suite-Academy/Logos/SVG/, die in der App gebrauchten nach public/brand/.
Danach: npx electron scripts/svg2png.cjs design/brand/icon.svg build/icon.png 1024
        npx electron ../_tools/render.cjs ../CD/Link-Suite-Academy/Logos   (PNG, Icons, Favicons, Social, PDF)

Zeichen: Doktorhut, dessen Brett aus fünf Streifen in den Suite-Farben besteht.
"""
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
SUITE = HERE.parent.parent
sys.path.insert(0, str(SUITE / "_tools"))
import make_svgs as M  # noqa: E402

f = M.f
HEAD, TASSEL = "#4A5266", "#8A93A6"


def rounded(pts, r, fill):
    """Vieleck mit weichen Ecken."""
    def to(a, b):
        d = math.hypot(b[0] - a[0], b[1] - a[1])
        t = min(r, d / 2) / d
        return a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
    d = ""
    for i, p in enumerate(pts):
        s, e = to(p, pts[i - 1]), to(p, pts[(i + 1) % len(pts)])
        d += f'{"L" if i else "M"}{f(s[0])} {f(s[1])}Q{f(p[0])} {f(p[1])} {f(e[0])} {f(e[1])}'
    return f'<path d="{d}Z" fill="{fill}"/>'


def sign_cap(x, y, w, h, mono=None):
    bh = h * 0.66                                    # Höhe des Bretts
    left, top, right, bottom = (x, y + bh / 2), (x + w / 2, y), (x + w, y + bh / 2), (x + w / 2, y + bh)
    mix = lambda a, b, t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
    dark = f'fill="{mono}" fill-opacity="0.35"' if mono else f'fill="{HEAD}"'
    hw, cx, low = w * 0.27, x + w / 2, y + h * 0.9
    # Kopf: beginnt 0,03 w unter der Brettkante, damit er einfarbig nicht mit dem Brett verschwimmt
    edge = lambda dx: y + bh - (bh / 2) * (dx / (w / 2)) + w * 0.03
    out = [f'<path d="M{f(cx - hw)} {f(edge(hw))}L{f(cx)} {f(edge(0))}L{f(cx + hw)} {f(edge(hw))}V{f(low)}Q{f(cx)} {f(low + h * 0.2)} {f(cx - hw)} {f(low)}Z" {dark}/>']
    for i, c in enumerate(M.C):
        a, b = i / 5 + (0.026 if i else 0), (i + 1) / 5 - (0.026 if i < 4 else 0)
        out.append(rounded([mix(left, bottom, a), mix(left, bottom, b), mix(top, right, b), mix(top, right, a)], w * 0.012, mono or c))
    tx, ty, c = x + w * 0.93, y + bh * 0.62, mono or TASSEL
    out.append(f'<rect x="{f(tx - w * 0.012)}" y="{f(ty)}" width="{f(w * 0.024)}" height="{f(h * 0.3)}" fill="{c}"/>'
               f'<rect x="{f(tx - w * 0.034)}" y="{f(ty + h * 0.26)}" width="{f(w * 0.068)}" height="{f(h * 0.25)}" rx="{f(w * 0.02)}" fill="{c}"/>')
    return "".join(out)


P = dict(name="Link-Suite Academy", letters="LA", sign=sign_cap, mark=(0, 90), icon=(320, 500, (242, 566, 540, 293)))

if __name__ == "__main__":
    W, I, G = M.WHITE, M.INK, M.GREY
    files = {
        "icon.svg": M.icon(P), "icon-square.svg": M.icon(P, True),
        "symbol.svg": M.sign_only(P), "symbol-white.svg": M.sign_only(P, W), "symbol-black.svg": M.sign_only(P, I),
        "logo-horizontal-on-dark.svg": M.horizontal(P, W), "logo-horizontal-on-light.svg": M.horizontal(P, I), "logo-horizontal-grey.svg": M.horizontal(P, G),
        "logo-horizontal-white.svg": M.horizontal(P, W, W), "logo-horizontal-black.svg": M.horizontal(P, I, I),
        "logo-stacked-on-dark.svg": M.stacked(P, W), "logo-stacked-on-light.svg": M.stacked(P, I),
        "logo-stacked-white.svg": M.stacked(P, W, W), "logo-stacked-black.svg": M.stacked(P, I, I),
        "wordmark-on-dark.svg": M.wordmark(P, W), "wordmark-on-light.svg": M.wordmark(P, I),
    }
    app = HERE.parent / "public" / "brand"
    for d in (HERE / "brand", SUITE / "CD" / "Link-Suite-Academy" / "Logos" / "SVG"):
        d.mkdir(parents=True, exist_ok=True)
        for n, s in files.items():
            (d / n).write_text(s)
    for n in ("icon.svg", "logo-horizontal-on-dark.svg", "logo-horizontal-on-light.svg"):
        (app / n).write_text(files[n])
    print(len(files), "SVGs,", files["logo-horizontal-on-dark.svg"][:130])
