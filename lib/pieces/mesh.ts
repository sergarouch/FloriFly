export type PreviewMesh = {
  positions: Float32Array;
  indices: Uint32Array;
};

const MAGIC = 0x464c4d53; // FLMS

function meshBytes(mesh: PreviewMesh): number {
  return 8 + mesh.positions.byteLength + mesh.indices.byteLength;
}

function writeMesh(buffer: Buffer, offset: number, mesh: PreviewMesh): number {
  buffer.writeUInt32LE(mesh.positions.length, offset);
  buffer.writeUInt32LE(mesh.indices.length, offset + 4);
  Buffer.from(mesh.positions.buffer, mesh.positions.byteOffset, mesh.positions.byteLength).copy(buffer, offset + 8);
  Buffer.from(mesh.indices.buffer, mesh.indices.byteOffset, mesh.indices.byteLength).copy(
    buffer,
    offset + 8 + mesh.positions.byteLength,
  );
  return offset + meshBytes(mesh);
}

function readMesh(buffer: Buffer, offset: number): { mesh: PreviewMesh; next: number } {
  if (offset + 8 > buffer.length) throw new Error("The preview mesh could not be read.");
  const positionCount = buffer.readUInt32LE(offset);
  const indexCount = buffer.readUInt32LE(offset + 4);
  const posBytes = positionCount * 4;
  const indexBytes = indexCount * 4;
  const start = offset + 8;
  if (start + posBytes + indexBytes > buffer.length) throw new Error("The preview mesh could not be read.");
  const positions = new Float32Array(positionCount);
  const indices = new Uint32Array(indexCount);
  new Uint8Array(positions.buffer).set(buffer.subarray(start, start + posBytes));
  new Uint8Array(indices.buffer).set(buffer.subarray(start + posBytes, start + posBytes + indexBytes));
  return { mesh: { positions, indices }, next: start + posBytes + indexBytes };
}

export type PreviewGem = { color: number; mesh: PreviewMesh };

export type PreviewModel = PreviewMesh & { gems: PreviewGem[] };

export const DIAMOND_COLOR = 0xf7fbff;

/** Version 3: magic, 3, metal mesh, gem count, then a color and mesh for each gem group. */
export function encodePreviewMesh(metal: PreviewMesh, gems: PreviewGem[] = []): Buffer {
  const size = gems.reduce((sum, gem) => sum + 4 + meshBytes(gem.mesh), 12 + meshBytes(metal));
  const buffer = Buffer.alloc(size);
  buffer.writeUInt32LE(MAGIC, 0);
  buffer.writeUInt32LE(3, 4);
  let offset = writeMesh(buffer, 8, metal);
  buffer.writeUInt32LE(gems.length, offset);
  offset += 4;
  for (const gem of gems) {
    buffer.writeUInt32LE(gem.color, offset);
    offset = writeMesh(buffer, offset + 4, gem.mesh);
  }
  return buffer;
}

/** Also reads version 2 (metal plus one stone mesh) and the original single-mesh format. */
export function decodePreviewMesh(bytes: Uint8Array): PreviewModel {
  const buffer = Buffer.from(bytes);
  if (buffer.length < 12 || buffer.readUInt32LE(0) !== MAGIC) {
    throw new Error("The preview mesh could not be read.");
  }
  const version = buffer.readUInt32LE(4);
  if (version !== 2 && version !== 3) return { ...readMesh(buffer, 4).mesh, gems: [] };
  const metal = readMesh(buffer, 8);
  const gems: PreviewGem[] = [];
  if (version === 2) {
    const stone = readMesh(buffer, metal.next).mesh;
    if (stone.positions.length > 0) gems.push({ color: DIAMOND_COLOR, mesh: stone });
    return { ...metal.mesh, gems };
  }
  const count = buffer.readUInt32LE(metal.next);
  let offset = metal.next + 4;
  for (let i = 0; i < count; i++) {
    const color = buffer.readUInt32LE(offset);
    const gem = readMesh(buffer, offset + 4);
    gems.push({ color, mesh: gem.mesh });
    offset = gem.next;
  }
  return { ...metal.mesh, gems };
}

type OcctMesh = {
  name?: string;
  color?: number[];
  attributes?: { position?: { array?: number[] } };
  index?: { array?: number[] };
};

const GEM_NAME = /^(gem|stone|diamond|ruby|sapphire|emerald|pearl|amethyst|topaz|garnet|opal|onyx|turquoise|coral|enamel)/i;

function gemColor(mesh: OcctMesh): number {
  if (!mesh.color || mesh.color.length < 3) return DIAMOND_COLOR;
  const [r, g, b] = mesh.color.map((value) => {
    const srgb = value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
    return Math.max(0, Math.min(255, Math.round(srgb * 255)));
  });
  return (r << 16) | (g << 8) | b;
}

/** STEP parts named after a gem become gems, in the color the file gives them. The rest is metal. */
export function modelFromOcct(meshes: OcctMesh[]): PreviewModel {
  const metal = meshes.filter((mesh) => !GEM_NAME.test(mesh.name ?? ""));
  if (metal.length === 0 || metal.length === meshes.length) return { ...meshFromOcct(meshes), gems: [] };
  const groups = new Map<number, OcctMesh[]>();
  for (const mesh of meshes) {
    if (!GEM_NAME.test(mesh.name ?? "")) continue;
    const color = gemColor(mesh);
    groups.set(color, [...(groups.get(color) ?? []), mesh]);
  }
  return {
    ...meshFromOcct(metal),
    gems: [...groups].map(([color, group]) => ({ color, mesh: meshFromOcct(group) })),
  };
}

function meshFromOcct(meshes: OcctMesh[]): PreviewMesh {
  const positions: number[] = [];
  const indices: number[] = [];
  for (const mesh of meshes) {
    const source = mesh.attributes?.position?.array ?? [];
    const index = mesh.index?.array ?? [];
    const offset = positions.length / 3;
    for (const value of source) positions.push(value);
    if (index.length > 0) {
      for (const value of index) indices.push(value + offset);
    } else {
      for (let i = 0; i < source.length / 3; i++) indices.push(offset + i);
    }
  }
  if (positions.length < 9 || indices.length < 3) {
    throw new Error("The model did not contain a usable mesh.");
  }
  return { positions: Float32Array.from(positions), indices: Uint32Array.from(indices) };
}
