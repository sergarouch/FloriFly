import * as THREE from "three";
import type { StoneCut } from "@/lib/engine/types";

const CUT_SCALE: Record<StoneCut, [number, number]> = {
  round: [1, 1],
  oval: [1, 1.32],
  princess: [1.05, 1.05],
  emerald: [0.92, 1.22],
  pear: [0.92, 1.38],
  marquise: [0.72, 1.62],
  cushion: [1.04, 1.04],
};

function ring(count: number, radius: number, y: number, twist = 0): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < count; i++) {
    const a = twist + (i / count) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * radius, y, Math.sin(a) * radius));
  }
  return pts;
}

function pushTri(out: number[], a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) {
  out.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z);
}

function fan(out: number[], center: THREE.Vector3, rim: THREE.Vector3[], flip = false) {
  for (let i = 0; i < rim.length; i++) {
    const a = rim[i];
    const b = rim[(i + 1) % rim.length];
    if (flip) pushTri(out, center, b, a);
    else pushTri(out, center, a, b);
  }
}

function band(out: number[], lower: THREE.Vector3[], upper: THREE.Vector3[], flip = false) {
  for (let i = 0; i < lower.length; i++) {
    const j = (i + 1) % lower.length;
    if (flip) {
      pushTri(out, lower[i], upper[j], upper[i]);
      pushTri(out, lower[i], lower[j], upper[j]);
    } else {
      pushTri(out, lower[i], upper[i], upper[j]);
      pushTri(out, lower[i], upper[j], lower[j]);
    }
  }
}

/** Faceted stone with the table facing +Z, sized to the given millimeter width. */
export function brilliantGeometry(cut: StoneCut, mm: number): THREE.BufferGeometry {
  const segments = cut === "princess" || cut === "emerald" || cut === "cushion" ? 8 : 16;
  const [sx, sz] = CUT_SCALE[cut];
  const girdle = mm * 0.5;
  const table = girdle * (cut === "emerald" ? 0.62 : 0.54);
  const crown = mm * 0.16;
  const pavilion = mm * 0.43;
  const positions: number[] = [];

  const girdleLow = ring(segments, girdle, -mm * 0.015);
  const girdleHigh = ring(segments, girdle, mm * 0.015);
  const crownBreak = ring(segments, girdle * 0.78, crown * 0.45, Math.PI / segments);
  const tableRing = ring(segments, table, crown);
  const pavilionBreak = ring(segments, girdle * 0.42, -pavilion * 0.55, Math.PI / segments);
  const tableCenter = new THREE.Vector3(0, crown, 0);
  const culet = new THREE.Vector3(0, -pavilion, 0);

  fan(positions, tableCenter, tableRing);
  band(positions, tableRing, crownBreak);
  band(positions, crownBreak, girdleHigh);
  band(positions, girdleHigh, girdleLow);
  band(positions, girdleLow, pavilionBreak, true);
  fan(positions, culet, pavilionBreak, true);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  geo.scale(sx, 1, sz);
  if (cut === "pear" || cut === "marquise") {
    const pos = geo.getAttribute("position");
    for (let i = 0; i < pos.count; i++) {
      const along = pos.getZ(i) / (girdle * sz);
      const taper = cut === "pear" ? 0.58 + 0.42 * ((1 - along) / 2) : 0.35 + 0.65 * (1 - Math.min(1, Math.abs(along)));
      pos.setX(i, pos.getX(i) * taper);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }
  geo.rotateX(Math.PI / 2);
  geo.computeBoundingSphere();
  return geo;
}

export function stoneOptics(kind: string): { ior: number; dispersion: number; attenuation: string } {
  if (kind === "diamond") return { ior: 2.42, dispersion: 0.04, attenuation: "#ffffff" };
  if (kind === "sapphire" || kind === "pink-sapphire") return { ior: 1.77, dispersion: 0.018, attenuation: "#d7e4ff" };
  if (kind === "ruby") return { ior: 1.77, dispersion: 0.018, attenuation: "#ffd0d8" };
  if (kind === "emerald") return { ior: 1.58, dispersion: 0.014, attenuation: "#d4f5e4" };
  return { ior: 1.53, dispersion: 0, attenuation: "#fff8f0" };
}
