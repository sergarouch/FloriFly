"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

function decodeMesh(buffer: ArrayBuffer): { positions: Float32Array; indices: Uint32Array } {
  const view = new DataView(buffer);
  if (buffer.byteLength < 12 || view.getUint32(0, true) !== 0x464c4d53) {
    throw new Error("The preview could not be read.");
  }
  const positionCount = view.getUint32(4, true);
  const indexCount = view.getUint32(8, true);
  const positions = new Float32Array(buffer, 12, positionCount);
  const indices = new Uint32Array(buffer.slice(12 + positionCount * 4, 12 + positionCount * 4 + indexCount * 4));
  return { positions, indices };
}

export function PieceViewer({ slug, scale, metal }: { slug: string; scale: number; metal: "gold" | "silver" }) {
  const host = useRef<HTMLDivElement>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const node = host.current;
    if (!node) return;
    let disposed = false;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#ffffff");
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 400);
    camera.position.set(0, 8, 28);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    node.appendChild(renderer.domElement);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    const key = new THREE.DirectionalLight(0xffffff, 1.1);
    key.position.set(6, 10, 8);
    scene.add(key);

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
      .then((mesh) => {
        if (disposed) return;
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.BufferAttribute(mesh.positions, 3));
        geometry.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
        geometry.computeVertexNormals();
        geometry.computeBoundingBox();
        const box = geometry.boundingBox;
        if (box) {
          const center = box.getCenter(new THREE.Vector3());
          geometry.translate(-center.x, -center.y, -center.z);
          const size = box.getSize(new THREE.Vector3()).length() || 1;
          const fit = 16 / size;
          geometry.scale(fit * scale, fit * scale, fit * scale);
        }
        const material = new THREE.MeshStandardMaterial({
          color: metal === "silver" ? "#d5d8de" : "#d4b06a",
          metalness: 0.85,
          roughness: 0.28,
        });
        scene.add(new THREE.Mesh(geometry, material));
      })
      .catch((reason: unknown) => {
        if (!disposed) setError(reason instanceof Error ? reason.message : "The preview could not be loaded.");
      });

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [slug, scale, metal]);

  return (
    <div className="piece-stage" ref={host}>
      {error ? <div className="viewer-fallback">{error}</div> : null}
    </div>
  );
}
