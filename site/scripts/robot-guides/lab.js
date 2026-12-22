import { voiceParts } from "./voice-steps.js";
import { experiment, fieldColors } from "./field_lab.js";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
const $ = (id) => document.getElementById(id);
const book = await fetch("sequence.json").then((r) => r.json());
const voice = book.subject.startsWith("reSpeaker");
const scan = book.subject.startsWith("OpenScan"),
  plant = book.subject.startsWith("CoreS3"),
  field = scan || plant;
let trial;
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
  frame = 0;
const camera = new T.OrthographicCamera(-200, 200, 200, -200, 0.1, 5000);
camera.up.set(0, 0, 1);
let focus = v3(0, 0, 0),
  span = 210;
function paint() {
  gl?.render(scene, camera);
}
function resize() {
  if (!gl) return;
  const w = $("stage").clientWidth,
    h = $("stage").clientHeight,
    area = Math.max(span, ((span * 1.02 * w) / h) * 0.7);
  camera.left = -area / 2;
  camera.right = area / 2;
  camera.top = (area * h) / w / 2;
  camera.bottom = -camera.top;
  camera.updateProjectionMatrix();
  gl.setSize(w, h, false);
  paint();
}
/** Steps 3 to 5 work on the board before it goes in the case, turned over so the XIAO faces up. */
const loose = () =>
  voice && mode !== "simulate" && !!voiceParts[active]?.includes("board") && !voiceParts[active].includes("speaker");
function reset() {
  if (!orbit) return;
  let dir = voice ? [0.58, -1.35, 0.73] : [0.52, -1.2, 0.57];
  focus = voice ? v3(0, 0, 42) : v3(-54, -15, 81);
  span = voice ? 202 : 339;
  if (mode === "simulate") {
    span = voice ? 263 : 850;
    dir = voice ? [1, -0.44, 0.34] : [0.48, -0.87, 1.35];
    focus = voice ? v3(0, 0, 49) : v3(0, -220, 70);
  } else if (voice) {
    const view = book.steps[active - 1]?.view;
    if (view === "tray") {
      focus.z = 4;
      dir = [0.4, -0.9, 1.9];
      span = 186;
    }
    if (view === "board") {
      focus.z = 82;
      span = 139;
      dir = [0.18, -0.36, 1.49];
    }
    if (view === "ports") {
      focus.z = 70;
      dir = loose() ? [1.1, -0.8, 1] : [-1.8, 0.76, 0.7];
      span = loose() ? 139 : 163;
    }
  } else {
    if (active === 2 || active === 9) {
      focus = v3(-126, -46, 76);
      span = 253;
    } else if (active >= 3 && active <= 8) {
      focus = v3(0, 0, active === 5 ? 125 : active === 3 ? 45 : 88);
      span = active === 5 ? 170 : 268;
      if ([3, 6, 8].includes(active)) dir = [-1, 1.6, 0.7];
    }
  }
  if (field) {
    span = scan ? 440 : 535;
    focus = v3(0, 0, scan ? 119 : 126);
    dir = scan ? [-0.46, -1, 0.3] : [0.35, -1, 0.52];
    if (mode === "simulate" && scan) {
      span = 450;
      focus.z = 119;
    }
    if (active === 2) {
      if (scan) {
        focus = v3(0, 0, 166);
        span = 71;
      } else {
        focus = v3(44, -26, 78);
        span = 355;
      }
    }
    if (scan && active >= 5 && active <= 8) {
      focus = active === 5 || active === 7 ? v3(5, -25, 34) : v3(78, 0, 164);
      span = 222;
      if (active === 6 || active === 8) dir = [-1, -0.58, 0.29];
    }
    if (plant && active === 5) {
      focus = v3(116, -25, 20);
      span = 168;
      dir = [0.22, -0.67, 1.5];
    }
    if (plant && active === 7) {
      focus = v3(-29, -26, 148);
      span = 210;
    }
  }
  if (separated) {
    focus.z += loose() ? 20 : voice ? 56 : 48;
    span *= 1.54;
  }
  camera.zoom = 1;
  camera.position.copy(focus).add(
    v3(...dir)
      .normalize()
      .multiplyScalar(1250),
  );
  orbit.target.copy(focus);
  orbit.update();
  resize();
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
        ? "Assembly · " + n + " / 10"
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
  const sim = mode === "simulate";
  if (deck) {
    deck.visible = sim;
    ray.visible = sim && !field;
    trial?.clear(sim);
  }
  for (const o of parts) {
    const d = o.userData;
    const shown = voice && !sim && voiceParts[active];
    // The two screw heads belong to the board group, but go in last.
    const part = d.group === "board" && d.role === "illustration" ? "screws" : d.group;
    o.visible = shown ? shown.includes(part) : sim || !active || active === 1 || d.stage <= active;
    if (field) {
      if (active === 2) o.visible = d.role === "print";
      if (scan && active >= 3 && active < 9 && d.group === "gauge") o.visible = false;
      o.position.copy(d.origin);
      if (separated)
        o.position.z +=
          {
            gauge: 120,
            platter: 75,
            filter: 83,
            optics: 48,
            case: 25,
            rotor: 42,
            probe: 88,
            controller: 64,
            hoses: 121,
            cable: 83,
            fork: 50,
          }[d.group] || 0;
      if (separated && d.group === "case") o.position.y += o.name === "Back plate" ? 58 : -58;
      continue;
    }
    if (!voice && !sim && active >= 3 && active < 9 && ["tower", "target"].includes(d.group))
      o.visible = false;
    if (!voice && !sim && active === 9) o.visible = ["tower", "target"].includes(d.group);
    o.position.copy(d.origin);
    if (voice) {
      o.rotation.x = loose() ? Math.PI : 0;
      if (loose()) o.position.z += 164;
    }
    if (separated)
      o.position.z +=
        (loose()
          ? { controller: 40 }
          : { board: 98, controller: 70, spacers: 46, speaker: 26, tilt: 100, pan: 54, target: 48 })[d.group] || 0;
  }
  if (sim && !field) simulate(0);
  paint();
}
const val = (k) => Number($(k).value),
  degrees = Math.PI / 180;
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
  paint();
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
  scene.environmentIntensity = 0.62;
  const top = new T.DirectionalLight(0xfff6e5, 2.0);
  top.position.set(210, -270, 380);
  scene.add(top, new T.HemisphereLight(0xffffff, 0x8d9baf, 0.85));
  orbit = new OrbitControls(camera, gl.domElement);
  orbit.addEventListener("change", paint);
  orbit.minZoom = 0.4;
  orbit.maxZoom = 8;
  for (const [name, col, group, stage, role, verts, faces] of data) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(verts.flat(), 3));
    geo.setIndex(faces.flat());
    geo.computeVertexNormals();
    const mesh = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({
        color: colors[col],
        metalness: ["metal", "brass", "slate"].includes(col) ? 0.61 : 0.12,
        roughness: col === "lens" ? 0.15 : 0.48,
        side: T.DoubleSide,
      }),
    );
    mesh.name = name;
    if (col === "glass") {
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
    mesh.userData = { group, stage, role, origin: mesh.position.clone() };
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
    trial = experiment(scan, rig, pivot, tilt, objects, ray, paint);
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
    if (field && mode === "simulate") trial.tick(dt);
    if (
      !voice &&
      !field &&
      mode === "simulate" &&
      (playing || Math.abs(pan - Math.atan2(val("offset"), val("depth"))) > 0.00001)
    )
      simulate(dt);
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
}
$("build").onclick = () => setMode("build", active);
$("simulate").onclick = () => setMode("simulate");
$("draw").onclick = () => setMode("draw", active || 1);
$("home").onclick = reset;
$("separate").onclick = () => {
  separated = !separated;
  $("separate").textContent = separated ? "Reassemble" : "Separate";
  arrange();
  reset();
};
for (const [id, d] of [
  ["plus", 1.25],
  ["minus", 0.8],
])
  $(id).onclick = () => {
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
