import { DIAMOND_COLOR, modelFromOcct, type PreviewMesh, type PreviewModel } from "./mesh";

const MAX_MODEL_BYTES = 20 * 1024 * 1024;

function extension(name: string): string {
  const match = name.toLowerCase().match(/\.([a-z0-9]+)$/);
  return match?.[1] ?? "";
}

function readStl(bytes: Uint8Array): PreviewMesh {
  const buffer = Buffer.from(bytes);
  const ascii = buffer.subarray(0, 5).toString("ascii").toLowerCase() === "solid" && buffer.includes(Buffer.from("facet"));
  if (!ascii && buffer.length >= 84) {
    const triangles = buffer.readUInt32LE(80);
    if (84 + triangles * 50 === buffer.length) {
      const positions = new Float32Array(triangles * 9);
      const indices = new Uint32Array(triangles * 3);
      for (let i = 0; i < triangles; i++) {
        const base = 84 + i * 50 + 12;
        for (let v = 0; v < 9; v++) positions[i * 9 + v] = buffer.readFloatLE(base + v * 4);
        indices[i * 3] = i * 3;
        indices[i * 3 + 1] = i * 3 + 1;
        indices[i * 3 + 2] = i * 3 + 2;
      }
      return { positions, indices };
    }
  }
  const text = buffer.toString("utf8");
  const positions: number[] = [];
  const pattern = /vertex\s+([^\s]+)\s+([^\s]+)\s+([^\s]+)/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    positions.push(Number(match[1]), Number(match[2]), Number(match[3]));
  }
  if (positions.length < 9) throw new Error("The STL model could not be read.");
  const indices = new Uint32Array(positions.length / 3);
  for (let i = 0; i < indices.length; i++) indices[i] = i;
  return { positions: Float32Array.from(positions), indices };
}

export async function previewFromModel(name: string, bytes: Uint8Array): Promise<PreviewModel> {
  if (bytes.byteLength === 0) throw new Error("The model file is empty.");
  if (bytes.byteLength > MAX_MODEL_BYTES) throw new Error("The model is larger than 20 MB.");
  const ext = extension(name);
  if (ext === "stl") return { ...readStl(bytes), gems: [] };
  if (ext !== "step" && ext !== "stp") throw new Error("Import a STEP or STL model.");

  const occtimportjs = (await import("occt-import-js")).default;
  const occt = await occtimportjs();
  const result = occt.ReadStepFile(bytes, {
    linearUnit: "millimeter",
    linearDeflectionType: "absolute_value",
    linearDeflection: 0.03,
    angularDeflection: 0.45,
  }) as {
    success?: boolean;
    meshes?: { name?: string; color?: number[]; attributes?: { position?: { array?: number[] } }; index?: { array?: number[] } }[];
  };
  if (!result?.success || !result.meshes?.length) throw new Error("The STEP model could not be read.");
  return modelFromOcct(result.meshes);
}

/** Adds a separate stone file to a model. A file without named gem parts is drawn as diamond. */
export async function withStones(model: PreviewModel, name: string, bytes: Uint8Array): Promise<PreviewModel> {
  const stone = await previewFromModel(name, bytes);
  const { positions, indices } = stone;
  return { ...model, gems: [...model.gems, { color: DIAMOND_COLOR, mesh: { positions, indices } }, ...stone.gems] };
}
