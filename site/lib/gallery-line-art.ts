import {
  DoubleSide, Mesh, NearestFilter, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial,
  Vector2, WebGLRenderTarget, type Camera, type WebGLRenderer,
} from "three";

// RGB stores the visible normal, alpha a mesh number (0 is the background).
// The same threshold is used when tracing the vector download.
export const CREASE = .055;
export type LineFrame = { pixels: Uint8Array; width: number; height: number };

/**
 * Reuse the viewer's single context and GLB buffers. A depth-tested normal pass
 * gives silhouettes, occlusion boundaries between meshes and sharp folds without
 * drawing tessellation diagonals or any hidden triangles through the case.
 */
export function galleryLineArt(renderer: WebGLRenderer, camera: Camera, meshes: Mesh[]) {
  const target = new WebGLRenderTarget(1, 1, { minFilter: NearestFilter, magFilter: NearestFilter });
  const surface = new Scene();
  const marker = new ShaderMaterial({
    side: DoubleSide,
    uniforms: { shapeId: { value: 0 } },
    vertexShader: `
      varying vec3 surfaceNormal;
      void main() {
        surfaceNormal = normalMatrix * normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float shapeId;
      varying vec3 surfaceNormal;
      void main() {
        gl_FragColor = vec4(normalize(surfaceNormal) * (gl_FrontFacing ? .5 : -.5) + .5, shapeId);
      }`,
  });
  const copies = meshes.map((mesh, index) => {
    const copy = new Mesh(mesh.geometry, marker);
    copy.matrixAutoUpdate = false;
    copy.onBeforeRender = () => {
      marker.uniforms.shapeId.value = (1 + index % 255) / 255;
      marker.uniformsNeedUpdate = true;
    };
    surface.add(copy);
    return copy;
  });

  const paper = new Scene();
  const flat = new OrthographicCamera(-1, 1, 1, -1, 0, 2);
  const stepSize = new Vector2();
  const outline = new ShaderMaterial({
    uniforms: { source: { value: target.texture }, stepSize: { value: stepSize } },
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      varying vec2 point;
      void main() {
        point = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }`,
    fragmentShader: `
      varying vec2 point;
      uniform sampler2D source;
      uniform vec2 stepSize;
      float edge(vec4 a, vec4 b) {
        vec3 delta = a.rgb - b.rgb;
        return max(step(.001, abs(a.a - b.a)), step(${CREASE}, dot(delta, delta)));
      }
      void main() {
        vec4 c = texture2D(source, point);
        vec2 dx = vec2(stepSize.x, 0.);
        vec2 dy = vec2(0., stepSize.y);
        float ink = max(max(edge(c, texture2D(source, point + dx)), edge(c, texture2D(source, point - dx))),
                        max(edge(c, texture2D(source, point + dy)), edge(c, texture2D(source, point - dy))));
        gl_FragColor = vec4(mix(vec3(.976, .98, .962), vec3(.072, .157, .133), ink), 1.);
      }`,
  });
  const sheet = new PlaneGeometry(2, 2);
  paper.add(new Mesh(sheet, outline));
  const size = new Vector2();

  function paint(width: number, height: number) {
    copies.forEach((copy, index) => {
      const mesh = meshes[index];
      copy.visible = mesh.visible;
      copy.matrix.copy(mesh.matrixWorld);
      copy.matrixWorldNeedsUpdate = true;
    });
    target.setSize(width, height);
    const previous = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(target);
      renderer.render(surface, camera);
    } finally {
      renderer.setRenderTarget(previous);
    }
  }

  return {
    draw() {
      renderer.getDrawingBufferSize(size);
      if (!size.x || !size.y) return;
      paint(size.x, size.y);
      stepSize.set(1 / size.x, 1 / size.y);
      renderer.render(paper, flat);
    },
    capture(): LineFrame {
      renderer.getDrawingBufferSize(size);
      if (!size.x || !size.y || renderer.getContext().isContextLost()) throw new Error("No drawing surface");
      // Bound memory independently of CSS size, orientation and device scale.
      const scale = Math.min(1600 / Math.max(size.x, size.y), Math.sqrt(1600000 / (size.x * size.y)));
      const width = Math.max(1, Math.round(size.x * scale));
      const height = Math.max(1, Math.round(size.y * scale));
      const pixels = new Uint8Array(width * height * 4);
      paint(width, height);
      try {
        renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
      } finally {
        // Free the larger export buffer even if the viewer now stays idle.
        target.setSize(1, 1);
      }
      return { pixels, width, height };
    },
    dispose() {
      sheet.dispose();
      marker.dispose();
      outline.dispose();
      target.dispose();
      // Copies borrow mesh geometry. BenchViewer releases the originals.
    },
  };
}
