export type PreviewMesh = {
  positions: Float32Array;
  indices: Uint32Array;
};

const MAGIC = 0x464c4d53; // FLMS

export function encodePreviewMesh(mesh: PreviewMesh): Buffer {
  const buffer = Buffer.alloc(12 + mesh.positions.byteLength + mesh.indices.byteLength);
  buffer.writeUInt32LE(MAGIC, 0);
  buffer.writeUInt32LE(mesh.positions.length, 4);
  buffer.writeUInt32LE(mesh.indices.length, 8);
  Buffer.from(mesh.positions.buffer, mesh.positions.byteOffset, mesh.positions.byteLength).copy(buffer, 12);
  Buffer.from(mesh.indices.buffer, mesh.indices.byteOffset, mesh.indices.byteLength).copy(
    buffer,
    12 + mesh.positions.byteLength,
  );
  return buffer;
}

export function decodePreviewMesh(bytes: Uint8Array): PreviewMesh {
  const buffer = Buffer.from(bytes);
  if (buffer.length < 12 || buffer.readUInt32LE(0) !== MAGIC) {
    throw new Error("The preview mesh could not be read.");
  }
  const positionCount = buffer.readUInt32LE(4);
  const indexCount = buffer.readUInt32LE(8);
  const positions = new Float32Array(positionCount);
  const indices = new Uint32Array(indexCount);
  const posBytes = positionCount * 4;
  new Uint8Array(positions.buffer).set(buffer.subarray(12, 12 + posBytes));
  new Uint8Array(indices.buffer).set(buffer.subarray(12 + posBytes, 12 + posBytes + indexCount * 4));
  return { positions, indices };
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
