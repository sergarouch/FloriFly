import { describe, expect, it } from "vitest";
import { TEMPLATES, defaultDesign } from "../lib/engine/catalog";
import { buildPiece } from "../lib/engine/build";
import { meshToStl } from "../lib/engine/stl";
import { sanitizeDesign } from "../lib/engine/sanitize";

describe("jewelry engine", () => {
  it("builds every starter template as a solid with volume", async () => {
    for (const template of TEMPLATES) {
      const built = await buildPiece(template.design);
      expect(built.volumeMm3, template.id).toBeGreaterThan(5);
      expect(built.mesh.indices.length, template.id).toBeGreaterThan(30);
      expect(built.weightG, template.id).toBeGreaterThan(0.05);
      const stl = meshToStl(built.mesh, template.id);
      expect(stl.byteLength).toBeGreaterThan(84);
    }
  }, 120000);

  it("clamps unsafe sizes and builds a plain band", async () => {
    const design = sanitizeDesign({
      kind: "ring",
      metal: "silver",
      ring: { style: "band", size: 99, bandWidth: 0.2, bandThickness: 0.1, engraving: "Hi!!!" },
    });
    expect(design.ring.size).toBe(13);
    expect(design.ring.bandWidth).toBeGreaterThanOrEqual(1.6);
    expect(design.ring.bandThickness).toBeGreaterThanOrEqual(1.2);
    expect(design.ring.engraving).toBe("Hi");
    const built = await buildPiece(design);
    expect(built.volumeMm3).toBeGreaterThan(20);
  });

  it("builds one design of each piece", async () => {
    for (const kind of ["ring", "necklace", "bracelet", "earrings"] as const) {
      const built = await buildPiece(defaultDesign(kind));
      expect(built.mesh.positions.length).toBeGreaterThan(30);
    }
  });
});
