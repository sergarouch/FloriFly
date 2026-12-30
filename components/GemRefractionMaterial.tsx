"use client";

import { shaderMaterial } from "@react-three/drei";
import { extend, useFrame, type ThreeElement } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { MeshBVH, MeshBVHUniformStruct, SAH, shaderIntersectFunction, shaderStructs } from "three-mesh-bvh";

const GemRefractionMaterialImpl = shaderMaterial(
  {
    envMap: null,
    envRotation: new THREE.Matrix3(),
    bounces: 3,
    ior: 2.417,
    fresnel: 0.18,
    aberrationStrength: 0.012,
    bvh: null,
    absorption: new THREE.Vector3(0.02, 0.02, 0.02),
    viewMatrixInverse: new THREE.Matrix4(),
  },
  /* glsl */ `
  uniform mat4 viewMatrixInverse;
  varying vec3 vWorldPosition;
  varying vec3 vNormal;
  varying mat4 vModelMatrixInverse;

  void main() {
    vec4 transformedNormal = vec4(normal, 0.0);
    vec4 transformedPosition = vec4(position, 1.0);
    vModelMatrixInverse = inverse(modelMatrix);
    vWorldPosition = (modelMatrix * transformedPosition).xyz;
    vNormal = normalize((viewMatrixInverse * vec4(normalMatrix * transformedNormal.xyz, 0.0)).xyz);
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * transformedPosition;
  }
  `,
  /* glsl */ `
  precision highp isampler2D;
  precision highp usampler2D;
  precision highp sampler2D;
  precision highp samplerCube;

  varying vec3 vWorldPosition;
  varying vec3 vNormal;
  varying mat4 vModelMatrixInverse;

  uniform samplerCube envMap;
  uniform float bounces;
  ${shaderStructs}
  ${shaderIntersectFunction}
  uniform BVH bvh;
  uniform float ior;
  uniform float fresnel;
  uniform mat4 modelMatrix;
  uniform mat4 viewMatrixInverse;
  uniform float aberrationStrength;
  uniform vec3 absorption;
  uniform mat3 envRotation;

  #include <common>

  float fresnelFunc(vec3 viewDirection, vec3 worldNormal) {
    return pow(1.0 + dot(viewDirection, worldNormal), 5.0);
  }

  // Studio HDR values run well above 1. Compress them before tinting so a bright
  // softbox does not bleach the stone toward white.
  vec3 sampleStudio(vec3 direction) {
    vec3 radiance = textureCube(envMap, envRotation * direction).rgb;
    float peak = max(max(radiance.r, radiance.g), radiance.b);
    return radiance / (1.0 + peak * 0.45);
  }

  vec3 traceGem(vec3 rayDirection, vec3 normal, float rayIor, out float path) {
    path = 0.0;
    vec3 direction = refract(rayDirection, normal, 1.0 / rayIor);
    if (length(direction) < 0.001) direction = reflect(rayDirection, normal);
    vec3 rayOrigin = (vModelMatrixInverse * vec4(vWorldPosition + direction * 0.02, 1.0)).xyz;
    direction = normalize((vModelMatrixInverse * vec4(direction, 0.0)).xyz);

    for (int i = 0; i < 5; i++) {
      if (float(i) >= bounces) break;
      uvec4 faceIndices = uvec4(0u);
      vec3 faceNormal = vec3(0.0, 0.0, 1.0);
      vec3 barycoord = vec3(0.0);
      float side = 1.0;
      float dist = 0.0;
      bool hit = bvhIntersectFirstHit(bvh, rayOrigin, direction, faceIndices, faceNormal, barycoord, side, dist);
      if (!hit) break;
      path += dist;
      vec3 hitPos = rayOrigin + direction * max(dist - 0.001, 0.0);
      vec3 exitDir = refract(direction, faceNormal, rayIor);
      if (length(exitDir) > 0.001) {
        direction = exitDir;
        break;
      }
      direction = reflect(direction, faceNormal);
      rayOrigin = hitPos + direction * 0.01;
    }

    return normalize((modelMatrix * vec4(direction, 0.0)).xyz);
  }

  void main() {
    vec3 normal = normalize(vNormal);
    vec3 rayDirection = normalize(vWorldPosition - cameraPosition);
    if (dot(rayDirection, normal) > 0.0) normal = -normal;

    float pathG = 0.0;
    float pathR = 0.0;
    float pathB = 0.0;
    vec3 dirG = traceGem(rayDirection, normal, max(ior, 1.01), pathG);
    vec3 dirR = traceGem(rayDirection, normal, max(ior * (1.0 - aberrationStrength), 1.01), pathR);
    vec3 dirB = traceGem(rayDirection, normal, max(ior * (1.0 + aberrationStrength), 1.01), pathB);

    // Longer paths through the pavilion pick up more body color, the way a cut
    // stone darkens toward the culet and stays bright on the table.
    vec3 tint = exp(-absorption * max(pathG, 0.35));
    vec3 refracted = vec3(
      sampleStudio(dirR).r,
      sampleStudio(dirG).g,
      sampleStudio(dirB).b
    ) * tint;
    vec3 reflected = sampleStudio(reflect(rayDirection, normal));
    float fresnelTerm = clamp(fresnel + (1.0 - fresnel) * fresnelFunc(rayDirection, normal), 0.0, 0.85);
    vec3 shaded = mix(refracted, reflected, fresnelTerm) * 1.15;

    gl_FragColor = vec4(shaded, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
  `,
);

extend({ GemRefractionMaterial: GemRefractionMaterialImpl });

type GemRefractionProps = {
  envMap: THREE.CubeTexture;
  geometry: THREE.BufferGeometry;
  ior: number;
  absorption: [number, number, number];
  bounces?: number;
  fresnel?: number;
  aberrationStrength?: number;
};

export function GemRefractionMaterial({
  envMap,
  geometry,
  ior,
  absorption,
  bounces = 3,
  fresnel = 0.2,
  aberrationStrength = 0.01,
}: GemRefractionProps) {
  const material = useRef<THREE.ShaderMaterial & { bvh: MeshBVHUniformStruct | null; viewMatrixInverse: THREE.Matrix4; envRotation: THREE.Matrix3 }>(null);
  const soak = useMemo(() => new THREE.Vector3(...absorption), [absorption]);

  useLayoutEffect(() => {
    if (!material.current) return;
    const source = geometry.index ? geometry.clone().toNonIndexed() : geometry;
    const tree = new MeshBVH(source, { strategy: SAH });
    const bvh = new MeshBVHUniformStruct();
    bvh.updateFrom(tree);
    material.current.bvh = bvh;
  }, [geometry]);

  useFrame(({ camera, scene }) => {
    if (!material.current) return;
    material.current.viewMatrixInverse = camera.matrixWorld;
    material.current.envRotation.setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(scene.environmentRotation));
  });

  return (
    <gemRefractionMaterial
      ref={material}
      // The generated uniform type is the initial null, while the runtime value is the studio cube.
      envMap={envMap as never}
      ior={ior}
      absorption={soak}
      bounces={bounces}
      fresnel={fresnel}
      aberrationStrength={aberrationStrength}
      toneMapped
    />
  );
}

declare module "@react-three/fiber" {
  interface ThreeElements {
    gemRefractionMaterial: ThreeElement<typeof GemRefractionMaterialImpl>;
  }
}
