"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type PreviewPart = { positions: Float32Array; indices: Uint32Array };

function readPart(view: DataView, buffer: ArrayBuffer, offset: number): { part: PreviewPart; next: number } {
  if (offset + 8 > buffer.byteLength) throw new Error("The preview could not be read.");
  const positionCount = view.getUint32(offset, true);
  const indexCount = view.getUint32(offset + 4, true);
  const start = offset + 8;
  const posBytes = positionCount * 4;
  const indexBytes = indexCount * 4;
  if (start + posBytes + indexBytes > buffer.byteLength) throw new Error("The preview could not be read.");
  const positions = new Float32Array(buffer.slice(start, start + posBytes));
  const indices = new Uint32Array(buffer.slice(start + posBytes, start + posBytes + indexBytes));
  return { part: { positions, indices }, next: start + posBytes + indexBytes };
}

type PreviewGem = { color: number; part: PreviewPart };

const DIAMOND_COLOR = 0xf7fbff;

// Mirrors decodePreviewMesh in lib/pieces/mesh.ts, including the two older formats.
function decodeMesh(buffer: ArrayBuffer): { metal: PreviewPart; gems: PreviewGem[] } {
  const view = new DataView(buffer);
  if (buffer.byteLength < 12 || view.getUint32(0, true) !== 0x464c4d53) {
    throw new Error("The preview could not be read.");
  }
  const version = view.getUint32(4, true);
  if (version !== 2 && version !== 3) return { metal: readPart(view, buffer, 4).part, gems: [] };
  const metal = readPart(view, buffer, 8);
  if (version === 2) {
    const stone = readPart(view, buffer, metal.next).part;
    return { metal: metal.part, gems: stone.positions.length > 0 ? [{ color: DIAMOND_COLOR, part: stone }] : [] };
  }
  const gems: PreviewGem[] = [];
  const count = view.getUint32(metal.next, true);
  let offset = metal.next + 4;
  for (let i = 0; i < count; i++) {
    const color = view.getUint32(offset, true);
    const gem = readPart(view, buffer, offset + 4);
    gems.push({ color, part: gem.part });
    offset = gem.next;
  }
  return { metal: metal.part, gems };
}

function geometryFrom(part: PreviewPart, creaseDegrees: number) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(part.positions, 3));
  geometry.setIndex(new THREE.BufferAttribute(part.indices, 1));
  // STEP meshes share vertices only inside a CAD face, so averaging keeps real edges sharp. STL shares none.
  if (part.positions.length / 3 < part.indices.length) {
    geometry.computeVertexNormals();
    return geometry;
  }
  return toCreasedNormals(geometry, THREE.MathUtils.degToRad(creaseDegrees));
}

function gemMaterial(color: number) {
  const tint = new THREE.Color(color);
  const { s } = tint.getHSL({ h: 0, s: 0, l: 0 });
  const colorless = s < 0.2 || Math.min(tint.r, tint.g, tint.b) > 0.8;
  if (colorless) {
    return new THREE.MeshPhysicalMaterial({
      color: tint,
      metalness: 0,
      roughness: 0.02,
      transmission: 0.35,
      thickness: 0.4,
      ior: 2.42,
      envMapIntensity: 1.6,
    });
  }
  return new THREE.MeshPhysicalMaterial({
    color: tint,
    metalness: 0,
    roughness: 0.12,
    transmission: 0.25,
    thickness: 2,
    ior: 1.76,
    clearcoat: 0.6,
    clearcoatRoughness: 0.08,
    envMapIntensity: 0.7,
  });
}

function compressHighlights(texture: THREE.DataTexture) {
  const data = texture.image.data as Uint16Array;
  for (let i = 0; i < data.length; i += 4) {
    const r = THREE.DataUtils.fromHalfFloat(data[i]);
    const g = THREE.DataUtils.fromHalfFloat(data[i + 1]);
    const b = THREE.DataUtils.fromHalfFloat(data[i + 2]);
    const peak = Math.max(r, g, b);
    let scale = 1;
    if (peak > 0.72) {
      const excess = peak - 0.72;
      scale = (0.72 + excess / (1 + excess * 0.9)) / peak;
    }
    data[i] = THREE.DataUtils.toHalfFloat(r * scale);
    data[i + 1] = THREE.DataUtils.toHalfFloat(g * scale);
    data[i + 2] = THREE.DataUtils.toHalfFloat(b * scale);
  }
  texture.needsUpdate = true;
}

export function PieceViewer({
  slug,
  scale,
  metal,
  finish,
}: {
  slug: string;
  scale: number;
  metal: "gold" | "silver";
  finish: "polished" | "brushed";
}) {
  const host = useRef<HTMLDivElement>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const node = host.current;
    if (!node) return;
    let disposed = false;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#ffffff");
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 400);
    camera.position.set(9, 12, 23);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    node.appendChild(renderer.domElement);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.target.set(0, 0.4, 0);

    const meshes: THREE.Mesh[] = [];
    // three ignores envMapIntensity for scene.environment, so gems get their own envMap to stay brighter than the metal.
    const lightGems = () => {
      if (!envTarget) return;
      for (const mesh of meshes.slice(1)) {
        const material = mesh.material as THREE.MeshPhysicalMaterial;
        material.envMap = envTarget.texture;
        material.envMapRotation.copy(scene.environmentRotation);
        material.needsUpdate = true;
      }
    };
    const pmrem = new THREE.PMREMGenerator(renderer);
    let envTarget: THREE.WebGLRenderTarget | null = null;
    let hdr: THREE.DataTexture | null = null;
    new HDRLoader().load("/env/studio_small_08_2k.hdr", (texture) => {
      if (disposed) {
        texture.dispose();
        return;
      }
      hdr = texture;
      hdr.mapping = THREE.EquirectangularReflectionMapping;
      hdr.colorSpace = THREE.LinearSRGBColorSpace;
      compressHighlights(hdr);
      envTarget = pmrem.fromEquirectangular(hdr);
      scene.environment = envTarget.texture;
      scene.environmentIntensity = 0.38;
      scene.environmentRotation.set(0.08, 1.7, 0);
      lightGems();
    });

    scene.add(new THREE.AmbientLight(0xffffff, 0.42));
    const key = new THREE.DirectionalLight(0xfff8f2, 0.38);
    key.position.set(6, 10, 8);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xffffff, 0.28);
    fill.position.set(-7, 5, 4);
    scene.add(fill);

    const resize = () => {
      const width = node.clientWidth || 1;
      const height = node.clientHeight || 1;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(node);

    let frame = 0;
    const tick = () => {
      controls.update();
      renderer.render(scene, camera);
      frame = requestAnimationFrame(tick);
    };
    tick();

    fetch(`/api/pieces/${slug}/mesh`)
      .then(async (response) => {
        if (!response.ok) throw new Error("The preview could not be loaded.");
        return decodeMesh(await response.arrayBuffer());
      })
      .then((data) => {
        if (disposed) return;
        meshes.push(
          new THREE.Mesh(
            geometryFrom(data.metal, 35),
            new THREE.MeshPhysicalMaterial({
              color: metal === "silver" ? "#ebe9e5" : "#c4923c",
              metalness: 1,
              roughness: finish === "brushed" ? 0.38 : 0.22,
              clearcoat: finish === "polished" ? 0.02 : 0,
              clearcoatRoughness: 0.2,
            }),
          ),
        );
        for (const gem of data.gems) meshes.push(new THREE.Mesh(geometryFrom(gem.part, 20), gemMaterial(gem.color)));

        const box = new THREE.Box3();
        for (const mesh of meshes) box.expandByObject(mesh);
        const center = box.getCenter(new THREE.Vector3());
        const fit = (15 / (box.getSize(new THREE.Vector3()).length() || 1)) * scale;
        for (const mesh of meshes) {
          mesh.geometry.translate(-center.x, -center.y, -center.z);
          mesh.geometry.scale(fit, fit, fit);
          scene.add(mesh);
        }
        lightGems();
      })
      .catch((reason: unknown) => {
        if (!disposed) setError(reason instanceof Error ? reason.message : "The preview could not be loaded.");
      });

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
      }
      envTarget?.dispose();
      hdr?.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [slug, scale, metal, finish]);

  return (
    <div className="piece-stage" ref={host}>
      {error ? <div className="viewer-fallback">{error}</div> : null}
    </div>
  );
}
