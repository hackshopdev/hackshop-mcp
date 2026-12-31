import * as T from "three";
import { budget, pose } from "./experiments.mjs";
import { addRange, ja, readout, tr } from "./lab-locale.js";
const $ = (id) => document.getElementById(id);
const rad = Math.PI / 180;
const vec = (...p) => new T.Vector3(...p);
export const fieldColors = {
  soil: 0x493426,
  bark: 0x976c53,
  glass: 0xadced5,
  water: 0x147dc5,
  moss: 0x579137,
  fern: 0x296434,
  lime: 0xa0be54,
};
export function experiment(scan, rig, pivot, tilt, objects, ray, paint) {
  const ranges = scan
    ? [
        ["views", tr("Photos per pass", "1周の撮影枚数"), 4, 24, 12, 2, tr("", "枚")],
        ["rise", tr("Second elevation", "2周目の仰角"), 0, 55, 35, 5, "°"],
      ]
    : [
        ["loss", tr("Daily loss", "1日に失う水分量"), 5, 40, 16, 1, " mL"],
        ["threshold", tr("Water below", "この値を下回ると給水"), 20, 95, 45, 5, "%"],
        ["dose", tr("Measured dose", "1回の給水量"), 5, 80, 25, 5, " mL"],
        ["supply", tr("Usable supply", "タンクの初期水量"), 25, 200, 100, 5, " mL"],
      ];
  const gauge = objects["print-gauge"],
    liquid = objects.Supply;
  let triangles = [],
    cache = "",
    hits = [],
    ongoing = false,
    elapsed = 0;
  const read = (id) => Number($(id).value);
  const count = () => (scan ? read("views") * 2 : 7);
  const label = scan ? tr("Run scan", "撮影を開始") : tr("Run week", "1週間試す");
  const blue = new T.Color(0x087dd4),
    orange = new T.Color(0xff7129);
  const drop = new T.Mesh(new T.SphereGeometry(3.1), new T.MeshBasicMaterial({ color: 0x118ed8 }));
  drop.visible = false;
  rig.add(drop);
  function plan() {
    const views = read("views"),
      rise = read("rise");
    if (cache === views + "/" + rise) return;
    cache = views + "/" + rise;
    const geo = gauge.geometry;
    if (!triangles.length) {
      const a = geo.getAttribute("position");
      for (let i = 0; i < a.count; i += 3) {
        const t = new T.Triangle(...[0, 1, 2].map((k) => vec().fromBufferAttribute(a, i + k)));
        triangles.push({ p: t.getMidpoint(vec()), normal: t.getNormal(vec()), area: t.getArea() });
      }
    }
    // Inverse turntable pose. Test a ray from each facet centroid to the lens
    // against every other face of the same gauge, in original gauge coordinates.
    const proxy = new T.Mesh(geo, gauge.material);
    const caster = new T.Raycaster();
    hits = [new Uint8Array(triangles.length)];
    for (let j = 0; j < 2 * views; j++) {
      const { yaw, elevation } = pose(j, views, rise);
      const eye = vec(72, 0, 0)
        .applyAxisAngle(vec(0, 1, 0), -elevation * rad)
        .applyAxisAngle(vec(0, 0, 1), -yaw * rad)
        .add(vec(0, 0, 164));
      const seen = hits[j].slice();
      triangles.forEach(({ p, normal }, i) => {
        const dir = eye.clone().sub(p);
        caster.far = dir.length();
        caster.near = 0.002;
        dir.normalize();
        if (normal.dot(dir) < 0.2) return;
        caster.set(p, dir);
        if (!caster.intersectObject(proxy, false).length) seen[i]++;
      });
      hits.push(seen);
    }
  }
  function show(k) {
    if (!$("progress")) return;
    $("progress").value = k;
    readout("progress", ja
      ? scan ? k + " / " + count() + "枚" : k + "日 / " + count() + "日"
      : (scan ? "Frame " : "Day ") + k + " / " + count());
    let result,
      warn = false;
    if (scan) {
      plan();
      const { yaw, elevation } = pose(Math.max(0, k - 1), read("views"), read("rise"));
      pivot.rotation.z = yaw * rad;
      tilt.rotation.y = -elevation * rad;
      const colors = gauge.geometry.getAttribute("color");
      let area = 0,
        seen = 0;
      triangles.forEach((t, i) => {
        area += t.area;
        const hit = hits[k][i] >= 2;
        if (hit) seen += t.area;
        for (let j = 0; j < 3; j++) (hit ? blue : orange).toArray(colors.array, 9 * i + 3 * j);
      });
      colors.needsUpdate = true;
      ray.visible = true;
      ray.geometry.setFromPoints([
        vec(72 * Math.cos(elevation * rad), 0, 164 + 72 * Math.sin(elevation * rad)),
        vec(0, 0, 164),
      ]);
      ray.material.color.setHex(0xe05321);
      const coverage = Math.round((100 * seen) / area);
      result = ja
        ? "2回以上写った面積 " + coverage + "%・仰角 " + elevation + "°・回転角 " + Math.round(yaw) + "°"
        : coverage + "% of area seen twice · " + elevation + "° elevation · " + Math.round(yaw) + "° turn";
    } else {
      const s = budget(k, read("loss"), read("threshold"), read("dose"), read("supply"));
      const ratio = s.remaining / 230.9;
      liquid.scale.z = ratio;
      liquid.position.z = 2 * (1 - ratio);
      liquid.visible = s.remaining > 0;
      drop.visible = s.last;
      drop.position.set(-29, -33, 129);
      objects.Soil.material.color.setHex(0xa68a6b).lerp(new T.Color(0x30201b), s.percent / 100);
      result = ja
        ? "土に残る水分 " + s.percent + "%・給水 " + s.pulses + "回・タンク残量 " + s.remaining + " mL"
        : s.percent + "% stored · " + s.pulses + (s.pulses === 1 ? " dose · " : " doses · ") + s.remaining + " mL left";
      if (s.spill) result += tr(" · " + s.spill + " mL overflow", "・あふれた水 " + s.spill + " mL");
      if (s.skipped) result += tr(" · " + s.skipped + " skipped, refill", "・水不足で給水見送り " + s.skipped + "回");
      warn = Boolean(s.spill || s.skipped);
    }
    $("output").textContent = result;
    $("output").dataset.warn = warn ? "yes" : "no";
    paint();
  }
  function stop() {
    ongoing = false;
    elapsed = 0;
    $("output").setAttribute("aria-live", "polite");
    if ($("play")) $("play").textContent = label;
  }
  function setup(button) {
    for (const range of [
      ...ranges,
      ["progress", scan ? tr("Capture", "撮影の進み具合") : tr("Elapsed", "経過日数"), 0, scan ? 24 : 7, 0, 1, ""],
    ]) {
      addRange(range, (id) => {
        stop();
        $("progress").max = count();
        show(id === "progress" ? read(id) : count());
      });
    }
    button(
      "actions",
      label,
      () => {
        if (ongoing) {
          stop();
          return;
        }
        if (read("progress") === count()) show(0);
        elapsed = 0;
        ongoing = true;
        $("output").setAttribute("aria-live", "off");
        $("play").textContent = tr("Pause", "一時停止");
      },
      true,
    ).id = "play";
    button("actions", tr("Reset", "リセット"), () => {
      stop();
      show(0);
    });
    show(0);
  }
  function tick(dt) {
    if (!ongoing) return;
    elapsed += dt;
    const duration = 8 / count();
    if (elapsed >= duration) {
      elapsed -= duration;
      const next = Math.min(count(), read("progress") + 1);
      if (next === count()) stop();
      show(next);
    } else if (drop.visible) {
      drop.position.z = 137 - 21 * (elapsed / duration) ** 2;
      paint();
    }
  }
  function clear(sim) {
    stop();
    drop.visible = false;
    tilt.rotation.y = 0;
    if (scan) {
      if (gauge.geometry.index) {
        gauge.geometry = gauge.geometry.toNonIndexed();
        gauge.geometry.setAttribute(
          "color",
          new T.BufferAttribute(new Float32Array(gauge.geometry.attributes.position.count * 3), 3),
        );
      }
      gauge.material.vertexColors = sim;
      gauge.material.color.setHex(sim ? 0xffffff : 0xff6712);
      gauge.material.needsUpdate = true;
    } else {
      liquid.scale.z = 1;
      liquid.position.z = liquid.userData.origin.z;
      objects.Soil.material.color.setHex(fieldColors.soil);
    }
  }
  return { setup, clear, tick };
}
