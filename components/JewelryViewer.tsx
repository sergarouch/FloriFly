"use client";

import { Canvas } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import { useCallback, useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { GemRefractionMaterial } from "./GemRefractionMaterial";
import { NecklaceChain } from "./NecklaceChain";
import { StudioEnvironment } from "./StudioEnvironment";
import { buildPiece } from "@/lib/engine/build";
import type { BuiltPiece, Design, GemInstance } from "@/lib/engine/types";
import { brilliantGeometry, stoneOptics } from "@/lib/viewer/brilliant";
import { metalLook } from "@/lib/viewer/metal";

function metalMaterial(design: Design) {
  const look = metalLook(design);
  return new THREE.MeshPhysicalMaterial({
    color: look.color,
    metalness: 1,
    roughness: look.roughness,
    clearcoat: design.finish === "polished" ? 0.03 : 0.01,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1,
  });
}

function Gem({ gem, envMap }: { gem: GemInstance; envMap: THREE.CubeTexture }) {
  const pearl = gem.kind === "pearl" || gem.cut === "pearl";
  const geometry = useMemo(() => {
    if (pearl) return new THREE.SphereGeometry(gem.mm / 2, 48, 32);
    return brilliantGeometry(gem.cut === "pearl" ? "round" : gem.cut, gem.mm);
  }, [gem.cut, gem.mm, pearl]);
  const optics = stoneOptics(gem.kind);

  if (pearl) {
    return (
      <mesh geometry={geometry} position={gem.position} rotation={gem.rotation} castShadow>
        <meshPhysicalMaterial color="#f7f1ea" roughness={0.18} metalness={0} clearcoat={1} clearcoatRoughness={0.08} sheen={0.65} sheenColor="#fff4ec" envMapIntensity={1.1} />
      </mesh>
    );
  }

  return (
    <mesh geometry={geometry} position={gem.position} rotation={gem.rotation}>
      <GemRefractionMaterial
        envMap={envMap}
        geometry={geometry}
        ior={optics.ior}
        absorption={optics.absorption}
        bounces={optics.bounces}
        aberrationStrength={optics.dispersion}
        fresnel={gem.kind === "diamond" ? 0.34 : 0.08}
      />
    </mesh>
  );
}

function Gems({ gems, envMap }: { gems: GemInstance[]; envMap: THREE.CubeTexture }) {
  return (
    <group>
      {gems.map((gem, i) => (
        <Gem key={`${i}-${gem.cut}-${gem.mm}-${gem.kind}`} gem={gem} envMap={envMap} />
      ))}
    </group>
  );
}

function Model({
  design,
  cube,
  onBuilt,
  onError,
}: {
  design: Design;
  cube: THREE.CubeTexture;
  onBuilt?: (built: BuiltPiece) => void;
  onError?: (message: string) => void;
}) {
  const [built, setBuilt] = useState<BuiltPiece | null>(null);

  useEffect(() => {
    let live = true;
    const handle = window.setTimeout(() => {
      buildPiece(design)
        .then((result) => {
          if (!live) return;
          setBuilt(result);
          onBuilt?.(result);
        })
        .catch((err: unknown) => {
          if (!live) return;
          onError?.(err instanceof Error ? err.message : "The model could not be built.");
        });
    }, 40);
    return () => {
      live = false;
      window.clearTimeout(handle);
    };
  }, [design, onBuilt, onError]);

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

  if (!geometry || !built) return null;

  // Long names shrink to fit; everything else keeps its true relative size.
  const width = built.bounds.max[0] - built.bounds.min[0];
  const scale = 0.34 * Math.min(1, 34 / width);

  return (
    <group scale={scale} position={[0, -0.2, 0]} rotation={[0.02, 0.06, 0]}>
      <mesh geometry={geometry} material={material} castShadow />
      <Gems gems={built.gems} envMap={cube} />
      <NecklaceChain design={design} bailY={built.bounds.max[1] - 1.15} anchors={built.chainAnchors} />
    </group>
  );
}

export function JewelryViewer({
  design,
  onBuilt,
  onError,
  autoRotate = true,
}: {
  design: Design;
  onBuilt?: (built: BuiltPiece) => void;
  onError?: (message: string) => void;
  autoRotate?: boolean;
}) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [maps, setMaps] = useState<{ cube: THREE.CubeTexture; pmrem: THREE.Texture } | null>(null);
  useEffect(() => setReady(true), []);
  useEffect(() => setError(""), [design]);
  const fail = useCallback(
    (message: string) => {
      setError(message);
      onError?.(message);
    },
    [onError],
  );
  if (!ready) return <div className="viewer-fallback">Preparing the necklace…</div>;
  if (error) return <div className="viewer-fallback">{error}</div>;
  return (
    <Canvas
      camera={{ position: [0, 0.4, 24], fov: 32 }}
      dpr={[1, 1.75]}
      shadows
      gl={{ antialias: true, toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1 }}
    >
      <color attach="background" args={["#ffffff"]} />
      <ambientLight intensity={0.04} />
      <directionalLight position={[-3.2, 6.4, 4.4]} intensity={0.95} castShadow shadow-mapSize={[1024, 1024]} />
      <directionalLight position={[4.2, 1.4, 3.4]} intensity={0.18} />
      <StudioEnvironment onReady={setMaps} />
      {maps && <Model design={design} cube={maps.cube} onBuilt={onBuilt} onError={fail} />}
      <ContactShadows opacity={0.18} scale={20} blur={2.4} far={9} position={[0, -5.1, 0]} />
      <OrbitControls enablePan={false} autoRotate={autoRotate} autoRotateSpeed={0.4} minDistance={14} maxDistance={42} target={[0, -0.15, 0]} />
    </Canvas>
  );
}
