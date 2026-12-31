import { zipSync, strToU8 } from "fflate";
import { describe, expect, it } from "vitest";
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
    expect(imported.modelName).toBe("model.stl");

    const missing = zipSync({ "piece.json": strToU8(JSON.stringify(RING_PACKAGE_EXAMPLE)) });
    expect(() => readPiecePackage(missing)).toThrow(/model/);
  });

  it("requires a name, price, and size", () => {
    const params = sanitizePieceParams({ name: "A", priceUsd: 0, sizes: [] });
    expect(validatePieceParams(params)).toBeTruthy();
  });
});
