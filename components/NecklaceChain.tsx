"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { ChainStyle, Design } from "@/lib/engine/types";

function drapePoint(t: number, bailY: number, lengthIn: number) {
  const half = 15.5 + (lengthIn - 16) * 0.42;
  const rise = 8.6 + (lengthIn - 16) * 0.28;
  const u = t * 2 - 1;
  return new THREE.Vector3(u * half, bailY + rise * u * u, 1.15 * (1 - u * u));
}

function linkGeometry(style: ChainStyle, linkMm: number, wire: number) {
  if (style === "paperclip") {
    const geo = new THREE.TorusGeometry(linkMm * 0.34, wire * 0.72, 8, 20);
    geo.scale(1.9, 0.72, 1);
    return geo;
  }
  if (style === "box") {
    return new THREE.TorusGeometry(linkMm * 0.3, wire * 0.78, 4, 4);
  }
  if (style === "curb") {
    const geo = new THREE.TorusGeometry(linkMm * 0.36, wire * 0.7, 8, 16);
    geo.scale(1.25, 1, 0.48);
    return geo;
  }
  return new THREE.TorusGeometry(linkMm * 0.33, wire * 0.68, 10, 18);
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

function RopeChain({
  bailY,
  lengthIn,
  wire,
  color,
  roughness,
}: {
  bailY: number;
  lengthIn: number;
  wire: number;
  color: string;
  roughness: number;
}) {
  const tubes = useMemo(() => {
    const turns = 46;
    const make = (phase: number) => {
      const pts: THREE.Vector3[] = [];
      const steps = 220;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const p = drapePoint(t, bailY, lengthIn);
        const prev = drapePoint(Math.max(0, t - 0.01), bailY, lengthIn);
        const next = drapePoint(Math.min(1, t + 0.01), bailY, lengthIn);
        const { side, normal } = basisAt(prev, next);
        const angle = phase + t * turns * Math.PI * 2;
        p.addScaledVector(side, Math.cos(angle) * wire * 0.72);
        p.addScaledVector(normal, Math.sin(angle) * wire * 0.72);
        pts.push(p);
      }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 220, wire * 0.48, 7, false);
    };
    return [make(0), make(Math.PI)];
  }, [bailY, lengthIn, wire]);

  return (
    <group>
      {tubes.map((geo, i) => (
        <mesh key={i} geometry={geo} castShadow>
          <meshPhysicalMaterial color={color} metalness={1} roughness={roughness} envMapIntensity={1.45} clearcoat={0.35} />
        </mesh>
      ))}
    </group>
  );
}

export function NecklaceChain({ design, bailY }: { design: Design; bailY: number }) {
  const style = design.necklace.chain;
  const wire = Math.max(0.28, design.necklace.chainMm * 0.34);
  const linkMm = Math.max(2.2, design.necklace.chainMm * 2.15);
  const color = design.metal === "gold" ? "#d7b56d" : "#e4e1db";
  const roughness = design.finish === "polished" ? 0.12 : design.finish === "brushed" ? 0.32 : 0.42;
  const mesh = useRef<THREE.InstancedMesh>(null);

  const count = style === "paperclip" ? 28 : style === "box" ? 46 : 54;
  const geometry = useMemo(() => linkGeometry(style, linkMm, wire), [style, linkMm, wire]);
  const matrices = useMemo(() => {
    const list: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const p = drapePoint(t, bailY, design.necklace.lengthIn);
      const prev = drapePoint(Math.max(0, t - 0.012), bailY, design.necklace.lengthIn);
      const next = drapePoint(Math.min(1, t + 0.012), bailY, design.necklace.lengthIn);
      const { tangent } = basisAt(prev, next);
      dummy.position.copy(p);
      dummy.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), tangent);
      if (style === "cable" && i % 2 === 1) dummy.rotateX(Math.PI / 2);
      if (style === "curb") dummy.rotateX(i % 2 === 0 ? 0.35 : -0.35);
      if (style === "paperclip" && i % 2 === 1) dummy.rotateX(Math.PI / 2);
      dummy.updateMatrix();
      list.push(dummy.matrix.clone());
    }
    return list;
  }, [bailY, count, design.necklace.lengthIn, style]);

  useLayoutEffect(() => {
    if (!mesh.current) return;
    matrices.forEach((matrix, i) => mesh.current!.setMatrixAt(i, matrix));
    mesh.current.instanceMatrix.needsUpdate = true;
  }, [matrices]);

  if (style === "rope") {
    return <RopeChain bailY={bailY} lengthIn={design.necklace.lengthIn} wire={wire} color={color} roughness={roughness} />;
  }

  return (
    <group>
      <instancedMesh ref={mesh} args={[geometry, undefined, count]} castShadow>
        <meshPhysicalMaterial color={color} metalness={1} roughness={roughness} envMapIntensity={1.45} clearcoat={design.finish === "polished" ? 0.45 : 0.08} />
      </instancedMesh>
    </group>
  );
}
