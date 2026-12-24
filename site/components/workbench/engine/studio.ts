import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

import { tune } from "./materials";

/** A photographer's light tent: a broad key, narrow edge lights and a warm kicker. */
export function studioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const scene = new THREE.Scene();
  const box = new THREE.BoxGeometry();
  const room = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.05, 0.055, 0.06), side: THREE.BackSide }));
  room.scale.set(20, 12, 20);
  scene.add(room);
  const panel = (w: number, h: number, at: [number, number, number], power: number, tint = "#ffffff") => {
    const color = new THREE.Color(tint).multiplyScalar(power);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    mesh.position.set(...at);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
  };
  panel(6.8, 4.4, [-2.5, 5.6, 1.5], 9.6, "#fff6ed");
  panel(1.15, 7, [-8, 1.6, 3], 9, "#d9ecff");
  panel(0.85, 6, [8, 2, -2.5], 14, "#ffdfb5");
  panel(0.4, 5.4, [6, 1.9, 7], 7, "#d9f1ff");
  panel(5.5, 0.5, [0, 4.1, -7], 12, "#d3e9ff");
  panel(5, 1, [2, 1.6, 8.6], 2.4);
  panel(4, 1.6, [1, 2.5, -8.8], 6, "#e4f0ff");
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.03, 0.045, 0.036) }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2;
  scene.add(floor);
  const generator = new THREE.PMREMGenerator(renderer);
  // Three r185 allocates its convolution material just before rendering the room.
  // At normal incidence the projected disk radius squared is exactly Xi.x.
  // Using that identity avoids subtracting sin²(π) from 1 in ANGLE's D3D compiler
  // (X4122). Keep shader diagnostics enabled and leave other Three versions alone.
  scene.onBeforeRender = () => {
    const ggx = (generator as { _ggxMaterial?: THREE.ShaderMaterial })._ggxMaterial;
    if (ggx?.fragmentShader.includes("importanceSampleGGX_VNDF(Xi, vec3(0.0, 0.0, 1.0), roughness)")) {
      ggx.fragmentShader = ggx.fragmentShader
        .replace("t2 = (1.0 - s) * sqrt(1.0 - t1 * t1) + s * t2;", "") // s = 1
        .replace("1.0 - t1 * t1 - t2 * t2", "1.0 - Xi.x");
    }
  };
  const target = generator.fromScene(scene, 0.006);
  generator.dispose();
  scene.traverse((node) => {
    if (node instanceof THREE.Mesh) { node.geometry.dispose(); (node.material as THREE.Material).dispose(); }
  });
  return target.texture;
}

const MAT = { w: 420, d: 300, r: 9, h: 3 };

function matPrint(): THREE.CanvasTexture {
  const scale = 6;
  const canvas = document.createElement("canvas");
  canvas.width = MAT.w * scale;
  canvas.height = MAT.d * scale;
  const g = canvas.getContext("2d")!;
  g.scale(scale, scale);
  g.translate(MAT.w / 2, MAT.d / 2);
  g.fillStyle = g.strokeStyle = "#ffffff";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = "600 4.4px ui-monospace, Menlo, 'DejaVu Sans Mono', monospace";
  for (let x = -18; x <= 18; x += 1) if (x % 2 === 0) for (const z of [-134.6, 134.8]) g.fillText(String(x + 18), x * 10, z);
  for (let z = -12; z <= 12; z += 1) if (z % 2 === 0) for (const x of [-194.5, 194.5]) g.fillText(String(z + 12), x, z * 10);
  g.lineWidth = 0.35;
  for (let mm = -180; mm <= 180; mm += 1) {
    const long = mm % 10 === 0 ? 4.4 : mm % 5 === 0 ? 3 : 1.8;
    for (const side of [-1, 1]) { g.beginPath(); g.moveTo(mm, side * 130); g.lineTo(mm, side * (130 - long)); g.stroke(); }
  }
  g.textAlign = "left";
  g.font = "700 7px -apple-system, 'Helvetica Neue', Arial, sans-serif";
  g.fillText("HACKSHOP", -178, 142.6);
  g.textAlign = "right";
  g.font = "500 4.2px ui-monospace, Menlo, 'DejaVu Sans Mono', monospace";
  g.fillText("1 square = 10 mm", 178, 142.6);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** The bench: a self-healing cutting mat on a dark worktop that fades into the page. */
export function createBench(background: THREE.Color): THREE.Group {
  const group = new THREE.Group();
  const top = tune(new THREE.MeshPhysicalMaterial({ color: "#060908", roughness: 0.8, specularIntensity: 0.35 }), (shader) => {
    shader.uniforms.uPage = { value: background };
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vFloor;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvFloor = (modelMatrix * vec4(position, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vFloor; uniform vec3 uPage;")
      .replace("#include <opaque_fragment>", "#include <opaque_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, uPage, smoothstep(150.0, 470.0, length(vFloor.xz * vec2(0.85, 1.0))));");
  }, "bench");
  const worktop = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), top);
  worktop.rotation.x = -Math.PI / 2;
  worktop.position.y = -MAT.h;
  worktop.receiveShadow = true;
  group.add(worktop);

  const shape = new THREE.Shape();
  const x = MAT.w / 2 - MAT.r;
  const y = MAT.d / 2 - MAT.r;
  shape.absarc(x, y, MAT.r, 0, Math.PI / 2, false);
  shape.absarc(-x, y, MAT.r, Math.PI / 2, Math.PI, false);
  shape.absarc(-x, -y, MAT.r, Math.PI, 1.5 * Math.PI, false);
  shape.absarc(x, -y, MAT.r, 1.5 * Math.PI, 2 * Math.PI, false);
  const slab = new THREE.ExtrudeGeometry(shape, { depth: MAT.h - 0.6, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.5, bevelOffset: -0.5, bevelSegments: 3, curveSegments: 10 });
  slab.rotateX(-Math.PI / 2);
  slab.translate(0, -MAT.h + 0.3, 0);
  const mat = tune(new THREE.MeshPhysicalMaterial({ color: "#094539", roughness: 0.69, specularIntensity: 0.38 }), (shader) => {
    shader.uniforms.uPrint = { value: matPrint() };
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vMat; varying float vUp;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvMat = position; vUp = normal.y;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vMat; varying float vUp; uniform sampler2D uPrint;
      float stipple(vec2 p) {
        vec3 v = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
        v += dot(v, v.yzx + 33.33);
        return fract((v.x + v.y) * v.z) - 0.5;
      }
      float hsGrid(vec2 p, float pitch, float width) {
        vec2 w = max(fwidth(p), vec2(0.0001)); vec2 d = abs(fract(p / pitch + 0.5) - 0.5) * pitch;
        vec2 l = (1.0 - smoothstep(vec2(width) * 0.5, vec2(width) * 0.5 + w, d)) * clamp(width / w, 0.0, 1.0);
        return max(l.x, l.y);
      }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
      if (vUp > 0.9) {
        vec2 p = vMat.xz;
        float inside = step(abs(p.x), 180.3) * step(abs(p.y), 130.3);
        float line = max(hsGrid(p, 10.0, 0.22) * 0.34, hsGrid(p + vec2(20.0, 30.0), 50.0, 0.4) * 0.62) * inside;
        float print = texture2D(uPrint, vec2(p.x / ${MAT.w.toFixed(1)} + 0.5, 0.5 - p.y / ${MAT.d.toFixed(1)})).a * 0.72;
        // Millimetre-space grain stays on the vinyl as the camera moves.
        float grain = stipple(floor(p * 5.0)) * (1.0 - smoothstep(0.08, 0.38, length(fwidth(p))));
        float pool = 1.0 - smoothstep(35.0, 228.0, length((p + vec2(32.0, 12.0)) * vec2(0.87, 1.14)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.67, 0.53), max(line, print) * 0.58);
        diffuseColor.rgb *= (0.42 + 0.72 * pool) * (1.0 + grain * 0.18);
      }`);
  }, "mat");
  const mesh = new THREE.Mesh(mergeVertices(slab), mat);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  group.add(mesh);
  return group;
}
