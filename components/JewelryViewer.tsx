"use client";

import { Canvas } from "@react-three/fiber";
import { ContactShadows, Environment, OrbitControls } from "@react-three/drei";
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { NecklaceChain } from "./NecklaceChain";
import { buildPiece } from "@/lib/engine/build";
import { STONES } from "@/lib/engine/catalog";
import type { BuiltPiece, Design, GemInstance } from "@/lib/engine/types";
import { brilliantGeometry, stoneOptics } from "@/lib/viewer/brilliant";

function metalMaterial(design: Design) {
  const gold = design.metal === "gold";
  const roughness = design.finish === "polished" ? 0.09 : design.finish === "brushed" ? 0.3 : 0.42;
  return new THREE.MeshPhysicalMaterial({
    color: gold ? "#d4ae5c" : "#e4e1db",
    metalness: 1,
    roughness,
    clearcoat: design.finish === "polished" ? 0.4 : 0.06,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1.35,
  });
}

function Gems({ gems }: { gems: GemInstance[] }) {
  return (
    <group>
      {gems.map((gem, i) => {
        const color =
          gem.kind === "pink-sapphire" ? "#e56b98"
          : gem.kind === "sapphire" ? "#2457c5"
          : gem.kind === "ruby" ? "#b11238"
          : gem.kind === "emerald" ? "#0f7a4c"
          : gem.kind === "diamond" ? "#f4f7fb"
          : STONES.find((s) => s.id === gem.kind)?.color ?? "#ffffff";
        const pearl = gem.kind === "pearl";
        const optics = stoneOptics(gem.kind);
        const geometry = pearl ? new THREE.SphereGeometry(gem.mm / 2, 32, 22) : brilliantGeometry(gem.cut === "pearl" ? "round" : gem.cut, gem.mm);
        const lift = gem.mm * 0.08;
        return (
          <mesh key={i} geometry={geometry} position={[gem.position[0], gem.position[1], gem.position[2] + lift]} rotation={gem.rotation} castShadow>
            {pearl ? (
              <meshPhysicalMaterial color={color} roughness={0.22} metalness={0} clearcoat={0.85} clearcoatRoughness={0.18} sheen={0.6} sheenColor="#fff7f2" envMapIntensity={1.1} />
            ) : (
              <meshPhysicalMaterial
                color={color}
                metalness={0.08}
                roughness={0.08}
                transmission={0.12}
                thickness={gem.mm * 0.45}
                ior={optics.ior}
                clearcoat={0.85}
                clearcoatRoughness={0.05}
                envMapIntensity={1.35}
                flatShading
              />
            )}
          </mesh>
        );
      })}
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

  if (error || !geometry || !built) return null;

  const bailY = built.bounds.max[1] - 1.35;
  const scale = 0.36;

  return (
    <group scale={scale} position={[0, -0.55, 0]} rotation={[0.18, 0.28, 0]}>
      <mesh geometry={geometry} material={material} castShadow />
      <Gems gems={built.gems} />
      <NecklaceChain design={design} bailY={bailY} />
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
  if (!ready) return <div className="viewer-fallback">Preparing the necklace…</div>;
  return (
    <Canvas
      camera={{ position: [0, 0.1, 22], fov: 32 }}
      dpr={[1, 2]}
      shadows
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.92 }}
    >
      <color attach="background" args={["#ffffff"]} />
      <ambientLight intensity={0.32} />
      <directionalLight position={[7, 9, 6]} intensity={1.35} castShadow shadow-mapSize={[1024, 1024]} />
      <directionalLight position={[-6, 2, 5]} intensity={0.55} color="#ffe6c8" />
      <directionalLight position={[0, -2, 8]} intensity={0.25} />
      <Environment preset="studio" environmentIntensity={0.85} />
      <Model design={design} onBuilt={onBuilt} />
      <ContactShadows opacity={0.22} scale={22} blur={2.8} far={10} position={[0, -5.4, 0]} />
      <OrbitControls enablePan={false} autoRotate={autoRotate} autoRotateSpeed={0.55} minDistance={14} maxDistance={42} target={[0, -0.4, 0]} />
    </Canvas>
  );
}
