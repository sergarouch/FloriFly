#!/usr/bin/env python3
"""Trace the Florifly wordmark into filled contours for the box lid."""

from __future__ import annotations

import json
import subprocess
from collections import deque
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
LOGO = ROOT / "public" / "logo.png"
OUT = Path(__file__).resolve().parent / "logo-contours.json"
LOGO_WIDTH_MM = 96.0
MIN_AREA_PX = 30.0


def ink_mask(image: Image.Image) -> list[list[bool]]:
    width, height = image.size
    pixels = image.load()
    mask = [[False] * width for _ in range(height)]
    for y in range(height):
        for x in range(width):
            red, green, blue, alpha = pixels[x, y]
            mask[y][x] = alpha > 48 and (red < 245 or green < 245 or blue < 245)
    return mask


def fill_letter_bodies(mask: list[list[bool]]) -> Image.Image:
    """Fill outlined script letters and keep the flower petals open."""
    height = len(mask)
    width = len(mask[0])
    exterior = [[False] * width for _ in range(height)]
    queue: deque[tuple[int, int]] = deque()

    def visit(x: int, y: int) -> None:
        if exterior[y][x] or mask[y][x]:
            return
        exterior[y][x] = True
        queue.append((x, y))

    for x in range(width):
        visit(x, 0)
        visit(x, height - 1)
    for y in range(height):
        visit(0, y)
        visit(width - 1, y)

    while queue:
        x, y = queue.popleft()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < width and 0 <= ny < height:
                visit(nx, ny)

    filled = Image.new("1", (width, height), 1)
    pixels = filled.load()
    for y in range(height):
        for x in range(width):
            if not exterior[y][x]:
                pixels[x, y] = 0
    return filled


def ring_area(ring: list[list[float]]) -> float:
    area = 0.0
    for index in range(len(ring) - 1):
        x1, y1 = ring[index]
        x2, y2 = ring[index + 1]
        area += x1 * y2 - x2 * y1
    return area / 2.0


def main() -> None:
    image = Image.open(LOGO).convert("RGBA")
    bitmap = Path("/tmp/florifly-logo-filled.pbm")
    geojson = Path("/tmp/florifly-logo.geojson")
    fill_letter_bodies(ink_mask(image)).save(bitmap)
    subprocess.run(
        [
            "potrace",
            str(bitmap),
            "-b",
            "geojson",
            "-t",
            "8",
            "-a",
            "1.0",
            "-O",
            "0.35",
            "-o",
            str(geojson),
        ],
        check=True,
    )

    traced = json.loads(geojson.read_text())
    polygons: list[list[list[float]]] = []
    for feature in traced["features"]:
        geometry = feature["geometry"]
        rings = geometry["coordinates"] if geometry["type"] == "Polygon" else geometry["coordinates"][0]
        ring = rings[0]
        if abs(ring_area(ring)) < MIN_AREA_PX:
            continue
        polygons.append([[float(x), float(y)] for x, y in ring])

    xs = [point[0] for polygon in polygons for point in polygon]
    ys = [point[1] for polygon in polygons for point in polygon]
    min_x, max_x = min(xs), max(xs)
    min_y, max_y = min(ys), max(ys)
    scale = LOGO_WIDTH_MM / (max_x - min_x)
    center_x = (min_x + max_x) / 2
    center_y = (min_y + max_y) / 2

    scaled = []
    for polygon in polygons:
        scaled.append(
            [
                [round((x - center_x) * scale, 3), round((y - center_y) * scale, 3)]
                for x, y in polygon
            ]
        )

    payload = {
        "source": "public/logo.png",
        "widthMm": LOGO_WIDTH_MM,
        "heightMm": round((max_y - min_y) * scale, 3),
        "polygons": scaled,
    }
    OUT.write_text(json.dumps(payload))
    print(f"wrote {OUT} ({len(scaled)} contours, {payload['widthMm']} x {payload['heightMm']} mm)")


if __name__ == "__main__":
    main()
