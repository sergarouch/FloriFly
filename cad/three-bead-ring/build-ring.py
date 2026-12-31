"""Build the three-bead cocktail ring as one STEP assembly (millimeters).

Usage: python3 cad/three-bead-ring/build-ring.py OUTPUT.step
Requires cadquery 2.8.

The bore runs along Z and the beads face +Y. Part names matter: the site draws
parts named "ruby..." and "diamond..." as gems and everything else as metal.
"""

import math
import sys

import cadquery as cq

INNER_R = 17.35 / 2
OUTER_R = 10.95
OUTER_CY = 0.75  # lifting the outer circle thins the palm side and thickens the top
BOTTOM_HALF_W = 2.6
RAIL = 0.8
CHANNEL = 0.3

PAVE_D = 1.5
PAVE_STEP = 1.62  # along a row
ROW_STEP = 1.46  # between rows, half-step offset
ROWS = 3  # each side of the center row
COLUMNS = 9  # each side of the top

TOP_HALF_W = ROWS * ROW_STEP + PAVE_D / 2 + 0.1 + RAIL

# angle from the top (degrees), bead radius
BEADS = ((0, 4.8), (41, 4.0), (-41, 4.0))
FLUTES = 14

SURFACE_R = OUTER_R - CHANNEL
PITCH = math.degrees(PAVE_STEP / SURFACE_R)
PAVE_END = COLUMNS * PITCH + math.degrees((PAVE_D / 2 + 0.15) / SURFACE_R)


def frame(angle, z=0.0, lift=0.0):
    """Location on the outer surface with local +Z pointing out of the band."""
    a = math.radians(angle)
    out = cq.Vector(math.sin(a), math.cos(a), 0)
    r = OUTER_R + lift
    origin = cq.Vector(out.x * r, OUTER_CY + out.y * r, z)
    return cq.Plane(origin=origin, xDir=cq.Vector(0, 0, 1), normal=out).location


def side_blank():
    """Band width seen from the side: parallel over the top, narrowing to the palm."""
    top, low = 20, OUTER_CY - OUTER_R - 0.5
    w, n = TOP_HALF_W, BOTTOM_HALF_W
    # local x is world Z on this plane
    plane = cq.Plane(origin=(-20, 0, 0), xDir=(0, 0, 1), normal=(-1, 0, 0))
    return (
        cq.Workplane(plane)
        .moveTo(-w, top)
        .lineTo(-w, 0.5)
        .spline([(-n, low)], tangents=[(0, -1), (0.25, -1)], includeCurrent=True)
        .lineTo(n, low)
        .spline([(w, 0.5)], tangents=[(0.25, 1), (0, 1)], includeCurrent=True)
        .lineTo(w, top)
        .close()
        .extrude(-40)
    )


def disc(radius, cy, depth=20):
    return cq.Workplane("XY").center(0, cy).circle(radius).extrude(depth / 2, both=True)


def build_band():
    band = disc(OUTER_R, OUTER_CY).intersect(side_blank())
    band = band.cut(disc(INNER_R, 0))
    rims = [e for e in band.edges().vals() if e.Length() > 5]
    inner = [e for e in rims if math.hypot(e.positionAt(0.3).x, e.positionAt(0.3).y) < INNER_R + 0.05]
    band = band.newObject(inner).fillet(0.35)
    outer = [e for e in band.edges().vals() if e.Length() > 5 and abs(math.hypot(e.positionAt(0.3).x, e.positionAt(0.3).y - OUTER_CY) - OUTER_R) < 0.02]
    band = band.newObject(outer).fillet(0.55)

    reach = 40
    a = math.radians(PAVE_END)
    sector = (
        cq.Workplane("XY")
        .polyline([
            (0, OUTER_CY),
            (reach * math.sin(a), OUTER_CY + reach * math.cos(a)),
            (reach, reach),
            (-reach, reach),
            (-reach * math.sin(a), OUTER_CY + reach * math.cos(a)),
        ])
        .close()
        .extrude(20, both=True)
    )
    channel = (
        disc(OUTER_R + 2, OUTER_CY)
        .cut(disc(OUTER_R - CHANNEL, OUTER_CY))
        .intersect(cq.Workplane("XY").box(60, 60, 2 * (TOP_HALF_W - RAIL)))
        .intersect(sector)
    )
    return band.cut(channel)


def brilliant(diameter):
    """Eight-fold brilliant, girdle at z = 0, table up."""
    r = diameter / 2
    crown, table = r * 0.36, r * 0.56
    girdle = r * 0.05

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


def bead_profile(radius):
    return radius * 0.36, radius * 0.74  # depth below and height above the girdle


def fluted_bead(radius):
    """Carved melon bead, girdle at z = 0, as one lofted surface."""
    below, above = bead_profile(radius)
    sections = []
    for deg in (-68, -50, -30, -12, 4, 20, 36, 52, 66, 76):
        t = math.radians(deg)
        z = (above if deg >= 0 else below) * math.sin(t)
        r = radius * math.cos(t)
        points = []
        steps = FLUTES * 8
        for i in range(steps):
            phi = 2 * math.pi * i / steps
            # rounded lobes meeting in narrow grooves
            lobe = abs(math.sin(phi * FLUTES / 2)) ** 0.7
            rr = r * (1 - 0.13 * (1 - lobe))
            points.append(cq.Vector(rr * math.cos(phi), rr * math.sin(phi), z))
        sections.append(cq.Wire.assembleEdges([cq.Edge.makeSpline(points, periodic=True)]))
    return cq.Solid.makeLoft(sections, False)


def bead_layout():
    for angle, radius in BEADS:
        below, above = bead_profile(radius)
        yield angle, radius, below, above, below * 0.76


def cup_for(radius):
    return cq.Solid.makeCone(radius * 0.3, radius * 0.5, 0.95, cq.Vector(0, 0, -0.6))


def bezel_for(radius, post_top):
    r = radius * 0.29
    return cq.Solid.makeCone(r * 0.86, r, 1.0, cq.Vector(0, 0, post_top - 0.8))


def drilled_bead(radius):
    """The bead in its mounting position, cleared for the post, cup, and bezel."""
    below, above = bead_profile(radius)
    girdle = below * 0.76
    post = cq.Solid.makeCylinder(0.6, 20, cq.Vector(0, 0, -5))
    bead = fluted_bead(radius).moved(cq.Location((0, 0, girdle)))
    return bead.cut(post, cup_for(radius), bezel_for(radius, girdle + above))


def pave_layout():
    """Half-step offset rows, leaving out stones a bead's cup would cover."""
    for row in range(-ROWS, ROWS + 1):
        z = row * ROW_STEP
        shift = 0.5 if row % 2 else 0
        for i in range(-COLUMNS, COLUMNS + 1):
            angle = (i + shift) * PITCH
            if abs(angle) > COLUMNS * PITCH + 1e-6:
                continue
            covered = any(
                math.hypot(math.radians(angle - a) * SURFACE_R, z) < r * 0.5 + PAVE_D / 2 for a, r in BEADS
            )
            if not covered:
                yield angle, z


def main(output):
    band = build_band().val()

    seat_depth = PAVE_D * 0.5
    seat = cq.Solid.makeCone(0.12, PAVE_D / 2 + 0.03, seat_depth, cq.Vector(0, 0, -seat_depth))
    grain = cq.Solid.makeSphere(0.17, cq.Vector(), angleDegrees1=-90, angleDegrees2=90)
    stones = list(pave_layout())
    placed = {(round(a, 3), round(z, 3)) for a, z in stones}
    seats, grains = [], []
    for angle, z in stones:
        seats.append(seat.located(frame(angle, z, -CHANNEL + 0.06)))
        if (round(angle + PITCH, 3), round(z, 3)) in placed:
            for dz in (-0.52, 0.52):
                grains.append(grain.located(frame(angle + PITCH / 2, z + dz, -CHANNEL + 0.12)))
    band = band.cut(*seats)

    mounts = []
    for angle, radius, below, above, girdle in bead_layout():
        at = frame(angle)
        post_top = girdle + above
        mounts.append(cq.Solid.makeCylinder(0.55, post_top + 1.3, cq.Vector(0, 0, -1.3)).located(at))
        mounts.append(cup_for(radius).located(at))
        bezel_r = radius * 0.29
        cone_h = bezel_r * 0.72
        hollow = cq.Solid.makeCone(0.1, bezel_r - 0.2, cone_h, cq.Vector(0, 0, post_top + 0.08 - cone_h))
        rim = cq.Solid.makeCylinder(bezel_r - 0.2, 0.5, cq.Vector(0, 0, post_top + 0.08))
        mounts.append(bezel_for(radius, post_top).cut(hollow, rim).located(at))

    metal = band.fuse(*mounts, *grains)
    solids = metal.Solids()
    print("metal solids", len(solids), "valid", metal.isValid(), "volume", round(metal.Volume(), 1))
    if len(solids) != 1:
        raise SystemExit("The metal is not one connected solid.")

    pave = brilliant(PAVE_D)
    carved = {radius: drilled_bead(radius) for _, radius in BEADS}
    set_beads = [carved[radius].located(frame(angle)) for angle, radius in BEADS]
    set_pave = [pave.located(frame(angle, z, -CHANNEL + 0.1)) for angle, z in stones]
    clashes = {
        "bead/metal": max(b.intersect(solids[0]).Volume() for b in set_beads),
        "bead/bead": max(set_beads[0].intersect(b).Volume() for b in set_beads[1:]),
        "bead/diamond": max(b.intersect(*[d for d in set_pave if b.distance(d) < 0.01] or [solids[0]]).Volume() for b in set_beads),
        "diamond/metal": max(d.intersect(solids[0]).Volume() for d in set_pave),
    }
    print("overlap mm3", {k: round(v, 4) for k, v in clashes.items()})

    ruby = cq.Color(0.72, 0.02, 0.16)
    white = cq.Color(0.95, 0.97, 1.0)
    ring = cq.Assembly(name="three-bead-ring")
    ring.add(solids[0], name="metal", color=cq.Color(0.78, 0.78, 0.76))
    for i, (angle, radius, below, above, girdle) in enumerate(bead_layout()):
        bead = carved[radius]
        ring.add(bead, name=f"ruby-{i + 1}", loc=frame(angle), color=ruby)
        print("bead", i + 1, "solids", len(bead.Solids()), "valid", bead.isValid())
    for i, (angle, z) in enumerate(stones):
        ring.add(pave, name=f"diamond-{i + 1}", loc=frame(angle, z, -CHANNEL + 0.1), color=white)
    for i, (angle, radius, below, above, girdle) in enumerate(bead_layout()):
        bezel_r = radius * 0.29
        ring.add(
            brilliant((bezel_r - 0.2) * 1.98),
            name=f"diamond-top-{i + 1}",
            loc=frame(angle, 0, girdle + above + 0.12),
            color=white,
        )
    ring.export(output, write_pcurves=False)
    box = ring.toCompound().BoundingBox()
    print("pave stones", len(stones), "size", round(box.xlen, 1), round(box.ylen, 1), round(box.zlen, 1))


if __name__ == "__main__":
    main(sys.argv[1])
