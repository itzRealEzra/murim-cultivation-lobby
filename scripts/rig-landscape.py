#!/usr/bin/env python3
"""Build source-derived parallax cutouts without redrawing the landscape."""

from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps


ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "src" / "assets"
SOURCE = ASSETS / "landscape-source.jpeg"
SOURCE_WIDTH = 8000
SOURCE_HEIGHT = 3428
OUTPUT_WIDTH = 3600
OUTPUT_HEIGHT = round(OUTPUT_WIDTH * SOURCE_HEIGHT / SOURCE_WIDTH)
MASK_SCALE = 4

# Coordinates follow the original 8000 x 3428 painting. The masks move complete
# peak groups while every visible RGB pixel still comes from the uploaded art.
NEAR_POLYGONS = (
    (
        (0, 1030),
        (420, 980),
        (940, 1010),
        (1360, 1170),
        (1630, 1480),
        (1630, 2080),
        (1980, 2540),
        (1920, SOURCE_HEIGHT),
        (0, SOURCE_HEIGHT),
    ),
    (
        (2380, 830),
        (2700, 760),
        (3150, 700),
        (3650, 760),
        (4090, 920),
        (4460, 1120),
        (4820, 1330),
        (5190, 1640),
        (5550, 2390),
        (5660, 2780),
        (5480, SOURCE_HEIGHT),
        (2320, SOURCE_HEIGHT),
        (2160, 2530),
    ),
    (
        (5900, 2110),
        (6260, 1900),
        (6690, 1900),
        (7000, 2080),
        (7000, SOURCE_HEIGHT),
        (5850, SOURCE_HEIGHT),
    ),
)

MIDDLE_POLYGONS = (
    (
        (1500, 510),
        (1920, 590),
        (2350, 650),
        (2770, 650),
        (3150, 780),
        (3290, 1360),
        (2970, 1780),
        (2460, 1810),
        (1960, 1560),
        (1580, 1170),
    ),
    (
        (2650, 0),
        (3480, 0),
        (4050, 110),
        (4560, 210),
        (5130, 350),
        (5650, 780),
        (6170, 940),
        (6430, 1340),
        (6110, 1710),
        (5520, 1840),
        (5000, 1590),
        (4450, 1480),
        (3860, 1640),
        (3240, 1550),
        (2840, 1080),
    ),
    (
        (5650, 260),
        (6230, 190),
        (6760, 330),
        (7300, 400),
        (SOURCE_WIDTH, 540),
        (SOURCE_WIDTH, 2300),
        (7490, 2290),
        (6950, 2150),
        (6350, 1920),
        (5890, 1570),
    ),
    (
        (0, 460),
        (510, 430),
        (980, 620),
        (1390, 970),
        (1570, 1430),
        (1470, 1740),
        (860, 1980),
        (0, 2030),
    ),
)

STRUCTURES = {
    "windward-hall.webp": (0, 1040, 1550, 1340),
    "cloudstep-pavilion.webp": (1710, 620, 810, 1050),
    "central-sect-palace.webp": (2520, 840, 2940, 1920),
    "azure-peak-shrine.webp": (7000, 850, 1000, 1350),
}


def scaled_point(point: tuple[int, int]) -> tuple[float, float]:
    x, y = point
    return x * OUTPUT_WIDTH / SOURCE_WIDTH, y * OUTPUT_HEIGHT / SOURCE_HEIGHT


def polygon_mask(polygons: tuple[tuple[tuple[int, int], ...], ...]) -> Image.Image:
    width = OUTPUT_WIDTH * MASK_SCALE
    height = OUTPUT_HEIGHT * MASK_SCALE
    mask = Image.new("L", (width, height), 0)
    draw = ImageDraw.Draw(mask)
    for polygon in polygons:
        points = [
            (round(x * MASK_SCALE), round(y * MASK_SCALE))
            for x, y in (scaled_point(point) for point in polygon)
        ]
        draw.polygon(points, fill=255)
    smoothed = mask.resize((OUTPUT_WIDTH, OUTPUT_HEIGHT), Image.Resampling.LANCZOS)
    return smoothed.filter(ImageFilter.GaussianBlur(8))


def save_lossless(image: Image.Image, path: Path) -> None:
    image.save(path, format="WEBP", lossless=True, method=6)


def main() -> None:
    if not SOURCE.is_file():
        raise FileNotFoundError(f"Landscape source is missing: {SOURCE}")
    if Image.open(SOURCE).size != (SOURCE_WIDTH, SOURCE_HEIGHT):
        raise ValueError("Landscape source dimensions changed; update rig coordinates before rebuilding.")

    source = Image.open(SOURCE).convert("RGB")
    painting = source.resize((OUTPUT_WIDTH, OUTPUT_HEIGHT), Image.Resampling.LANCZOS)
    near_mask = polygon_mask(NEAR_POLYGONS)
    middle_base = polygon_mask(MIDDLE_POLYGONS)
    middle_mask = ImageChops.subtract(middle_base, near_mask)
    occupied_mask = ImageChops.lighter(near_mask, middle_mask)
    far_mask = ImageOps.invert(occupied_mask)

    for filename, mask in (
        ("landscape-far.webp", far_mask),
        ("landscape-middle.webp", middle_mask),
        ("landscape-near.webp", near_mask),
    ):
        layer = painting.convert("RGBA")
        layer.putalpha(mask)
        save_lossless(layer, ASSETS / filename)

    for filename, (x, y, width, height) in STRUCTURES.items():
        left = round(x * OUTPUT_WIDTH / SOURCE_WIDTH)
        top = round(y * OUTPUT_HEIGHT / SOURCE_HEIGHT)
        right = round((x + width) * OUTPUT_WIDTH / SOURCE_WIDTH)
        bottom = round((y + height) * OUTPUT_HEIGHT / SOURCE_HEIGHT)
        crop = painting.crop((left, top, right, bottom)).convert("RGBA")
        save_lossless(crop, ASSETS / filename)

    print(f"Built 3 transparent depth layers and {len(STRUCTURES)} exact structure crops at {OUTPUT_WIDTH} x {OUTPUT_HEIGHT} base scale.")


if __name__ == "__main__":
    main()
