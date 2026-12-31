"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { ChainStyle, Design } from "@/lib/engine/types";
import { metalLook } from "@/lib/viewer/metal";

function drapePoint(t: number, bailY: number, lengthIn: number) {
  const half = 15.4 + (lengthIn - 16) * 0.4;
  const rise = 8.4 + (lengthIn - 16) * 0.26;
  const u = t * 2 - 1;
  return new THREE.Vector3(u * half, bailY + rise * u * u, 1.05 * (1 - u * u));
}

type Drape = (t: number) => THREE.Vector3;
type Anchors = [[number, number], [number, number]] | null;

/** One curve through a central bail, or one rising from a ring at each end of the piece. */
function drapesFor(bailY: number, lengthIn: number, anchors: Anchors): Drape[] {
  if (!anchors) return [(t) => drapePoint(t, bailY, lengthIn)];
  // Wide names are drawn smaller, so the chain grows with them to keep running out of view.
  const rise = 16 + (anchors[1][0] - anchors[0][0]) * 0.6 + (lengthIn - 16) * 0.26;
  const run = rise * 0.45 + (lengthIn - 16) * 0.4;
  return anchors.map(([x, y], i) => {
    const side = i === 0 ? -1 : 1;
    return (t) => new THREE.Vector3(x + side * (0.9 + run * t), y + 0.9 + rise * (0.75 * t + 0.25 * t * t), 0);
  });
}

function basisAt(prev: THREE.Vector3, next: THREE.Vector3) {
  const tangent = next.clone().sub(prev).normalize();
  const up = new THREE.Vector3(0, 0, 1);
  let side = new THREE.Vector3().crossVectors(up, tangent);
  if (side.lengthSq() < 1e-6) side = new THREE.Vector3(1, 0, 0);
  side.normalize();
  const normal = new THREE.Vector3().crossVectors(tangent, side).normalize();
  return { tangent, side, normal };
}

function roundedLoop(width: number, height: number, radius: number, wire: number) {
  const hw = width / 2;
  const hh = height / 2;
  const rr = Math.min(radius, hw - wire, hh - wire);
  const corners: [number, number, number][] = [
    [hw - rr, hh - rr, 0],
    [-hw + rr, hh - rr, Math.PI / 2],
    [-hw + rr, -hh + rr, Math.PI],
    [hw - rr, -hh + rr, (Math.PI * 3) / 2],
  ];
  const points: THREE.Vector3[] = [];
  for (const [cx, cy, start] of corners) {
    for (let i = 0; i <= 7; i++) {
      const a = start + (i / 7) * (Math.PI / 2);
      points.push(new THREE.Vector3(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 0));
    }
  }
  const curve = new THREE.CatmullRomCurve3(points, true, "catmullrom", 0.05);
  return new THREE.TubeGeometry(curve, 80, wire, 12, true);
}

function linkGeometry(style: ChainStyle, linkMm: number, wire: number) {
  if (style === "paperclip") return roundedLoop(linkMm * 2.2, linkMm * 0.82, linkMm * 0.3, wire * 1.05);
  if (style === "box") {
    const geo = new THREE.TorusGeometry(linkMm * 0.4, wire * 0.62, 8, 4);
    geo.rotateZ(Math.PI / 4);
    return geo;
  }
  if (style === "curb") {
    const geo = new THREE.TorusGeometry(linkMm * 0.4, wire * 0.58, 10, 22);
    geo.scale(1.45, 0.72, 0.55);
    return geo;
  }
  const geo = new THREE.TorusGeometry(linkMm * 0.4, wire * 0.5, 12, 28);
  geo.scale(1.62, 1, 1);
  return geo;
}

function linkLength(geometry: THREE.BufferGeometry) {
  geometry.computeBoundingBox();
  const size = new THREE.Vector3();
  geometry.boundingBox!.getSize(size);
  return Math.max(size.x, size.y);
}

function sampleDrape(drape: Drape, spacing: number) {
  const samples: THREE.Vector3[] = [];
  const steps = 240;
  for (let i = 0; i <= steps; i++) samples.push(drape(i / steps));
  const placed: { point: THREE.Vector3; tangent: THREE.Vector3; side: THREE.Vector3; normal: THREE.Vector3 }[] = [];
  let traveled = 0;
  let nextAt = spacing * 0.5;
  for (let i = 1; i < samples.length; i++) {
    const prev = samples[i - 1];
    const point = samples[i];
    const segment = prev.distanceTo(point);
    while (traveled + segment >= nextAt) {
      const t = (nextAt - traveled) / Math.max(segment, 1e-6);
      const at = prev.clone().lerp(point, t);
      const ahead = drape(Math.min(1, (i + 1) / steps));
      const behind = drape(Math.max(0, (i - 2) / steps));
      placed.push({ point: at, ...basisAt(behind, ahead) });
      nextAt += spacing;
    }
    traveled += segment;
  }
  return placed;
}

function orientLink(dummy: THREE.Object3D, tangent: THREE.Vector3, faceNormal: THREE.Vector3) {
  const x = tangent.clone().normalize();
  const z = faceNormal.clone().addScaledVector(x, -faceNormal.dot(x)).normalize();
  const y = new THREE.Vector3().crossVectors(z, x).normalize();
  dummy.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

function RopeChain({
  drapes,
  wire,
  color,
  roughness,
}: {
  drapes: Drape[];
  wire: number;
  color: string;
  roughness: number;
}) {
  const tubes = useMemo(() => {
    const turns = 62 / drapes.length;
    const make = (drape: Drape, phase: number) => {
      const pts: THREE.Vector3[] = [];
      const steps = 280;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const p = drape(t);
        const prev = drape(Math.max(0, t - 0.008));
        const next = drape(Math.min(1, t + 0.008));
        const { side, normal } = basisAt(prev, next);
        const angle = phase + t * turns * Math.PI * 2;
        p.addScaledVector(side, Math.cos(angle) * wire * 0.7);
        p.addScaledVector(normal, Math.sin(angle) * wire * 0.7);
        pts.push(p);
      }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 280, wire * 0.46, 8, false);
    };
    return drapes.flatMap((drape) => [make(drape, 0), make(drape, Math.PI)]);
  }, [drapes, wire]);

  return (
    <group>
      {tubes.map((geo, i) => (
        <mesh key={i} geometry={geo} castShadow>
          <meshPhysicalMaterial color={color} metalness={1} roughness={roughness} clearcoat={0.03} clearcoatRoughness={0.12} envMapIntensity={1} />
        </mesh>
      ))}
    </group>
  );
}

export function NecklaceChain({ design, bailY, anchors }: { design: Design; bailY: number; anchors: Anchors }) {
  const style = design.necklace.chain;
  const wire = Math.max(0.2, design.necklace.chainMm * 0.26);
  const linkMm = Math.max(2.3, design.necklace.chainMm * 2.2);
  const { color, roughness } = metalLook(design);
  const mesh = useRef<THREE.InstancedMesh>(null);
  const geometry = useMemo(() => linkGeometry(style, linkMm, wire), [style, linkMm, wire]);
  const overlap = style === "paperclip" ? 0.46 : style === "box" ? 0.7 : style === "curb" ? 0.58 : 0.54;
  const spacing = Math.max(0.7, linkLength(geometry) * overlap);
  const drapes = useMemo(() => drapesFor(bailY, design.necklace.lengthIn, anchors), [bailY, design.necklace.lengthIn, anchors]);
  const placed = useMemo(() => drapes.flatMap((drape) => sampleDrape(drape, spacing)), [drapes, spacing]);

  useLayoutEffect(() => {
    if (!mesh.current) return;
    const dummy = new THREE.Object3D();
    placed.forEach((link, i) => {
      dummy.position.copy(link.point);
      if (style === "curb") {
        orientLink(dummy, link.tangent, link.normal);
        dummy.rotateX(i % 2 === 0 ? 0.55 : -0.55);
      } else {
        const face = i % 2 === 0 ? link.normal : link.side;
        orientLink(dummy, link.tangent, face);
      }
      dummy.updateMatrix();
      mesh.current!.setMatrixAt(i, dummy.matrix);
    });
    mesh.current.count = placed.length;
    mesh.current.instanceMatrix.needsUpdate = true;
  }, [placed, style]);

  const jump = useMemo(() => new THREE.TorusGeometry(1.05, 0.22, 10, 24), []);

  if (style === "rope") {
    return (
      <group>
        <RopeChain drapes={drapes} wire={wire} color={color} roughness={roughness} />
        {!anchors && (
          <mesh geometry={jump} position={[0, bailY, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <meshPhysicalMaterial color={color} metalness={1} roughness={roughness} clearcoat={0.03} envMapIntensity={1} />
          </mesh>
        )}
      </group>
    );
  }

  return (
    <group>
      <instancedMesh ref={mesh} args={[geometry, undefined, Math.max(placed.length, 1)]} castShadow>
        <meshPhysicalMaterial
          color={color}
          metalness={1}
          roughness={roughness}
          clearcoat={design.finish === "polished" ? 0.03 : 0.01}
          clearcoatRoughness={0.12}
          envMapIntensity={1}
        />
      </instancedMesh>
      {!anchors && (
        <mesh geometry={jump} position={[0, bailY, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <meshPhysicalMaterial color={color} metalness={1} roughness={roughness} clearcoat={0.03} envMapIntensity={1} />
        </mesh>
      )}
    </group>
  );
}
