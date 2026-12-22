import { guideSteps, picks, viewOf } from "./guide-steps.js";
import { experiment, fieldColors } from "./field_lab.js";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
const $ = (id) => document.getElementById(id);
const book = await fetch("sequence.json").then((r) => r.json());
const voice = book.subject.startsWith("reSpeaker");
const scan = book.subject.startsWith("OpenScan"),
  plant = book.subject.startsWith("CoreS3"),
  field = scan || plant,
  guide = guideSteps[voice ? "voice-assistant" : scan ? "3d-scanner" : plant ? "plant-caretaker" : "tracking-camera"];
let trial;
const degrees = Math.PI / 180;
const colors = {
  ...fieldColors,
  orange: 0xf65713,
  ink: 0x293238,
  graphite: 0x404950,
  rubber: 0x161b22,
  metal: 0xb5c4cc,
  slate: 0x61778b,
  brass: 0xdf9f48,
  lens: 0x12263e,
  green: 0x3d9872,
  board: 0x134b49,
  cream: 0xf6f3e8,
  sand: 0xc4ac91,
  blue: 0x105ad8,
  cyan: 0x27bbbe,
  acrylic: 0x2b3135,
  foam: 0x4a5257,
  pcb: 0x2a2320,
};
const scene = new T.Scene(),
  group = new T.Group(),
  rig = new T.Group(),
  pivot = new T.Group(),
  tilt = new T.Group(),
  platform = new T.Group();
scene.background = new T.Color(0xeff3f2);
scene.add(group);
group.add(platform);
platform.add(rig);
rig.add(pivot);
pivot.add(tilt);
tilt.position.z = 134.18;
const parts = [],
  objects = {},
  v3 = (x, y, z) => new T.Vector3(x, y, z);
let gl,
  orbit,
  deck,
  ray,
  mode = "build",
  active = 0,
  separated = false,
  playing = false,
  pan = 0,
  pitch = 0,
  clock = 0,
  move,
  ground,
  sun,
  settled = false;
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const camera = new T.OrthographicCamera(-200, 200, 200, -200, 0.1, 5000);
camera.up.set(0, 0, 1);
let focus = v3(0, 0, 0),
  // Width and height in mm of the subject on screen.
  frame = [210, 150];
function paint() {
  gl?.render(scene, camera);
}
/** Paint after something moved, so the shadow follows it. */
function repaint() {
  if (!gl) return;
  gl.shadowMap.needsUpdate = true;
  paint();
}
function resize() {
  if (!gl) return;
  const w = $("stage").clientWidth,
    h = $("stage").clientHeight;
  if (!w || !h) return;
  // Keep the subject clear of the label above it and the buttons below it.
  const above = 44,
    below = 14 + $("bar").offsetHeight,
    side = w < 500 ? 14 : 34,
    unit = Math.max(frame[0] / (w - 2 * side), frame[1] / Math.max(80, h - above - below)),
    shift = ((below - above) / 2) * unit;
  camera.left = (-w / 2) * unit;
  camera.right = -camera.left;
  camera.top = (h / 2) * unit - shift;
  camera.bottom = (-h / 2) * unit - shift;
  camera.updateProjectionMatrix();
  gl.setSize(w, h, false);
  paint();
}
const corner = v3(0, 0, 0);
function corners(o, visit) {
  // The box of a part where it is heading, not where it is on the way there.
  if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
  const { min, max } = o.geometry.boundingBox,
    { target, turn, origin } = o.userData;
  for (let i = 0; i < 8; i++) {
    corner.set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z);
    corner.applyEuler(turn).add(target).sub(origin);
    visit(corner.applyQuaternion(rig.quaternion).add(rig.position));
  }
}
function wanted(dir) {
  const view = viewOf(guide, mode, active),
    sim = mode === "simulate",
    look = v3(...(dir || view.dir || [0, -1, 0.5])).normalize();
  if (sim && !field) {
    const span = voice ? 250 : 800;
    return {
      look: v3(...(voice ? [1, -0.44, 0.34] : [0.48, -0.87, 1.35])).normalize(),
      focus: voice ? v3(0, 0, 49) : v3(0, -220, 70),
      frame: [span, span * 0.66],
    };
  }
  const right = v3(0, 0, 1).cross(look).normalize(),
    up = look.clone().cross(right),
    axes = [right, up, look],
    low = [1e9, 1e9, 1e9],
    high = [-1e9, -1e9, -1e9];
  for (const o of parts) {
    if (!o.visible || (view.fit && !view.fit.some((k) => picks(k, o.userData)))) continue;
    corners(o, (c) =>
      axes.forEach((axis, i) => {
        const along = c.dot(axis);
        low[i] = Math.min(low[i], along);
        high[i] = Math.max(high[i], along);
      }),
    );
  }
  const center = v3(0, 0, 0);
  axes.forEach((axis, i) => center.addScaledVector(axis, (low[i] + high[i]) / 2));
  const room = 1.04 * (view.room || 1);
  return { look, focus: center, frame: [(high[0] - low[0]) * room, (high[1] - low[1]) * room] };
}
const turnOf = (v) => [Math.atan2(v.y, v.x), Math.asin(T.MathUtils.clamp(v.z, -1, 1))];
function place(t) {
  const { from, to } = move,
    [az, el] = from.turn,
    [azTo, elTo] = to.turn,
    around = T.MathUtils.euclideanModulo(azTo - az + Math.PI, 2 * Math.PI) - Math.PI,
    a = az + around * t,
    e = el + (elTo - el) * t;
  focus.lerpVectors(from.focus, to.focus, t);
  frame = from.frame.map((n, i) => n + (to.frame[i] - n) * t);
  camera.zoom = from.zoom + (1 - from.zoom) * t;
  camera.position
    .set(Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e))
    .multiplyScalar(1250)
    .add(focus);
  orbit.target.copy(focus);
  orbit.update();
  resize();
}
/** Go to the view of this step. Keeps the reader's own angle when asked. */
function reset(keep = false) {
  if (!orbit || !parts.length) return;
  const seen = camera.position.clone().sub(orbit.target).normalize(),
    to = wanted(keep === true ? seen.toArray() : undefined);
  to.turn = turnOf(to.look);
  move = {
    camera: true,
    start: performance.now(),
    time: settled && !calm.matches ? 620 : 0,
    from: { turn: turnOf(seen), focus: orbit.target.clone(), frame, zoom: camera.zoom },
    to,
  };
  settled = true;
  shade(to);
  advance(performance.now());
}
/** One frame of the way to the current step. */
function advance(now) {
  if (!move) return;
  const t = move.time ? T.MathUtils.smootherstep(now - move.start, 0, move.time) : 1;
  // A simulation places the parts itself.
  if (mode !== "simulate") for (const o of parts) o.position.lerpVectors(o.userData.start, o.userData.target, t);
  gl.shadowMap.needsUpdate = true;
  if (move.camera) place(t);
  else paint();
  if (t >= 1) move = undefined;
}
function shade(to) {
  let low = 1e9;
  for (const o of parts) if (o.visible) corners(o, (c) => (low = Math.min(low, c.z)));
  ground.position.z = low - 0.15;
  const size = mode === "simulate" && !field ? (voice ? 160 : 460) : Math.max(...to.frame) * 0.9 + 60;
  sun.target.position.copy(to.focus);
  sun.position.set(210, -270, 460).normalize().multiplyScalar(1200).add(to.focus);
  sun.target.updateMatrixWorld();
  Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = size / 900;
}
function setMode(next, n = 0) {
  mode = next;
  active = n;
  playing = false;
  clock = 0;
  separated = false;
  const step = book.steps[n - 1],
    sim = mode === "simulate",
    drawing = mode === "draw";
  for (const id of ["build", "draw", "simulate"]) $(id).setAttribute("aria-pressed", id === mode);
  $("paper").hidden = !drawing;
  if (drawing) $("paper").src = (step || book.steps[0]).plate + ".svg";
  $("view").hidden = drawing;
  $("bar").hidden = drawing;
  $("separate").hidden = sim;
  $("number").textContent = sim
    ? "Virtual test · " + book.subject
    : n
      ? "Step " + n + " of 10"
      : book.subject;
  $("label").textContent = sim
    ? "Simulation · No hardware connected"
    : drawing
      ? "Drawing · mm"
      : n
        ? "Assembly · " + n + " / 10" + (guide.steps[n]?.note ? " · " + guide.steps[n].note : "")
        : "3D assembly · Drag to orbit";
  $("title").textContent = sim
    ? scan
      ? "Which faces did you miss?"
      : plant
        ? "Will the cup run dry?"
        : voice
          ? "Will it tip?"
          : "Follow the cube"
    : step?.title || book.title;
  $("summary").innerHTML = (
    sim
      ? [
          scan
            ? "Blue faces have two views. Orange faces need another angle. Try a flat pass, then raise the second pass."
            : plant
              ? "Compare a week of daily checks. Start with 108 mL in a 180 mL soil store. A blue drop indicates a dose."
              : voice
                ? "Change the incline and compare the two footprints. The line of gravity moves toward the lower edge."
                : "Move the marker or start a sweep. The ray shows the camera’s current aim.",
        ]
      : step?.actions || [book.activity]
  )
    .map((a) => "<p>" + a + "</p>")
    .join("");
  $("output").textContent = step?.check || book.match;
  $("output").dataset.warn = "no";
  $("detail").innerHTML = sim
    ? "<p>" + book.limits + "</p>"
    : step
      ? "<p>" +
        step.tools.map((t) => book.tools[t][0]).join(" · ") +
        "</p>" +
        step.files.map((f) => '<a download href="' + f + '">' + f + " ↓</a>").join("") +
        (step.link
          ? '<a target="_blank" rel="noopener" href="' + step.link[1] + '">' + step.link[0] + " ↗</a>"
          : "")
      : "<p>" +
        book.scope +
        '</p><a href="print.zip" download>Print files ↓</a><a href="guide.pdf" download>Guide PDF ↓</a>';
  $("steps").hidden = sim;
  $("steps").replaceChildren();
  $("settings").replaceChildren();
  $("actions").replaceChildren();
  function button(where, label, fn, primary = false) {
    const b = document.createElement("button");
    b.textContent = label;
    b.onclick = fn;
    if (primary) b.className = "dark";
    $(where).append(b);
    return b;
  }
  if (!sim) {
    book.steps.forEach((s, i) => {
      const b = button("steps", i + 1, () => setMode(mode, i + 1));
      b.title = s.title;
      b.setAttribute("aria-pressed", i + 1 === n);
    });
    if (n) button("actions", "← Back", () => setMode(mode, n - 1));
    button(
      "actions",
      n === 10 ? "Try simulation" : n ? "Next step →" : "Start assembly →",
      () => (n === 10 ? setMode("simulate") : setMode(mode, n + 1)),
      true,
    );
  } else if (field) {
    // Controls bind after the geometry arrives.
  } else {
    const ranges = voice
      ? [
          ["angle", "Incline", 0, 50, 15, 1, "°"],
          ["friction", "Static friction", 0.1, 1, 0.5, 0.05, ""],
          ["height", "Center of mass", 30, 75, 50, 1, " mm"],
        ]
      : [
          ["offset", "Side position", -300, 300, 0, 1, " mm"],
          ["depth", "Forward distance", 250, 550, 400, 5, " mm"],
          ["speed", "Pan speed", 5, 90, 45, 5, "°/s"],
          ["fov", "Horizontal field of view", 30, 120, 70, 5, "°"],
        ];
    for (const [id, label, min, max, value, step, unit] of ranges) {
      const row = document.createElement("label");
      row.innerHTML =
        label +
        '<output id="' +
        id +
        'Val"></output><input type="range" id="' +
        id +
        '" min="' +
        min +
        '" max="' +
        max +
        '" step="' +
        step +
        '" value="' +
        value +
        '">';
      $("settings").append(row);
      const el = $(id);
      el.oninput = () => {
        if (id === "offset") playing = false;
        $(id + "Val").value = el.value + unit;
        simulate(0);
      };
      $(id + "Val").value = value + unit;
    }
    if (voice) {
      for (const [key, label] of [
        ["wide", "Wide base"],
        ["bare", "Bare unit"],
      ]) {
        const b = button("actions", label, () => {
          wide = key === "wide";
          simulate(0);
        });
        b.id = key;
      }
      wide = true;
    } else
      button(
        "actions",
        "Start sweep",
        () => {
          playing = !playing;
        },
        true,
      ).id = "play";
    button("actions", "Reset", () => setMode("simulate"));
  }
  $("separate").textContent = "Separate";
  pan = 0;
  pitch = 0;
  arrange();
  if (sim && trial) trial.setup(button);
  reset();
  $("stage").parentElement.querySelector("aside").scrollTop = 0;
}
let wide = true;
function arrange() {
  platform.rotation.x = 0;
  platform.position.z = 0;
  pivot.rotation.z = 0;
  tilt.rotation.x = 0;
  const sim = mode === "simulate",
    view = viewOf(guide, mode, active);
  if (deck) {
    deck.visible = sim;
    ray.visible = sim && !field;
    trial?.clear(sim);
  }
  rig.position.z = 0;
  rig.rotation.x = view.flip ? Math.PI : 0;
  const before = parts.some((o) => o.visible);
  for (const o of parts) {
    const d = o.userData,
      was = o.visible;
    o.visible = view.show.some((k) => picks(k, d));
    const pose = view.pose?.[d.group];
    d.turn.set(...(pose?.turn || [0, 0, 0]).map((n) => n * degrees));
    o.rotation.copy(d.turn);
    d.target.copy(d.origin).add(v3(...(pose?.move || [0, 0, 0])));
    if (separated) d.target.add(d.apart);
    // A part that joins at this step comes in from where it sits when the model is apart.
    if (o.visible && !was && before && !sim) o.position.copy(d.target).addScaledVector(d.apart, 0.6);
    else if (!was || sim) o.position.copy(d.target);
    d.start.copy(o.position);
  }
  if (sim && !field) simulate(0);
}
const val = (k) => Number($(k).value);
function simulate(dt) {
  if (!deck || mode !== "simulate") return;
  let label, warn, a, b;
  if (voice) {
    const angle = val("angle"),
      h = val("height"),
      mu = val("friction"),
      limit = Math.atan((wide ? 43 : 21.2) / h) / degrees,
      slip = Math.atan(mu) / degrees;
    const threshold = Math.min(limit, slip);
    warn = angle >= threshold;
    const shift = h * Math.tan(angle * degrees);
    label =
      (warn ? (slip < limit ? "Slide first" : "Tip first") : "Stable") +
      " · slide at " +
      slip.toFixed(1) +
      "° · tip at " +
      limit.toFixed(1) +
      "° · gravity offset " +
      shift.toFixed(1) +
      " mm";
    $("wide").setAttribute("aria-pressed", wide);
    $("bare").setAttribute("aria-pressed", !wide);
    objects["print-plinth"].visible = wide;
    platform.rotation.x = angle * degrees;
    rig.position.z = wide ? 0 : -4;
    a = v3(0, 0, h);
    b = v3(0, -shift, 0);
  } else {
    if (playing) {
      clock += dt;
      const x = Math.round(285 * Math.sin(clock * 1.31));
      $("offset").value = x;
      $("offsetVal").value = x + " mm";
    }
    $("play").textContent = playing ? "Pause sweep" : "Start sweep";
    const x = val("offset"),
      depth = val("depth"),
      desired = Math.atan2(x, depth),
      step = dt * val("speed") * degrees;
    pan += T.MathUtils.clamp(desired - pan, -step, step);
    const error = Math.abs(desired - pan) / degrees;
    pitch = Math.atan2(134.18 - 134.2, Math.hypot(depth, x));
    pivot.rotation.z = pan;
    tilt.rotation.x = pitch;
    for (const id of ["print-target", "print-tower"]) objects[id].position.set(x + 126, 46 - depth, 0);
    a = v3(0, 0, 134.18);
    b = v3(Math.tan(pan) * depth, -depth, 134.2);
    warn = error > val("fov") / 2;
    label =
      (warn ? "Out of frame" : error < 2 ? "Centered" : "In frame") +
      " · aim " +
      (pan / degrees).toFixed(1) +
      "° · error " +
      error.toFixed(1) +
      "°";
  }
  if ($("output").textContent !== label) $("output").textContent = label;
  $("output").dataset.warn = warn ? "yes" : "no";
  ray.geometry.setFromPoints([a, b]);
  ray.geometry.computeBoundingSphere();
  ray.material.color.setHex(warn ? 0xdf4911 : 0x007960);
  repaint();
}
async function load() {
  const r = await fetch("model.bin");
  if (!r.ok) throw Error("Missing CAD");
  const data = await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).json();
  gl = new T.WebGLRenderer({ canvas: $("view"), antialias: true, preserveDrawingBuffer: true });
  gl.setPixelRatio(Math.min(1.6, window.devicePixelRatio));
  const env = new T.PMREMGenerator(gl);
  scene.environment = env.fromScene(new RoomEnvironment(), 0.04).texture;
  env.dispose();
  scene.environmentIntensity = 0.55;
  gl.toneMapping = T.NeutralToneMapping;
  gl.toneMappingExposure = 0.8;
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = T.PCFShadowMap;
  gl.shadowMap.autoUpdate = false;
  sun = new T.DirectionalLight(0xfff6e5, 1.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 3000;
  sun.shadow.bias = -0.0002;
  sun.shadow.radius = 4;
  scene.add(sun, sun.target, new T.HemisphereLight(0xffffff, 0xb9c2c9, 0.6));
  ground = new T.Mesh(new T.PlaneGeometry(4000, 4000), new T.ShadowMaterial({ opacity: 0.16, depthWrite: false }));
  ground.receiveShadow = true;
  platform.add(ground);
  orbit = new OrbitControls(camera, gl.domElement);
  orbit.addEventListener("change", paint);
  // The reader's hand wins over a camera that is still moving.
  orbit.addEventListener("start", () => {
    if (move) move.camera = false;
  });
  orbit.minZoom = 0.4;
  orbit.maxZoom = 8;
  for (const [name, col, group, , , verts, faces] of data) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(verts.flat(), 3));
    geo.setIndex(faces.flat());
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    const mesh = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({
        color: colors[col],
        metalness: ["metal", "brass", "slate"].includes(col) ? 0.61 : 0.12,
        roughness: col === "lens" ? 0.15 : ["acrylic", "pcb", "foam", "rubber"].includes(col) ? 0.68 : 0.48,
        side: T.DoubleSide,
      }),
    );
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    if (col === "glass") {
      mesh.castShadow = false;
      mesh.material.transparent = true;
      mesh.material.opacity = 0.22;
      mesh.material.depthWrite = false;
    }
    if (scan && ["optics", "rotor", "filter"].includes(group)) {
      rig.add(tilt);
      tilt.position.z = 164;
      tilt.add(mesh);
      mesh.position.z = -164;
    } else if (scan && ["platter", "gauge"].includes(group)) pivot.add(mesh);
    else if (group === "tilt") {
      tilt.add(mesh);
      mesh.position.z = -134.18;
    } else if (group === "pan") pivot.add(mesh);
    else rig.add(mesh);
    const at = mesh.position,
      apart = Object.keys(guide.apart).find((k) => k[0] === "#" && picks(k, { name })) || group;
    mesh.userData = {
      name,
      group,
      origin: at.clone(),
      start: at.clone(),
      target: at.clone(),
      turn: new T.Euler(),
      apart: v3(...(guide.apart[apart] || [0, 0, 0])),
    };
    mesh.visible = false;
    parts.push(mesh);
    objects[name] = mesh;
  }
  deck = new T.GridHelper(voice ? 204 : 720, voice ? 12 : 24, 0xb6c8c9, 0xcbd7d7);
  deck.rotation.x = Math.PI / 2;
  deck.position.set(0, voice ? 0 : -235, -0.2);
  ray = new T.Line(new T.BufferGeometry(), new T.LineBasicMaterial({ depthTest: false }));
  ray.renderOrder = 100;
  platform.add(deck, ray);
  if (field) {
    deck.position.y = 0;
    trial = experiment(scan, rig, pivot, tilt, objects, ray, repaint);
    setMode(mode, active);
  }
  $("poster").hidden = true;
  new ResizeObserver(resize).observe($("stage"));
  arrange();
  reset();
  document.body.dataset.ready = "yes";
  let last = performance.now();
  const tick = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    advance(now);
    if (field && mode === "simulate") trial.tick(dt);
    if (
      !voice &&
      !field &&
      mode === "simulate" &&
      (playing || Math.abs(pan - Math.atan2(val("offset"), val("depth"))) > 0.00001)
    )
      simulate(dt);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
$("build").onclick = () => setMode("build", active);
$("simulate").onclick = () => setMode("simulate");
$("draw").onclick = () => setMode("draw", active || 1);
$("home").onclick = () => reset();
$("separate").onclick = () => {
  separated = !separated;
  $("separate").textContent = separated ? "Reassemble" : "Separate";
  arrange();
  reset(true);
};
for (const [id, d] of [
  ["plus", 1.25],
  ["minus", 0.8],
])
  $(id).onclick = () => {
    if (move) move.camera = false;
    camera.zoom = T.MathUtils.clamp(camera.zoom * d, 0.4, 8);
    camera.updateProjectionMatrix();
    paint();
  };
const hash = location.hash.slice(1);
setMode(
  hash === "simulate" ? "simulate" : "build",
  hash === "fit" ? 2 : /^step-([1-9]|10)$/.test(hash) ? +hash.substring(5) : 0,
);
load().catch((e) => {
  console.error(e);
  $("label").textContent = "3D unavailable · Use the drawings or PDF";
  $("simulate").disabled = true;
  $("bar").hidden = true;
  $("poster").src = "poster.jpg";
  $("settings").hidden = true;
});
