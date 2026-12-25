import { Bench } from "../../../components/workbench/engine/bench";
import { kitBySlug } from "../../../lib/workbench";

window.poster = async ([slug, yaw, pitch, zoom]) => {
  const canvas = document.createElement("canvas");
  const bench = new Bench(canvas, { kit: kitBySlug(slug), reducedMotion: true });
  bench.setShown(false);
  try {
    bench.resize(1200, 900, 0);
    await bench.load();
    bench.renderStill(0, { yaw, pitch, zoom, apart: 0, samples: 56 });
    return canvas.toDataURL("image/webp", 0.94).split(",")[1];
  } finally {
    bench.dispose();
  }
};
