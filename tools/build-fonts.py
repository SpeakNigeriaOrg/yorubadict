"""Build the dictionary's Noto web fonts into public/fonts/.

Noto Serif (headings and every Yorùbá word) and Noto Sans (body), the same
scheme as speaknigeria.org and the games site. The monospace faces (IBM Plex
Mono, and DejaVu Sans Mono cut down to "IPA Mono") are not built here.

One file per face, holding every character we need, with no unicode-range. A
letter, its underdot and its tone mark must come from the same file, or the
browser cannot position the marks: Google's split files put "o" in latin and
the combining marks in "vietnamese", so a decomposed ọ̀ (o + U+0323 + U+0300)
or an m̀ spans two files. See README "Web fonts are served from this origin".

Sources (github.com/google/fonts, ofl/notosans and ofl/notoserif), in one folder:
  NotoSans[wdth,wght].ttf  NotoSerif[wdth,wght].ttf  NotoSerif-Italic[wdth,wght].ttf

Usage (from the repo root):
    uv run --with fonttools --with brotli python -I tools/build-fonts.py <source dir> public/fonts
Prints the @font-face rules for the top of public/style.css. Filenames carry a
content hash, which is what makes the immutable /fonts/* rule in _headers safe.
"""
import hashlib
import io
import sys
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset

src, out = Path(sys.argv[1]), Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)

UNICODES = (
    "U+0000-00FF,"   # Basic Latin + Latin-1
    "U+0100-024F,"   # Latin Extended-A/B: ǹ, ƙ, ƴ
    "U+0250-02AF,"   # IPA Extensions: ɓ ɗ ɛ ɔ ŋ
    "U+02B0-02FF,"   # Spacing modifiers: ʼ (Hausa glottal stop)
    "U+0300-036F,"   # All combining marks: tone marks, underdot, macron
    "U+1E00-1EFF,"   # Latin Extended Additional: ẹ ọ ṣ ṅ ị ụ
    "U+A720-A7FF,"   # Latin Extended-D: ꞌ saltillo
    "U+2000-206F,"   # Punctuation: dashes, quotes, ellipsis
    "U+20A6,U+20AC," # Naira, euro
    "U+2122,U+2190-21FF,U+2212,U+2215,U+25CC,U+2605,U+2606,U+FEFF,U+FFFD"  # arrows, dotted circle (headwords for the marks themselves, ◌̀), stars
)

# (source file, output name, family, style, CSS weight, axis limits)
FONTS = [
    ("NotoSerif[wdth,wght].ttf", "NotoSerif", "Noto Serif", "normal", "400 700", {"wght": (400, 700), "wdth": 100}),
    ("NotoSerif-Italic[wdth,wght].ttf", "NotoSerif-Italic", "Noto Serif", "italic", "400", {"wght": 400, "wdth": 100}),
    ("NotoSans[wdth,wght].ttf", "NotoSans", "Noto Sans", "normal", "400 700", {"wght": (400, 700), "wdth": 100}),
]

rules = []
for filename, name, family, style, weight, axes in FONTS:
    font = TTFont(src / filename)
    font = instancer.instantiateVariableFont(font, axes)
    # Round-trip through bytes: subsetting the instancer's in-memory result
    # fails on lazily loaded tables.
    buf = io.BytesIO()
    font.save(buf)
    buf.seek(0)
    font = TTFont(buf)
    opts = subset.Options()   # fontTools' standard features: ccmp, locl, mark, mkmk, kern, liga...
    opts.flavor = "woff2"
    opts.name_IDs = ["*"]
    opts.notdef_outline = True
    opts.drop_tables += ["DSIG"]
    sub = subset.Subsetter(opts)
    sub.populate(unicodes=subset.parse_unicodes(UNICODES))
    sub.subset(font)
    tmp = out / f"{name}.tmp.woff2"
    font.flavor = "woff2"
    font.save(tmp)
    digest = hashlib.sha256(tmp.read_bytes()).hexdigest()[:10]
    final = out / f"{name}-{digest}.woff2"
    for old in out.glob(f"{name}-*.woff2"):
        if old.name.count("-") == name.count("-") + 1:
            old.unlink()
    tmp.rename(final)
    print(f"{final.name}  {final.stat().st_size // 1024} KB")
    rules.append(
        f"@font-face {{\n  font-family: '{family}';\n  font-style: {style};\n  font-weight: {weight};\n"
        f"  font-display: swap;\n  src: url(/fonts/{final.name}) format('woff2');\n}}"
    )

print("\n" + "\n".join(rules))
