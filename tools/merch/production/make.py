#!/usr/bin/env python3
"""8806 merch production files, for the team's own machines.

    python3 tools/merch/production/make.py                 # everything, into merch/
    python3 tools/merch/production/make.py --names "BOLT,RIVET"   # also HTV name plates for jersey backs
    node tools/merch/production/export.cjs                 # then: PDFs of the transfer sheets + previews

The designs are the 8806 Supply prints (tools/merch/items.js) at real size, in millimetres, with every
letter converted to outlines (no fonts needed downstream) and the crest traced to vectors:

    merch/vinyl/           vinyl cutter: heat-transfer vinyl (HTV, mirrored) for tees, hoodie and cap,
                           and adhesive decals; one file per vinyl colour, with weeding box and
                           registration tabs
    merch/heat-transfer/   full-colour A4 sheets for inkjet transfer paper (light fabric: mirrored;
                           dark fabric: not mirrored, cut round the print)
    merch/laser/           laser cutter: trading pin, crest keychain, hex-nut keychain, cap patch,
                           member card blanks, bottle engraving (DXF + SVG)
    merch/cnc/             CNC router: the pit sign (DXF + SVG)

Needs: pip install shapely fonttools ezdxf potracer pillow numpy. The fonts (Geist, Geist Mono, Press
Start 2P, VT323: SIL Open Font License) are fetched from Google Fonts into tools/merch/production/.fonts
the first time, with curl.
"""
import argparse, base64, io, json, math, re, subprocess, sys
from pathlib import Path

import numpy as np
import ezdxf
import potrace
from PIL import Image
from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont
from shapely import affinity
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box
from shapely.ops import unary_union

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
OUT = ROOT / 'merch'
FONT_DIR = HERE / '.fonts'
EMPTY = MultiPolygon()

# ------------------------------------------------------------------ colours (as on the shop mockups)

NAVY, BLUE, BLUE_T = '#1b2a5c', '#2a6df4', '#7aaaff'
WHITE = '#f2f3f5'
TEE_BLACK, TEE_WHITE, TEE_NAVY = '#141518', '#efeeea', '#20347a'
CANVAS = '#e7dfcb'
INK = '#1a1d24'


def blend(fg, alpha, bg):
    """An rgba colour flattened onto a fabric colour: printers and vinyl need opaque colours."""
    f = [int(fg[i:i + 2], 16) for i in (1, 3, 5)]
    b = [int(bg[i:i + 2], 16) for i in (1, 3, 5)]
    return '#' + ''.join(f'{round(f[i] * alpha + b[i] * (1 - alpha)):02x}' for i in range(3))

# ------------------------------------------------------------------ fonts → outlines

GOOGLE = {
    'F8': ('Geist', 'wght@800'), 'F7': ('Geist', 'wght@700'), 'M6': ('Geist Mono', 'wght@600'), 'M7': ('Geist Mono', 'wght@700'),
    'PX': ('Press Start 2P', None), 'LCD': ('VT323', None), 'TC': ('Noto Sans TC', 'wght@800'),
}


def font_file(key):
    family, axis = GOOGLE[key]
    path = FONT_DIR / f'{key}.ttf'
    if not path.exists():
        FONT_DIR.mkdir(parents=True, exist_ok=True)
        q = family.replace(' ', '+') + (f':{axis}' if axis else '')
        css = subprocess.run(['curl', '-sSf', '-A', 'curl/8', f'https://fonts.googleapis.com/css2?family={q}'], capture_output=True, text=True, check=True).stdout
        urls = re.findall(r'src: url\((https://[^)]+\.ttf)\)', css)
        if not urls:
            sys.exit(f'No TTF for {family} in the Google Fonts answer')
        subprocess.run(['curl', '-sSf', '-o', str(path), urls[-1]], check=True)  # the last block is the Latin (or full) subset
    return path


class FlatPen(BasePen):
    """Collects a glyph's contours as polylines (curves flattened)."""

    def __init__(self, glyphset, steps=10):
        super().__init__(glyphset)
        self.contours, self.cur, self.steps = [], [], steps

    def _moveTo(self, p):
        self.cur = [p]

    def _lineTo(self, p):
        self.cur.append(p)

    def _curveToOne(self, p1, p2, p3):
        p0 = self.cur[-1]
        for i in range(1, self.steps + 1):
            t = i / self.steps
            a, b, c, d = (1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t * t, t ** 3
            self.cur.append((a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]))

    def _qCurveToOne(self, p1, p2):
        p0 = self.cur[-1]
        for i in range(1, self.steps + 1):
            t = i / self.steps
            a, b, c = (1 - t) ** 2, 2 * (1 - t) * t, t * t
            self.cur.append((a * p0[0] + b * p1[0] + c * p2[0], a * p0[1] + b * p1[1] + c * p2[1]))

    def _closePath(self):
        if len(self.cur) > 2:
            self.contours.append(self.cur)
        self.cur = []

    _endPath = _closePath


def signed_area(pts):
    return 0.5 * sum(pts[i][0] * pts[i - 1][1] - pts[i - 1][0] * pts[i][1] for i in range(len(pts)))


class Font:
    def __init__(self, key):
        self.tt = TTFont(font_file(key))
        self.gs = self.tt.getGlyphSet()
        self.cmap = self.tt.getBestCmap()
        self.upm = self.tt['head'].unitsPerEm
        self.cache = {}

    def glyph(self, ch):
        if ch not in self.cache:
            name = self.cmap.get(ord(ch)) or self.cmap.get(ord('?'))
            pen = FlatPen(self.gs)
            self.gs[name].draw(pen)
            outer, holes = [], []
            # outer contours all wind one way and counters the other; which way depends on the font, so
            # take it from the biggest contour (always an outer one)
            sign = math.copysign(1, max((signed_area(c) for c in pen.contours), key=abs, default=1))
            for c in pen.contours:
                poly = Polygon(c).buffer(0)
                if poly.is_empty:
                    continue
                (outer if signed_area(c) * sign > 0 else holes).append(poly)
            g = unary_union(outer).difference(unary_union(holes)) if outer else EMPTY
            self.cache[ch] = (g, self.gs[name].width)
        return self.cache[ch]

    def text(self, s, size, x=0, y=0, anchor='start', tracking=0):
        """Text as outlines: size = the font size, (x, y) = the baseline point (y down), tracking = SVG
        letter-spacing, in the same units."""
        k = size / self.upm
        parts, pen = [], 0.0
        for i, ch in enumerate(s):
            g, adv = self.glyph(ch)
            if not g.is_empty:
                parts.append(affinity.translate(affinity.scale(g, k, -k, origin=(0, 0)), pen, 0))
            pen += adv * k + (tracking if i < len(s) - 1 else 0)
        dx = {'start': 0, 'middle': -pen / 2, 'end': -pen}[anchor]
        return affinity.translate(unary_union(parts), x + dx, y) if parts else EMPTY


FONTS = {}


def F(key):
    if key not in FONTS:
        FONTS[key] = Font(key)
    return FONTS[key]

# ------------------------------------------------------------------ the crest, traced

_MARK = None


def mark_unit():
    """The white scorpion mark (assets/img/mark-white.webp) as vector shapes in a 1 × 1 box."""
    global _MARK
    if _MARK is None:
        im = np.array(Image.open(ROOT / 'assets/img/mark-white.webp').convert('RGBA')).astype(float)
        ink = im[..., :3].mean(axis=2) / 255 * im[..., 3] / 255
        big = np.array(Image.fromarray((ink * 255).astype('uint8')).resize((1024, 1024), Image.LANCZOS)) > 127
        path = potrace.Bitmap(~big).trace(turdsize=6, turnpolicy=potrace.POTRACE_TURNPOLICY_MINORITY, alphamax=1.0, opticurve=True, opttolerance=0.2)
        g = EMPTY
        for c in path.curves:
            pts = [(c.start_point.x, c.start_point.y)]
            for s in c.segments:
                if s.is_corner:
                    pts += [(s.c.x, s.c.y), (s.end_point.x, s.end_point.y)]
                else:
                    p0 = pts[-1]
                    for i in range(1, 11):
                        t = i / 10
                        a, b, cc, d = (1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t * t, t ** 3
                        pts.append((a * p0[0] + b * s.c1.x + cc * s.c2.x + d * s.end_point.x, a * p0[1] + b * s.c1.y + cc * s.c2.y + d * s.end_point.y))
            g = g.symmetric_difference(Polygon(pts).buffer(0))  # potrace contours never cross: even-odd
        _MARK = affinity.scale(g, 1 / 1024, 1 / 1024, origin=(0, 0)).simplify(0.0003)  # 0.03 mm at 100 mm
        ratio = _MARK.area / big.mean()
        assert 0.9 < ratio < 1.1, f'mark trace area off ({ratio:.2f})'
    return _MARK


def mark(x, y, s):
    """The mark in the s × s box at (x, y), as the mockups draw mark-white.webp."""
    return affinity.translate(affinity.scale(mark_unit(), s, s, origin=(0, 0)), x, y)

# ------------------------------------------------------------------ geometry helpers


def line(pts, w, cap='flat'):
    return LineString(pts).buffer(w / 2, cap_style={'flat': 2, 'round': 1, 'square': 3}[cap], join_style=2, mitre_limit=4)


def tri(*pts):
    return Polygon(pts)


def rrect(x, y, w, h, r):
    return box(x + r, y + r, x + w - r, y + h - r).buffer(r, quad_segs=16) if r else box(x, y, x + w, y + h)


def place(g, k=1.0, dx=0.0, dy=0.0, mirror_cx=None):
    g = affinity.translate(affinity.scale(g, k, k, origin=(0, 0)), dx, dy)
    return affinity.scale(g, -1, 1, origin=(mirror_cx, 0)) if mirror_cx is not None else g


def polys(g):
    if g.is_empty:
        return []
    if isinstance(g, Polygon):
        return [g]
    return [p for p in getattr(g, 'geoms', []) for p in polys(p)]


def thin_parts(g, width):
    """How many separate pieces would vanish if every line thinner than width (mm) were dropped."""
    eroded = g.buffer(-width / 2)
    return sum(1 for p in polys(g) if not p.buffer(-width / 2).area > 0) if not eroded.is_empty else len(polys(g))


def svg_d(g, h=None):
    """Path data; h flips y (DXF-style input) when given."""
    out = []
    for p in polys(g):
        for ring in [p.exterior, *p.interiors]:
            cs = list(ring.coords)[:-1]
            out.append('M' + 'L'.join(f'{x:.2f} {(h - y if h else y):.2f}' for x, y in cs) + 'Z')
    return ''.join(out)

# ------------------------------------------------------------------ writers

MANIFEST = []


def write_svg(rel, w, h, layers, title, desc, extra='', bg=None):
    """layers: [(id, colour, geometry, 'fill' | 'cut')]; cut = a hairline outline, no fill."""
    body = []
    for lid, col, g, mode in layers:
        if g is None or g.is_empty:
            continue
        if mode == 'cut':
            body.append(f'<g id="{lid}" fill="none" stroke="{col}" stroke-width="0.1"><path d="{svg_d(g)}"/></g>')
        else:
            body.append(f'<g id="{lid}" fill="{col}"><path fill-rule="evenodd" d="{svg_d(g)}"/></g>')
    s = (f'<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" '
         f'width="{w:.2f}mm" height="{h:.2f}mm" viewBox="0 0 {w:.2f} {h:.2f}">\n<title>{title}</title>\n<desc>{desc}</desc>\n'
         + (f'<rect id="background-preview-only" width="{w:.2f}" height="{h:.2f}" fill="{bg}"/>\n' if bg else '')
         + extra + '\n'.join(body) + '\n</svg>\n')
    path = OUT / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(s)
    MANIFEST.append({'file': rel, 'w': round(w, 2), 'h': round(h, 2), 'title': title})
    return path


def write_dxf(rel, w, h, layers, circles=(), texts=()):
    """layers: [(name, aci colour, geometry)] in mm, y down; circles: [(layer, cx, cy, r)]; texts: notes."""
    doc = ezdxf.new('R2010', setup=False)
    doc.units = ezdxf.units.MM
    doc.header['$INSUNITS'] = 4
    doc.header['$MEASUREMENT'] = 1
    msp = doc.modelspace()
    names = {}
    for name, aci, _ in layers:
        names.setdefault(name, aci)
    for layer, *_ in circles:
        names.setdefault(layer, 1)
    for name, aci in names.items():
        doc.layers.add(name, color=aci)
    if texts:
        doc.layers.add('NOTES', color=8)
    for name, _, g in layers:
        for p in polys(g):
            for ring in [p.exterior, *p.interiors]:
                msp.add_lwpolyline([(round(x, 3), round(h - y, 3)) for x, y in list(ring.coords)[:-1]], close=True, dxfattribs={'layer': name})
    for layer, cx, cy, r in circles:
        msp.add_circle((cx, h - cy), r, dxfattribs={'layer': layer})
    for i, t in enumerate(texts):
        msp.add_text(t, height=2.5, dxfattribs={'layer': 'NOTES'}).set_placement((0, -8 - i * 4.5))
    path = OUT / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    doc.saveas(path)
    MANIFEST.append({'file': rel, 'w': round(w, 2), 'h': round(h, 2), 'title': Path(rel).stem})
    return path

# ------------------------------------------------------------------ vinyl (HTV + decals)

LAYER_COL = {'white': WHITE, 'navy': NAVY, 'blue': BLUE, 'sky': BLUE_T, 'black': '#16181d', 'grey': '#9a9ca2'}


def vinyl(rel_base, colours, title, size_note, mirror=True, margin=4, fabric=TEE_BLACK):
    """colours: {vinyl colour: geometry in mm}. Writes one cut file per colour (mirrored for HTV), each
    with a weeding box and, for 2+ colours, registration tabs in the same place on every layer, plus an
    unmirrored colour proof of the whole print."""
    allg = unary_union(list(colours.values()))
    x0, y0, x1, y1 = allg.bounds
    W, H = x1 - x0 + 2 * margin, y1 - y0 + 2 * margin + (12 if len(colours) > 1 else 0)
    oy = margin + (12 if len(colours) > 1 else 0)
    norm = {k: affinity.translate(g, margin - x0, oy - y0) for k, g in colours.items()}
    weed = box(0.5, oy - margin + 0.5, W - 0.5, H - 0.5).exterior.buffer(0.05)
    reg = unary_union([box(2, 2, 8, 8), box(W - 8, 2, W - 2, 8)]) if len(colours) > 1 else None
    files = []
    for name, g in norm.items():
        cut = unary_union([g] + ([reg] if reg is not None else []))
        if mirror:
            cut = affinity.scale(cut, -1, 1, origin=(W / 2, 0))
        # pieces narrower than 0.5 mm don't survive cutting and weeding: leave them out, and say so
        keep = [p for p in polys(g) if p.buffer(-0.25).area > 0]
        if len(keep) < len(polys(g)):
            print(f'  note: {rel_base} {name}: left out {len(polys(g)) - len(keep)} speck(s) under 0.5 mm wide')
            g = norm[name] = unary_union(keep)
            cut = unary_union([g] + ([reg] if reg is not None else []))
            if mirror:
                cut = affinity.scale(cut, -1, 1, origin=(W / 2, 0))
        rel = f'{rel_base}-{name}{"-htv-mirrored" if mirror else "-decal"}.svg'
        kind = 'heat-transfer vinyl (HTV): MIRRORED, cut with the carrier sheet down, shiny side down' if mirror else 'adhesive vinyl decal: not mirrored'
        write_svg(rel, W, H, [('cut', '#000000', cut, 'fill'), ('weeding-box', '#ff0000', box(0.5, oy - margin + 0.5, W - 0.5, H - 0.5), 'cut')],
                  f'{title}: {name} vinyl', f'{kind}. {size_note} Print area {x1 - x0:.1f} x {y1 - y0:.1f} mm. '
                  + ('Registration tabs (top corners) sit in the same place on every colour: press the base colour first, then line up the tabs. ' if reg is not None else '')
                  + 'Weeding box in red (cut it too).')
        files.append(rel)
    proof = [(f'{k}', LAYER_COL.get(k, k), g, 'fill') for k, g in norm.items()]
    write_svg(f'{rel_base}-proof.svg', W, H, proof, f'{title}: colour proof', f'How the print looks on the garment (not mirrored, not for cutting). {size_note}', bg=fabric)
    return files


def make_vinyl(names):
    m6, m7, f8 = F('M6'), F('M7'), F('F8')

    # Scorpion tee, front: left chest. Mockup units → mm: 0.62 (mark 70 mm).
    k = 0.625
    front = unary_union([mark(604, 252, 112), f8.text('8806', 32, 660, 394, 'middle', -1)])
    vinyl('vinyl/scorpion-tee-front-chest', {'white': place(front, k)}, 'Scorpion tee, front (left chest)',
          'Black tee: white vinyl (white tee: navy vinyl). Top 70 mm below the collar seam, centred on the left chest.')

    # Scorpion tee, back. 0.6 mm per unit → about 255 × 335 mm: a standard full back (S to XL), and it
    # fits a 305 mm (12 in) vinyl roll with room for the weeding box.
    k = 0.6
    main = unary_union([
        m6.text('FRC TEAM · NEW TAIPEI CITY', 17, 500, 214, 'middle', 6),
        mark(355, 232, 290),
        f8.text('8806', 150, 500, 676, 'middle', -7),
        m6.text('ALWAYS READY TO STRIKE', 16, 500, 760, 'middle', 6),
        line([(436, 305), (368, 262), (282, 262)], 1.5),
        m6.text('01 · GEAR, NOT CLAWS', 12, 282, 253, 'start', 2),
    ])
    gap = box(426, 696, 574, 720)
    accent = unary_union([
        line([(352, 708), (648, 708)], 2).difference(gap), line([(352, 698), (352, 718)], 2), line([(648, 698), (648, 718)], 2),
        tri((352, 708), (364, 703.5), (364, 712.5)), tri((648, 708), (636, 703.5), (636, 712.5)),
        m7.text('45 STUDENTS', 14, 500, 714, 'middle', 2), Point(436, 305).buffer(5),
    ])
    main = main.difference(Point(436, 305).buffer(5))
    vinyl('vinyl/scorpion-tee-back-1colour', {'white': place(unary_union([main, accent]), k)}, 'Scorpion tee, back (one colour)',
          'Black tee: white vinyl (white tee: navy). Top 80 mm below the collar seam, centred.')
    vinyl('vinyl/scorpion-tee-back-2colour', {'white': place(main, k), 'sky': place(accent, k)}, 'Scorpion tee, back (two colours)',
          'Black tee: white + light blue vinyl (white tee: navy + cobalt). Top 80 mm below the collar seam. Press white first.')

    # Hoodie, back: mark with two lines of type. 0.8 mm per unit → about 245 × 290 mm.
    k = 0.8
    hb = unary_union([m6.text('FRC TEAM 8806', 20, 500, 500, 'middle', 8), mark(360, 520, 280), m6.text('DREAM BIG, AND NEVER GIVE UP.', 14, 500, 846, 'middle', 2.5)])
    vinyl('vinyl/hoodie-back', {'white': place(hb, k)}, 'Hoodie, back', 'Black hoodie: white vinyl. Top 60 mm under the hood seam, centred.')

    # Hoodie, front: 8806 in white, the line under it in light blue; the sleeve line on its own.
    k = 0.8
    hf_main = f8.text('8806', 104, 500, 604, 'middle', -5)
    hf_acc = m6.text('OLPDL · PIT CREW', 16, 500, 640, 'middle', 6)
    vinyl('vinyl/hoodie-front', {'white': place(hf_main, k), 'sky': place(hf_acc, k)}, 'Hoodie, front', 'Black hoodie: white + light blue vinyl. Centred on the chest, clear of the pocket.')
    sleeve = affinity.rotate(m6.text('DREAM BIG, AND NEVER GIVE UP.', 15, 0, 0, 'start', 5), 90, origin=(0, 0))
    vinyl('vinyl/hoodie-sleeve', {'white': place(sleeve, 0.8)}, 'Hoodie, left sleeve', 'Black hoodie: white vinyl, reading down the left sleeve, starting 50 mm below the shoulder seam.')

    # Cap, front panel: the mark in white, 8806 in cobalt, tilted as on the mockup.
    k = 0.2
    cap_mark = mark(400, 250, 270)
    cap_num = affinity.rotate(f8.text('8806', 40, 694, 470, 'start', -1), -12, origin=(694, 470))
    vinyl('vinyl/cap-front', {'white': place(cap_mark, k), 'blue': place(cap_num, k)}, 'Cap, front panel',
          'Black cap: white + cobalt vinyl. Needs a cap press (or a curved platen) at the vinyl’s temperature, 10–12 s.')

    # Decals: the 8806 pill (2 layers: cobalt base, white numbers on top) and the crest.
    pill = rrect(0, 0, 120, 50, 25)
    num = f8.text('8806', 34, 60, 37, 'middle', -1.6)
    vinyl('vinyl/decal-8806-pill', {'blue': pill, 'white': num}, 'Decal: 8806 pill', 'Adhesive vinyl, 120 x 50 mm: cobalt base layer, white numbers laid on top (use transfer tape).', mirror=False, fabric='#d8dadf')
    crest = mark(0, 0, 100)
    cx0, cy0, cx1, cy1 = crest.bounds
    crest = affinity.scale(crest, 100 / max(cx1 - cx0, cy1 - cy0), 100 / max(cx1 - cx0, cy1 - cy0), origin=(0, 0))
    vinyl('vinyl/decal-crest-100mm', {'white': crest}, 'Decal: crest', 'Adhesive vinyl, 100 mm tall: laptops, toolboxes, the robot cart. Any colour.', mirror=False)

    # Name plates for jersey backs: python3 make.py --names "BOLT,RIVET"
    for n in names:
        n = n.strip()
        if not n:
            continue
        cjk = any(ord(c) > 0x2e80 for c in n)
        f = F('TC') if cjk else f8
        text = f.text(n if cjk else n.upper(), 60, 0, 0, 'middle', 0 if cjk else 2)
        x0, _, x1, _ = text.bounds
        if x1 - x0 > 280:
            text = affinity.scale(text, 280 / (x1 - x0), 280 / (x1 - x0), origin=(0, 0))
        small = m6.text('FRC 8806 · OLPDL', 12, 0, 22, 'middle', 4)
        safe = re.sub(r'[^A-Za-z0-9_-]+', '_', n) if not cjk else 'name-' + '-'.join(f'{ord(c):x}' for c in n)
        vinyl(f'vinyl/names/{safe}-back', {'white': unary_union([text, small])}, f'Name plate: {n}', 'Jersey back, above the number: white vinyl, about 280 mm wide at most.')

# ------------------------------------------------------------------ heat-transfer sheets (A4)

A4 = (210, 297)


def png_data(img):
    b = io.BytesIO()
    img.save(b, 'PNG', optimize=True)
    return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()


def robot_lines(colour):
    """The robot's hidden-line drawing (tools/merch/robot-lines.webp) tinted one colour."""
    im = Image.open(ROOT / 'tools/merch/robot-lines.webp').convert('RGBA')
    a = np.array(im)
    rgb = [int(colour[i:i + 2], 16) for i in (1, 3, 5)]
    alpha = (a[..., 3].astype(float) * a[..., :3].mean(axis=2) / 255).astype('uint8')
    pim = Image.fromarray((alpha >> 4).astype('uint8'), 'P')  # 16 levels of one ink colour: a small file
    pim.putpalette(rgb * 16)
    pim.info['transparency'] = bytes(i * 17 for i in range(16))
    return png_data(pim), im.size


def transfer(rel, title, layers, w, h, dark, fabric, images=(), note=''):
    """A full-colour A4 sheet: art is placed in a w × h mm box centred on the sheet. Light-fabric paper
    prints mirrored and transfers its ink only; dark-fabric paper is opaque white, so the print sits on a
    fabric-coloured panel and is cut out round its edge."""
    W, H = A4
    ox, oy = (W - w) / 2, (H - h) / 2 - 6
    # the content group, in mm: background panel (dark paper), then images, then colour layers
    parts = []
    if dark:
        parts.append(f'<rect x="0" y="0" width="{w:.2f}" height="{h:.2f}" rx="3" fill="{fabric}"/>')
    for href, x, y, iw, ih in images:
        parts.append(f'<image x="{x:.2f}" y="{y:.2f}" width="{iw:.2f}" height="{ih:.2f}" preserveAspectRatio="xMidYMid meet" xlink:href="{href}"/>')
    for col, g in layers:
        if not g.is_empty:
            parts.append(f'<path fill="{col}" fill-rule="evenodd" d="{svg_d(g)}"/>')
    tr = f'translate({ox + w:.2f} {oy:.2f}) scale(-1 1)' if not dark else f'translate({ox:.2f} {oy:.2f})'
    marks = []
    for cx, cy in ((ox, oy), (ox + w, oy), (ox, oy + h), (ox + w, oy + h)):  # crop marks, 3 mm off the corners
        sx, sy = (-1 if cx == ox else 1), (-1 if cy == oy else 1)
        marks.append(f'M{cx + sx * 3:.2f} {cy:.2f}h{sx * 6:.2f}M{cx:.2f} {cy + sy * 3:.2f}v{sy * 6:.2f}')
    paper = 'DARK-FABRIC paper: not mirrored. Cut round the panel, peel, press face up.' if dark else 'LIGHT-FABRIC paper: MIRRORED. Trim close, press face down, peel.'
    info = F('M6').text(f'{title.upper()} · {paper.upper()}', 2.6, W / 2, H - 9, 'middle', 0.3)
    extra = (f'<g id="art" transform="{tr}">{"".join(parts)}</g>\n'
             f'<path id="crop-marks" d="{"".join(marks)}" stroke="#000" stroke-width="0.2" fill="none"/>\n'
             f'<path id="info-trim-off" fill="#555" d="{svg_d(info)}"/>\n')
    variant = 'dark' if dark else 'light-mirrored'
    write_svg(f'{rel}-A4-{variant}.svg', W, H, [], f'{title} ({variant} transfer paper)',
              f'A4 sheet for inkjet heat-transfer paper. {paper} Print at 100% (no fit-to-page), best quality. Art {w:.0f} x {h:.0f} mm. {note}', extra=extra)


def make_transfers():
    m6, m7, f8 = F('M6'), F('M7'), F('F8')

    # Blueprint tee front: the drawing frame (mockup x 286..714, y 222..772) at 0.45 mm per unit.
    k, X0, Y0 = 0.45, 286, 216
    def frame_art(w, d):
        X, Y, Wd, Hd = 300, 236, 400, 500
        L = {w: [], d: []}
        L[w].append(box(X, Y, X + Wd, Y + Hd).exterior.buffer(1.5, join_style=2))
        L[d].append(box(X + 14, Y + 14, X + Wd - 14, Y + Hd - 14).exterior.buffer(0.6, join_style=2))
        for i in (1, 2, 3):
            x = X + Wd / 4 * i
            L[w] += [line([(x, Y), (x, Y + 10)], 1), line([(x, Y + Hd), (x, Y + Hd - 10)], 1)]
        for i in (1, 2, 3, 4):
            y = Y + Hd / 5 * i
            L[w] += [line([(X, y), (X + 10, y)], 1), line([(X + Wd, y), (X + Wd - 10, y)], 1)]
        for i, l in enumerate('ABCD'):
            L[d].append(m6.text(l, 12, X + Wd / 4 * (i + .5), Y - 8, 'middle'))
        for i in range(5):
            L[d].append(m6.text(str(i + 1), 12, X - 14, Y + Hd / 5 * (i + .5) + 4, 'middle'))
        # title block at the bottom right
        tx, ty = X + Wd - 14 - 200, Y + Hd - 14 - 78
        L[w].append(box(tx, ty, tx + 200, ty + 78).exterior.buffer(0.75, join_style=2))
        L[d] += [line([(tx, ty + 30), (tx + 200, ty + 30)], 1), line([(tx, ty + 54), (tx + 200, ty + 54)], 1), line([(tx + 100, ty + 30), (tx + 100, ty + 78)], 1)]
        L[w].append(f8.text('FRC 8806 · OLPDL', 16, tx + 9, ty + 21))
        for s, x, y in (('DWG 8806-001', 9, 46), ('SCALE 1:8', 109, 46), ('BY STUDENTS', 9, 70), ('SHEET 1/1', 109, 70)):
            L[d].append(m6.text(s, 9.5, tx + x, ty + y, 'start', 1))
        L[d].append(m6.text('FIG. 1 — OUR ROBOT, IN LINES', 13, 300, 766, 'start', 3.5))
        return {c: place(unary_union(g), k, -X0 * k, -Y0 * k) for c, g in L.items()}, (300 + 40, 236 + 26, 400 - 110, 500 - 120)
    w_ = (714 - X0) * k + 4
    h_ = (776 - Y0) * k
    for dark in (True, False):
        wcol, dcol = (WHITE, blend('#ffffff', .6, TEE_NAVY)) if dark else (NAVY, blend(NAVY, .7, '#ffffff'))
        lay, (ix, iy, iw, ih) = frame_art(wcol, dcol)
        href, _ = robot_lines(wcol)
        transfer('heat-transfer/blueprint-tee-front', 'Blueprint tee, front', list(lay.items()), w_, h_, dark, TEE_NAVY,
                 images=[(href, (ix - X0) * k, (iy - Y0) * k, iw * k, ih * k)], note='Navy tee: use the dark-paper sheet. White tee: the light (mirrored) sheet.')

    # Scorpion tee, back, full colour: as the vinyl, at 0.46 mm per unit (fits A4).
    k, X0, Y0 = 0.46, 276, 194
    for dark in (True, False):
        fabric = TEE_BLACK if dark else TEE_WHITE
        c, a = (WHITE, BLUE_T) if dark else (NAVY, BLUE)
        d = blend('#ffffff', .55, TEE_BLACK) if dark else blend(NAVY, .62, TEE_WHITE)
        gap = box(426, 696, 574, 720)
        L = {
            c: [mark(355, 232, 290), f8.text('8806', 150, 500, 676, 'middle', -7), m6.text('ALWAYS READY TO STRIKE', 16, 500, 760, 'middle', 6)],
            d: [m6.text('FRC TEAM · NEW TAIPEI CITY', 17, 500, 214, 'middle', 6), line([(436, 305), (368, 262), (282, 262)], 1.5), m6.text('01 · GEAR, NOT CLAWS', 12, 282, 253, 'start', 2)],
            a: [line([(352, 708), (648, 708)], 2).difference(gap), line([(352, 698), (352, 718)], 2), line([(648, 698), (648, 718)], 2),
                tri((352, 708), (364, 703.5), (364, 712.5)), tri((648, 708), (636, 703.5), (636, 712.5)), m7.text('45 STUDENTS', 14, 500, 714, 'middle', 2), Point(436, 305).buffer(5)],
        }
        lay = [(col, place(unary_union(g), k, -X0 * k, -Y0 * k)) for col, g in L.items()]
        lay = [(col, g if col == a else g.difference(place(Point(436, 305).buffer(5), k, -X0 * k, -Y0 * k))) for col, g in lay]
        transfer('heat-transfer/scorpion-tee-back', 'Scorpion tee, back', lay, (724 - X0) * k, (772 - Y0) * k, dark, fabric,
                 note='Black tee: dark-paper sheet. White tee: light (mirrored) sheet.')

    # Tote, front (natural canvas: light paper only), at 0.38 mm per unit.
    k, X0, Y0 = 0.38, 530, 662
    href, _ = robot_lines(INK)
    tote = unary_union([
        m7.text('OLPDL WORKSHOP', 30, 800, 700, 'middle', 12),
        line([(560, 740), (560, 1230)], 2), line([(548, 740), (572, 740)], 2), line([(548, 1230), (572, 1230)], 2),
        tri((560, 740), (555, 754), (565, 754)), tri((560, 1230), (555, 1216), (565, 1216)),
        affinity.translate(affinity.rotate(m6.text('FIG. 1', 16, 0, 0, 'middle', 4), -90, origin=(0, 0)), 540, 985),
        f8.text('8806', 74, 800, 1310, 'middle', -3),
        m6.text('FRC · NEW TAIPEI CITY · EST. 2022', 18, 800, 1352, 'middle', 6),
    ])
    lw = 420
    transfer('heat-transfer/tote-front', 'Tote, front', [(INK, place(tote, k, -X0 * k, -Y0 * k))], (1070 - X0) * k, (1362 - Y0) * k, False, CANVAS,
             images=[(href, (590 - X0) * k, (740 - Y0) * k, lw * k, lw * 1742 / 1488 * k)], note='Natural canvas tote.')

    # Y2K tee: the easter egg's boot window with the cat (pixel art from assets/js/cat.js), 160 mm wide.
    src = (ROOT / 'assets/js/cat.js').read_text()
    pal = dict(re.findall(r"'?([A-Za-z])'?:\s*'(#[0-9a-fA-F]{6})'", src.split('export const PALETTE')[1].split('};')[0]))
    idle = re.findall(r"'([.A-Za-z]+)'", src.split('export const FRAMES')[1].split('idle:')[1].split(']')[0])
    for dark in (True, False):
        W, px = 160.0, 3.0
        L = {}
        def add(col, g):
            L.setdefault(col, []).append(g)
        bar_h, pad = 11.0, 2.0
        sprite_w, sprite_h = len(idle[0]) * px, len(idle) * px
        H = bar_h + pad + 8 + sprite_h + 34
        add('#2f3354', rrect(0, 0, W, H, 0).difference(box(pad, bar_h + pad, W - pad, H - pad)))  # frame
        add('#171a33', box(pad, bar_h + pad, W - pad, H - pad))                                    # window body
        add('#160f26', F('PX').text('8806_OS.EXE', 4.2, 5, 7.6))
        for i, ch in enumerate('_□×'):
            bx = W - pad - 3 - (3 - i) * 8.4
            add('#2f3354', box(bx, 2.6, bx + 7, 9.2))
            add('#eeedfb', F('PX').text('_' if i == 0 else ('o' if i == 1 else 'x'), 3.6, bx + 1.7, 7.9))
        sx, sy = (W - sprite_w) / 2, bar_h + pad + 6
        for r, row in enumerate(idle):
            for c, ch in enumerate(row):
                if ch != '.':
                    add(pal[ch], box(sx + c * px, sy + r * px, sx + (c + 1) * px + 0.02, sy + (r + 1) * px + 0.02))
        add('#a8f0cc', F('LCD').text('HELLO FROM 8806', 13, W / 2, sy + sprite_h + 14, 'middle'))
        add('#ff9ccb', F('PX').text('FRC TEAM 8806 · OLPDL', 3.6, W / 2, sy + sprite_h + 24, 'middle', 0.4))
        lay = [(col, unary_union(gs)) for col, gs in L.items()]
        grad = '<defs><linearGradient id="bar" x1="0" x2="1"><stop offset="0" stop-color="#f7aad1"/><stop offset=".42" stop-color="#c7b9ff"/><stop offset="1" stop-color="#8fb2ff"/></linearGradient></defs>'
        # the title bar's gradient goes in as an image-free rect before the layers
        bar = (f'data:image/svg+xml;base64,' + base64.b64encode(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W - 2 * pad}" height="{bar_h - pad}" viewBox="0 0 {W - 2 * pad} {bar_h - pad}">{grad}<rect width="100%" height="100%" fill="url(#bar)"/></svg>'.encode()).decode())
        transfer('heat-transfer/y2k-cat-tee', 'Y2K cat tee', lay, W, H, dark, TEE_BLACK if dark else TEE_WHITE,
                 images=[(bar, pad, pad, W - 2 * pad, bar_h - pad)], note='The easter egg’s black cat in the boot window. Any tee colour.')

# ------------------------------------------------------------------ laser


def laser_svg(rel, w, h, layers, circles=(), title='', desc=''):
    cols = {'CUT': '#ff0000', 'ENGRAVE': '#000000', 'SCORE': '#0000ff', 'POCKET': '#ff8800', 'HOLE': '#ff00ff'}
    L = [(n.lower(), next((c for k, c in cols.items() if n.startswith(k)), '#00aa00'), g, 'cut' if n.startswith(('CUT', 'SCORE', 'HOLE', 'NFC', 'PROFILE', 'DRILL')) else 'fill') for n, _, g in layers]
    for layer, cx, cy, r in circles:
        L.append((layer.lower() + '-circle', '#ff00ff' if 'HOLE' in layer or 'DRILL' in layer else '#ff0000', Point(cx, cy).buffer(r, quad_segs=32).exterior.buffer(0.05), 'fill'))
    write_svg(rel, w, h, L, title, desc)


def make_laser():
    f8, m7, m6 = F('F8'), F('M7'), F('M6')
    notes_common = 'Units mm. CUT layers: cut through. ENGRAVE: fill-engrave. Never laser PVC or vinyl (chlorine gas).'

    # Trading pin, 38 mm acrylic (3 mm), with a butterfly clutch glued on the back.
    R = 19
    eng = unary_union([mark(R - 12, 3.4, 24), f8.text('8806', 6.6, R, 33.2, 'middle', -0.2)])
    assert eng.within(Point(R, R).buffer(R - 0.8)), 'pin art too close to the edge'
    cut = Point(R, R).buffer(R, quad_segs=32)
    write_dxf('laser/trading-pin-38mm.dxf', 2 * R, 2 * R, [('ENGRAVE', 5, eng)], circles=[('CUT', R, R, R)],
              texts=['FRC 8806 trading pin, 38 mm', 'Stock: 3 mm cast acrylic (or 3 mm birch ply). ' + notes_common, 'Glue a butterfly clutch pin back on the back (CA glue or epoxy).',
                     'A batch: array it in the laser software, 7 x 4 at 41.5 x 43 mm pitch fills a 300 x 200 mm bed (28 pins).'])
    laser_svg('laser/trading-pin-38mm.svg', 2 * R, 2 * R, [('ENGRAVE', 5, eng)], [('CUT', R, R, R)], 'Trading pin, 38 mm', notes_common)
    # Crest keychain, about 51 × 60 mm: the mark's silhouette (closed, 2.2 mm border) with a keyring tab.
    S = 66
    m = mark(4, 4, S - 8)
    sil = m.buffer(4.0, quad_segs=8).buffer(-1.8, quad_segs=8)
    sil = unary_union([Polygon(p.exterior) for p in polys(sil)])
    if isinstance(sil, MultiPolygon):  # keep it one piece
        sil = unary_union([sil, sil.convex_hull.buffer(-6)]).buffer(1).buffer(-1)
        sil = Polygon(max(polys(sil), key=lambda p: p.area).exterior)
    top = min(sil.exterior.coords, key=lambda p: p[1] - p[0] * 0.25)  # a point up and to the right: the tail
    tab_c = (top[0], top[1] - 2.5)
    outline = unary_union([sil, Point(tab_c).buffer(5.2, quad_segs=16)])
    outline = Polygon(outline.exterior) if isinstance(outline, Polygon) else Polygon(max(polys(outline), key=lambda p: p.area).exterior)
    write_dxf('laser/crest-keychain-60mm.dxf', S, S + 4, [('ENGRAVE', 5, m), ('CUT', 1, Polygon(outline.exterior))], circles=[('CUT_HOLE', tab_c[0], tab_c[1], 2.2)],
              texts=['FRC 8806 crest keychain, about 51 x 60 mm', 'Stock: 3 mm acrylic or birch ply. ' + notes_common, 'Order: engrave, cut the hole, cut the outline.'])
    laser_svg('laser/crest-keychain-60mm.svg', S, S + 4, [('ENGRAVE', 5, m), ('CUT', 1, Polygon(outline.exterior).exterior.buffer(0.05))], [('HOLE', tab_c[0], tab_c[1], 2.2)], 'Crest keychain', notes_common)

    # Hex-nut keychain: a nut 40 mm across the flats (like the cat's collar tag), keyring through the middle.
    AF = 40
    Rc = AF / math.sqrt(3)
    cx = cy = Rc + 1
    hexa = Polygon([(cx + Rc * math.cos(math.radians(60 * i)), cy + Rc * math.sin(math.radians(60 * i))) for i in range(6)])
    chamfer = Point(cx, cy).buffer(AF / 2 - 1.4, quad_segs=32).exterior.buffer(0.35)
    eng = unary_union([chamfer, f8.text('8806', 7.2, cx, cy - 8.6, 'middle', 0.2), m7.text('OLPDL', 4.4, cx, cy + 13.4, 'middle', 0.8)])
    write_dxf('laser/hexnut-keychain-40mm.dxf', 2 * cx, 2 * cy, [('ENGRAVE', 5, eng), ('CUT', 1, hexa)], circles=[('CUT_HOLE', cx, cy, 5)],
              texts=['FRC 8806 hex-nut keychain: 40 mm across the flats, 10 mm hole', 'Stock: 4-6 mm acrylic or ply (thicker reads more like a nut). ' + notes_common])
    laser_svg('laser/hexnut-keychain-40mm.svg', 2 * cx, 2 * cy, [('ENGRAVE', 5, eng), ('CUT', 1, hexa.exterior.buffer(0.05))], [('HOLE', cx, cy, 5)], 'Hex-nut keychain', notes_common)

    # Cap patch, 76 × 48 mm (3 × 2 in) leatherette (laserable PU), sewn or glued on the cap front.
    pw, ph = 76, 48
    patch = rrect(0, 0, pw, ph, 6)
    num = f8.text('8806', 10, 0, 0, 'start', -0.3)
    nx0, ny0, nx1, ny1 = num.bounds
    kk = 28 / (nx1 - nx0)  # 28 mm wide, right of the crest
    num = affinity.translate(affinity.scale(num, kk, kk, origin=(0, 0)), 44 - nx0 * kk, 28)
    eng = unary_union([mark(5, 6, 36), num, m7.text('OLPDL', 4.6, 58, 36, 'middle', 1.2)])
    assert eng.within(rrect(2.6, 2.6, pw - 5.2, ph - 5.2, 4)), 'cap patch art crosses the border'
    border = rrect(2.2, 2.2, pw - 4.4, ph - 4.4, 4.2).exterior.buffer(0.3)
    write_dxf('laser/cap-patch-76x48.dxf', pw, ph, [('ENGRAVE', 5, unary_union([eng, border])), ('CUT', 1, patch)],
              texts=['FRC 8806 cap patch, 76 x 48 mm (3 x 2 in)', 'Stock: laserable leatherette (PU, two-colour) or veg-tan leather. NOT PVC "leather". ' + notes_common,
                     'Sew round the edge, or glue with patch adhesive and press 15 s.'])
    laser_svg('laser/cap-patch-76x48.svg', pw, ph, [('ENGRAVE', 5, unary_union([eng, border])), ('CUT', 1, patch.exterior.buffer(0.05))], (), 'Cap patch', notes_common)

    # Member card blanks (CR80) nested on two common bed sizes; each member's front comes from m/make.html.
    for bw, bh in ((300, 200), (600, 400)):
        cw, ch, r, gap, edge = 85.6, 54, 3.18, 4, 6
        nx, ny = int((bw - 2 * edge + gap) // (cw + gap)), int((bh - 2 * edge + gap) // (ch + gap))
        cards, holes, pockets = [], [], []
        for i in range(nx):
            for j in range(ny):
                x, y = edge + i * (cw + gap), edge + j * (ch + gap)
                cards.append(rrect(x, y, cw, ch, r))
                holes.append(('CUT_KEYRING_HOLE', x + cw - 5.5, y + 5.5, 2.5))
                pockets.append(('NFC_POCKET_BACK', x + cw - 22, y + ch - 21, 12.75))  # mirrored: seen from the back
        write_dxf(f'laser/member-card-blanks-{bw}x{bh}.dxf', bw, bh, [('CUT', 1, unary_union(cards))], circles=holes + pockets,
                  texts=[f'{nx * ny} member card blanks (CR80 85.6 x 54, R3.18) on a {bw} x {bh} mm bed.',
                         'Cut the blanks; flip the sheet and cut NFC_POCKET_BACK 0.6 mm deep (drawn as seen from the back).',
                         'Each member’s front (QR, name) is the laser DXF from m/make.html. ' + notes_common])

    # Bottle engraving: the 8806 and OLPDL lines, rotated as on the mockup, for a rotary attachment.
    big = affinity.rotate(f8.text('8806', 34, 0, 0, 'start', -1.4), -90, origin=(0, 0))
    small = affinity.rotate(m6.text('OLPDL · 750 ML', 6.4, 0, 0, 'start', 2), -90, origin=(0, 0))
    art = unary_union([affinity.translate(big, 40, 0), affinity.translate(small, 12, 0)])
    x0, y0, x1, y1 = art.bounds
    art = affinity.translate(art, 5 - x0, 5 - y0)
    write_dxf('laser/bottle-engrave.dxf', x1 - x0 + 10, y1 - y0 + 10, [('ENGRAVE', 5, art)],
              texts=['FRC 8806 bottle engraving, for a rotary attachment (the long side runs along the bottle).',
                     'Powder-coated or painted steel: a CO2 laser removes the coat. Bare steel: fiber laser, or a CO2 laser with marking spray.'])
    laser_svg('laser/bottle-engrave.svg', x1 - x0 + 10, y1 - y0 + 10, [('ENGRAVE', 5, art)], (), 'Bottle engraving', 'Rotary engraving.')

# ------------------------------------------------------------------ CNC


def make_cnc():
    f8, m6 = F('F8'), F('M6')
    W, H = 600, 300
    outline = rrect(0, 0, W, H, 20)
    m = mark(28, 35, 230)
    num = f8.text('8806', 112, 432, 206, 'middle', -4)
    top = m6.text('FRC TEAM', 16, 432, 82, 'middle', 6)
    sub = m6.text('OLPDL · NEW TAIPEI CITY', 12.5, 432, 246, 'middle', 3)
    for g, what in ((num, '8806'), (m, 'crest')):
        thin = thin_parts(g, 3.2)
        if thin:
            print(f'  note: pit sign {what}: {thin} piece(s) narrower than a 1/8 in (3.175 mm) end mill: V-carve those')
    layers = [('PROFILE_OUTSIDE', 1, outline), ('POCKET_4MM', 30, num), ('VCARVE_60DEG', 5, unary_union([m, top, sub]))]
    write_dxf('cnc/pit-sign-600x300.dxf', W, H, layers, circles=[('DRILL_6MM', 20, H / 2, 3), ('DRILL_6MM', W - 20, H / 2, 3)],
              texts=['FRC 8806 pit sign, 600 x 300 mm, 18 mm birch plywood.',
                     'POCKET_4MM: 3.175 mm (1/8 in) flat end mill, 4 mm deep (fill with paint, sand flush).',
                     'VCARVE_60DEG: 60 degree V-bit, max 5 mm deep (the crest and small type).',
                     'DRILL_6MM: two mounting holes. PROFILE_OUTSIDE: cut last, outside the line, with tabs.'])
    laser_svg('cnc/pit-sign-600x300.svg', W, H, [('PROFILE_OUTSIDE', 1, outline.exterior.buffer(0.3)), ('POCKET_4MM', 30, num), ('VCARVE', 5, unary_union([m, top, sub]))],
              [('DRILL', 20, H / 2, 3), ('DRILL', W - 20, H / 2, 3)], 'Pit sign', 'CNC router: see the DXF notes.')

# ------------------------------------------------------------------ main


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--names', default='', help='comma-separated names for HTV name plates (jersey backs)')
    args = ap.parse_args()
    print('vinyl…'); make_vinyl(args.names.split(',') if args.names else [])
    print('heat transfer…'); make_transfers()
    print('laser…'); make_laser()
    print('cnc…'); make_cnc()
    (OUT / 'manifest.json').write_text(json.dumps(MANIFEST, indent=1, ensure_ascii=False) + '\n')
    print(f'{len(MANIFEST)} files in {OUT.relative_to(ROOT)}/')


if __name__ == '__main__':
    main()
