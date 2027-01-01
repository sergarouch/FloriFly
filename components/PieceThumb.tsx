"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Part = { positions: Float32Array; indices: Uint32Array };

function readPart(view: DataView, buffer: ArrayBuffer, offset: number): { part: Part; next: number } {
  const positionCount = view.getUint32(offset, true);
  const indexCount = view.getUint32(offset + 4, true);
  const start = offset + 8;
  const positions = new Float32Array(buffer.slice(start, start + positionCount * 4));
  const indices = new Uint32Array(buffer.slice(start + positionCount * 4, start + positionCount * 4 + indexCount * 4));
  return { part: { positions, indices }, next: start + positionCount * 4 + indexCount * 4 };
}

// Same formats as PieceViewer: version 3 has colored gems, older ones have at most one stone mesh.
function decode(buffer: ArrayBuffer): { metal: Part; gems: { color: number; part: Part }[] } {
  const view = new DataView(buffer);
  const version = view.getUint32(4, true);
  if (version !== 2 && version !== 3) return { metal: readPart(view, buffer, 4).part, gems: [] };
  const metal = readPart(view, buffer, 8);
  if (version === 2) {
    const stone = readPart(view, buffer, metal.next).part;
    return { metal: metal.part, gems: stone.positions.length > 0 ? [{ color: 0xf7fbff, part: stone }] : [] };
  }
  const gems: { color: number; part: Part }[] = [];
  let offset = metal.next + 4;
  for (let i = 0; i < view.getUint32(metal.next, true); i++) {
    const gem = readPart(view, buffer, offset + 4);
    gems.push({ color: view.getUint32(offset, true), part: gem.part });
    offset = gem.next;
  }
  return { metal: metal.part, gems };
}

function geometryOf(part: Part, crease: number) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(part.positions, 3));
  geometry.setIndex(new THREE.BufferAttribute(part.indices, 1));
  if (part.positions.length / 3 < part.indices.length) {
    geometry.computeVertexNormals();
    return geometry;
  }
  return toCreasedNormals(geometry, THREE.MathUtils.degToRad(crease));
}

// Browsers allow only a handful of live WebGL canvases, so every card draws through this one renderer
// and copies the picture into its own 2D canvas.
let shared: THREE.WebGLRenderer | null = null;
function renderer() {
  shared ??= new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
  shared.setPixelRatio(1);
  shared.outputColorSpace = THREE.SRGBColorSpace;
  shared.toneMapping = THREE.ACESFilmicToneMapping;
  return shared;
}

const pictures = new Map<string, Promise<ArrayBuffer>>();
function loadMesh(slug: string) {
  let pending = pictures.get(slug);
  if (!pending) {
    pending = fetch(`/api/pieces/${slug}/mesh`).then((response) => {
      if (!response.ok) throw new Error("The preview could not be loaded.");
      return response.arrayBuffer();
    });
    pictures.set(slug, pending);
  }
  return pending;
}

/** A slowly turning picture of a piece for the shop grid. */
export function PieceThumb({ slug, metal }: { slug: string; metal: "silver" | "gold" }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let stopped = false;
    let frame = 0;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#ffffff");
    scene.add(new THREE.HemisphereLight(0xffffff, 0xf3d9e2, 1.4));
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(4, 8, 6);
    scene.add(key);
    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 200);
    camera.position.set(0, 5, 24);
    camera.lookAt(0, 0, 0);
    const group = new THREE.Group();
    scene.add(group);
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

    const draw = () => {
      const gl = renderer();
      const width = Math.max(1, Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2)));
      const height = Math.max(1, Math.round(canvas.clientHeight * Math.min(devicePixelRatio, 2)));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.setSize(width, height, false);
      gl.render(scene, camera);
      canvas.getContext("2d")?.drawImage(gl.domElement, 0, 0);
    };

    loadMesh(slug)
      .then((buffer) => {
        if (stopped) return;
        const model = decode(buffer);
        const metalMesh = new THREE.Mesh(
          geometryOf(model.metal, 35),
          new THREE.MeshStandardMaterial({ color: metal === "silver" ? "#e4e2de" : "#d9a441", metalness: 1, roughness: 0.28 }),
        );
        group.add(metalMesh);
        for (const gem of model.gems) {
          const tint = new THREE.Color(gem.color);
          const pale = Math.min(tint.r, tint.g, tint.b) > 0.8;
          group.add(
            new THREE.Mesh(
              geometryOf(gem.part, 20),
              new THREE.MeshStandardMaterial({
                color: tint,
                metalness: 0,
                roughness: pale ? 0.05 : 0.15,
                emissive: tint,
                emissiveIntensity: pale ? 0.35 : 0.18,
                flatShading: false,
              }),
            ),
          );
        }
        const box = new THREE.Box3().setFromObject(group);
        const center = box.getCenter(new THREE.Vector3());
        const fit = 13 / (box.getSize(new THREE.Vector3()).length() || 1);
        for (const child of group.children) {
          const mesh = child as THREE.Mesh;
          mesh.geometry.translate(-center.x, -center.y, -center.z);
          mesh.geometry.scale(fit, fit, fit);
        }
        let last = performance.now();
        const tick = (now: number) => {
          if (stopped) return;
          if (!still) group.rotation.y += ((now - last) / 1000) * 0.6;
          last = now;
          draw();
          frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      })
      .catch(() => {
        if (!stopped) setFailed(true);
      });

    const observer = new ResizeObserver(() => draw());
    observer.observe(canvas);
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      group.traverse((object) => {
        const mesh = object as THREE.Mesh;
        mesh.geometry?.dispose();
        (mesh.material as THREE.Material | undefined)?.dispose();
      });
    };
  }, [slug, metal]);

  return (
    <div className="piece-thumb" aria-hidden="true">
      {failed ? <span className="hint">Preview unavailable</span> : <canvas ref={canvasRef} />}
    </div>
  );
}
