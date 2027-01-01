import { CREASE, type LineFrame } from "./gallery-line-art";
import { renderCredit } from "./render-credits";

// Trace boundaries once, rather than tracing the two sides of a painted stroke.
// Bits 1, 2, 4, 8 connect a vertex to its east, south, west and north neighbours.
export function traceLineFrame({ width, height, pixels }: LineFrame) {
  const stride = width + 1;
  const graph = new Uint8Array(stride * (height + 1));
  const threshold = CREASE * 255 * 255;
  function boundary(a: number, b: number) {
    if (pixels[a + 3] !== pixels[b + 3]) return true;
    const r = pixels[a] - pixels[b], g = pixels[a + 1] - pixels[b + 1], blue = pixels[a + 2] - pixels[b + 2];
    return r * r + g * g + blue * blue >= threshold;
  }
  // Flip the WebGL origin to the SVG's upper left.
  for (let y = 0; y < height; y++) {
    let p = (height - 1 - y) * width * 4;
    let v = y * stride;
    for (let x = 0; x < width; x++, p += 4, v++) {
      if (x + 1 < width && boundary(p, p + 4)) {
        graph[v + 1] |= 2;
        graph[v + 1 + stride] |= 8;
      }
      if (y + 1 < height && boundary(p, p - width * 4)) {
        graph[v + stride] |= 1;
        graph[v + stride + 1] |= 4;
      }
    }
  }

  const point = (v: number) => (v % stride) + " " + Math.floor(v / stride);
  const paths: string[] = [];
  const chain: number[] = [];
  // Simplify stair steps to subpixel accuracy. Work in short runs so the
  // recursion and worst-case work are bounded even on a very intricate model.
  function simplify(a: number, b: number): string {
    const x = chain[a] % stride, y = Math.floor(chain[a] / stride);
    const dx = chain[b] % stride - x, dy = Math.floor(chain[b] / stride) - y;
    const length2 = dx * dx + dy * dy;
    let far = .78 ** 2, split = -1;
    for (let i = a + 1; i < b; i++) {
      const mx = chain[i] % stride - x, my = Math.floor(chain[i] / stride) - y;
      const t = length2 ? Math.max(0, Math.min(1, (mx * dx + my * dy) / length2)) : 0;
      const distance2 = (mx - t * dx) ** 2 + (my - t * dy) ** 2;
      if (distance2 > far) { split = i; far = distance2; }
    }
    return split < 0 ? " " + point(chain[b]) : simplify(a, split) + simplify(split, b);
  }
  const through = (mask: number) => mask === 3 || mask === 5 || mask === 6 || mask === 9 || mask === 10 || mask === 12;
  function trace(start: number) {
    chain.length = 0;
    chain.push(start);
    let v = start;
    do {
      const edge = graph[v] & -graph[v];
      graph[v] ^= edge;
      v += edge === 1 ? 1 : edge === 2 ? stride : edge === 4 ? -1 : -stride;
      const pass = through(graph[v]);
      graph[v] ^= edge < 4 ? edge << 2 : edge >> 2;
      chain.push(v);
      if (!pass || v === start) break;
    } while (graph[v]);
    let d = "M" + point(start);
    for (let i = 0; i < chain.length - 1; i += 128) d += simplify(i, Math.min(i + 128, chain.length - 1));
    paths.push(v === start ? d + "Z" : d);
  }
  // Begin with open paths and junctions. The remaining paths are loops.
  for (let v = 0; v < graph.length; v++) if (graph[v] && !through(graph[v])) while (graph[v]) trace(v);
  for (let v = 0; v < graph.length; v++) if (graph[v]) trace(v);
  return paths.join("");
}

export type DrawingInfo = {
  deviceId: string; label: string; ja: boolean; percent: number; isolated: number; total: number; detail?: string;
};

function escape(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function galleryDrawing(frame: LineFrame, { deviceId, label, ja, percent, isolated, total, detail }: DrawingInfo) {
  const d = traceLineFrame(frame);
  if (!d) throw new Error("Empty drawing");
  const { width, height } = frame;
  const page = Math.max(width, 960);
  const credit = renderCredit(deviceId);
  const details = isolated >= 0
    ? detail ?? (ja ? `形状 ${isolated + 1} / ${total}` : `Shape ${isolated + 1} of ${total}`)
    : (ja ? `形状の間隔 ${percent}%` : `Geometry spacing ${percent}%`);
  const note = ja ? "3Dイラストの線画です。分解手順や寸法図ではありません。" : "Illustration only. Do not use for disassembly or measurements.";
  const caption = [`${details}   ·   ${note}`];
  if (credit) caption.push(credit.text[ja ? "ja" : "en"] + "   ·   " + credit.href);
  const pageHeight = height + 112 + 30 * caption.length;
  function text(value: string, y: number, maximum: number) {
    const units = Array.from(value).reduce((sum, c) => sum + (c.charCodeAt(0) < 128 ? .67 : 1), 0);
    const font = Math.min(maximum, Math.floor((page - 64) / units));
    return `<text x="32" y="${y}" font-size="${font}">${escape(value)}</text>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${page}" height="${pageHeight}" viewBox="0 0 ${page} ${pageHeight}" xml:lang="${ja ? "ja" : "en"}">
<title>${escape(label)} · ${escape(details)}</title>
<desc>${note}</desc>
<rect width="100%" height="100%" fill="#f9faf5"/>
<path transform="translate(${(page - width) / 2} 0)" d="${d}" fill="none" stroke="#122822" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M32 ${height + 8}H${page - 32}" stroke="#a5b5a9"/>
<g font-family="sans-serif" fill="#122822">
<g font-weight="bold">${text("HACKSHOP.DEV", height + 39, 18)}${text(label, height + 76, 31)}</g>
${caption.map((line, index) => text(line, height + 108 + index * 30, 21)).join("")}
</g></svg>`;
}

export async function lineFile(svg: string, format: "svg" | "png") {
  const file = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  if (format === "svg") return file;
  const image = new Image();
  const url = URL.createObjectURL(file);
  try {
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("PNG unsupported");
    context.drawImage(image, 0, 0);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(
      blob => blob ? resolve(blob) : reject(new Error("PNG encoding failed")), "image/png",
    ));
  } finally {
    URL.revokeObjectURL(url);
  }
}
