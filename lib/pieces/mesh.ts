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

export function encodePreviewMesh(mesh: PreviewMesh, stone?: PreviewMesh | null): Buffer {
  const stoneMesh = stone && stone.positions.length >= 9 ? stone : null;
  const buffer = Buffer.alloc(8 + meshBytes(mesh) + (stoneMesh ? meshBytes(stoneMesh) : 8));
  buffer.writeUInt32LE(MAGIC, 0);
  buffer.writeUInt32LE(2, 4);
  let offset = writeMesh(buffer, 8, mesh);
  if (stoneMesh) writeMesh(buffer, offset, stoneMesh);
  else {
    buffer.writeUInt32LE(0, offset);
    buffer.writeUInt32LE(0, offset + 4);
  }
  return buffer;
}

export function decodePreviewMesh(bytes: Uint8Array): PreviewMesh & { stone: PreviewMesh | null } {
  const buffer = Buffer.from(bytes);
  if (buffer.length < 12 || buffer.readUInt32LE(0) !== MAGIC) {
    throw new Error("The preview mesh could not be read.");
  }
  const marker = buffer.readUInt32LE(4);
  if (marker !== 2) {
    const legacy = readMesh(buffer, 4);
    return { ...legacy.mesh, stone: null };
  }
  const metal = readMesh(buffer, 8);
  if (metal.next + 8 > buffer.length) return { ...metal.mesh, stone: null };
  const stoneCount = buffer.readUInt32LE(metal.next);
  if (stoneCount === 0) return { ...metal.mesh, stone: null };
  const stone = readMesh(buffer, metal.next);
  return { ...metal.mesh, stone: stone.mesh };
}

export function meshFromOcct(meshes: { attributes?: { position?: { array?: number[] } }; index?: { array?: number[] } }[]): PreviewMesh {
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
