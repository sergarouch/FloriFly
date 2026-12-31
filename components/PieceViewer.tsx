"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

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

function decodeMesh(buffer: ArrayBuffer): { metal: PreviewPart; stone: PreviewPart | null } {
  const view = new DataView(buffer);
  if (buffer.byteLength < 12 || view.getUint32(0, true) !== 0x464c4d53) {
    throw new Error("The preview could not be read.");
  }
  const marker = view.getUint32(4, true);
  if (marker !== 2) {
    const legacy = readPart(view, buffer, 4);
    return { metal: legacy.part, stone: null };
  }
  const metal = readPart(view, buffer, 8);
  if (metal.next + 8 > buffer.byteLength || view.getUint32(metal.next, true) === 0) {
    return { metal: metal.part, stone: null };
  }
  return { metal: metal.part, stone: readPart(view, buffer, metal.next).part };
}

function geometryFrom(part: PreviewPart, smooth: boolean) {
  let geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(part.positions, 3));
  geometry.setIndex(new THREE.BufferAttribute(part.indices, 1));
  if (smooth) geometry = mergeVertices(geometry, 1e-4);
  geometry.computeVertexNormals();
  return geometry;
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
    camera.position.set(7, 5, 26);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    node.appendChild(renderer.domElement);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.target.set(0, 0.4, 0);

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

    let mesh: THREE.Mesh | null = null;
    let stoneMesh: THREE.Mesh | null = null;
    fetch(`/api/pieces/${slug}/mesh`)
      .then(async (response) => {
        if (!response.ok) throw new Error("The preview could not be loaded.");
        return decodeMesh(await response.arrayBuffer());
      })
      .then((data) => {
        if (disposed) return;
        const geometry = geometryFrom(data.metal, true);
        const stoneGeometry = data.stone ? geometryFrom(data.stone, false) : null;
        geometry.computeBoundingBox();
        const box = geometry.boundingBox?.clone() ?? new THREE.Box3();
        if (stoneGeometry) {
          stoneGeometry.computeBoundingBox();
          if (stoneGeometry.boundingBox) box.union(stoneGeometry.boundingBox);
        }
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3()).length() || 1;
        const fit = 15 / size;
        geometry.translate(-center.x, -center.y, -center.z);
        geometry.scale(fit * scale, fit * scale, fit * scale);
        const material = new THREE.MeshPhysicalMaterial({
          color: metal === "silver" ? "#c5c3be" : "#c4923c",
          metalness: 1,
          roughness: finish === "brushed" ? 0.38 : 0.22,
          clearcoat: finish === "polished" ? 0.02 : 0,
          clearcoatRoughness: 0.2,
          envMapIntensity: 0.42,
        });
        mesh = new THREE.Mesh(geometry, material);
        scene.add(mesh);
        if (stoneGeometry) {
          stoneGeometry.translate(-center.x, -center.y, -center.z);
          stoneGeometry.scale(fit * scale, fit * scale, fit * scale);
          stoneMesh = new THREE.Mesh(
            stoneGeometry,
            new THREE.MeshPhysicalMaterial({
              color: "#f7fbff",
              metalness: 0,
              roughness: 0.02,
              transmission: 1,
              thickness: 1.4,
              ior: 2.42,
              transparent: true,
              envMapIntensity: 1.15,
              clearcoat: 1,
              clearcoatRoughness: 0.04,
              flatShading: true,
            }),
          );
          scene.add(stoneMesh);
        }
      })
      .catch((reason: unknown) => {
        if (!disposed) setError(reason instanceof Error ? reason.message : "The preview could not be loaded.");
      });

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
      mesh?.geometry.dispose();
      if (mesh) (mesh.material as THREE.Material).dispose();
      stoneMesh?.geometry.dispose();
      if (stoneMesh) (stoneMesh.material as THREE.Material).dispose();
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
