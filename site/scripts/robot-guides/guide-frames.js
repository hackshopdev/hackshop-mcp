import { BufferAttribute } from "three";

/** OrbitControls emits change synchronously while the camera is being placed.
 * Wait until projection, parts and simulation agree before drawing a frame. */
export function guideFrames(draw, setSize, canvas) {
  let depth = 0, dirty = false, width = 0, height = 0;
  function paint() {
    if (depth) {
      dirty = true;
      return;
    }
    dirty = false;
    // Opening a drawing hides the canvas. The latest pose is painted on return.
    if (!canvas?.hidden) draw();
  }
  function batch(update) {
    depth++;
    try { update(); }
    finally {
      depth--;
      if (!depth && dirty) paint();
    }
  }
  function size(w, h) {
    if (!w || !h || (width === w && height === h)) return false;
    setSize(w, h);
    width = w;
    height = h;
    return true;
  }
  return { paint, batch, size };
}

// A reader can switch to a drawing, still or experiment while a model
// downloads. Avoid setting up a renderer and its lighting behind that view.
// Observe only the two attributes the viewers actually toggle.
export function waitForModelView(canvas) {
  const room = canvas.closest("main");
  const covered = () => canvas.hidden || room?.hidden;
  if (!covered()) return;
  return new Promise((resolve) => {
    const observer = new MutationObserver(() => {
      if (covered()) return;
      observer.disconnect();
      resolve();
    });
    const watch = { attributes: true, attributeFilter: ["hidden"] };
    observer.observe(canvas, watch);
    if (room) observer.observe(room, watch);
  });
}

// Reuse Studio's optional index table. Don't change positions, fitted extents,
// detection geometry, part visibility or the full-resolution paused model.
export function motionDetail(parts, table) {
  const pairs = [];
  let light = false;
  for (const { name, geometry } of parts) {
    if (name === "print-target" || name === "print-tower") continue;
    const row = table?.[name];
    if (!row || !geometry.index || row.sourceCount !== geometry.index.count) continue;
    const indices = row.index;
    if (!Array.isArray(indices) || !indices.length || indices.length % 3 ||
        indices.length >= row.sourceCount ||
        indices.some(i => !Number.isInteger(i) || i < 0 || i >= geometry.attributes.position.count)) continue;
    pairs.push([geometry, geometry.index, new BufferAttribute(Uint32Array.from(indices), 1)]);
  }
  return active => {
    if (!pairs.length || active === light) return false;
    for (const [geometry, full, proxy] of pairs) geometry.setIndex(active ? proxy : full);
    light = active;
    return true;
  };
}
