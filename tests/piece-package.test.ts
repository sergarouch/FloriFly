import { readFileSync } from "node:fs";
import { zipSync, strToU8 } from "fflate";
import { describe, expect, it } from "vitest";
import { DIAMOND_COLOR, decodePreviewMesh, encodePreviewMesh, modelFromOcct } from "../lib/pieces/mesh";
import { previewFromModel } from "../lib/pieces/model";
import { readPiecePackage } from "../lib/pieces/package";
import { RING_PACKAGE_EXAMPLE, sanitizePieceParams, validatePieceParams } from "../lib/pieces/schema";

describe("piece package", () => {
  it("reads a ring package and rejects a missing model", () => {
    const zip = zipSync({
      "piece.json": strToU8(JSON.stringify(RING_PACKAGE_EXAMPLE)),
      "model.stl": strToU8("solid ring\nendsolid ring\n"),
    });
    const imported = readPiecePackage(zip);
    expect(imported.params.name).toBe("Ridgewood Band");
    expect(imported.params.sizes).toHaveLength(3);
    expect(imported.params.quantity).toBe(1);
    expect(imported.modelName).toBe("model.stl");
    expect(imported.stoneName).toBeNull();

    const missing = zipSync({ "piece.json": strToU8(JSON.stringify(RING_PACKAGE_EXAMPLE)) });
    expect(() => readPiecePackage(missing)).toThrow(/model/);
  });

  it("reads an optional stone model", () => {
    const zip = zipSync({
      "piece.json": strToU8(JSON.stringify({ ...RING_PACKAGE_EXAMPLE, model: "model.stl", stone: "stone.stl" })),
      "model.stl": strToU8("solid ring\nendsolid ring\n"),
      "stone.stl": strToU8("solid stone\nendsolid stone\n"),
    });
    const imported = readPiecePackage(zip);
    expect(imported.stoneName).toBe("stone.stl");
    expect(imported.params.stone).toBe("stone.stl");
  });

  it("requires a name, price, and size", () => {
    const params = sanitizePieceParams({ name: "A", priceUsd: 0, sizes: [] });
    expect(validatePieceParams(params)).toBeTruthy();
  });
});

function occtPart(name: string, x: number, color?: number[]) {
  return { name, color, attributes: { position: { array: [x, 0, 0, x + 1, 0, 0, x, 1, 0] } }, index: { array: [0, 1, 2] } };
}

describe("preview gems", () => {
  it("splits STEP parts named after gems from the metal, one group per color", () => {
    const model = modelFromOcct([
      occtPart("metal", 0),
      occtPart("ruby-1", 2, [1, 0, 0]),
      occtPart("ruby-2", 4, [1, 0, 0]),
      occtPart("diamond-1", 6),
      occtPart("enamel-1", 8, [0, 0.4, 0.2]),
    ]);
    expect(model.positions).toHaveLength(9);
    expect(model.gems.map((gem) => gem.mesh.positions.length)).toEqual([18, 9, 9]);
    const enamel = model.gems[2].color;
    expect((enamel >> 8) & 0xff).toBeGreaterThan(enamel >> 16);
    expect((enamel >> 8) & 0xff).toBeGreaterThan(enamel & 0xff);
    const stored = decodePreviewMesh(encodePreviewMesh(model, model.gems));
    expect(stored).toEqual(model);
  });

  it("draws a file with no named gems as metal", () => {
    expect(modelFromOcct([occtPart("band", 0), occtPart("prong", 2)]).gems).toEqual([]);
  });

  it("still reads previews saved before gem colors", () => {
    const { positions, indices } = modelFromOcct([occtPart("metal", 0)]);
    const mesh = (x: number) => {
      const head = Buffer.alloc(8);
      head.writeUInt32LE(positions.length, 0);
      head.writeUInt32LE(indices.length, 4);
      const moved = positions.map((value, i) => (i % 3 === 0 ? value + x : value));
      return Buffer.concat([head, Buffer.from(moved.buffer), Buffer.from(indices.buffer)]);
    };
    const words = (...values: number[]) => Buffer.from(Uint32Array.from(values).buffer);
    const magic = 0x464c4d53;
    expect(decodePreviewMesh(Buffer.concat([words(magic), mesh(0)])).gems).toEqual([]);
    expect(decodePreviewMesh(Buffer.concat([words(magic, 2), mesh(0), words(0, 0)])).gems).toEqual([]);
    const withStone = decodePreviewMesh(Buffer.concat([words(magic, 2), mesh(0), mesh(5)]));
    expect(withStone.gems).toHaveLength(1);
    expect(withStone.gems[0].color).toBe(DIAMOND_COLOR);
    expect(withStone.gems[0].mesh.positions[0]).toBe(5);
  });

  it("imports the fluted trio sample with ruby beads and diamonds", async () => {
    const pack = readPiecePackage(new Uint8Array(readFileSync("samples/fluted-trio-ring.zip")));
    const model = await previewFromModel(pack.modelName, pack.modelBytes);
    expect(pack.params.published).toBe(false);
    expect(model.positions.length).toBeGreaterThan(0);
    expect(model.gems).toHaveLength(2);
    const [ruby] = model.gems;
    expect(ruby.color >> 16).toBeGreaterThan(2 * (ruby.color & 0xff));
  }, 60000);
});
