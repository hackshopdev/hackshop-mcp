import { afterEach, describe, expect, it, vi } from "vitest";
import { LESSON_DEVICE_IDS, lessonForDevice, lessonPath } from "../src/core/hardware-lessons";
import { lessonEvent } from "@/components/lessons/events";
import { lessonCopy } from "@/lib/lessons/catalog";
import { lessonBoards, lessonSlugs, isLesson, selectedBoardQuery } from "@/lib/lessons/paths";
import { publicShareTarget } from "@/lib/public-share";
import { track } from "@/lib/analytics";

vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
afterEach(() => vi.clearAllMocks());

describe("lesson identity across clients", () => {
  it("offers the same seven exact models and public links across both languages", () => {
    expect(lessonSlugs).toEqual(Object.keys(lessonCopy));
    const ids = lessonSlugs.flatMap(slug => Array.from(lessonBoards[slug] as readonly string[]));
    const reference = "m5stack-cardputer-v1-1";
    expect(LESSON_DEVICE_IDS).toHaveLength(7);
    expect(ids.filter(id => id !== reference).sort()).toEqual([...LESSON_DEVICE_IDS].sort());
    expect(lessonForDevice(reference)).toBeNull();
    for (const id of LESSON_DEVICE_IDS) {
      const lesson = lessonForDevice(id)!;
      expect(lesson.kind).toBe("simulation");
      expect(lessonBoards[lesson.id]).toContain(id);
      for (const locale of ["en", "ja"] as const) {
        const path = lessonPath(id, locale)!;
        expect("https://www.hackshop.dev" + path).toBe(locale === "ja" ? lesson.page_url_ja : lesson.page_url);
        const target = publicShareTarget(path)!;
        const share = new URL(target.url);
        expect(target).toMatchObject({ locale, surface: "lessons" });
        expect(share.searchParams.get("utm_campaign")).toBe("lessons");
        for (const k of ["utm_source", "utm_medium", "utm_campaign"]) share.searchParams.delete(k);
        expect(share.pathname + share.search).toBe(path);
      }
    }
  });

  it("keeps only the model on locale switches and asks again for conflicting revisions", () => {
    const pi = "/ja/lessons/raspberry-pi";
    const q = "?device=raspberry-pi-5";
    expect(selectedBoardQuery(pi, q + "&note=private&ref=mobile")).toBe(q);
    expect(selectedBoardQuery("/lessons/stopwatch", "?device=m5stack-stopwatch")).toBe("");
    expect(selectedBoardQuery("/projects/demo", q)).toBe("");
    for (const bad of ["?device=raspberry-pi-50", q + "&device=raspberry-pi-4b", "?device=m5stack-stopwatch",
      "?choose=1", "?device=", "?device=private%40example.com"]) {
      expect(selectedBoardQuery(pi, bad)).toBe("?choose=1");
      expect(publicShareTarget(pi + bad)).toBeNull();
    }
    expect(isLesson("constructor")).toBe(false);
    for (const path of ["/lessons/toString", "/lessons/_", "/lessons/../projects", pi + q + "&extra=x",
      "/lessons/stopwatch#private", "/lessons/cardputer?device=raspberry-pi-5", "/ja/lessons?notes=saved"]) {
      expect(publicShareTarget(path)).toBeNull();
    }
  });

  it("never forwards free text, raw key presses or arbitrary IDs through lesson telemetry", () => {
    lessonEvent("cardputer", "m5stack-cardputer-adv", "ja", "correct", 2);
    lessonEvent("stopwatch", "m5stack-stopwatch", "en", "attempt", 987);
    lessonEvent("cardputer", "m5stack-stopwatch", "en", "finish");
    lessonEvent("cardputer", "L", "en", "finish");
    lessonEvent("cardputer", "m5stack-cardputer-adv", "en", "raw" as never);
    expect(vi.mocked(track).mock.calls).toEqual([
      ["hardware_lesson_correct", { lesson: "cardputer", locale: "ja", mode: "simulation", step: 2, device_id: "m5stack-cardputer-adv" }],
      ["hardware_lesson_attempt", { lesson: "stopwatch", locale: "en", mode: "simulation", device_id: "m5stack-stopwatch" }],
    ]);
  });
});
