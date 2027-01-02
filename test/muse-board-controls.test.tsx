import { describe, expect, it } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { allBuildDeviceIds, buildPlanForDevice } from "@/lib/build-plan-data";
import { BuildStepLinks, StepDetail } from "@/components/japanese/BuildStepLinks";
import { pairingPath } from "@/lib/build-guide";

// Wi-Fi builds in platforms.json. ESP32 SDK devices/README.md feature table,
// plus the pairing name and first-press rules in esp32/AGENTS.md.
const controls = [
  ["espressif-esp32-c5-devkitc-1", "BOOTボタン", "light", ""],
  ["espressif-esp32-c6-devkitc-1", "BOOTボタン", "light", ""],
  ["ideaspark-esp32-1-9-lcd", "BOOTボタン", "screen", "Disp"],
  ["waveshare-esp32-c6-lcd-1-47", "BOOTボタン", "screen", ""],
  ["sunton-esp32-2432s028r", "BOOTボタン", "screen", "Disp"],
  ["seeed-sensecap-indicator", "上部のボタン", "screen", "Disp"],
  ["seeed-reterminal-e1001", "緑のボタン", "screen", "Disp"],
  ["seeed-reterminal-e1002", "緑のボタン", "screen", "Disp"],
  ["seeed-reterminal-e1003", "緑のボタン", "screen", "Disp"],
  ["seeed-reterminal-sticky", "AIボタン", "screen", "Disp"],
  ["home-assistant-voice-pe", "中央のボタン", "light", "ha-voice"],
  ["seeed-respeaker-lite-xiao-esp32s3", "XIAO側のBOOTボタン", "light", "respeaker"],
  ["waveshare-esp32-s3-touch-amoled-1-75c", "上部のボタン", "screen", ""],
  ["waveshare-esp32-s3-touch-amoled-1-75", "BOOTボタン", "screen", ""],
  ["aipi-lite", "右下のボタン", "screen", ""],
  ["waveshare-esp32-c6-touch-amoled-1-8", "BOOTボタン", "screen", "WC6"],
  ["seeed-sensecap-watcher", "ホイール", "screen", ""],
  ["m5stack-sticks3", "前面のボタン", "screen", ""],
  ["m5stack-stickc-plus2", "前面のボタン", "screen", ""],
  ["m5stack-cardputer-adv", "Enterキー", "screen", ""],
  ["espressif-esp32-s3-box-3", "BOOT/CONFIGボタン", "screen", ""],
  ["m5stack-stopwatch", "右上の青いボタン", "screen", "M5SW"],
  ["m5stack-cores3", "PWRボタン", "screen", ""],
  ["m5stack-stackchan", "PWRボタン", "screen", ""],
  ["m5stack-core2-v1-0", "中央タッチ領域", "screen", ""],
  ["freenove-fnk0104b", "BOOTボタン", "screen", ""],
  ["espressif-esp32-s3-devkitc-1", "BOOTボタン", "light", ""],
  ["guition-jc3248w535", "BOOTボタン", "screen", ""],
  ["waveshare-esp32-s3-touch-lcd-7", "画面の確認ボタン", "screen", ""],
  ["waveshare-esp32-p4-wifi6-touch-lcd-3-5", "BOOTボタン", "screen", ""],
  ["waveshare-esp32-p4-wifi6-touch-lcd-4-3", "BOOTボタン", "screen", ""],
] as const;
const ids = (platform: string) => allBuildDeviceIds().filter(id => buildPlanForDevice(id)!.platform_id === platform);
const pairStep = (id: string) => buildPlanForDevice(id)!.steps.find(step => step.id === "pair")!;

describe("Board-specific pairing instructions", () => {
  it("covers every supported ESP32 plan, with or without a screen", () => {
    expect([...controls.map(row => row[0])].sort()).toEqual(ids("muse-esp32").sort());
  });

  it.each(controls)("checks the display or light on %s", (id, control, indicator, prefix) => {
    const plan = buildPlanForDevice(id)!;
    const pair = pairStep(id);
    const name = "MuseGadget-" + (prefix ? prefix + "-" : "") + "XXXXXX";
    expect(pair.body_ja).toContain(control);
    expect(pair.body_ja).toContain("Allow community devices");
    expect(pair.body_ja).toContain(name);
    expect(pair.body_ja).toContain("個人データが消え");
    expect(pair.body_md).toContain(name);
    expect(pair.body_md).toContain("personal data");
    expect(pair.commands).toHaveLength(0);
    const input = plan.assembly.find(row => row.action === "pair")!;
    const flash = plan.assembly.find(row => row.action === "flash")!;
    expect(input.robot.feasible).toBe(false);
    expect(input.instruction).toContain(name);
    const screen = indicator === "screen";
    if (screen) {
      expect(pair.body_ja).toContain("コード");
      expect(pair.body_md).toContain("after the prompt");
      expect(pair.body_md).not.toContain("On RGB status lights");
      expect(input.instruction).toContain("If it shows a code");
      expect(input.instruction).not.toMatch(/breathes blue|pulse blue/);
      expect(flash.verify.some(v => v.method === "visual" && v.expect.includes("display"))).toBe(true);
      expect(input.verify.some(v => v.method === "status_light")).toBe(false);
    } else {
      expect(pair.body_ja).toContain("明滅");
      expect(pair.body_md).toContain("orange = ready for setup");
      expect(input.instruction).toMatch(/pulse blue.*steady/);
      expect(input.verify.some(v => v.method === "status_light" && v.expect.includes("green"))).toBe(true);
    }
    const path = "/muse#pairing-" + (screen ? "screen" : "esp32");
    const url = "https://www.hackshop.dev" + path;
    expect(pair.links.map(link => link.url)).toContain(url);
    expect(pairingPath(url, "en")).toBe(path);
    for (const saved of [false, true]) {
      const html = renderToStaticMarkup(createElement(BuildStepLinks, { plan, step: pair, saved }));
      expect(html).toContain('href="/ja' + path + '"');
    }
  });

  it("keeps the Wi-Fi and Gadget names distinct on display boards", () => {
    for (const id of ["waveshare-esp32-s3-touch-amoled-1-75c", "seeed-sensecap-watcher"]) {
      expect(pairStep(id).body_ja).toContain("MuseGadget-XXXXXX");
      expect(pairStep(id).body_ja).not.toMatch(/W175|SCW1/);
    }
  });

  it("uses the printed installation name for Linux without ESP32 controls", () => {
    const devices = ids("muse-linux");
    expect(devices).toHaveLength(7);
    for (const id of devices) {
      const pair = pairStep(id);
      expect(pair.body_ja).toContain("MuseGadgetXXXXXX");
      expect(pair.body_md).not.toMatch(/BOOT|pulse blue/);
      expect(pair.links.map(link => link.url)).toContain("https://www.hackshop.dev/muse#pairing-linux");
    }
  });

  it("distinguishes first setup and setup again on Beken", () => {
    const step = pairStep("beken-bk7258-ai-toy-dev-board");
    expect(step.body_ja).toMatch(/AIT1.*右のS3[\s\S]*Bluetooth/);
    expect(step.body_md).toMatch(/first setup.*S3/);
    expect(step.links[0]!.url).toContain("beken/README.md#set-it-up");
  });

  it("keeps the fast LED signal and skips Wi-Fi on the XIAO", () => {
    const step = pairStep("seeed-xiao-nrf54l15-sense");
    expect(step.body_ja).toMatch(/XN54.*速く点滅[\s\S]*Wi-Fiの設定はありません/);
    expect(step.links[0]!.url).toContain("zephyr/README.md#the-led");
  });

  it.each(["beken-bk7258-ai-toy-dev-board", "seeed-xiao-nrf54l15-sense"])("uses the same confirmation in the agent steps for %s", id => {
    const pair = buildPlanForDevice(id)!.assembly.find(step => step.action === "pair")!;
    expect(pair.robot.feasible).toBe(false);
    expect(pair.instruction).toBe(pairStep(id).body_md.replaceAll("`", ""));
  });

  it("separates device selection, confirmation and next steps on every Japanese plan", () => {
    const all = allBuildDeviceIds().map(pairStep).filter(Boolean);
    expect(all).toHaveLength(40);
    for (const step of all) {
      const html = renderToStaticMarkup(createElement(StepDetail, { id: "pair", text: step.body_ja! }));
      expect(html.match(/<p[ >]/g)).toHaveLength(3);
      expect(html.match(/data-pair-confirm/g)).toHaveLength(1);
    }
  });

  it("only localizes approved pairing destinations", () => {
    const root = "https://www.hackshop.dev";
    expect(pairingPath(root + "/muse#pairing-esp32", "ja")).toBe("/ja/muse#pairing-esp32");
    for (const extra of [".example/muse#pairing-linux", "/muse#other", "/muse#pairing-screen?code=a", "/auth#muse"]) {
      expect(pairingPath(root + extra, "en")).toBeNull();
    }
  });
});
