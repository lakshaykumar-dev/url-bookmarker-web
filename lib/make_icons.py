"""App icons for the website (same drawing as the extension's icons/make_icons.py). Run: python lib/make_icons.py (needs Pillow)."""
from pathlib import Path
from PIL import Image, ImageDraw

ACCENT = (37, 99, 235)
OUT = Path(__file__).parent.parent / "public"


def icon(size: int, full: bool = False) -> Image.Image:
    """full=True: edge-to-edge blue square with the ribbon inside the middle 80% (Android maskable, iPhone home screen)."""
    s = 512
    img = Image.new("RGBA", (s, s), ACCENT + (255,) if full else (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if not full:
        pad = s * 0.0625
        d.rounded_rectangle([pad, pad, s - pad, s - pad], radius=(s - 2 * pad) * 0.24, fill=ACCENT)
    k = 0.8 if full else 1.0  # shrink the ribbon toward the centre for the maskable safe zone
    p = lambda v: s / 2 + (v - 0.5) * s * k
    x0, x1, y0, y1, notch = p(0.33), p(0.67), p(0.24), p(0.78), p(0.64)
    d.rounded_rectangle([x0, y0, x1, y0 + 0.12 * s * k], radius=0.04 * s * k, fill="white")
    d.polygon([(x0, y0 + 0.05 * s * k), (x1, y0 + 0.05 * s * k), (x1, y1), (s / 2, notch), (x0, y1)], fill="white")
    return img.resize((size, size), Image.LANCZOS)


icon(192).save(OUT / "icon-192.png")
icon(512).save(OUT / "icon-512.png")
icon(512, full=True).save(OUT / "icon-maskable-512.png")
icon(180, full=True).convert("RGB").save(OUT / "apple-touch-icon.png")
print("icons written")
