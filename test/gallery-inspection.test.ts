import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { Box3, BoxGeometry, Group, Mesh, PerspectiveCamera, Sphere, Vector3, type WebGLRenderer } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { frameFor } from "@/lib/models/fit-viewer";
import { galleryDetailNames, galleryGeometry } from "@/lib/gallery-geometry";
import { galleryLineArt } from "@/lib/gallery-line-art";
import { galleryDrawing, lineFile, traceLineFrame } from "@/lib/gallery-line-download";
import { CREDITED_DEVICE_IDS, renderCredit } from "@/lib/render-credits";

function illustration() {
  const model = new Group();
  const board = new Mesh(new BoxGeometry(2, 1, .1));
  const second = board.clone();
  second.position.z = .2;
  model.add(board, second);
  return { model, board, second };
}

describe("gallery illustration", () => {
  it("spaces shared meshes in world axes even inside a rotated, scaled group and restores their exact positions", () => {
    const { model, board, second } = illustration();
    model.position.set(1, 3, .02);
    model.scale.set(2, 1, .25);
    model.rotation.y = Math.PI / 2;
    const bounds = new Box3().setFromObject(model, true);
    const controls = galleryGeometry(model, bounds);
    const separated = controls.pose(100, -1);
    expect(separated.min.x).toBeLessThan(bounds.min.x - .5);
    expect(separated.max.x).toBeGreaterThan(bounds.max.x + .5);
    expect(separated.min.y).toBeCloseTo(bounds.min.y);
    expect(separated.max.z).toBeCloseTo(bounds.max.z);
    expect(controls.pose(100, -1)).toEqual(separated);
    expect(controls.pose(0, -1)).toEqual(bounds);
    expect(board.position.toArray()).toEqual([0, 0, 0]);
    expect(second.position.toArray()).toEqual([0, 0, .2]);
    expect(board.geometry).toBe(second.geometry);
  });

  it("never exposes legacy asset names as labels", () => {
    const { model, board } = illustration();
    board.name = "unreviewed-name";
    board.userData.illustrationDetail = { en: "untrusted", ja: "未確認" };
    model.children[0].userData = { ...board.userData, deviceId: "legacy", labelVersion: 1, illustration: true };
    expect(galleryDetailNames(model, [board], "legacy", "en")).toBeNull();
    expect(galleryDetailNames(model, [board], "xgo-duck", "en")).toBeNull();
  });

  it("picks the nearest visible shape and reframes only the isolated one", () => {
    const { model, board, second } = illustration();
    const controls = galleryGeometry(model, new Box3().setFromObject(model));
    const camera = new PerspectiveCamera(45, 1, .01, 50);
    camera.position.z = 5;
    camera.updateMatrixWorld();
    expect(controls.pick(camera, 0, 0)).toBe(1);
    expect(controls.pick(camera, .9, .9)).toBe(-1);
    const extent = controls.pose(55, 0);
    expect(board.visible).toBe(true);
    expect(second.visible).toBe(false);
    expect(controls.pick(camera, 0, 0)).toBe(0);
    expect(extent.getCenter(new Vector3()).z).toBeCloseTo(board.position.z);
    controls.pose(55, -1);
    expect(second.visible).toBe(true);
    expect(controls.pick(camera, 0, 0)).toBe(1);
  });

  it("captures the current camera and shape matrices with bounded pixels, without owning GLB buffers", () => {
    const { model, board, second } = illustration();
    const controls = galleryGeometry(model, new Box3().setFromObject(model));
    const initial = { name: "old" };
    const renderer = {
      getContext: () => ({ isContextLost: () => false }),
      getDrawingBufferSize: (v: Vector3) => v.set(4500, 9000, 0),
      getRenderTarget: () => initial,
      setRenderTarget: vi.fn(),
      readRenderTargetPixels: vi.fn(),
      render: vi.fn(),
    };
    const camera = new PerspectiveCamera();
    const line = galleryLineArt(renderer as unknown as WebGLRenderer, camera, controls.meshes);
    controls.pose(75, 1);
    camera.position.z = 4;
    const result = line.capture();
    expect(result.width).toBe(800);
    expect(result.height).toBe(1600);
    expect(renderer.setRenderTarget).toHaveBeenLastCalledWith(initial);
    const [pass, usedCamera] = renderer.render.mock.calls[0];
    expect(usedCamera).toBe(camera);
    expect(pass.children[0].visible).toBe(false);
    expect(pass.children[1].matrix).toEqual(second.matrixWorld);
    const dispose = vi.spyOn(board.geometry, "dispose");
    line.dispose();
    expect(dispose).not.toHaveBeenCalled();
  });
});

// Rows are given in the top-down order used in the downloaded illustration.
function frame(...rows: string[]) {
  const pixels = new Uint8Array(rows.reverse().flatMap(row => [...row].flatMap(pixel =>
    pixel === "." ? [0,0,0,0] : pixel === "x" ? [255,128,128,1] : [128,128,255,Number(pixel)])));
  return { width: rows[0].length, height: rows.length, pixels };
}

describe("gallery vector downloads", () => {
  it("traces silhouettes with a single stroke, preserving upper-left orientation", () => {
    const d = traceLineFrame(frame("........", ".11111..", ".11111..", "........", "........", "........"));
    expect(d).toBe("M1 1 6 1 6 3 1 3 1 1Z");
    expect(traceLineFrame(frame("111", "111"))).toBe("");
    expect(traceLineFrame(frame("112", "112"))).toBe("M2 0 2 2");
    expect(traceLineFrame(frame("11x", "11x"))).toBe("M2 0 2 2");
  });

  it("preserves all edges through a four-way junction", () => {
    const d = traceLineFrame(frame("1122","1122","3344","3344"));
    for (const point of ["2 0", "2 4", "0 2", "4 2"]) expect(d).toContain(point);
    expect(d).not.toMatch(/NaN|undefined/);
  });

  it("exports actual SVG paths, escapes markup, and marks the selected shape in both languages", async () => {
    const sample = frame("......", ".111..", ".111..", "......");
    const info = { label: 'A & <test>', deviceId: "example", ja: false, isolated: 1, total: 10, percent: 55 };
    const svg = galleryDrawing(sample, info);
    expect(svg).toContain("A &amp; &lt;test&gt;");
    expect(svg).toContain("Shape 2 of 10");
    expect(svg).toContain('d="M1 1');
    expect(svg).not.toContain("<image");
    expect(await (await lineFile(svg, "svg")).text()).toBe(svg);
    expect(galleryDrawing(sample, { ...info, ja: true })).toContain("形状 2 / 10");
    expect(galleryDrawing(sample, { ...info, isolated: -1 })).toContain("Geometry spacing 55%");
    expect(() => galleryDrawing(frame("..."), info)).toThrow("Empty drawing");
  });

  it("keeps maker credit and licence URLs in the visible artwork also used by the PNG encoder", () => {
    for (const deviceId of CREDITED_DEVICE_IDS) for (const ja of [false, true]) {
      const credit = renderCredit(deviceId)!;
      const svg = galleryDrawing(frame(".11.", ".11."), { label: "Title", deviceId, ja, isolated: -1, total: 7, percent: 90 });
      expect(svg).toContain(credit.text[ja ? "ja" : "en"]);
      expect(svg).toContain(credit.href);
    }
  });
});

describe("new directory models", () => {
  it.each(["reachy-mini-wireless", "xgo-duck", "brilliant-labs-halo", "omi-pendant", "seeed-respeaker-clip"])(
    "loads %s through the gallery, isolates every shape and fits its separated view", async id => {
      const source = readFileSync("site/public/directory-models/" + id + "/model.glb");
      const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(source).buffer, "");
      const box = new Box3().setFromObject(scene, true);
      const controls = galleryGeometry(scene, box);
      const size = box.getSize(new Vector3());
      const back = size.y < .3 * Math.max(size.x, size.z)
        ? new Vector3(.55, 1.15, .85).normalize()
        : new Vector3(.68, .38, 1).normalize();
      expect(controls.meshes.length).toBeGreaterThan(10);
      expect(controls.meshes.length).toBeLessThanOrEqual(255);
      const en = galleryDetailNames(scene, controls.meshes, id, "en")!;
      const ja = galleryDetailNames(scene, controls.meshes, id, "ja")!;
      expect(new Set(en).size).toBe(controls.meshes.length);
      expect(new Set(ja).size).toBe(controls.meshes.length);
      expect(ja.every(name => /[ぁ-んァ-ヶ一-龯]/.test(name))).toBe(true);
      const svg = galleryDrawing(frame("..1", "..1"), { deviceId:id, label:id, ja:true, isolated:0, total:ja.length, percent:0, detail:ja[0] });
      expect(svg).toContain(ja[0]);
      const saved = controls.meshes.map(m => m.position.clone());
      for (let index = 0; index < controls.meshes.length; index++) {
        const current = controls.pose(65, index);
        expect(controls.meshes.filter(m => m.visible)).toEqual([controls.meshes[index]]);
        expect(current.getBoundingSphere(new Sphere()).radius).toBeGreaterThan(0);
      }
      for (const percent of [100, 0]) {
        const extent = controls.pose(percent, -1);
        const { center, radius } = extent.getBoundingSphere(new Sphere());
        const frame = frameFor(extent.getSize(new Vector3()), back, 32, radius * 3.35);
        for (const aspect of [295 / 323, 738 / 430]) {
          const camera = new PerspectiveCamera(32, aspect, radius / 100, radius * 60);
          camera.position.copy(center).addScaledVector(back, Math.min(frame(aspect), radius * 8));
          camera.lookAt(center);
          camera.updateMatrixWorld();
          for (const x of [extent.min.x, extent.max.x]) for (const y of [extent.min.y, extent.max.y]) {
            for (const z of [extent.min.z, extent.max.z]) {
              const point = new Vector3(x,y,z).project(camera);
              expect(Math.max(Math.abs(point.x), Math.abs(point.y))).toBeLessThan(.93);
            }
          }
        }
      }
      expect(controls.meshes.every((m,i) => m.visible && m.position.equals(saved[i]))).toBe(true);
    },
  );
});
