"use client";

import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import * as THREE from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";

const STUDIO_HDR = "/env/studio_small_08_2k.hdr";

/**
 * Roll studio softbox peaks down while leaving the room's midtones alone.
 * A near-mirror gold face otherwise reflects the softbox as a white sheet.
 */
function compressHighlights(texture: THREE.DataTexture) {
  const data = texture.image.data as Uint16Array;
  const threshold = 1;
  for (let i = 0; i < data.length; i += 4) {
    const r = THREE.DataUtils.fromHalfFloat(data[i]);
    const g = THREE.DataUtils.fromHalfFloat(data[i + 1]);
    const b = THREE.DataUtils.fromHalfFloat(data[i + 2]);
    const peak = Math.max(r, g, b);
    let scale = 1;
    if (peak > threshold) {
      const excess = peak - threshold;
      const rolled = threshold + excess / (1 + excess * 0.62);
      scale = rolled / peak;
    }
    data[i] = THREE.DataUtils.toHalfFloat(r * scale);
    data[i + 1] = THREE.DataUtils.toHalfFloat(g * scale);
    data[i + 2] = THREE.DataUtils.toHalfFloat(b * scale);
  }
  texture.needsUpdate = true;
}

export function StudioEnvironment({
  onReady,
}: {
  onReady: (maps: { cube: THREE.CubeTexture; pmrem: THREE.Texture }) => void;
}) {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);

  useEffect(() => {
    let live = true;
    const loader = new HDRLoader();
    const pmrem = new THREE.PMREMGenerator(gl);
    let cubeTarget: THREE.WebGLCubeRenderTarget | null = null;
    let envTarget: THREE.WebGLRenderTarget | null = null;
    let hdr: THREE.DataTexture | null = null;

    loader.load(STUDIO_HDR, (texture) => {
      if (!live) {
        texture.dispose();
        return;
      }
      hdr = texture;
      hdr.mapping = THREE.EquirectangularReflectionMapping;
      hdr.colorSpace = THREE.LinearSRGBColorSpace;

      // Gems keep the full studio contrast so facets can flash. Metal uses a
      // rolled-off copy so a polished face stays gold instead of clipping white.
      cubeTarget = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType });
      cubeTarget.fromEquirectangularTexture(gl, hdr);
      compressHighlights(hdr);
      envTarget = pmrem.fromEquirectangular(hdr);
      cubeTarget.texture.generateMipmaps = false;
      cubeTarget.texture.minFilter = THREE.LinearFilter;
      cubeTarget.texture.magFilter = THREE.LinearFilter;
      cubeTarget.texture.colorSpace = THREE.LinearSRGBColorSpace;

      scene.environment = envTarget.texture;
      scene.environmentIntensity = 0.78;
      // Turn the studio so a softbox catches the pendant face and the chain links.
      scene.environmentRotation.set(0.08, 1.9, 0);
      onReady({ cube: cubeTarget.texture, pmrem: envTarget.texture });
    });

    return () => {
      live = false;
      scene.environment = null;
      cubeTarget?.dispose();
      envTarget?.dispose();
      hdr?.dispose();
      pmrem.dispose();
    };
  }, [gl, onReady, scene]);

  return null;
}
