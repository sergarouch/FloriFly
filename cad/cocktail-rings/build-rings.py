"""Build four Florifly cocktail rings as STEP assemblies (millimeters).

Usage: python3 cad/cocktail-rings/build-rings.py OUTPUT_DIR
Requires cadquery 2.8.

The bore runs along Z and the face of each ring points toward +Y.
Colored parts are named enamel-*, turquoise-*, coral-*, or diamond-*.
The site draws those parts in the color the file gives them.
"""

import math
import sys
from pathlib import Path

import cadquery as cq

INNER_D = 17.35
INNER_R = INNER_D / 2

SIZES_NOTE = "Modeled at US size 7."


def band(outer_r, width, inner_r=INNER_R, cy=0.0):
    body = cq.Workplane("XY").center(0, cy).circle(outer_r).extrude(width / 2, both=True)
    bore = cq.Workplane("XY").circle(inner_r).extrude(width + 4, both=True)
    return body.cut(bore)


def comfort(solid, inner_r=INNER_R):
    edges = [
        edge
        for edge in solid.edges().vals()
        if edge.Length() > 8 and abs(math.hypot(edge.positionAt(0.25).x, edge.positionAt(0.25).y) - inner_r) < 0.08
    ]
    if not edges:
        return solid
    return solid.newObject(edges).fillet(0.35)


def one_solid(shape, label):
    solid = shape.val() if hasattr(shape, "val") else shape
    solids = solid.Solids()
    print(label, "solids", len(solids), "valid", solid.isValid(), "volume", round(solid.Volume(), 1))
    if len(solids) != 1:
        raise SystemExit(f"{label} is not one connected solid.")
    if not solid.isValid() or solid.Volume() < 20:
        raise SystemExit(f"{label} is not a usable solid.")
    return solid


def export_ring(path, metal, parts):
    assembly = cq.Assembly(name=path.stem)
    assembly.add(metal, name="metal", color=cq.Color(0.78, 0.78, 0.76))
    for name, shape, color in parts:
        assembly.add(shape, name=name, color=cq.Color(*color))
    assembly.export(str(path), write_pcurves=False)
    box = assembly.toCompound().BoundingBox()
    print(path.name, "size", round(box.xlen, 1), round(box.ylen, 1), round(box.zlen, 1), "metal mm3", round(metal.Volume(), 1))


def panel_ring():
    """Wide band with a green enamel panel set into the top."""
    outer = 11.15
    metal = comfort(band(outer, 8.4))
    pocket = cq.Workplane("XY").box(7.2, 2.6, 5.4).translate((0, outer - 0.15, 0))
    metal = metal.cut(pocket)
    enamel = cq.Workplane("XY").box(6.8, 1.15, 5.0).translate((0, outer - 0.05, 0))
    enamel = enamel.edges("|Y").fillet(0.5)
    return one_solid(metal, "panel"), [("enamel-1", enamel.val(), (0.02, 0.55, 0.28))]


def crossover_ring():
    """Two bands that cross at the top, with a turquoise cabochon in the join."""
    outer = 10.7
    left = band(outer, 3.5).rotate((0, 0, 0), (0, 1, 0), 18)
    right = band(outer, 3.5).rotate((0, 0, 0), (0, 1, 0), -18)
    metal = left.union(right)
    cup = cq.Workplane("XZ").circle(3.7).extrude(2.8).translate((0, outer + 1.35, 0))
    metal = metal.union(cup)
    seat = cq.Workplane("XY").sphere(2.95).translate((0, outer + 1.85, 0))
    metal = metal.cut(seat)
    metal = comfort(metal)
    stone = cq.Workplane("XY").sphere(2.85).translate((0, outer + 2.0, 0))
    stone = stone.cut(cq.Workplane("XY").box(8, 2.6, 8).translate((0, outer + 0.45, 0)))
    return one_solid(metal, "crossover"), [("turquoise-1", stone.val(), (0.10, 0.64, 0.60))]


def dome_ring():
    """Smooth dome with a small diamond in a low bezel."""
    outer = 10.55
    metal = band(outer, 5.6)
    dome = cq.Workplane("XY").sphere(5.2).translate((0, outer - 0.7, 0))
    dome = dome.cut(cq.Workplane("XY").box(16, 7.2, 16).translate((0, outer - 4.6, 0)))
    metal = metal.union(dome)
    metal = metal.cut(cq.Workplane("XY").circle(INNER_R).extrude(18, both=True))
    top = outer + 4.15
    bezel = cq.Workplane("XZ").circle(1.7).circle(1.2).extrude(1.15).translate((0, top + 0.55, 0))
    metal = metal.union(bezel)
    metal = comfort(metal)
    diamond = brilliant(2.3).rotate((0, 0, 0), (1, 0, 0), -90).translate((0, top + 0.35, 0))
    return one_solid(metal, "dome"), [("diamond-1", diamond, (0.95, 0.97, 1.0))]


def oval_ring():
    """Heavy band with an oval coral cabochon in a raised bezel."""
    outer = 10.9
    metal = comfort(band(outer, 6.8))
    bezel = cq.Workplane("XY").ellipse(4.7, 3.45).ellipse(3.7, 2.5).extrude(2.4)
    bezel = bezel.rotate((0, 0, 0), (1, 0, 0), 90).translate((0, outer + 1.15, 0))
    metal = metal.union(bezel)
    metal = metal.cut(cq.Workplane("XY").circle(INNER_R).extrude(18, both=True))
    stone = cq.Workplane("XY").ellipse(3.55, 2.35).extrude(3.1).translate((0, 0, -0.2))
    stone = stone.faces(">Z").edges().fillet(0.9)
    stone = stone.rotate((0, 0, 0), (1, 0, 0), 90).translate((0, outer + 1.85, 0))
    return one_solid(metal, "oval"), [("coral-1", stone.val(), (0.86, 0.22, 0.16))]


def brilliant(diameter):
    """Eight-fold brilliant, girdle at z = 0, table up."""
    r = diameter / 2
    crown, table, girdle = r * 0.36, r * 0.56, r * 0.05

    def ring(radius, z, offset=0.0):
        return [
            cq.Vector(
                radius * math.cos(math.radians(45 * i + offset)),
                radius * math.sin(math.radians(45 * i + offset)),
                z,
            )
            for i in range(8)
        ]

    top = ring(table, crown)
    upper = ring(r, girdle, 22.5)
    lower = ring(r, -girdle, 22.5)
    culet = cq.Vector(0, 0, -r * 0.86)

    def face(*pts):
        return cq.Face.makeFromWires(cq.Wire.makePolygon(list(pts), close=True))

    faces = [face(*top)]
    for i in range(8):
        j = (i + 1) % 8
        faces.append(face(top[i], upper[i], top[j]))
        faces.append(face(upper[i], upper[j], top[j]))
        faces.append(face(upper[i], lower[i], lower[j], upper[j]))
        faces.append(face(lower[j], lower[i], culet))
    return cq.Solid.makeSolid(cq.Shell.makeShell(faces))


RINGS = {
    "mahwah-panel-ring": panel_ring,
    "ridgewood-crossover-ring": crossover_ring,
    "paramus-dome-ring": dome_ring,
    "ho-ho-kus-oval-ring": oval_ring,
}


def main(output_dir):
    root = Path(output_dir)
    root.mkdir(parents=True, exist_ok=True)
    for name, build in RINGS.items():
        metal, parts = build()
        export_ring(root / f"{name}.step", metal, parts)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "samples")
