import { unzipSync } from "fflate";
import { sanitizePieceParams, validatePieceParams, type PieceParams } from "./schema";

const MAX_PACKAGE_BYTES = 22 * 1024 * 1024;

export type ImportedPackage = {
  params: PieceParams;
  modelName: string;
  modelBytes: Uint8Array;
  stoneName: string | null;
  stoneBytes: Uint8Array | null;
};

function baseName(path: string): string {
  return path.split("/").filter(Boolean).pop() ?? path;
}

export function readPiecePackage(bytes: Uint8Array): ImportedPackage {
  if (bytes.byteLength > MAX_PACKAGE_BYTES) throw new Error("The package is larger than 22 MB.");
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes);
  } catch {
    throw new Error("The package could not be opened. Import a zip with piece.json and the model.");
  }
  const entries = Object.entries(files).filter(([name]) => !name.endsWith("/") && !baseName(name).startsWith("."));
  const jsonEntry = entries.find(([name]) => baseName(name).toLowerCase() === "piece.json");
  if (!jsonEntry) throw new Error("The package is missing piece.json.");
  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(jsonEntry[1]));
  } catch {
    throw new Error("piece.json is not valid JSON.");
  }
  const params = sanitizePieceParams(parsed);
  const problem = validatePieceParams(params);
  if (problem) throw new Error(problem);
  const wanted = params.model.toLowerCase();
  const modelEntry =
    entries.find(([name]) => baseName(name).toLowerCase() === wanted) ??
    entries.find(([name]) => /\.(step|stp|stl)$/i.test(baseName(name)));
  if (!modelEntry) throw new Error("The package is missing the STEP or STL model.");
  const stoneWanted = params.stone.toLowerCase();
  const stoneEntry = stoneWanted
    ? entries.find(([name]) => baseName(name).toLowerCase() === stoneWanted)
    : undefined;
  if (stoneWanted && !stoneEntry) throw new Error("The package is missing the stone model.");
  if (stoneEntry && !/\.(step|stp|stl)$/i.test(baseName(stoneEntry[0]))) {
    throw new Error("The stone model must be a STEP or STL file.");
  }
  return {
    params,
    modelName: baseName(modelEntry[0]),
    modelBytes: modelEntry[1],
    stoneName: stoneEntry ? baseName(stoneEntry[0]) : null,
    stoneBytes: stoneEntry ? stoneEntry[1] : null,
  };
}
