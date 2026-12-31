# Florifly necklace box

Printable shipping box for one Florifly necklace. The lid carries the Florifly wordmark, and the insert holds the pendant and coiled chain.

## Parts

- `print/florifly-necklace-box-base.stl`
- `print/florifly-necklace-box-lid.stl`
- `print/florifly-necklace-box-insert.stl`

Closed size is 124 × 124 × 28.4 mm. The insert well fits the largest studio pendant, 28 × 32 mm, with room for the bail and a chain up to 24 inches.

## Print

- PLA or PETG, 0.2 mm layers, 3 walls, 20% infill
- Base and insert: flat on the bed, no supports
- Lid: logo facing up, skirt down, no supports
- If the lid snaps too tightly, sand the two side beads lightly

Rebuild the solids with `python3 cad/necklace-box/trace-logo.py` and `node cad/necklace-box/build-box.mjs`.
