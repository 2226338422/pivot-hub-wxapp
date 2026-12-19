"""Generate the small icon font used by app-icon. Requires fonttools."""
import base64
import math
from io import BytesIO
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

ICON_NAMES = [
    "home", "grid", "user", "chat", "code", "globe", "settings", "role",
    "calendar", "pin", "star", "wind", "bell", "subscription", "template",
    "inbox", "document", "edit", "house", "check", "wallet", "sun", "mail", "info",
]
ROOT = Path(__file__).resolve().parents[1]
SCALE = 20
STROKE = 2.4


def circle_points(cx, cy, radius, count=24):
    return [
        (cx + radius * math.cos(i * 2 * math.pi / count),
         cy + radius * math.sin(i * 2 * math.pi / count))
        for i in range(count)
    ]


class Icon:
    def __init__(self):
        self.pen = TTGlyphPen(None)

    def polygon(self, points, hole=False):
        points = [(round(x * SCALE), round((48 - y) * SCALE)) for x, y in points]
        area = sum(
            points[i][0] * points[(i + 1) % len(points)][1]
            - points[(i + 1) % len(points)][0] * points[i][1]
            for i in range(len(points))
        )
        if (area > 0) != hole:
            points.reverse()
        self.pen.moveTo(points[0])
        for point in points[1:]:
            self.pen.lineTo(point)
        self.pen.closePath()

    def dot(self, x, y, radius=1.2):
        self.polygon(circle_points(x, y, radius, 12))

    def line(self, points, width=STROKE):
        half = width / 2
        for start, end in zip(points, points[1:]):
            dx, dy = end[0] - start[0], end[1] - start[1]
            length = math.hypot(dx, dy)
            if not length:
                continue
            nx, ny = -dy * half / length, dx * half / length
            self.polygon([
                (start[0] + nx, start[1] + ny),
                (end[0] + nx, end[1] + ny),
                (end[0] - nx, end[1] - ny),
                (start[0] - nx, start[1] - ny),
            ])
        for x, y in points:
            self.dot(x, y, half)

    def ellipse(self, bounds, width=STROKE):
        x1, y1, x2, y2 = bounds
        cx, cy, rx, ry = (x1 + x2) / 2, (y1 + y2) / 2, (x2 - x1) / 2, (y2 - y1) / 2
        for inset, hole in [(-width / 2, False), (width / 2, True)]:
            points = [
                (cx + (rx - inset) * math.cos(i * math.pi / 24),
                 cy + (ry - inset) * math.sin(i * math.pi / 24))
                for i in range(48)
            ]
            self.polygon(points, hole)

    def arc(self, bounds, start, end):
        x1, y1, x2, y2 = bounds
        cx, cy, rx, ry = (x1 + x2) / 2, (y1 + y2) / 2, (x2 - x1) / 2, (y2 - y1) / 2
        count = max(2, math.ceil(abs(end - start) / 10))
        self.line([
            (cx + rx * math.cos(math.radians(start + (end - start) * i / count)),
             cy + ry * math.sin(math.radians(start + (end - start) * i / count)))
            for i in range(count + 1)
        ])

    def rectangle(self, bounds, radius=3):
        x1, y1, x2, y2 = bounds
        half = STROKE / 2
        for offset, hole in [(-half, False), (half, True)]:
            left, top, right, bottom = x1 + offset, y1 + offset, x2 - offset, y2 - offset
            r = max(.2, radius - offset)
            points = []
            for cx, cy, start in [
                (right - r, top + r, -90), (right - r, bottom - r, 0),
                (left + r, bottom - r, 90), (left + r, top + r, 180),
            ]:
                for i in range(7):
                    angle = math.radians(start + 90 * i / 6)
                    points.append((cx + r * math.cos(angle), cy + r * math.sin(angle)))
            self.polygon(points, hole)

    def glyph(self):
        glyph = self.pen.glyph()
        if glyph.numberOfContours > 0:
            glyph.flags[0] |= 0x40
        return glyph


def draw_icon(name):
    icon = Icon()
    line, ellipse, rect, arc = icon.line, icon.ellipse, icon.rectangle, icon.arc
    if name in ("home", "house"):
        line([(6, 23), (24, 7), (42, 23)])
        line([(12, 20), (12, 41), (36, 41), (36, 20)])
        line([(20, 41), (20, 29), (28, 29), (28, 41)])
    elif name == "grid":
        for x, y in [(7, 7), (28, 7), (7, 28), (28, 28)]:
            rect((x, y, x + 13, y + 13), 2)
    elif name in ("user", "role"):
        ellipse((17, 6, 31, 20))
        arc((9, 26, 39, 54), 180, 360)
        line([(9, 39), (9, 42)])
        line([(39, 39), (39, 42)])
        if name == "role":
            line([(29, 32), (34, 37), (43, 27)], 2.7)
    elif name == "chat":
        rect((6, 8, 42, 34), 7)
        line([(14, 34), (14, 42), (25, 34)])
        for x in (16, 24, 32):
            icon.dot(x, 21, 1.4)
    elif name == "code":
        line([(16, 12), (5, 24), (16, 36)])
        line([(32, 12), (43, 24), (32, 36)])
        line([(28, 6), (20, 42)])
    elif name == "globe":
        ellipse((6, 6, 42, 42))
        ellipse((16, 6, 32, 42))
        line([(7, 24), (41, 24)])
        arc((7, 10, 41, 26), 0, 180)
        arc((7, 22, 41, 38), 180, 360)
    elif name == "settings":
        ellipse((11, 11, 37, 37))
        ellipse((19, 19, 29, 29))
        for i in range(8):
            t = i * math.pi / 4
            line([(24 + 13 * math.cos(t), 24 + 13 * math.sin(t)),
                  (24 + 19 * math.cos(t), 24 + 19 * math.sin(t))], 3)
    elif name == "calendar":
        rect((7, 11, 41, 42))
        line([(7, 20), (41, 20)])
        line([(16, 6), (16, 15)])
        line([(32, 6), (32, 15)])
        for x, y in [(15, 28), (24, 28), (33, 28), (15, 35), (24, 35)]:
            icon.dot(x, y, 1.5)
    elif name == "pin":
        arc((9, 5, 39, 35), 180, 360)
        line([(9, 20), (11, 28), (24, 43), (37, 28), (39, 20)])
        ellipse((19, 15, 29, 25))
    elif name == "star":
        points = [
            (24 + (18 if i % 2 == 0 else 8) * math.cos(-math.pi / 2 + i * math.pi / 5),
             24 + (18 if i % 2 == 0 else 8) * math.sin(-math.pi / 2 + i * math.pi / 5))
            for i in range(10)
        ]
        line(points + [points[0]])
    elif name == "wind":
        line([(6, 15), (30, 15)])
        arc((24, 5, 36, 17), 180, 450)
        line([(4, 24), (37, 24)])
        arc((32, 16, 44, 28), 180, 450)
        line([(9, 33), (25, 33)])
        arc((20, 31, 32, 43), 270, 540)
    elif name in ("bell", "subscription"):
        arc((13, 7, 35, 33), 180, 360)
        line([(13, 20), (11, 33), (7, 36), (41, 36), (37, 33), (35, 20)])
        arc((20, 35, 28, 44), 0, 180)
        if name == "subscription":
            line([(34, 7), (34, 19)])
            line([(28, 13), (40, 13)])
    elif name in ("document", "template"):
        rect((10, 5, 38, 43))
        line([(17, 15), (31, 15)])
        line([(17, 23), (31, 23)])
        line([(17, 31), (27, 31)])
        if name == "template":
            line([(4, 11), (4, 43), (31, 43)])
    elif name == "inbox":
        line([(6, 23), (13, 9), (35, 9), (42, 23), (42, 40), (6, 40),
              (6, 23), (17, 23), (19, 29), (29, 29), (31, 23), (42, 23)])
    elif name == "edit":
        line([(9, 33), (8, 41), (16, 40), (39, 17), (32, 10), (9, 33), (16, 40)])
        line([(28, 14), (35, 21)])
        line([(22, 41), (41, 41)])
    elif name == "check":
        rect((8, 7, 40, 41), 4)
        line([(14, 24), (22, 32), (36, 16)], 2.8)
    elif name == "wallet":
        rect((6, 12, 42, 39), 4)
        line([(9, 12), (34, 6), (37, 12)])
        rect((29, 22, 43, 32), 2)
        icon.dot(35, 27, 1.2)
    elif name == "sun":
        ellipse((15, 15, 33, 33))
        for i in range(8):
            t = i * math.pi / 4
            line([(24 + 14 * math.cos(t), 24 + 14 * math.sin(t)),
                  (24 + 19 * math.cos(t), 24 + 19 * math.sin(t))])
    elif name == "mail":
        rect((5, 10, 43, 38), 4)
        line([(7, 13), (24, 27), (41, 13)])
    elif name == "info":
        ellipse((6, 6, 42, 42))
        line([(24, 21), (24, 34)], 2.6)
        icon.dot(24, 14, 1.5)
    return icon.glyph()


def main():
    glyph_order = [".notdef"] + ICON_NAMES
    glyphs = {name: draw_icon(name) for name in ICON_NAMES}
    glyphs[".notdef"] = TTGlyphPen(None).glyph()
    font = FontBuilder(960, isTTF=True)
    font.setupGlyphOrder(glyph_order)
    font.setupCharacterMap({0xE600 + index: name for index, name in enumerate(ICON_NAMES)})
    font.setupGlyf(glyphs)
    font.setupHorizontalMetrics({name: (960, getattr(glyphs[name], "xMin", 0)) for name in glyph_order})
    font.setupHorizontalHeader(ascent=960, descent=0)
    font.setupNameTable({
        "familyName": "PivotHub Icons",
        "styleName": "Regular",
        "uniqueFontIdentifier": "PivotHubIcons-Regular-1",
        "fullName": "PivotHub Icons Regular",
        "psName": "PivotHubIcons-Regular",
        "version": "Version 1.0",
    })
    font.setupOS2(sTypoAscender=960, sTypoDescender=0, usWinAscent=960, usWinDescent=0)
    font.setupPost()
    font.setupMaxp()
    font.font["head"].created = font.font["head"].modified = 2082844800
    font.font.recalcTimestamp = False
    font.font.flavor = "woff"
    output = BytesIO()
    font.font.save(output)
    encoded = base64.b64encode(output.getvalue()).decode("ascii")
    styles = [
        "@font-face {",
        "  font-family: 'PivotHubIcons';",
        "  src: url('data:font/woff;base64," + encoded + "') format('woff');",
        "}",
        ".iconfont {",
        "  display: inline-block;",
        "  font-family: 'PivotHubIcons' !important;",
        "  font-style: normal;",
        "  font-weight: normal;",
        "  font-variant: normal;",
        "  text-transform: none;",
        "  line-height: 1;",
        "  text-align: center;",
        "}",
    ]
    for index, name in enumerate(ICON_NAMES):
        styles.append(".icon-" + name + "::before { content: '\\" + format(0xE600 + index, "x") + "'; }")
    destination = ROOT / "assets" / "iconfont" / "iconfont.wxss"
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text("\n".join(styles) + "\n", encoding="utf-8")
    print(str(len(ICON_NAMES)) + " glyphs, " + str(len(output.getvalue())) + " font bytes, "
          + str(destination.stat().st_size) + " embedded style bytes")


if __name__ == "__main__":
    main()
