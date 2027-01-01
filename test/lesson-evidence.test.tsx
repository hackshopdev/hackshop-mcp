import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { Children, createElement, isValidElement, type ReactNode } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { BatteryEvidence, BenchEvidence, compareModel, discharge } from "../site/components/lessons/BenchEvidence";
import { lessonEvidence } from "../src/core/lesson-evidence";
import { records } from "../src/directory-data";
import { track } from "@/lib/analytics";

vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));

function tapLinks(node: ReactNode) {
  Children.forEach(node, child => {
    if (!isValidElement<{ onClick?: () => void; children?: ReactNode }>(child)) return;
    child.props.onClick?.();
    tapLinks(child.props.children);
  });
}

const devices = {
  "brilliant-labs-halo": ["Brilliant Labs Halo", "5nvhO4gLKZ4", "256 × 256"],
  "raspberry-pi-zero-2w": ["Zero 2 W", "Qxcyb5z2HDM", "120 mA"],
  "raspberry-pi-4b": ["Pi 4 Model B", "jyK5pV9AoKY", "2.6 W"],
  "raspberry-pi-5": ["Pi 5", "gL6NudUi1F0", "3.0 W"],
  "m5stack-stackchan": ["CoreS3", "QJGy43q6Kpo", "300"],
  "m5stack-stopwatch": ["C152", "p-kzJ5sOMvU", "v1.0.1"],
  "m5stack-cardputer-adv": ["Cardputer ADV", "7lvcqZ0K_Uw", "TCA8418"],
} as const;

describe("Hardware evidence shared with MCP and the public API", () => {
  it("mirrors the authoritative data byte for byte", () => {
    expect(readFileSync("site/lib/core/lesson-evidence.ts", "utf8"))
      .toBe(readFileSync("src/core/lesson-evidence.ts", "utf8"));
  });
  it.each(["", "toString", "__proto__", "m5stack-cardputer", "m5stack-cardputer-v1-1",
    "raspberry-pi", "raspberry-pi-zero-w", "m5stack-cores3", "m5stack-stopwatch-x", "brilliant-labs-frame"])(
    "never borrows another revision's demo for %s",
    deviceId => {
      expect(lessonEvidence(deviceId)).toBeUndefined();
      expect(renderToStaticMarkup(createElement(BenchEvidence, { deviceId, locale: "ja" }))).toBe("");
    },
  );
  it("records fixed link taps, never raw links, unknown board IDs or battery input", () => {
    vi.mocked(track).mockClear();
    for (const deviceId of ["m5stack-stopwatch?x=12", "__proto__", "custom-project-name"]) {
      tapLinks(BenchEvidence({ deviceId, locale: "ja" }));
    }
    renderToStaticMarkup(createElement(BatteryEvidence, { locale: "ja" }));
    expect(track).not.toHaveBeenCalled();
    const view = BenchEvidence({ deviceId: "m5stack-stopwatch", locale: "ja" });
    expect(track).not.toHaveBeenCalled();
    tapLinks(view);
    expect(vi.mocked(track).mock.calls).toEqual(["video", "report", "guide"].map(link_kind => [
      "hardware_evidence_link_clicked", { device_id: "m5stack-stopwatch", locale: "ja", link_kind },
    ]));
  });
  for (const [deviceId, [model, videoId, detail]] of Object.entries(devices)) {
    it("keeps developer tests, videos and factory references distinct for " + deviceId, () => {
      const evidence = lessonEvidence(deviceId)!;
      expect(evidence.hackshop_hardware_test).toBe(false);
      expect(evidence.model).toContain(model);
      expect(evidence.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      const video = new URL(evidence.demo.url);
      expect(video.origin + video.pathname).toBe("https://www.youtube.com/watch");
      expect(video.searchParams.get("v")).toBe(videoId);
      expect(evidence.source.url).not.toBe(evidence.guide.url);
      for (const reference of [evidence.demo, evidence.source, evidence.guide]) {
        const url = new URL(reference.url);
        expect(url.protocol).toBe("https:");
        expect(url.username + url.password).toBe("");
        expect(reference.publisher.length).toBeGreaterThan(1);
        expect(reference.label.ja).toMatch(/[ぁ-んァ-ヺ一-龥]/u);
      }
      if (evidence.source.url.startsWith("https://github.com/")) {
        expect(evidence.source.url).toMatch(/\/blob\/[a-f0-9]{40}\/README\.md#/);
      }
    });
    for (const locale of ["en", "ja"] as const) {
      it("credits the publisher and links to external sources for " + deviceId + " in " + locale, () => {
        const evidence = lessonEvidence(deviceId)!;
        const html = renderToStaticMarkup(createElement(BenchEvidence, { deviceId, locale }));
        expect(html).toContain('data-lesson-evidence="' + deviceId + '"');
        expect(html).toContain(evidence.title[locale]);
        expect(html).toContain(evidence.source.publisher);
        expect(html).toContain(evidence.demo.publisher);
        expect(html).toContain(evidence.guide.publisher);
        expect(html).toContain(videoId);
        expect(html).toContain(detail);
        expect(html).toContain('data-model-comparison="' + deviceId + '"');
        expect(html).toContain('data-model-choice="matches" aria-pressed="false"');
        expect(html).toContain('data-model-choice="different_or_unsure" aria-pressed="false"');
        expect(html).not.toContain("data-model-response=");
        expect(html).toContain(locale === "ja" ? "任意の自己申告" : "Optional.");
        if (deviceId === "brilliant-labs-halo") {
          expect(evidence.kind).toBe("manufacturer_reference");
          expect(evidence.source.url).toBe("https://docs.brilliant.xyz/halo/hardware/#display");
          expect(html).toContain("640 × 480");
          expect(html).toContain(locale === "ja" ? "メガネの箱" : "box for your glasses");
          expect(html).toContain(locale === "ja" ? "通知を送りません" : "sends no notification");
          expect(html).not.toMatch(/Developer report|開発者の報告|board|基板|\/plan|\/build|\/flash|\/save/i);
        }
        expect(html).toContain(locale === "ja" ? "実機検証は未実施" : "Hackshop has yet to run a physical test");
        expect(html).not.toMatch(/<(video|iframe|embed|img|script)\b/);
        expect(html.match(/rel="noopener noreferrer"/g)).toHaveLength(deviceId === "m5stack-stopwatch" ? 6 : 3);
        if (deviceId === "m5stack-stopwatch") {
          expect(html).toMatch(/<details [^>]*data-battery-disclosure=""/);
          expect(html).not.toMatch(/<details [^>]*open=/);
          expect(html).toContain('id="battery-observations"');
          expect(html).toContain("BAT");
          expect(html).toContain(locale === "ja" ? "二重入力" : "duplicate presses");
          if (locale === "ja") expect(html).toContain("/ja/resources/muse-battery-shouhi#battery-observations");
        } else {
          expect(html).not.toContain("data-battery-disclosure");
        }
      });
    }
  }
});

describe("Optional visual comparison", () => {
  it("ignores unsupported devices, languages and untrusted values without logging them", () => {
    vi.mocked(track).mockClear();
    for (const id of ["__proto__", "private", "m5stack-stopwatch?x=1", "brilliant-labs-frame", "m5stack-cardputer-v1-1"]) {
      expect(compareModel(id, "en", "matches")).toBeUndefined();
    }
    expect(compareModel("m5stack-stopwatch", "private" as "en", "matches")).toBeUndefined();
    expect(compareModel("m5stack-stopwatch", "en", "user text" as "matches")).toBeUndefined();
    expect(track).not.toHaveBeenCalled();
  });
  for (const deviceId of Object.keys(devices)) {
    it.each(["en", "ja"] as const)("routes to a real drawing for " + deviceId + " in %s and offers a safe alternative", locale => {
      const prefix = locale === "ja" ? "/ja" : "";
      vi.mocked(track).mockClear();
      renderToStaticMarkup(createElement(BenchEvidence, { locale, deviceId }));
      expect(track).not.toHaveBeenCalled();
      const yes = compareModel(deviceId, locale, "matches")!;
      const [path, part] = yes.href.split("#drawing=");
      expect(path).toBe(prefix + "/models/" + deviceId);
      expect(records.find(row => row.id === deviceId)?.diagram?.parts.map(p => p.id)).toContain(part);
      if (deviceId === "brilliant-labs-halo") expect(part).toBe("microdisplay");
      const no = compareModel(deviceId, locale, "different_or_unsure")!;
      const canSwitch = deviceId.startsWith("raspberry-pi-") || deviceId === "m5stack-cardputer-adv";
      expect(no.href).toBe(canSwitch ? "#practice" : prefix + "/gadgets");
      expect(vi.mocked(track).mock.calls).toEqual(["matches", "different_or_unsure"].map(state => [
        "hardware_model_comparison", { device_id: deviceId, locale, state, self_reported: true },
      ]));
    });
  }
});

describe("Battery observations", () => {
  it("reports a rate over the observed interval without extrapolating battery life", () => {
    const observation = discharge({ start: "９９", end: "73", minutes: "１３８０" });
    expect(observation).toEqual({ state: "observed", drop: 26, rate: 26 / 23 });
    expect(discharge({ start: "100", end: "0", minutes: "60" }))
      .toEqual({ state: "observed", drop: 100, rate: 100 });
  });
  it.each([
    ["", "43", "3", "empty"], ["30", "", "20", "empty"], ["30", "0", "", "empty"],
    ["101", "80", "15", "percentage"], ["100", "-3", "40", "percentage"],
    ["50", "1e1", "5", "percentage"], ["75.", "72", "15", "percentage"],
    ["100", "82", "-10", "time"], ["90", "80", "０", "time"], ["80", "77", "1.5", "time"],
    ["20", "23", "30", "increase"], ["20", "20", "30", "unchanged"],
  ])("keeps %s → %s over %s minutes out of the rate calculation", (start, end, minutes, state) => {
    expect(discharge({ start, end, minutes })).toEqual({ state });
  });
  it.each(["en", "ja"] as const)("attributes distinct workloads and keeps readings local in %s", locale => {
    const html = renderToStaticMarkup(createElement(BatteryEvidence, { locale }));
    expect(html).toContain('id="battery-observations"');
    expect(html).toContain("take20m");
    expect(html).toContain("ゆうさく");
    expect(html).toContain("40%");
    expect(html).toContain("Bluetooth");
    expect(html).toContain(locale === "ja" ? "23時間で99%から73%" : "99% to 73% in 23 hours");
    expect(html).toContain(locale === "ja" ? "約5時間" : "About 5 hours");
    expect(html).toContain(locale === "ja" ? "Museの駆動時間" : "Muse battery life remains unmeasured");
    expect(html).toContain("ph-no-capture ph-mask");
    expect(html).toContain("data-private");
    expect(html.match(/inputMode="numeric"/gi)).toHaveLength(3);
    expect(html.match(/autoComplete="off"/gi)).toHaveLength(3);
    expect(html).not.toContain("<form");
    expect(html).toContain("aria-live=\"polite\"");
    expect(html).not.toMatch(/<(video|iframe|script)\b/);
  });
});
