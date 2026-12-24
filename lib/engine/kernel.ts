import Module from "manifold-3d";
import type { CrossSection, Manifold, ManifoldToplevel, SimplePolygon, Vec2, Vec3 } from "manifold-3d";

export type Kernel = ManifoldToplevel;

let kernelPromise: Promise<Kernel> | null = null;

export function loadKernel(): Promise<Kernel> {
  if (!kernelPromise) {
    kernelPromise = (async () => {
      const wasm =
        typeof window === "undefined"
          ? undefined
          : { locateFile: () => "/manifold.wasm" };
      const kernel = await Module(wasm);
      kernel.setup();
      return kernel;
    })();
  }
  return kernelPromise;
}

export class Scope {
  private items: { delete: () => void }[] = [];
  keep<T extends { delete: () => void }>(item: T): T {
    this.items.push(item);
    return item;
  }
  release(result: { delete: () => void }) {
    for (const item of this.items) {
      if (item !== result) {
        try {
          item.delete();
        } catch {
          /* already freed */
        }
      }
    }
    this.items = [];
  }
}

export function unionAll(kernel: Kernel, scope: Scope, parts: Manifold[]): Manifold {
  const live = parts.filter((p) => !p.isEmpty());
  if (live.length === 0) return scope.keep(kernel.Manifold.cube([0.2, 0.2, 0.2], true));
  if (live.length === 1) return live[0];
  return scope.keep(kernel.Manifold.union(live));
}

export function ccw(poly: SimplePolygon): SimplePolygon {
  let sum = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    sum += x1 * y2 - x2 * y1;
  }
  return sum < 0 ? [...poly].reverse() : poly;
}

export function circlePoly(radius: number, segments: number, cx = 0, cy = 0): SimplePolygon {
  const pts: SimplePolygon = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * radius, cy + Math.sin(a) * radius]);
  }
  return pts;
}

export function roundedRect(w: number, h: number, r: number, segments = 8): SimplePolygon {
  const hw = w / 2;
  const hh = h / 2;
  const rr = Math.min(r, hw - 0.05, hh - 0.05);
  const pts: SimplePolygon = [];
  const corners: [number, number, number][] = [
    [hw - rr, hh - rr, 0],
    [-hw + rr, hh - rr, Math.PI / 2],
    [-hw + rr, -hh + rr, Math.PI],
    [hw - rr, -hh + rr, (Math.PI * 3) / 2],
  ];
  for (const [cx, cy, start] of corners) {
    for (let i = 0; i <= segments; i++) {
      const a = start + (i / segments) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
  }
  return pts;
}

export function heartPoly(w: number, h: number, segments = 48): SimplePolygon {
  const pts: SimplePolygon = [];
  for (let i = 0; i < segments; i++) {
    const t = (i / segments) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    pts.push([(x / 32) * w, (y / 30) * h]);
  }
  return pts;
}

export function teardropPoly(w: number, h: number, segments = 40): SimplePolygon {
  const pts: SimplePolygon = [];
  for (let i = 0; i < segments; i++) {
    const t = (i / segments) * Math.PI * 2;
    const y = Math.cos(t);
    const pinch = 0.55 + 0.45 * (y + 1) * 0.5;
    pts.push([Math.sin(t) * (w / 2) * pinch, y * (h / 2)]);
  }
  return pts;
}

export function ovalPoly(w: number, h: number, segments = 48): SimplePolygon {
  const pts: SimplePolygon = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    pts.push([Math.cos(a) * (w / 2), Math.sin(a) * (h / 2)]);
  }
  return pts;
}

export function extrudePoly(kernel: Kernel, scope: Scope, poly: SimplePolygon, height: number, center = true): Manifold {
  const section = scope.keep(new kernel.CrossSection([ccw(poly)]));
  return scope.keep(kernel.Manifold.extrude(section, height, 0, 0, 1, center));
}

export function revolveProfile(kernel: Kernel, scope: Scope, profile: SimplePolygon, segments: number): Manifold {
  const section = scope.keep(new kernel.CrossSection([ccw(profile)]));
  return scope.keep(kernel.Manifold.revolve(section, segments));
}

export type MeshArrays = {
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
};

export function solidToMesh(scope: Scope, solid: Manifold): MeshArrays {
  const shaded = scope.keep(solid.calculateNormals(28));
  const mesh = shaded.getMesh();
  const stride = mesh.numProp;
  const src = mesh.vertProperties;
  const count = mesh.numVert;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const o = i * stride;
    positions[i * 3] = src[o];
    positions[i * 3 + 1] = src[o + 1];
    positions[i * 3 + 2] = src[o + 2];
    if (stride >= 6) {
      normals[i * 3] = src[o + 3];
      normals[i * 3 + 1] = src[o + 4];
      normals[i * 3 + 2] = src[o + 5];
    }
  }
  return { positions, normals, indices: new Uint32Array(mesh.triVerts) };
}

export function translate(solid: Manifold, v: Vec3): Manifold {
  return solid.translate(v);
}

export type { CrossSection, Manifold, Vec2, Vec3 };
