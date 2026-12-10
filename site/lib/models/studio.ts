import * as THREE from "three";
import { HorizontalBlurShader } from "three/examples/jsm/shaders/HorizontalBlurShader.js";
import { VerticalBlurShader } from "three/examples/jsm/shaders/VerticalBlurShader.js";

// Product-shot studio for the realtime model viewers: a procedural softbox
// environment (no network HDRI), key / rim / fill lights and a soft contact
// shadow under the subject. Every viewer can adopt it with one call:
//
//   const studio = createStudio(renderer, scene, { center, radius, floorY, subject: board.group });
//   ...each frame: studio.beforeRender(); renderer.render(scene, camera);
//   ...on webglcontextrestored: studio.rebuild();
//   ...on unmount: studio.dispose();
//
// Tone mapping: Khronos PBR Neutral rather than AgX. Neutral is built for
// product rendering: it leaves base colours (the #ff7a00 accent, case
// colours, screen UI) almost 1:1 up to ~80% brightness and only rolls off the
// highlights, while AgX desaturates and shifts saturated brand colours towards
// grey-orange, which made the accent and the avatar screen look washed out.

export type StudioToneMapping = "neutral" | "agx" | "aces";

export interface StudioFrame {
  /** World-space centre of the subject (all explode states). */
  center: THREE.Vector3;
  /** Rough world-space radius of the subject, used to scale lights and shadow. */
  radius: number;
  /** World-space height of the surface the subject rests on. */
  floorY: number;
}

export interface ContactShadowOptions {
  /** Final opacity of the shadow decal (0-1). */
  opacity?: number;
  /** Blur amount; higher is softer. */
  blur?: number;
  /** How dark parts touching the floor get before the opacity is applied. */
  darkness?: number;
  /** Render-target size in pixels. */
  resolution?: number;
  /** Shadow plane width/depth as a multiple of the radius. */
  size?: number;
  /** How far above the floor objects still cast a shadow, as a multiple of the radius. */
  height?: number;
}

export interface StudioOptions extends StudioFrame {
  /** Object whose movement should re-render the contact shadow (e.g. the board group). */
  subject?: THREE.Object3D;
  toneMapping?: StudioToneMapping;
  exposure?: number;
  environmentIntensity?: number;
  keyIntensity?: number;
  rimIntensity?: number;
  fillIntensity?: number;
  hemiIntensity?: number;
  /** Key-light shadow maps so parts shade each other. Default true. */
  selfShadows?: boolean;
  /** Soft contact shadow under the subject. Default on. */
  contactShadow?: boolean | ContactShadowOptions;
}

export interface Studio {
  lights: {
    key: THREE.DirectionalLight;
    rim: THREE.DirectionalLight;
    fill: THREE.DirectionalLight;
    hemi: THREE.HemisphereLight;
  };
  /** Re-aims lights and the contact shadow for a new subject frame. */
  frame(next: StudioFrame): void;
  /** Forces the contact shadow to re-render on the next beforeRender(). */
  invalidate(): void;
  /** Call right before renderer.render(scene, camera). Cheap when nothing moved. */
  beforeRender(): void;
  /** Regenerates GPU-only resources (environment map, shadow targets), e.g. after webglcontextrestored. */
  rebuild(): void;
  dispose(): void;
}

/** Tuned presets so viewers share one look. */
export const STUDIO_PRESETS = {
  standard: {
    exposure: 1.0,
    environmentIntensity: 1.0,
    keyIntensity: 1.9,
    rimIntensity: 1.1,
    fillIntensity: 0.35,
    hemiIntensity: 0.45,
  },
  recipe: {
    exposure: 1.08,
    environmentIntensity: 1.15,
    keyIntensity: 2.0,
    rimIntensity: 1.4,
    fillIntensity: 0.7,
    hemiIntensity: 0.3,
  },
} as const satisfies Record<string, Partial<StudioOptions>>;

const TONE_MAPPING: Record<StudioToneMapping, THREE.ToneMapping> = {
  neutral: THREE.NeutralToneMapping,
  agx: THREE.AgXToneMapping,
  aces: THREE.ACESFilmicToneMapping,
};

// ---------------------------------------------------------------------------
// Environment

interface Softbox {
  name: string;
  size: [number, number];
  position: [number, number, number];
  color: string;
  intensity: number;
}

/**
 * Softboxes of a small product studio, in an arbitrary unit room of
 * radius ~10. The environment map only keeps directions, so scale is free.
 */
export const SOFTBOXES: readonly Softbox[] = [
  // Big overhead box: the long soft highlight across tops and glass.
  { name: "top", size: [9, 6], position: [0, 9.5, 1], color: "#fff7ee", intensity: 1.8 },
  // Key box front-right: the main shape-defining reflection on metal.
  { name: "key", size: [3.2, 7], position: [7.5, 3, 6.5], color: "#fff3e2", intensity: 3.4 },
  // Fill strip front-left, cooler and dimmer.
  { name: "fill", size: [2.2, 8], position: [-8.5, 1.5, 4], color: "#e9f0ff", intensity: 1.6 },
  // Two rim strips behind, for edge highlights on round cases.
  { name: "rim-left", size: [1.4, 8], position: [-6.5, 2, -7.5], color: "#dfe8ff", intensity: 3.2 },
  { name: "rim-right", size: [1.4, 8], position: [7, 2, -6.5], color: "#fff4e6", intensity: 2.2 },
  // Low front card: lifts the underside of curved metal a little.
  { name: "bounce", size: [10, 2], position: [0, -6, 7], color: "#ffffff", intensity: 0.45 },
];

/** Builds the procedural softbox studio scene that PMREM turns into an environment map. */
export function createSoftboxScene(): THREE.Scene {
  const scene = new THREE.Scene();
  scene.name = "softbox-studio";

  // Dark cyclorama: near-black walls with a slightly lighter floor so metal
  // keeps a hint of ground bounce instead of reflecting pure black.
  const room = new THREE.Mesh(
    new THREE.BoxGeometry(24, 24, 24),
    new THREE.MeshBasicMaterial({ color: new THREE.Color("#0c0d10"), side: THREE.BackSide }),
  );
  room.name = "room";
  scene.add(room);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    new THREE.MeshBasicMaterial({ color: new THREE.Color("#2b2c30") }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -11.9;
  floor.name = "floor";
  scene.add(floor);

  for (const box of SOFTBOXES) {
    const color = new THREE.Color(box.color).multiplyScalar(box.intensity);
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(box.size[0], box.size[1]),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, toneMapped: false }),
    );
    panel.name = `softbox-${box.name}`;
    panel.position.set(...box.position);
    panel.lookAt(0, 0, 0);
    scene.add(panel);
  }
  return scene;
}

function disposeScene(root: THREE.Object3D): void {
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    mesh.geometry?.dispose();
    const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (!material) return;
    for (const mat of Array.isArray(material) ? material : [material]) mat.dispose();
  });
}

// ---------------------------------------------------------------------------
// Contact shadow (blurred depth from below, after three.js webgl_shadow_contact)

class ContactShadow {
  readonly group = new THREE.Group();
  private renderTarget!: THREE.WebGLRenderTarget;
  private blurTarget!: THREE.WebGLRenderTarget;
  private readonly plane: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly blurPlane: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly camera: THREE.OrthographicCamera;
  private readonly depthMaterial: THREE.MeshDepthMaterial;
  private readonly horizontal: THREE.ShaderMaterial;
  private readonly vertical: THREE.ShaderMaterial;
  private readonly darkness: { value: number };
  private size = 1;

  constructor(
    private readonly options: Required<ContactShadowOptions>,
  ) {
    this.group.name = "contact-shadow";
    this.createTargets();

    const geometry = new THREE.PlaneGeometry(1, 1).rotateX(Math.PI / 2);
    this.plane = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({
        map: this.renderTarget.texture,
        opacity: options.opacity,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.plane.name = "contact-shadow-plane";
    this.plane.renderOrder = 1;
    this.plane.scale.y = -1; // the texture is rendered looking up
    this.plane.raycast = () => {};
    this.group.add(this.plane);

    // Clone the uniforms: ShaderMaterial would otherwise share the module-level
    // objects between every viewer on the page.
    this.horizontal = new THREE.ShaderMaterial({
      ...HorizontalBlurShader,
      uniforms: THREE.UniformsUtils.clone(HorizontalBlurShader.uniforms),
      depthTest: false,
    });
    this.vertical = new THREE.ShaderMaterial({
      ...VerticalBlurShader,
      uniforms: THREE.UniformsUtils.clone(VerticalBlurShader.uniforms),
      depthTest: false,
    });
    this.blurPlane = new THREE.Mesh(geometry, this.horizontal);
    this.blurPlane.visible = false;
    this.group.add(this.blurPlane);

    this.camera = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0, 1);
    this.camera.rotation.x = Math.PI / 2; // look up from the floor
    this.group.add(this.camera);

    this.darkness = { value: options.darkness };
    const depth = new THREE.MeshDepthMaterial();
    depth.userData.darkness = this.darkness;
    depth.onBeforeCompile = (shader) => {
      shader.uniforms.darkness = this.darkness;
      shader.fragmentShader = /* glsl */ `
        uniform float darkness;
        ${shader.fragmentShader.replace(
          "gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );",
          "gl_FragColor = vec4( vec3( 0.0 ), ( 1.0 - fragCoordZ ) * darkness );",
        )}
      `;
    };
    depth.depthTest = false;
    depth.depthWrite = false;
    this.depthMaterial = depth;
  }

  private createTargets(): void {
    const res = this.options.resolution;
    this.renderTarget = new THREE.WebGLRenderTarget(res, res);
    this.renderTarget.texture.generateMipmaps = false;
    this.blurTarget = new THREE.WebGLRenderTarget(res, res);
    this.blurTarget.texture.generateMipmaps = false;
  }

  /**
   * Recreates render targets after a context loss. The old ones are dropped,
   * not disposed: their GL objects died with the old context, and deleting
   * them on the restored one only logs INVALID_OPERATION warnings.
   */
  rebuild(): void {
    this.createTargets();
    this.plane.material.map = this.renderTarget.texture;
    this.plane.material.needsUpdate = true;
  }

  frame({ center, radius, floorY }: StudioFrame): void {
    this.size = Math.max(1, radius * this.options.size);
    const height = Math.max(1, radius * this.options.height);
    this.group.position.set(center.x, floorY + Math.max(0.05, radius * 0.0015), center.z);
    this.plane.scale.set(this.size, -1, this.size);
    this.blurPlane.scale.set(this.size, 1, this.size);
    const half = this.size / 2;
    this.camera.left = -half;
    this.camera.right = half;
    this.camera.top = half;
    this.camera.bottom = -half;
    this.camera.near = 0;
    this.camera.far = height;
    this.camera.updateProjectionMatrix();
  }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void {
    const previousTarget = renderer.getRenderTarget();
    const previousClearAlpha = renderer.getClearAlpha();
    const previousBackground = scene.background;
    const previousOverride = scene.overrideMaterial;
    const previousShadowAuto = renderer.shadowMap.autoUpdate;

    this.plane.visible = false;
    scene.background = null;
    scene.overrideMaterial = this.depthMaterial;
    renderer.shadowMap.autoUpdate = false;
    renderer.setClearAlpha(0);

    renderer.setRenderTarget(this.renderTarget);
    renderer.clear();
    renderer.render(scene, this.camera);
    scene.overrideMaterial = previousOverride;

    this.blur(renderer, this.options.blur);
    this.blur(renderer, this.options.blur * 0.4);

    renderer.setRenderTarget(previousTarget);
    renderer.setClearAlpha(previousClearAlpha);
    renderer.shadowMap.autoUpdate = previousShadowAuto;
    scene.background = previousBackground;
    this.plane.visible = true;
  }

  private blur(renderer: THREE.WebGLRenderer, amount: number): void {
    const step = amount / this.options.resolution;
    this.blurPlane.visible = true;

    this.blurPlane.material = this.horizontal;
    this.horizontal.uniforms.tDiffuse!.value = this.renderTarget.texture;
    this.horizontal.uniforms.h!.value = step;
    renderer.setRenderTarget(this.blurTarget);
    renderer.render(this.blurPlane, this.camera);

    this.blurPlane.material = this.vertical;
    this.vertical.uniforms.tDiffuse!.value = this.blurTarget.texture;
    this.vertical.uniforms.v!.value = step;
    renderer.setRenderTarget(this.renderTarget);
    renderer.render(this.blurPlane, this.camera);

    this.blurPlane.visible = false;
  }

  dispose(): void {
    this.renderTarget.dispose();
    this.blurTarget.dispose();
    this.plane.geometry.dispose();
    this.plane.material.dispose();
    this.horizontal.dispose();
    this.vertical.dispose();
    this.depthMaterial.dispose();
    this.group.removeFromParent();
  }
}

/** Changes whenever a direct child of `subject` moves, hides or swaps geometry. */
function subjectSignature(subject: THREE.Object3D | undefined): string {
  if (!subject) return "";
  let sig = "";
  for (const child of subject.children) {
    const e = child.matrixWorld.elements;
    const geometry = (child as THREE.Mesh).geometry;
    sig += `${child.visible ? 1 : 0}${geometry?.uuid ?? ""}${e[12]!.toFixed(2)},${e[13]!.toFixed(2)},${e[14]!.toFixed(2)};`;
  }
  return sig;
}

// ---------------------------------------------------------------------------
// Studio

export function createStudio(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  options: StudioOptions,
): Studio {
  const preset = STUDIO_PRESETS.standard;
  const selfShadows = options.selfShadows ?? true;

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = TONE_MAPPING[options.toneMapping ?? "neutral"];
  renderer.toneMappingExposure = options.exposure ?? preset.exposure;
  renderer.shadowMap.enabled = selfShadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  // Environment ------------------------------------------------------------
  let pmrem: THREE.PMREMGenerator | null = null;
  let envTarget: THREE.WebGLRenderTarget | null = null;
  const buildEnvironment = (afterContextLoss = false) => {
    // After a context loss the old GL objects are already gone; disposing
    // them would only log INVALID_OPERATION warnings, so just drop them.
    if (!afterContextLoss) {
      envTarget?.dispose();
      pmrem?.dispose();
    }
    pmrem = new THREE.PMREMGenerator(renderer);
    const studioScene = createSoftboxScene();
    envTarget = pmrem.fromScene(studioScene, 0.035);
    disposeScene(studioScene);
    scene.environment = envTarget.texture;
  };
  buildEnvironment();
  scene.environmentIntensity = options.environmentIntensity ?? preset.environmentIntensity;

  // Lights -----------------------------------------------------------------
  const hemi = new THREE.HemisphereLight("#eef2ff", "#2a2420", options.hemiIntensity ?? preset.hemiIntensity);
  hemi.name = "studio-hemi";
  const key = new THREE.DirectionalLight("#fff5e8", options.keyIntensity ?? preset.keyIntensity);
  key.name = "studio-key";
  key.castShadow = selfShadows;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 6;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  const rim = new THREE.DirectionalLight("#cfdcff", options.rimIntensity ?? preset.rimIntensity);
  rim.name = "studio-rim";
  // Soft fill from the front-left. A DirectionalLight instead of the old
  // RectAreaLight: that one needed RectAreaLightUniformsLib.init() and
  // contributed nothing without it; the softbox environment already gives
  // the broad area-light reflections.
  const fill = new THREE.DirectionalLight("#e6fff6", options.fillIntensity ?? preset.fillIntensity);
  fill.name = "studio-fill";
  scene.add(hemi, key, key.target, rim, rim.target, fill, fill.target);

  // Contact shadow ---------------------------------------------------------
  const shadowOptions = options.contactShadow ?? true;
  const contact =
    shadowOptions === false
      ? null
      : new ContactShadow({
          opacity: 0.72,
          blur: 3.2,
          darkness: 1.25,
          resolution: 512,
          size: 2.6,
          height: 0.9,
          ...(typeof shadowOptions === "object" ? shadowOptions : {}),
        });
  if (contact) scene.add(contact.group);

  let dirty = true;
  let lastSignature = "";

  const frame = ({ center, radius, floorY }: StudioFrame) => {
    const r = Math.max(radius, 1);
    key.position.set(center.x + r * 0.9, center.y + r * 1.6, center.z + r * 1.2);
    key.target.position.copy(center);
    const cam = key.shadow.camera;
    cam.left = -r * 1.4;
    cam.right = r * 1.4;
    cam.top = r * 1.4;
    cam.bottom = -r * 1.4;
    cam.near = r * 0.2;
    cam.far = r * 5;
    cam.updateProjectionMatrix();
    rim.position.set(center.x - r * 1.2, center.y + r * 0.8, center.z - r * 1.4);
    rim.target.position.copy(center);
    fill.position.set(center.x - r * 1.4, center.y + r * 0.6, center.z + r * 1.4);
    fill.target.position.copy(center);
    key.target.updateMatrixWorld();
    rim.target.updateMatrixWorld();
    fill.target.updateMatrixWorld();
    contact?.frame({ center, radius: r, floorY });
    dirty = true;
  };
  frame(options);

  return {
    lights: { key, rim, fill, hemi },
    frame,
    invalidate() {
      dirty = true;
    },
    beforeRender() {
      if (!contact) return;
      const signature = subjectSignature(options.subject);
      if (!dirty && signature === lastSignature) return;
      lastSignature = signature;
      dirty = false;
      contact.render(renderer, scene);
    },
    rebuild() {
      buildEnvironment(true);
      contact?.rebuild();
      dirty = true;
    },
    dispose() {
      contact?.dispose();
      scene.remove(hemi, key, key.target, rim, rim.target, fill, fill.target);
      key.shadow.map?.dispose();
      if (scene.environment === envTarget?.texture) scene.environment = null;
      envTarget?.dispose();
      pmrem?.dispose();
    },
  };
}
