"use client";

import { Canvas } from "@react-three/fiber";
import { ContactShadows, Environment, OrbitControls } from "@react-three/drei";
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { buildPiece } from "@/lib/engine/build";
import { STONES } from "@/lib/engine/catalog";
import type { BuiltPiece, Design, GemInstance } from "@/lib/engine/types";

function metalMaterial(design: Design) {
  const gold = design.metal === "gold";
  const roughness = design.finish === "polished" ? 0.16 : design.finish === "brushed" ? 0.38 : 0.48;
  return new THREE.MeshPhysicalMaterial({
    color: gold ? "#e4c27a" : "#e7e4df",
    metalness: 1,
    roughness,
    clearcoat: design.finish === "polished" ? 0.4 : 0.05,
    envMapIntensity: 1.15,
  });
}

function gemGeometry(gem: GemInstance) {
  if (gem.kind === "pearl" || gem.cut === "pearl") return new THREE.SphereGeometry(gem.mm / 2, 28, 18);
  const geo = new THREE.CylinderGeometry(gem.mm * 0.22, gem.mm * 0.46, gem.mm * 0.42, gem.cut === "round" ? 16 : 8, 1);
  if (gem.cut === "oval") geo.scale(1, 1, 1.32);
  if (gem.cut === "pear") geo.scale(0.92, 1, 1.4);
  if (gem.cut === "marquise") geo.scale(0.7, 1, 1.7);
  if (gem.cut === "emerald") geo.scale(0.85, 1, 1.2);
  if (gem.cut === "princess" || gem.cut === "cushion") geo.scale(1.05, 1, 1.05);
  return geo;
}

function Gems({ gems }: { gems: GemInstance[] }) {
  return (
    <group>
      {gems.map((gem, i) => {
        const color = STONES.find((s) => s.id === gem.kind)?.color ?? "#ffffff";
        const pearl = gem.kind === "pearl";
        return (
          <mesh key={i} geometry={gemGeometry(gem)} position={gem.position} rotation={gem.rotation}>
            <meshPhysicalMaterial
              color={color}
              metalness={pearl ? 0.02 : 0.08}
              roughness={pearl ? 0.22 : 0.08}
              transmission={pearl ? 0 : 0.35}
              thickness={gem.mm * 0.6}
              ior={pearl ? 1.45 : 2.3}
              flatShading={!pearl}
              transparent
              opacity={pearl ? 1 : 0.92}
            />
          </mesh>
        );
      })}
    </group>
  );
}

function Chain({ built, design }: { built: BuiltPiece; design: Design }) {
  const chain = built.chain;
  const links = useMemo(() => {
    if (!chain) return [];
    const count = chain.drape === "necklace" ? 42 : 28;
    const items: { pos: [number, number, number]; rot: [number, number, number] }[] = [];
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      if (chain.drape === "necklace") {
        const x = (t - 0.5) * 32;
        const y = 8.4 + (1 - Math.sin(t * Math.PI)) * 7.5;
        const z = Math.sin(t * Math.PI) * 1.2;
        items.push({ pos: [x, y, z], rot: [0, 0, t * Math.PI] });
      } else {
        const a = t * Math.PI * 2;
        const r = design.bracelet.innerMm / 2 + 2;
        items.push({ pos: [Math.sin(a) * r, Math.cos(a) * r, 0], rot: [0, 0, -a] });
      }
    }
    return items;
  }, [chain, design.bracelet.innerMm]);
  if (!chain) return null;
  const radius = chain.radiusMm;
  return (
    <group>
      {links.map((link, i) => (
        <mesh key={i} position={link.pos} rotation={link.rot}>
          <torusGeometry args={[chain.linkMm * 0.28, radius * 0.45, 8, 14]} />
          <meshPhysicalMaterial color={design.metal === "gold" ? "#e4c27a" : "#e7e4df"} metalness={1} roughness={0.22} />
        </mesh>
      ))}
    </group>
  );
}

function Model({ design, onBuilt }: { design: Design; onBuilt?: (built: BuiltPiece) => void }) {
  const [built, setBuilt] = useState<BuiltPiece | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    const handle = window.setTimeout(() => {
      buildPiece(design)
        .then((result) => {
          if (!live) return;
          setBuilt(result);
          setError("");
          onBuilt?.(result);
        })
        .catch((err: unknown) => {
          if (!live) return;
          setError(err instanceof Error ? err.message : "The model could not be built.");
        });
    }, 40);
    return () => {
      live = false;
      window.clearTimeout(handle);
    };
  }, [design, onBuilt]);

  const geometry = useMemo(() => {
    if (!built) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(built.mesh.positions, 3));
    geo.setAttribute("normal", new THREE.BufferAttribute(built.mesh.normals, 3));
    geo.setIndex(new THREE.BufferAttribute(built.mesh.indices, 1));
    geo.computeBoundingSphere();
    return geo;
  }, [built]);

  const material = useMemo(() => metalMaterial(design), [design]);

  if (error) return null;
  if (!geometry || !built) return null;

  const span = Math.max(
    built.bounds.max[0] - built.bounds.min[0],
    built.bounds.max[1] - built.bounds.min[1],
    built.bounds.max[2] - built.bounds.min[2],
    built.chain?.drape === "necklace" ? 36 : 12,
  );
  const scale = (design.kind === "necklace" ? 16 : 13) / span;
  const necklace = design.kind === "necklace";

  return (
    <group
      scale={scale}
      position={necklace ? [0, -4.2, 0] : [0, 0, 0]}
      rotation={necklace || design.kind === "earrings" ? [0.08, 0.15, 0] : [1.05, 0.4, 0.15]}
    >
      <mesh geometry={geometry} material={material} castShadow />
      <Gems gems={built.gems} />
      <Chain built={built} design={design} />
    </group>
  );
}

export function JewelryViewer({
  design,
  onBuilt,
  autoRotate = true,
}: {
  design: Design;
  onBuilt?: (built: BuiltPiece) => void;
  autoRotate?: boolean;
}) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  if (!ready) return <div className="viewer-fallback">Preparing the studio…</div>;
  return (
    <Canvas camera={{ position: [0, 1.5, 26], fov: 32 }} dpr={[1, 1.75]} shadows>
      <color attach="background" args={["#fbe7ef"]} />
      <ambientLight intensity={0.55} />
      <directionalLight position={[8, 12, 6]} intensity={1.4} castShadow />
      <Environment preset="studio" />
      <Model design={design} onBuilt={onBuilt} />
      <ContactShadows opacity={0.28} scale={30} blur={2.4} far={12} />
      <OrbitControls enablePan={false} autoRotate={autoRotate} autoRotateSpeed={0.7} minDistance={12} maxDistance={48} />
    </Canvas>
  );
}
