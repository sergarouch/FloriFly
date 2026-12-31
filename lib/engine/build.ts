import { METALS } from "./catalog";
import { isCutout } from "./cutout";
import { loadKernel, Scope, solidToMesh, type Manifold } from "./kernel";
import { buildBracelet, buildEarrings, buildNecklace, buildRing } from "./pieces";
import { sanitizeDesign } from "./sanitize";
import { loadGlyphsFor } from "./text";
import type { BuildNote, BuiltPiece, ChainPreview, Design, GemInstance } from "./types";

function chainFor(design: Design): ChainPreview | null {
  if (design.kind === "necklace") {
    return {
      style: design.necklace.chain,
      radiusMm: design.necklace.chainMm / 2,
      lengthMm: design.necklace.lengthIn * 25.4,
      linkMm: Math.max(2.4, design.necklace.chainMm * 2.4),
      drape: "necklace",
    };
  }
  if (design.kind === "bracelet" && design.bracelet.style === "charm") {
    return {
      style: "cable",
      radiusMm: 0.7,
      lengthMm: design.bracelet.innerMm * Math.PI,
      linkMm: 3.2,
      drape: "bracelet",
    };
  }
  return null;
}

export async function buildPiece(input: unknown): Promise<BuiltPiece> {
  const design = sanitizeDesign(input);
  const lettering = design.kind === "earrings" ? "" : design[design.kind].engraving;
  const [kernel] = await Promise.all([loadKernel(), loadGlyphsFor(lettering)]);
  const scope = new Scope();
  const notes: BuildNote[] = [];
  try {
    const built: { solid: Manifold; gems: GemInstance[]; anchors?: BuiltPiece["chainAnchors"] } =
      design.kind === "ring"
        ? buildRing(kernel, scope, design, notes)
        : design.kind === "necklace"
          ? buildNecklace(kernel, scope, design, notes)
          : design.kind === "bracelet"
            ? buildBracelet(kernel, scope, design, notes)
            : buildEarrings(kernel, scope, design, notes);

    const status = built.solid.status();
    if (status !== "NoError" || built.solid.isEmpty()) {
      throw new Error(`This combination could not be built (${status}). Adjust the sizes and try again.`);
    }
    const parts = built.solid.decompose();
    for (const part of parts) scope.keep(part);
    if (isCutout(design) && parts.length !== 1) {
      throw new Error(`This name comes out as ${parts.length} separate pieces, so it can't be made as a cut-out. Change the lettering or font, or turn the back plate on.`);
    }
    const allowedParts = design.kind === "earrings" ? 2 : 1;
    if (parts.length > allowedParts) {
      notes.push({ level: "warn", text: "The model separated into extra pieces. Increase thickness where parts meet." });
    }
    const volumeMm3 = built.solid.volume();
    const density = METALS.find((m) => m.id === design.metal)?.density ?? 10.36;
    const mesh = solidToMesh(scope, built.solid);
    const box = built.solid.boundingBox();
    const result: BuiltPiece = {
      mesh,
      gems: built.gems,
      chain: chainFor(design),
      chainAnchors: built.anchors ?? null,
      volumeMm3,
      weightG: (volumeMm3 / 1000) * density,
      bounds: {
        min: [box.min[0], box.min[1], box.min[2]],
        max: [box.max[0], box.max[1], box.max[2]],
      },
      notes,
      printableParts: parts.length,
    };
    scope.release(built.solid);
    built.solid.delete();
    return result;
  } catch (error) {
    scope.release({ delete() {} });
    throw error;
  }
}

export function designFromUnknown(input: unknown): Design {
  return sanitizeDesign(input);
}
