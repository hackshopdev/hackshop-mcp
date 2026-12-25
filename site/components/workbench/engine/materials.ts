import * as THREE from "three";

type Compile = (shader: THREE.WebGLProgramParametersWithUniforms) => void;

/**
 * Image-based light can't be blocked by a neighbouring part, so its diffuse half is
 * turned down here and the shadow-casting dome light (stage.ts) does that work.
 */
const DIFFUSE_IBL = THREE.ShaderChunk.lights_fragment_maps.replace(
  "iblIrradiance += getIBLIrradiance( geometryNormal );",
  "iblIrradiance += getIBLIrradiance( geometryNormal ) * 0.4;",
);

export function tune<T extends THREE.MeshStandardMaterial>(material: T, extra?: Compile, key = ""): T {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <lights_fragment_maps>", DIFFUSE_IBL);
    extra?.(shader);
  };
  material.customProgramCacheKey = () => "hs-" + key;
  return material;
}

/** Printed plastic: 0.2 mm layer lines across the print direction, 0.42 mm raster on flat faces. */
export function filament(color: string, axis: THREE.Vector3): THREE.MeshPhysicalMaterial {
  const raster = new THREE.Vector3(1, 0, 1).cross(axis).normalize();
  const material = new THREE.MeshPhysicalMaterial({ color, roughness: 0.5, metalness: 0, specularIntensity: 0.56 });
  return tune(material, (shader) => {
    shader.uniforms.uAxis = { value: axis };
    shader.uniforms.uRaster = { value: raster };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
        uniform vec3 uAxis; uniform vec3 uRaster;
        varying vec3 vMm; varying vec3 vAxisView; varying vec3 vRasterView; varying float vFlat;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vMm = position; vAxisView = normalMatrix * uAxis; vRasterView = normalMatrix * uRaster; vFlat = abs(dot(normalize(normal), uAxis));`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform vec3 uAxis; uniform vec3 uRaster;
        varying vec3 vMm; varying vec3 vAxisView; varying vec3 vRasterView; varying float vFlat;
        float hsHash(float n) { return fract(sin(n * 91.7) * 4371.5); }`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        float hsLayer = dot(vMm, uAxis) / 0.2;
        float hsFine = 1.0 - smoothstep(0.22, 0.75, fwidth(hsLayer));
        float hsWall = 1.0 - smoothstep(0.75, 0.97, vFlat);
        float hsGroup = hsLayer / 6.0;
        float hsBand = mix(hsHash(floor(hsGroup)), hsHash(floor(hsGroup) + 1.0), smoothstep(0.0, 1.0, fract(hsGroup))) - 0.5;
        float hsBandFade = 1.0 - smoothstep(0.3, 1.0, fwidth(hsGroup));
        float hsRun = dot(vMm, uRaster) / 0.42;
        float hsRunFade = (1.0 - smoothstep(0.22, 0.75, fwidth(hsRun))) * smoothstep(0.9, 0.99, vFlat);
        normal = normalize(normal
          + normalize(vAxisView) * hsWall * (cos(6.28318 * hsLayer) * 0.2 * hsFine + hsBand * 0.037 * hsBandFade)
          + normalize(vRasterView) * cos(6.28318 * hsRun) * 0.1 * hsRunFade);`);
  }, "pla");
}

/** Smoked acrylic: clear face-on, darker and brighter-edged at a glance. */
function acrylic(): THREE.MeshPhysicalMaterial {
  const material = new THREE.MeshPhysicalMaterial({
    color: "#232c31", roughness: 0.16, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.12, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false,
  });
  return tune(material, (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `
      float hsEdge = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 3.0);
      diffuseColor.a = mix(diffuseColor.a, 0.95, hsEdge);
      #include <opaque_fragment>`);
  }, "acrylic");
}

const plain = (color: string, roughness: number, extra: THREE.MeshPhysicalMaterialParameters = {}) =>
  tune(new THREE.MeshPhysicalMaterial({ color, roughness, metalness: 0, ...extra }));
const metal = (color: string, roughness: number) => tune(new THREE.MeshPhysicalMaterial({ color, roughness, metalness: 1 }));

/** Brushed aluminium: fine streaks along x that stretch the highlight. */
export function brushed(color: string): THREE.MeshPhysicalMaterial {
  return tune(new THREE.MeshPhysicalMaterial({ color, roughness: 0.34, metalness: 1, anisotropy: 0.7 }));
}

export const GOLD = "#e9b95c";

/** Shared materials by finish name. Printed parts get their own filament material instead. */
export function createFinishes() {
  const finishes: Record<string, THREE.MeshPhysicalMaterial> = {
    steel: metal("#d2d9df", 0.19),
    metal: metal("#c3c8cc", 0.23),
    brass: metal("#e4b05a", 0.22),
    gold: metal(GOLD, 0.18),
    copper: metal("#f39764", 0.2),
    pcb: plain("#112126", 0.35, { clearcoat: 0.68, clearcoatRoughness: 0.18 }),
    glass: plain("#040912", 0.085, { clearcoat: 1, clearcoatRoughness: 0.04, ior: 1.52 }),
    servo: plain("#1c57c9", 0.32, { clearcoat: 0.35, clearcoatRoughness: 0.25 }),
    white: plain("#eeeeea", 0.38, { clearcoat: 0.25, clearcoatRoughness: 0.3 }),
    sky: plain("#59aee0", 0.5),
    ink: plain("#1c1f21", 0.42),
    rubber: plain("#191b1c", 0.88),
    foam: plain("#2c3032", 0.97),
    graphite: plain("#1a1d1f", 0.55),
    slate: plain("#39424a", 0.7),
    cream: plain("#ebe4d3", 0.5),
    sand: plain("#c8b48d", 0.6),
    cyan: plain("#2fe0c8", 0.4, { emissive: "#0c6f62", emissiveIntensity: 1.2 }),
    payload: tune(new THREE.MeshPhysicalMaterial({ color: "#3a3f45", roughness: 0.32, metalness: 0.75, clearcoat: 0.4 })),
    acrylic: acrylic(),
  };
  return finishes;
}

/** What the printed case turns into while the wiring is on show. */
export function ghostMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uColor: { value: new THREE.Color("#8bbfbd") } },
    vertexShader: `
      varying vec3 vN; varying vec3 vV;
      void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }`,
    fragmentShader: `
      uniform vec3 uColor; varying vec3 vN; varying vec3 vV;
      void main() {
        float f = pow(max(0.0, 1.0 - abs(dot(normalize(vN), normalize(vV)))), 2.8);
        gl_FragColor = vec4(uColor * (0.24 + 0.68 * f), 0.036 + 0.34 * f);
      }`,
  });
}
