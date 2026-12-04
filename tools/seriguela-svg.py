#!/usr/bin/env python3
"""Turn static generator headings into SVG outlines set in Seriguela Bold.

The font is licensed to Spraga but must not be published in this repository, so the
page only carries the outlined headings (paths, no font data). Run with the team's
font file and paste the output into index.html:

    pip install fonttools uharfbuzz
    python3 tools/seriguela-svg.py /path/to/Seriguela-Bold.otf "EMAIL SIGNATURE" ...

Each heading becomes <svg viewBox> with one path in currentColor, height 1em of cap height.
"""
import sys

import uharfbuzz as hb
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont


def outline(font_path, text):
    font = TTFont(font_path)
    glyph_set = font.getGlyphSet()
    blob = hb.Blob.from_file_path(font_path)
    hb_font = hb.Font(hb.Face(blob))
    buffer = hb.Buffer()
    buffer.add_str(text)
    buffer.guess_segment_properties()
    hb.shape(hb_font, buffer, {"kern": True, "liga": True})
    order = font.getGlyphOrder()
    cap = font["OS/2"].sCapHeight or font["head"].unitsPerEm * 0.7
    pen = SVGPathPen(glyph_set, lambda v: ("%.1f" % v).rstrip("0").rstrip("."))
    x = 0
    for info, position in zip(buffer.glyph_infos, buffer.glyph_positions):
        name = order[info.codepoint]
        # Flip y: font units go up, SVG goes down; baseline at cap height.
        glyph_set[name].draw(TransformPen(pen, (1, 0, 0, -1, x + position.x_offset, cap - position.y_offset)))
        x += position.x_advance
    return '<svg class="sst-display" viewBox="0 0 %d %d" role="img" aria-label="%s"><path fill="currentColor" d="%s"/></svg>' % (
        round(x), round(cap), text, pen.getCommands())


if __name__ == "__main__":
    for heading in sys.argv[2:]:
        print(outline(sys.argv[1], heading))
