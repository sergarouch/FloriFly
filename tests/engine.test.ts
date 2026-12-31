import { describe, expect, it } from "vitest";
import { TEMPLATES, defaultDesign } from "../lib/engine/catalog";
import { buildPiece } from "../lib/engine/build";
import { meshToStl } from "../lib/engine/stl";
import { sanitizeDesign } from "../lib/engine/sanitize";
import { designSpecs, designTitle } from "../lib/engine/describe";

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

function cutout(engraving: string, extra: Record<string, unknown> = {}, metal = "silver") {
  return {
    kind: "necklace",
    metal,
    necklace: { style: "nameplate", backPlate: false, engraving, font: "script", letterMm: 10, ...extra },
  };
}

function stlTriangles(stl: Uint8Array) {
  return new DataView(stl.buffer).getUint32(80, true);
}

describe("cut-out names", () => {
  it.each([
    ["Florifly", "script"],
    ["Florifly", "brush"],
    ["Florifly", "serif"],
    ["Florifly", "sans"],
    ["Ֆլորիֆլայ", "armenian-serif"],
    ["Ֆլորիֆլայ", "armenian-sans"],
  ])("builds %s in %s as one solid at every letter height", async (text, font) => {
    for (const letterMm of [8, 10, 12]) {
      const built = await buildPiece(cutout(text, { font, letterMm }));
      expect(built.printableParts, `${letterMm} mm`).toBe(1);
      expect(built.chainAnchors).not.toBeNull();
      expect(stlTriangles(meshToStl(built.mesh))).toBe(built.mesh.indices.length / 3);
    }
  });

  it("is 1.2 mm thick in silver and 1.0 mm in gold, and weighs less than a plate", async () => {
    const depth = (b: Awaited<ReturnType<typeof buildPiece>>) => b.bounds.max[2] - b.bounds.min[2];
    const silver = await buildPiece(cutout("Florifly"));
    const gold = await buildPiece(cutout("Florifly", {}, "gold"));
    const plate = await buildPiece(cutout("Florifly", { backPlate: true, pendantW: 28, pendantH: 12 }));
    expect(depth(silver)).toBeCloseTo(1.2, 2);
    expect(depth(gold)).toBeCloseTo(1, 1);
    expect(silver.weightG).toBeLessThan(plate.weightG);
  });

  it("defaults to a letter height that builds Florifly in script without warnings", async () => {
    const { letterMm } = defaultDesign("necklace").necklace;
    expect(letterMm).toBe(12);
    for (const metal of ["silver", "gold"] as const) {
      const built = await buildPiece(cutout("Florifly", { letterMm }, metal));
      expect(built.printableParts).toBe(1);
      expect(built.notes.filter((note) => note.level === "warn")).toEqual([]);
    }
  });

  it("adds the bar when script letters do not join", async () => {
    const built = await buildPiece(cutout("Anna"));
    expect(built.printableParts).toBe(1);
    expect(built.notes.some((note) => note.level === "warn" && note.text.includes("bar was added"))).toBe(true);
    const joined = await buildPiece(cutout("Florifly"));
    expect(joined.notes.some((note) => note.text.includes("bar was added"))).toBe(false);
  });

  it("refuses names that are too short, too long, or in separate pieces", async () => {
    await expect(buildPiece(cutout("Al"))).rejects.toThrow(/3 to 10 characters/);
    await expect(buildPiece(cutout("Alexandrina"))).rejects.toThrow(/3 to 10 characters/);
    await expect(buildPiece(cutout("Li-Ann", { font: "sans" }))).rejects.toThrow(/separate pieces/);
  });

  it("keeps the option to nameplates, clamps the height, and turns hollow back off", () => {
    const pendant = sanitizeDesign({ kind: "necklace", necklace: { style: "pendant", backPlate: false } });
    expect(pendant.necklace.backPlate).toBe(true);
    const name = sanitizeDesign(cutout("Florifly", { letterMm: 99, hollowBack: true, pendantT: 2 }));
    expect(name.necklace.backPlate).toBe(false);
    expect(name.necklace.letterMm).toBe(12);
    expect(name.necklace.hollowBack).toBe(false);
    expect(designTitle(name)).toBe("Cut-out name necklace");
    expect(designSpecs(name)).toContainEqual(["Letter height", "12.0 mm"]);
    // Orders saved before this option existed keep their plate.
    expect(sanitizeDesign({ kind: "necklace", necklace: { style: "nameplate" } }).necklace.backPlate).toBe(true);
  });
});

describe("Armenian lettering", () => {
  const text = "Ֆլորիֆլայ";

  it("keeps Armenian text and picks a font that can draw it, on every lettered piece", () => {
    for (const kind of ["ring", "necklace", "bracelet"] as const) {
      const design = sanitizeDesign({ kind, [kind]: { engraving: `${text} \uFB13`, font: "sans" } });
      expect(design[kind].engraving).toBe(`${text} \uFB13`);
      expect(design[kind].font).toBe("armenian-sans");
      const back = sanitizeDesign({ kind, [kind]: { engraving: "Ani", font: design[kind].font } });
      expect(back[kind].font).toBe("sans");
    }
  });

  it("raises Armenian letters on a back plate", async () => {
    const plate = { style: "nameplate", pendantW: 28, pendantH: 9, font: "armenian-serif" };
    const plain = await buildPiece({ kind: "necklace", metal: "silver", necklace: plate });
    const lettered = await buildPiece({ kind: "necklace", metal: "silver", necklace: { ...plate, engraving: text } });
    expect(lettered.printableParts).toBe(1);
    expect(lettered.volumeMm3).toBeGreaterThan(plain.volumeMm3 + 5);
    // The letters shrink to stay on the plate.
    expect(lettered.bounds.max[0]).toBeCloseTo(plain.bounds.max[0], 3);
    expect(lettered.notes.some((note) => note.level === "warn")).toBe(false);
  });

  it("says when the font has no such letter instead of leaving it out silently", async () => {
    const plate = await buildPiece({ kind: "necklace", necklace: { style: "nameplate", engraving: `${text}\u0530` } });
    expect(plate.notes.some((note) => note.level === "warn" && note.text.includes("can't draw"))).toBe(true);
    await expect(buildPiece(cutout("Անի\u0530"))).rejects.toThrow(/can't draw/);
  });
});
