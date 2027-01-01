import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement } from "../site/node_modules/react";
import { createRoot, type Root } from "../site/node_modules/react-dom/client";
import { flushSync } from "../site/node_modules/react-dom";
import { StartBuildButton } from "@/components/StartBuildButton";
import { GadgetPlanner } from "@/components/GadgetPlanner";
import { createProjectFromPlan } from "@/lib/projects/build";
import { saveLocalProject } from "@/lib/projects/local";
import type { Project } from "@/lib/projects/types";
import type { SyncAuth } from "@/lib/ui/project-sync";
import type { ProjectBuildPlan } from "@/lib/uses/build";

const { save, push, track } = vi.hoisted(() => ({ save: vi.fn(), push: vi.fn(), track: vi.fn() }));
let auth: SyncAuth;
vi.mock("../site/node_modules/next/navigation.js", () => ({ useRouter: () => ({ push }), usePathname: () => "/" }));
vi.mock("@/lib/analytics", () => ({ track }));
vi.mock("@/lib/ui/project-sync", () => ({ useSyncAuth: () => auth, saveProjectFor: save }));
vi.mock("@/lib/build-plan-data", () => ({ buildPlanForProject: () => plan }));
const plan = {
  device_id: "raspberry-pi-zero-2w", name: "Pi", platform_id: "linux",
  steps: [{ id: "start", title: "Begin" }], parts: [],
} as ProjectBuildPlan;

// Minimal React event target, as in viewer-controls.test.ts. The real controls,
// hooks and draft lookup run without a browser, an account or a network request.
class Surface extends EventTarget {
  nodeType = 1;
  style = {};
  textContent = "";
  attrs: Record<string, string> = {};
  children: Surface[] = [];
  get ownerDocument() { return document; }
  get tagName() { return this.nodeName.toUpperCase(); }
  constructor(public nodeName: string) { super(); }
  setAttribute(key: string, value: string) { this.attrs[key] = value; }
  removeAttribute(key: string) { delete this.attrs[key]; }
  appendChild(child: Surface) { this.children.push(child); }
  removeChild(child: Surface) { this.children.splice(this.children.indexOf(child), 1); }
  all(): Surface[] { return [this, ...this.children.flatMap(child => child.all())]; }
  click(target: Surface) {
    const event = new Event("click", { bubbles: true, cancelable: true });
    Object.defineProperty(event, "target", { value: target });
    flushSync(() => this.dispatchEvent(event));
  }
}

let root: Root;
const ownerA = "synthetic-a";
const ownerB = "synthetic-b";
function mount(view: "build" | "idea", initial: string | null, ready = true) {
  const host = new Surface("div");
  const body = new Surface("body");
  const clerk = { user: null as { id: string } | null };
  const values = new Map<string, string>();
  vi.stubGlobal("window", Object.assign(new EventTarget(), {
    Clerk: clerk, HTMLIFrameElement: class {}, localStorage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    },
  }));
  vi.stubGlobal("document", Object.assign(new EventTarget(), {
    documentElement: new Surface("html"), body, createElement: (tag: string) => new Surface(tag),
    createTextNode: (text: string) => Object.assign(new Surface("#text"), { nodeType: 3, nodeValue: text }),
  }));
  root = createRoot(host as unknown as Element);
  function render(owner: string | null, loaded = true) {
    clerk.user = owner ? { id: owner } : null;
    auth = { owner, ready: loaded, signedIn: Boolean(owner) };
    flushSync(() => root.render(view === "build"
      ? createElement(StartBuildButton, { deviceId: plan.device_id, source: "build_page", entrySurface: "hardware_lesson" })
      : createElement(GadgetPlanner, { source: "home", initialIdea: "private idea" })));
  }
  render(initial, ready);
  const button = host.all().find(node => node.textContent === (view === "build" ? "Start this build" : "Save idea"))!;
  save.mockImplementation(async (project: Project, synced: boolean) => ({ project, synced, persisted: true }));
  return { render, clerk, button, body, click: () => host.click(button) };
}

async function settle() {
  await vi.dynamicImportSettled();
  await new Promise(resolve => setImmediate(resolve));
}

afterEach(async () => {
  root?.unmount();
  await settle();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe.each(["build", "idea"] as const)("%s owner isolation", view => {
  it("waits for auth, then still supports browser-only saving", async () => {
    const ui = mount(view, null, false);
    expect(ui.button.attrs).toHaveProperty("disabled");
    ui.click();
    await settle();
    expect(save).not.toHaveBeenCalled();
    ui.render(null);
    ui.click();
    await settle();
    expect(save).toHaveBeenCalledWith(expect.any(Object), false, null);
    expect(push).toHaveBeenCalledWith("/projects/" + save.mock.calls[0][0].id);
    expect(track).toHaveBeenCalledWith(view === "idea" ? "idea_saved" : "project_saved",
      view === "idea"
        ? { locale: "en", answers: 0, has_text: true, filters_saved: false }
        : { device_id: plan.device_id, synced: false, cta_surface: "hardware_lesson" });
    const captured = JSON.stringify(track.mock.calls);
    expect(captured).not.toContain("private idea");
    expect(captured).not.toContain(save.mock.calls[0][0].id);
  });

  it("cancels during a lazy import even if Clerk changes before React updates", async () => {
    const ui = mount(view, ownerA);
    ui.click();
    ui.clerk.user = { id: ownerB };
    await settle();
    expect(save).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
    expect(track).not.toHaveBeenCalled();
    expect(ui.button.attrs).not.toHaveProperty("disabled");
    ui.render(ownerB);
    ui.click();
    await settle();
    expect(save).toHaveBeenCalledWith(expect.any(Object), true, ownerB);
    expect(push).toHaveBeenCalledTimes(1);
  });

  it("discards a late completion after sign-out and sign-in, even for the same account", async () => {
    const ui = mount(view, ownerA);
    let finish!: () => void;
    save.mockImplementationOnce((project: Project) => new Promise(resolve => {
      finish = () => resolve({ project, persisted: true, synced: true });
    }));
    ui.click();
    await vi.waitFor(() => expect(save).toHaveBeenCalledWith(expect.any(Object), true, ownerA));
    ui.render(null);
    ui.render(ownerA);
    finish();
    await settle();
    expect(push).not.toHaveBeenCalled();
    expect(track.mock.calls.map(([name]) => name)).toEqual(view === "idea" ? [] : ["build_started"]);
    expect(ui.button.attrs).not.toHaveProperty("disabled");
  });

  it("still measures an actual storage failure in the same session", async () => {
    const ui = mount(view, null);
    save.mockResolvedValueOnce({ persisted: false, synced: false });
    ui.click();
    await settle();
    expect(push).not.toHaveBeenCalled();
    expect(track).toHaveBeenCalledWith(view === "idea" ? "idea_save_failed" : "project_save_failed",
      view === "idea" ? { cta_surface: "home" } : { cta_surface: "hardware_lesson", reason: "storage_unavailable" });
  });
});

it("a browser resume offer cannot navigate or create a separate build after sign-in", async () => {
  const ui = mount("build", null);
  saveLocalProject(createProjectFromPlan({ plan, source: "build_page" }), null);
  ui.click();
  await settle();
  const choices = ui.body.all().filter(node => node.tagName === "BUTTON");
  expect(choices).toHaveLength(3);
  ui.clerk.user = { id: ownerB };
  ui.body.click(choices[0]);
  ui.body.click(choices[1]);
  ui.render(ownerB);
  await settle();
  expect(ui.body.children).toHaveLength(0);
  expect(push).not.toHaveBeenCalled();
  expect(save).not.toHaveBeenCalled();
  expect(track.mock.calls).toEqual([["build_resume_offered", { locale: "en" }]]);
});

it("allows the same guest to save a separate checklist", async () => {
  const ui = mount("build", null);
  const original = saveLocalProject(createProjectFromPlan({ plan, source: "build_page" }), null);
  ui.click();
  await settle();
  ui.body.click(ui.body.all().find(node => node.textContent === "Start a separate build")!);
  await settle();
  expect(save).toHaveBeenCalledWith(expect.objectContaining({ id: expect.not.stringMatching(original.id) }), false, null);
  expect(push).toHaveBeenCalledWith("/projects/" + save.mock.calls[0][0].id);
});
