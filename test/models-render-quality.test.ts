import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { getBoardModel } from "../site/lib/models/boards";
import {
  attachStlGeometry,
  buildBoard,
  DEFAULT_SCREEN_TEXTURE,
  finishFor,
  MAX_SCREEN_TEXTURE,
  screenTextureSize,
  setPartState,
} from "../site/lib/models/build";
// Note: site/ and the repo root each install three, so compare with the
// is* flags rather than instanceof.
import { createSoftboxScene, SOFTBOXES, STUDIO_PRESETS } from "../site/lib/models/studio";
import type { BoardModel, ModelPart } from "../site/lib/models/types";

const ORB_ID = "waveshare-esp32-s3-touch-amoled-1-75c";

function orb(): BoardModel {
  const model = getBoardModel(ORB_ID);
  if (!model) throw new Error("orb model missing");
  return model;
}

function part(over: Partial<ModelPart> & Pick<ModelPart, "id" | "kind">): ModelPart {
  return {
    name: over.id,
    shape: "box",
    size: [10, 10, 2],
    position: [0, 0, 0],
    color: "#888888",
    explode: [0, 0, 0],
    lesson: "Test part.",
    ...over,
  };
}

function testModel(parts: ModelPart[]): BoardModel {
  return {
    deviceId: "test-board",
    name: "Test board",
    outer: { w: 60, h: 60, t: 10, shape: "box" },
    orientation: "upright",
    parts,
    sources: [],
  };
}

function lineCount(root: THREE.Object3D): number {
  let n = 0;
  root.traverse((object) => {
    if ((object as THREE.LineSegments).isLineSegments) n += 1;
  });
  return n;
}

describe("3D materials", () => {
  it("renders cover glass as reflective see-through glass", () => {
    const board = buildBoard(orb());
    const glass = board.parts.get("glass")!.materials[0] as THREE.MeshPhysicalMaterial;
    expect(glass.isMeshPhysicalMaterial).toBe(true);
    expect(glass.ior).toBeCloseTo(1.5);
    expect(glass.specularIntensity).toBe(1);
    expect(glass.roughness).toBeLessThan(0.1);
    expect(glass.transparent).toBe(true);
    expect(glass.opacity).toBeLessThan(0.5);
    expect(glass.envMapIntensity).toBeGreaterThan(1);
    expect(glass.transmission).toBe(0);
  });

  it("uses transmission glass when the viewer asks for it", () => {
    const board = buildBoard(orb(), { glass: "transmission" });
    const glass = board.parts.get("glass")!.materials[0] as THREE.MeshPhysicalMaterial;
    expect(glass.transmission).toBe(1);
    expect(glass.ior).toBeCloseTo(1.5);
    // The tint stays near white so the screen behind is not darkened.
    expect(glass.color.r).toBeGreaterThan(0.8);
  });

  it("gives metal case shells brushed anisotropy and keeps small metal parts plain", () => {
    const board = buildBoard(orb());
    const caseMat = board.parts.get("case")!.materials[0] as THREE.MeshPhysicalMaterial;
    expect(caseMat.isMeshPhysicalMaterial).toBe(true);
    expect(caseMat.metalness).toBe(1);
    expect(caseMat.anisotropy).toBeGreaterThan(0);
    const port = board.parts.get("usb-c")!.materials[0] as THREE.MeshPhysicalMaterial;
    expect(port.isMeshPhysicalMaterial).toBe(true);
    expect(port.anisotropy).toBe(0);
  });

  it("supports the anodized and matte-plastic finishes", () => {
    const board = buildBoard(
      testModel([
        part({ id: "shell", kind: "shell-back", shape: "roundedBox", finish: "anodized" }),
        part({ id: "foot", kind: "button", finish: "matte-plastic" }),
      ]),
    );
    const shell = board.parts.get("shell")!.materials[0] as THREE.MeshPhysicalMaterial;
    expect(shell.isMeshPhysicalMaterial).toBe(true);
    expect(shell.metalness).toBeGreaterThan(0.8);
    expect(shell.anisotropy).toBeGreaterThan(0);
    const foot = board.parts.get("foot")!.materials[0]!;
    expect((foot as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial).toBeFalsy();
    expect(foot.roughness).toBeGreaterThan(0.6);
  });

  it("restricts clearcoat to glossy plastic", () => {
    const model = testModel([
      part({ id: "shell", kind: "shell-front", finish: "plastic" }),
      part({ id: "spk", kind: "speaker", shape: "cylinder" }),
      part({ id: "printed", kind: "stand", finish: "plastic", stl: "/stand.stl", stlMatrix: [] }),
    ]);
    expect(finishFor(model.parts[1]!)).toBe("matte-plastic");
    expect(finishFor(model.parts[2]!)).toBe("matte-plastic");
    const board = buildBoard(model);
    const glossy = board.parts.get("shell")!.materials[0] as THREE.MeshPhysicalMaterial;
    expect(glossy.clearcoat).toBeGreaterThan(0);
    for (const id of ["spk", "printed"]) {
      const mat = board.parts.get(id)!.materials[0] as THREE.MeshPhysicalMaterial;
      expect(mat.clearcoat ?? 0, id).toBe(0);
    }
  });
});

describe("lazy part outlines", () => {
  it("builds no outlines up front and creates one on first highlight", () => {
    const board = buildBoard(orb());
    expect(lineCount(board.group)).toBe(0);

    const glass = board.parts.get("glass")!;
    setPartState(glass, "dimmed");
    expect(lineCount(board.group)).toBe(0);

    setPartState(glass, "selected");
    expect(lineCount(board.group)).toBe(1);
    expect(glass.outline.visible).toBe(true);
    expect(glass.outline.raycast).toBeTypeOf("function");

    setPartState(glass, "normal");
    expect(glass.outline.visible).toBe(false);
    expect(lineCount(board.group)).toBe(1);
  });

  it("still exposes BuiltPart.outline for existing callers", () => {
    const board = buildBoard(orb());
    const built = board.parts.get("case")!;
    const outline = built.outline;
    expect(outline.isLineSegments).toBe(true);
    expect(outline.parent).toBe(built.mesh);
    expect(built.outline).toBe(outline);
  });

  it("rebuilds a visible outline against swapped STL geometry", () => {
    const model = orb();
    const board = buildBoard(model);
    const stand = board.parts.get("printed-stand")!;
    setPartState(stand, "selected");
    const before = stand.outline;

    const stl = new THREE.BoxGeometry(10, 10, 10).toNonIndexed();
    stl.deleteAttribute("uv");
    attachStlGeometry(board, "printed-stand", stl);

    const after = stand.outline;
    expect(after).not.toBe(before);
    expect(before.parent).toBeNull();
    expect(after.visible).toBe(true);
    expect(lineCount(stand.mesh)).toBe(1);
  });
});

describe("screen textures", () => {
  it("keeps 1024 px on the long edge without a native resolution", () => {
    expect(DEFAULT_SCREEN_TEXTURE).toBe(1024);
    expect(screenTextureSize(43.76, 43.76)).toEqual([1024, 1024]);
    expect(screenTextureSize(40, 20)).toEqual([1024, 512]);
  });

  it("draws at twice the panel's native resolution, capped", () => {
    expect(screenTextureSize(43.76, 43.76, [466, 466])).toEqual([932, 932]);
    expect(screenTextureSize(30, 20, [1280, 800])).toEqual([2048, 1280]);
    const [w, h] = screenTextureSize(30, 20, [4000, 2000]);
    expect(Math.max(w, h)).toBe(MAX_SCREEN_TEXTURE);
    expect(w / h).toBeCloseTo(2);
  });

  it("asks the canvas factory for twice the native size when the part has one", () => {
    const sizes: Array<[number, number]> = [];
    const createCanvas = (width: number, height: number) => {
      sizes.push([width, height]);
      return null;
    };
    const screen = part({
      id: "lcd",
      kind: "screen",
      finish: "screen",
      display: "status",
      displayResolution: [320, 170],
    });
    buildBoard(testModel([screen]), { createCanvas });
    expect(sizes).toEqual([[640, 340]]);

    sizes.length = 0;
    buildBoard(testModel([{ ...screen, displayResolution: undefined }]), { createCanvas });
    expect(sizes).toEqual([[1024, 1024]]);
  });
});

describe("studio", () => {
  it("builds a softbox scene with emissive panels and no network assets", () => {
    const scene = createSoftboxScene();
    const panels = scene.children.filter((child) => child.name.startsWith("softbox-"));
    expect(panels).toHaveLength(SOFTBOXES.length);
    for (const panel of panels) {
      const material = (panel as THREE.Mesh).material as THREE.MeshBasicMaterial;
      // Brighter than white so PMREM yields real highlights.
      expect(Math.max(material.color.r, material.color.g, material.color.b)).toBeGreaterThan(0.4);
    }
    expect(SOFTBOXES.some((box) => box.name === "top")).toBe(true);
  });

  it("ships presets for both viewer variants", () => {
    expect(STUDIO_PRESETS.standard.keyIntensity).toBeGreaterThan(0);
    expect(STUDIO_PRESETS.recipe.exposure).toBeGreaterThan(0);
  });
});
