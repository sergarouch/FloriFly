import * as THREE from "three";
import type { StoneCut } from "@/lib/engine/types";

const CUT_SCALE: Record<StoneCut, [number, number]> = {
  round: [1, 1],
  oval: [1, 1.34],
  princess: [1, 1],
  emerald: [0.78, 1.12],
  pear: [0.92, 1.42],
  marquise: [0.72, 1.68],
  cushion: [1.02, 1.02],
};

function pushTri(out: number[], a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) {
  out.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z);
}

function ring(count: number, radius: number, y: number, twist = 0): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < count; i++) {
    const a = twist + (i / count) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * radius, y, Math.sin(a) * radius));
  }
  return pts;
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

/** Round brilliant: table, stars, bezels, upper and lower girdle facets, pavilion mains. Y is the optical axis. */
function brilliantPositions(mm: number): number[] {
  const radius = mm * 0.5;
  const tableR = radius * 0.56;
  const crown = mm * 0.162;
  const pavilion = mm * 0.431;
  const girdle = mm * 0.016;
  const table = ring(8, tableR, crown, Math.PI / 8);
  const star = ring(8, radius * 0.72, crown * 0.52, 0);
  const girdleMain = ring(8, radius, girdle, Math.PI / 8);
  const girdleHalf = ring(8, radius, girdle, 0);
  const girdleLowMain = ring(8, radius, -girdle, Math.PI / 8);
  const girdleLowHalf = ring(8, radius, -girdle, 0);
  const pavilionMain = ring(8, radius * 0.42, -pavilion * 0.62, Math.PI / 8);
  const pavilionHalf = ring(8, radius * 0.42, -pavilion * 0.62, 0);
  const culet = new THREE.Vector3(0, -pavilion, 0);
  const positions: number[] = [];

  fan(positions, new THREE.Vector3(0, crown, 0), table);

  for (let i = 0; i < 8; i++) {
    const next = (i + 1) % 8;
    const prev = (i + 7) % 8;
    // Star facet sits between two table corners.
    pushTri(positions, table[i], star[next], table[next]);
    // Kite / bezel facet.
    pushTri(positions, table[i], star[i], girdleMain[i]);
    pushTri(positions, table[i], girdleMain[i], star[next]);
    // Upper girdle facets.
    pushTri(positions, star[i], girdleHalf[i], girdleMain[i]);
    pushTri(positions, star[i], girdleMain[prev], girdleHalf[i]);
    // Girdle wall.
    pushTri(positions, girdleMain[i], girdleLowMain[i], girdleHalf[next]);
    pushTri(positions, girdleHalf[next], girdleLowMain[i], girdleLowHalf[next]);
    pushTri(positions, girdleHalf[i], girdleLowHalf[i], girdleMain[i]);
    pushTri(positions, girdleMain[i], girdleLowHalf[i], girdleLowMain[i]);
    // Lower girdle facets. Each pavilion point lines up with the girdle point above it.
    pushTri(positions, girdleLowHalf[i], pavilionHalf[i], girdleLowMain[i]);
    pushTri(positions, girdleLowMain[i], pavilionHalf[i], pavilionMain[i]);
    pushTri(positions, girdleLowMain[i], pavilionMain[i], girdleLowHalf[next]);
    pushTri(positions, girdleLowHalf[next], pavilionMain[i], pavilionHalf[next]);
    // Pavilion closes on the culet.
    pushTri(positions, pavilionHalf[i], culet, pavilionMain[i]);
    pushTri(positions, pavilionMain[i], culet, pavilionHalf[next]);
  }
  return positions;
}

function princessPositions(mm: number): number[] {
  const radius = mm * 0.5;
  const table = radius * 0.62;
  const crown = mm * 0.14;
  const pavilion = mm * 0.4;
  const twist = Math.PI / 4;
  const positions: number[] = [];
  const tableRing = ring(8, table, crown, twist);
  const crownBreak = ring(8, radius * 0.82, crown * 0.42, twist);
  const girdle = ring(8, radius, mm * 0.02, twist);
  const girdleLow = ring(8, radius, -mm * 0.02, twist);
  const pavilionBreak = ring(8, radius * 0.46, -pavilion * 0.55, twist);
  fan(positions, new THREE.Vector3(0, crown, 0), tableRing);
  band(positions, tableRing, crownBreak);
  band(positions, crownBreak, girdle);
  band(positions, girdle, girdleLow);
  band(positions, girdleLow, pavilionBreak);
  fan(positions, new THREE.Vector3(0, -pavilion, 0), pavilionBreak, true);
  return positions;
}

function rectRing(width: number, depth: number, y: number, cut: number): THREE.Vector3[] {
  const hw = width / 2;
  const hd = depth / 2;
  const c = Math.min(cut, hw * 0.45, hd * 0.45);
  return [
    new THREE.Vector3(hw, y, hd - c),
    new THREE.Vector3(hw - c, y, hd),
    new THREE.Vector3(-hw + c, y, hd),
    new THREE.Vector3(-hw, y, hd - c),
    new THREE.Vector3(-hw, y, -hd + c),
    new THREE.Vector3(-hw + c, y, -hd),
    new THREE.Vector3(hw - c, y, -hd),
    new THREE.Vector3(hw, y, -hd + c),
  ];
}

function emeraldPositions(mm: number): number[] {
  const width = mm;
  const depth = mm * 1.28;
  const crown = mm * 0.13;
  const pavilion = mm * 0.36;
  const positions: number[] = [];
  const table = rectRing(width * 0.62, depth * 0.62, crown, mm * 0.08);
  const step = rectRing(width * 0.8, depth * 0.8, crown * 0.48, mm * 0.1);
  const girdle = rectRing(width, depth, mm * 0.018, mm * 0.12);
  const girdleLow = rectRing(width, depth, -mm * 0.018, mm * 0.12);
  const pav = rectRing(width * 0.42, depth * 0.42, -pavilion * 0.62, mm * 0.06);
  const culet = rectRing(width * 0.12, depth * 0.16, -pavilion, mm * 0.02);
  fan(positions, new THREE.Vector3(0, crown, 0), table);
  band(positions, table, step);
  band(positions, step, girdle);
  band(positions, girdle, girdleLow);
  band(positions, girdleLow, pav);
  band(positions, pav, culet);
  fan(positions, new THREE.Vector3(0, -pavilion, 0), culet, true);
  return positions;
}

function cutPositions(mm: number, cut: StoneCut): number[] {
  if (cut === "princess") return princessPositions(mm);
  if (cut === "emerald") return emeraldPositions(mm);
  return brilliantPositions(mm);
}

function signedVolume(positions: number[]): number {
  let volume = 0;
  for (let i = 0; i < positions.length; i += 9) {
    const ax = positions[i];
    const ay = positions[i + 1];
    const az = positions[i + 2];
    const bx = positions[i + 3];
    const by = positions[i + 4];
    const bz = positions[i + 5];
    const cx = positions[i + 6];
    const cy = positions[i + 7];
    const cz = positions[i + 8];
    volume += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }
  return volume;
}

function outward(positions: number[]): number[] {
  if (signedVolume(positions) >= 0) return positions;
  const flipped: number[] = [];
  for (let i = 0; i < positions.length; i += 9) {
    flipped.push(
      positions[i],
      positions[i + 1],
      positions[i + 2],
      positions[i + 6],
      positions[i + 7],
      positions[i + 8],
      positions[i + 3],
      positions[i + 4],
      positions[i + 5],
    );
  }
  return flipped;
}

/** Faceted stone with the table facing +Z, sized to the given millimeter width. */
export function brilliantGeometry(cut: StoneCut, mm: number): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(outward(cutPositions(mm, cut)), 3));
  if (cut !== "princess" && cut !== "emerald") {
    const [sx, sz] = CUT_SCALE[cut];
    geo.scale(sx, 1, sz);
    if (cut === "pear" || cut === "marquise" || cut === "cushion") {
      const pos = geo.getAttribute("position");
      const span = mm * 0.5 * sz;
      for (let i = 0; i < pos.count; i++) {
        const along = pos.getZ(i) / Math.max(span, 0.001);
        let taper = 1;
        if (cut === "pear") taper = 0.58 + 0.42 * ((1 - along) / 2);
        if (cut === "marquise") taper = 0.32 + 0.68 * (1 - Math.min(1, Math.abs(along)));
        if (cut === "cushion") {
          const angle = Math.atan2(pos.getZ(i), pos.getX(i));
          taper = 0.92 + 0.08 * Math.cos(angle * 4);
        }
        pos.setX(i, pos.getX(i) * taper);
      }
      pos.needsUpdate = true;
    }
  }
  geo.rotateX(Math.PI / 2);
  const flat = geo.index ? geo.toNonIndexed() : geo;
  // Tapering and the axis swap can reverse a face. Rebuild outward winding from the finished mesh.
  const positions = Array.from(flat.getAttribute("position").array as ArrayLike<number>);
  flat.setAttribute("position", new THREE.Float32BufferAttribute(outward(positions), 3));
  flat.computeVertexNormals();
  flat.computeBoundingSphere();
  return flat;
}

export function stoneOptics(kind: string): {
  ior: number;
  dispersion: number;
  absorption: [number, number, number];
  bounces: number;
} {
  // Absorption is per millimeter of path inside the stone. Colored stones soak up
  // the channels they do not transmit, so the pavilion reads darker than the table.
  if (kind === "diamond") return { ior: 2.417, dispersion: 0.022, absorption: [0.018, 0.014, 0.01], bounces: 5 };
  if (kind === "sapphire") return { ior: 1.77, dispersion: 0.006, absorption: [0.55, 0.38, 0.05], bounces: 4 };
  if (kind === "pink-sapphire") return { ior: 1.77, dispersion: 0.01, absorption: [0.05, 0.78, 0.32], bounces: 4 };
  if (kind === "ruby") return { ior: 1.77, dispersion: 0.006, absorption: [0.045, 0.95, 0.72], bounces: 4 };
  if (kind === "emerald") return { ior: 1.58, dispersion: 0.004, absorption: [0.62, 0.08, 0.46], bounces: 4 };
  return { ior: 1.5, dispersion: 0, absorption: [0.02, 0.02, 0.025], bounces: 3 };
}
