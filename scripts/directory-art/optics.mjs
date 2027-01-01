// Original hardware portraits, drawn entirely from local SVG primitives.
// Run node scripts/directory-art/optics.mjs to regenerate this collection.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const out = new URL("../../site/public/directory-art/", import.meta.url);
const records = JSON.parse(readFileSync(new URL("../../site/lib/directory-data/optics.json", import.meta.url), "utf8"));
const drawings = new Map();
const n = x => Math.round(x * 100) / 100;
const run = (length, fn) => Array.from({ length }, (_, i) => fn(i)).join("");
const g = (t, body, extra = "") => `<g transform="${t}"${extra}>${body}</g>`;
const at = (x, y, body) => g(`translate(${n(x)} ${n(y)})`, body);
const paint = c => c.startsWith("@") ? `url(#${c.slice(1)})` : c;
const style = (color, stroke, w = 1, alpha = 1) => `fill="${paint(color)}"${stroke ? ` stroke="${paint(stroke)}" stroke-width="${w}"` : ""}${alpha < 1 ? ` opacity="${alpha}"` : ""}/>`;
const rect = (x, y, w, h, r, ...s) => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${r}" ${style(...s)}`;
const path = (d, ...s) => `<path d="${d}" ${style(...s)}`;
const line = (d, c, w = 1, opacity = 1) => path(d, "none", c, w, opacity);
const oval = (x, y, a, b, ...s) => `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(a)}" ry="${n(b)}" ${style(...s)}`;
const dot = (x, y, r, ...s) => oval(x, y, r, r, ...s);
const black = "#101316", white = "#fff", sky = "#b8ecff", orange = "#ed8756";

const materials = {
  rubber: ["#353b43","#0d1015","#282b31","#0a0c0e"],
  body: ["#191d21","#484c53","#292d32","#14171c","#111317","#21252a"],
  arm: ["#5f656e","#34373d","#181c21","#2f343b","#121519"],
  metal: ["#78828b","#e1e5e1","#c7ccca","#a5a9a7","#7f8688","#a8adad"],
  ice: ["#adb5b8","#f2f3f2","#f4f3ee","#e6e6e4","#cbd0cb","#adb6b8"],
  nickel: ["#dce0df","#9da4a6","#f4f3ed","#949da1","#61696f"],
  white: ["#fafaf5","#eeefe8","#d5dad7"],
  rim: ["#8e9398","#44494f","#21262b","#30373b","#121517","#3e4548"],
  warm: ["#eee9dc","#fcfaf2","#d2ccbc","#e5dfcf","#bcb7ad"],
  black: ["#43494e","#1b2026","#0c0e12","#1b2025"],
  paper: ["#f8f6ea","#e4e2d7","#fafaf0"],
  gray: ["#343846","#757989","#444754","#272834","#111119","#373946"],
  leather: ["#535758","#2b3036","#0d1116","#151a20"],
  plum: ["#442124","#ba464a","#eea489","#a92937","#471623"],
  amber: ["#cf834a","#ffd5a2","#a45a37","#6e3b2d"],
  wood: ["#ac7755","#d7ab7c","#c59564","#98654c"],
  woodDark: ["#8a5b3d","#73442b","#aa774b"],
  eglass: ["#dfedf4","#a2bdc4","#e4f2ec","#b3baba"],
  glass: ["#254354","#48636b","#1a2c36","#0e1822","#365264"],
  gold: ["#fbe3ac","#dc9040","#be693c"],
  infrared: ["#001021","#284e60","#526984","#182236","#07131c"],
  sea: ["#284d59","#4b7b80","#b1d8c9"],
  ember: ["#be3e38","#f79068","#b13b30","#741e1a"],
};
const solids = {
  iris: ["#0a1115","#0c2734","#324159","#1a1e28","#1b3b38","#0a111a","#05070a"],
  bead: ["#6c7780","#292f38","#191b22","#090b0e"],
  mirror: ["#657380","#202934","#0f121a","#070a0f"],
  cotton: ["#fff9ed","#e9e7df","#c3bfb3","#989487"],
  haze: ["#485e7a","#313748","#171d27","#0d1219"],
  porcelain: ["#fffef6","#e8e9e3","#d1d2cc","#a9afb0"],
  pearl: ["#dae2e4","#b9c4c7","#959fa2","#718087"],
  pulse: ["#91effe","#6086e8","#6348a9","#1d3346"],
};
const stops = cols => cols.map((c, i) => `<stop offset="${n(i / (cols.length - 1))}" stop-color="${c}"/>`).join("");
function definitions(body) {
  let defs = "";
  for (const [id, cols] of Object.entries(materials)) {
    if (!body.includes(`url(#${id})`)) continue;
    const diagonal = ["black", "white", "glass", "eglass", "rim", "paper", "nickel", "infrared", "sea", "wood"].includes(id);
    defs += `<linearGradient id="${id}" x2="1" y2="${diagonal ? 1 : 0}">${stops(cols)}</linearGradient>`;
  }
  for (const [id, cols] of Object.entries(solids)) {
    if (body.includes(`url(#${id})`)) {
      const lens = id === "iris" || id === "pulse";
      defs += `<radialGradient id="${id}" cx="${lens ? .48 : .31}" cy="${lens ? .5 : .2}" r="${lens ? .54 : .84}">${stops(cols)}</radialGradient>`;
    }
  }
  const patterns = {
    weave: `<pattern id="weave" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(27)">${line("M0 4L3 1M2 5L5 2", "#645d53", .85,.34)+line("M0 2L2 0M1 4L4 1",white,1,.58)}</pattern>`,
    pores: `<pattern id="pores" width="5" height="5" patternUnits="userSpaceOnUse">${dot(1,1,.95,black) + dot(3.5,3.5,.95,black)}</pattern>`,
    mesh: `<pattern id="mesh" width="6" height="6" patternUnits="userSpaceOnUse">${dot(2,2,1.32,"#888b9a") + dot(2,1.5,1.28,"#0b1017")}</pattern>`,
    leds: `<pattern id="leds" width="8" height="8" patternUnits="userSpaceOnUse">${rect(1,1,5.6,5.6,1.7,"#282c30")}</pattern>`,
  };
  for (const [id, def] of Object.entries(patterns)) if (body.includes(`url(#${id})`)) defs += def;
  return defs + [4, 12].map(s => `<filter id="blur${s}" x="-100%" y="-280%" width="300%" height="660%"><feGaussianBlur stdDeviation="${s}"/></filter>`).join("");
}
function scene(id, body, [x,y,rx,ry,angle = 0]) {
  const shadow = g(`translate(${x} ${y}) rotate(${angle})`,
    `<g filter="url(#blur12)">${oval(12,5,rx,ry,"#29342e",null,1,.24)}</g>` +
    `<g filter="url(#blur4)">${oval(-1,0,rx*.82,ry*.52,"#101b16",null,1,.29)}</g>`);
  const markup = rect(0,0,640,480,0,"#aeb6af") + shadow + body;
  if (drawings.has(id) || !/^[a-z0-9-]+$/.test(id)) throw Error(id);
  drawings.set(id, `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 640 480" stroke-linecap="round" stroke-linejoin="round"><defs>${definitions(markup)}</defs>${markup}</svg>\n`);
}

// Camera barrels. The reflected arcs and concentric rings are built at unit scale.
function optic(x,y,r,squash=.86,angle=0) {
  return g(`translate(${x} ${y}) rotate(${angle}) scale(${n(r*squash/100)} ${n(r/100)})`,
    dot(0,0,100,"@rim","#0f1317",2) + dot(0,0,96,"@rubber","#707780",.9) +
    dot(0,0,89,black,"#090a0e",2) + dot(0,0,83,"@iris","#3a3f49",2) +
    run(5,i=>dot(0,0,78-i*5,"none",i%2 ? "#515461" : "#0a1115",1,.6)) +
    dot(0,0,51,"@iris","#060916",2) + dot(0,0,35,"#060a12","#31545f",2) +
    dot(0,0,24,"@infrared") + dot(0,0,12,"#040714") +
    path("M-73 -4A73 73 0 0 1 40 -61Q-27 -64 -43 -12Z",sky,null,1,.13) +
    line("M-62 -22Q-38 -64 13 -63",sky,2.8,.36) +
    line("M41 47Q59 29 57 14","#ab92ff",4,.31) +
    oval(-18,-23,13,8,"#c5edff",null,1,.33) + dot(-32,-32,5,white,null,1,.58) +
    dot(22,27,5,"#65deac",null,1,.5));
}

function deck(x,y,w,h,tone="@body",led="#5894d5") {
  const a=w/2;
  return at(x,y, path(`M${-a} 0 Q${-a} -12 0 -14 Q${a} -12 ${a} 0 V${h-12}Q${a} ${h} 0 ${h+2} Q${-a} ${h} ${-a} ${h-12}Z`,tone,"#171a1d",1.3) +
    oval(0,-1,a,14,"@black","#464b51",1) +
    line(`M${-a+3} ${h-13}Q-13 ${h+5} ${a-3} ${h-13}`,black,2,.74) +
    g("translate(-27 26)",run(4,i=>rect(i*8,0,5,3,1,i<3?led:"#32383c"))) +
    rect(a-23,13,7,22,3,black,"#454a52",.8));
}

function swivelArm(x,y,h,w) {
  return at(x,y,rect(-w/2,0,w,h,8,"@arm",black,1) +
    line(`M${-w/2+3} 4v${h-10}`,"#7a8491",1,.46) +
    oval(0,0,w*.8,w*.9,"@rim","#1d2023",2) +
    oval(2,0,w*.68,w*.78,"@black","#383e45",1));
}

// Tail Air has a tapered base and status strip. Tail 2 ADV has a deep zoom
// barrel with a second axis mounted on the wider, straight-sided plinth.
function productionCamera(advanced) {
  const body = advanced ?
    deck(324,286,257,126) + rect(211,276,219,15,5,"@rubber") + oval(320,276,108,12,"@arm") +
    path("M218 276Q265 286 350 280L346 287Q283 292 218 282Z","#263347") :
    path("M228 267Q232 255 318 254Q406 254 413 267L427 388 Q427 413 320 414Q213 413 213 388Z","@body",black,1.5) +
    oval(320,267,92,13,"@black","#494e52",1.2) +
    line("M215 391Q293 415 421 393",black,2) + line("M224 301Q315 321 414 302","#070a0e",1.4) +
    path("M232 273Q296 284 370 277L371 292Q292 300 230 286Z","#101923") +
    line("M242 280Q302 289 358 284","#5899ed",5) + line("M253 281Q302 287 336 285",sky,1.5) +
    run(4,i=>rect(279,331+9*i,4,5,1.4,i===3?"#82d4c3":"#8297ac"));
  const camera = advanced ?
    path("M218 73Q265 26 333 69L418 121 Q450 154 413 224 Q378 265 324 243L229 207Z","@black",black,2) +
    oval(278,139,101,89,"@body",black,1.4) + optic(254,134,91,.87,-16) +
    line("M303 68L387 116","#bdbec8",2,.24) +
    path("M303 217L358 244L399 211L343 184Z","#0c1014",null,1,.45) +
    swivelArm(421,177,106,37) :
    path("M214 85Q240 54 309 75L399 111Q453 139 424 199Q402 246 335 232L235 206Z","@black",black,2) +
    oval(277,147,96,87,"@body","#17191c",2) + optic(256,143,80,.88,-13) +
    swivelArm(404,157,111,34) + oval(406,157,16,19,"@arm");
  return body + camera;
}
scene("obsbot-tail-air-2",productionCamera(false),[323,407,127,17]);
scene("obsbot-tail-2-adv",productionCamera(true),[330,404,151,22]);

{
  const stand = oval(325,399,87,16,"@gray",black,1.6) +
    oval(325,393,82,14,"@black","#51505f") + rect(272,355,106,38,18,"@gray") +
    rect(244,141,160,247,71,"@gray","#22222d",1.5) +
    line("M246 205Q317 212 402 203M246 330Q323 349 401 330","#101119",1.5,.73) +
    path("M245 206Q324 216 403 206V330Q324 346 245 330Z","@mesh",null,1,.74) +
    line("M272 174Q299 138 347 156","#c4c0d2",2,.36) +
    oval(315,164,31,6,black) + rect(291,350,23,3,1.5,"#97d9ef");
  const orb = dot(322,110,68,"@haze",black,1.6) + optic(304,109,52,.9,-8) +
    oval(385,112,4,16,"#171920") + line("M354 62Q382 73 385 98",white,1.3,.35);
  scene("emeet-meeting-capsule-4k",stand+orb,[325,405,105,14]);
}

{
  const base = path("M222 286L423 278L424 318L340 404Q329 415 313 414L199 398Q186 392 199 379L260 322Z","@black",black,2) +
    path("M204 383L295 299L419 304L331 398Z","@arm",black,2) +
    path("M186 272L404 249L440 273L430 314L212 336L188 319Z","@black",black,2) +
    path("M186 302L375 312L374 336L193 323Z","@arm","#0b0e13") +
    line("M225 311L251 312","#959ca1",3,.7) +
    rect(180,205,262,97,26,"@body","#101115",2) +
    oval(313,213,121,16,"@arm") +
    rect(216,248,71,29,13,black,"#4ecb79",5) +
    rect(225,257,49,9,4,"#292f2e") + dot(206,266,2,"#060809");
  const head = rect(256,113,91,115,20,"@arm","#14171c",2) +
    path("M261 137Q243 89 294 63L394 80Q429 88 432 139Q429 179 402 187L286 180Z","@body",black,1.8) +
    oval(277,118,68,76,"@black",black,2) + oval(277,119,63,71,"none","#459664",4) +
    optic(277,119,65,.87,2) + dot(360,139,3.5,"#49b876");
  scene("kandao-focus",base + head,[301,395,126,23,4]);
}

{
  const base = deck(323,280,248,116,"@body","#de5d46") + oval(327,270,93,16,"@arm",black,1) +
    oval(319,270,69,12,"#171b20") + dot(255,325,4,"#070910") + dot(370,327,4,"#070910");
  const head = path("M222 77Q237 60 303 69L405 97Q454 104 446 170Q439 239 399 235L248 229Z","@body",black,1.5) +
    swivelArm(409,164,108,42) +
    g("translate(203 62) rotate(4 81 81)",
      rect(0,0,167,165,47,"@rim",black,2) + rect(6,6,155,153,42,"#18191c","#b13738",4) +
      rect(11,11,145,143,38,"@black","#07090d") + optic(83,83,66,.98,0) +
      dot(139,28,3,"#dc483a"));
  scene("obsbot-tiny-2",base+head,[324,390,144,19]);
}

{
  const face = rect(0,0,150,359,39,"@rim","#111417",2) + rect(5,5,140,349,35,"@leather") +
    path("M12 82L71 148L136 99L91 196L121 313L64 335L15 306L45 182Z","#12161c",null,1,.48) +
    path("M16 103L52 174L18 304L10 179Z","@black") + path("M103 282L135 111L133 316Z","#22282d") +
    rect(65,168,11,89,5,"#181d22","#4a5256",1) + dot(70.5,183,2.2,black) +
    rect(53,312,33,6,3,"#0f5667") + rect(57,313,26,3,1.5,"#73eafa") +
    rect(14,19,120,117,37,"@black",black,1.4) + optic(73,77,55,1,-5) +
    line("M18 23Q24 10 55 9",white,1.4,.34);
  const side = rect(23,0,157,355,35,"@body",black,1.8) +
    rect(158,140,14,47,6,"@arm",black,1.2) + rect(160,211,12,28,5,"#151920",black,1) +
    run(9,i=>dot(161,262+5*i,1.2,black));
  scene("insta360-x5",g("matrix(.94 -.13 .14 .99 207 72)",side+face),[335,411,109,18,-6]);
}

function casework(w,h,r,depth,front="@white",side="@metal",edge="#868d90") {
  return rect(depth,-depth*.24,w,h,r,side,edge,1.2) +
    path(`M${w-r} 0L${w-r+depth} ${-depth*.24}Q${w+depth} ${-depth*.24} ${w+depth} ${r}V${h-r-depth*.24}Q${w+depth} ${h-depth*.24} ${w-r+depth} ${h-depth*.24}L${w-r} ${h}Z`,side) +
    rect(0,0,w,h,r,front,edge,1) +
    line(`M2 ${n(h-r-3)}V${r}Q2 2 ${r} 2H${n(w-r-2)}`,white,1.5,.62);
}

function speakerHoles(x,y,columns,rows,spacing=5) {
  return at(x,y,run(rows,row=>run(columns,col=>dot(col*spacing,row*spacing,1.3,"#25292b"))));
}
function wave(x,y,steps,unit,color,strength=1) {
  return at(x,y,run(steps,i=>{
    const a=3+Math.abs(Math.sin(i*.79)*Math.cos(i*.205+.6))*25*strength;
    return rect(i*unit,-a,unit*.53,a*2,unit*.26,color);
  }));
}
function landscape(x,y,width,height,contrast=false) {
  const palette=contrast?["#ebeadf","#7b8381","#b7bdb9","#676a6a","#2e3436"]:["#c6d9cf","#d27351","#ba9a59","#58847c","#24545d"];
  return g(`translate(${x} ${y}) scale(${n(width/200)} ${n(height/240)})`,
    rect(0,0,200,240,1,palette[0]) +
    dot(133,70,31,palette[1]) +
    path("M0 136L57 57L84 91L104 75L176 140L200 118V240H0Z",palette[2]) +
    path("M35 88L57 57L84 91L64 80L50 84L52 74Z","#fff7dd",null,1,.9) +
    path("M0 164Q61 131 130 139L200 104V240H0Z",palette[3]) +
    path("M0 128L73 156L153 174L200 164V240H0Z",palette[4]) +
    path("M156 148C87 168 79 188 95 191S149 206 126 240H66C169 192 17 193 82 170Z",palette[0]) +
    run(4,i=>line(`M22 ${42+5*i}h${i===1?51:19+i*5}`,palette[0],1.4,.45)) +
    path("M43 29q8 -6 14 0q8 -6 14 -4q-7 0 -14 8q-6 -5 -14 -4Z",palette[4]));
}

// Moonphase's slim magnetic companion, with a raised action key on its side.
{
  const face = casework(213,346,29,13) + rect(12,15,189,317,18,"@paper","#c0c3bd",1.6) +
    rect(146,24,23,6,2,"#474f51") + dot(180,27,3.4,"#181c1e") +
    run(3,i=>dot(28+i*6,28,1.9,"#525759")) + line("M25 49H188","#90948d",1.4) +
    wave(33,100,29,5.2,"#464c4f",1.35) + line("M25 146H187","#83877f",1.3) +
    run(3,i=>at(27,176+i*43,
      rect(0,-6,13,13,3,i===0?"#4e5553":"none","#626862",1.4)+
      line(`M27 -3H${140-i*13}M27 7H${115-i*17}`,"#868a86",3))) +
    line("M25 292H186","#949990",1.2) + run(4,i=>dot(53+36*i,310,4,i===0?"#232b2d":"#a2a7a1")) +
    rect(216,80,9,39,4,"@nickel","#666c6f") + speakerHoles(217,159,2,7,4.5);
  scene("moonphase-flip",g("matrix(.96 -.17 .16 .98 179 80)",face),[340,401,123,23,-8]);
}

// The Mayumi translator has two colored push-to-talk keys below a black front.
{
  const face = casework(192,362,26,26) + rect(9,10,174,267,16,"@black",black,1.5) +
    rect(68,22,56,4,2,"#07090a") + dot(133,24,2.2,"#647277") +
    line("M21 52H170M21 232H170","#435057",1) +
    wave(27,100,22,6.2,"#92ceed",.92) +
    wave(28,187,23,6.1,"#55b0a9",.66) + path("M22 140H168L151 148H22Z","#cad1d0",null,1,.35) +
    line("M74 252H120","#818b90",2) +
    run(2,i=>at(36+i*53,307,
      dot(0,2,19,"#8b959b") + dot(0,-1,18,"@white",white) +
      rect(-4,-10,8,13,4,i?"#669fda":"#dd8a8d") + line("M-7 -4Q-7 6 0 6Q7 6 7 -4M0 6V9",i?"#669fda":"#dd8a8d",1.6))) +
    speakerHoles(132,298,6,5,4.6) + rect(198,83,11,69,5,"@nickel","#818787",1.2) +
    rect(198,165,11,28,5,"@nickel","#818787",1.2);
  scene("sakura-net-mayumi-s",g("matrix(.95 .14 -.15 .96 244 52)",face),[285,410,107,17,7]);
}

{
  const face = casework(208,353,15,17) + rect(15,15,178,289,2,"@paper","#b2b6b0",2) +
    landscape(21,24,166,222,true) +
    wave(32,271,29,5.1,"#575e5a",.54) + line("M24 290H184","#bac0bb",1) +
    dot(104,328,12,"@metal","#9ea39f",1.2) + dot(104,328,10,"@white",white,.8) +
    rect(212,34,8,32,4,"#999f9e","#6f7976") + rect(212,127,8,61,4,"#b8bdbb","#848987");
  scene("kairoglo-g7",g("matrix(.96 -.12 .105 .98 192 78)",face),[326,406,123,19,-5]);
}

{
  const face = casework(222,343,23,23,"@warm","@nickel","#968b7c") +
    rect(16,18,189,294,9,"@black","#655f56",2) +
    rect(22,24,177,281,5,"@paper","#e9e6d8",1) +
    rect(22,24,177,153,5,"@black") +
    run(3,i=>dot(38+i*6,38,1.6,"#bcbbbb")) + rect(163,34,19,5,2,"#dad7c8") +
    wave(38,91,29,5.1,"#f1ecde",1.2) + line("M37 147H184","#737b7c",2) +
    line("M37 147H119","#fff9ea",3.5) + dot(119,147,4.5,"#fff8eb") +
    run(3,i=>at(37,201+33*i, dot(2,0,3,"#474f51") +
      line(`M14 -2H${126+i*6}M14 7H${110-i*9}`,"#86847a",3))) +
    rect(68,324,89,3,1,"#91877a") +
    rect(226,45,17,58,6,"@amber","#85482f",.9) + run(8,i=>line(`M229 ${53+i*6}h11`,"#8c472e",1.1,.6)) +
    speakerHoles(230,164,2,5);
  scene("flowtica-verso",g("matrix(.94 .15 -.17 .97 230 48)",face),[291,400,125,23,9]);
}

{
  const face = casework(405,264,25,42) + rect(15,9,361,242,13,"@black",black,1.5) +
    rect(32,20,328,220,6,"@paper","#a8aeab",1) +
    run(4,i=>at(54,56+46*i,
      dot(0,-2,5,"#656d71") + line(`M17 -4h${[236,194,225,163][i]}M17 10h${[188,230,173,255][i]}`,"#606869",6))) +
    rect(410,30,35,61,15,"@amber","#ac673f",1) +
    rect(380,40,7,26,3,"#e3dfd7");
  const base = path("M96 345L161 304L536 335Q550 355 534 376L472 400L90 376Q83 365 96 345Z","@metal","#87918e",1.4) +
    path("M98 338L474 361L482 385Q481 395 464 394L103 371Q84 368 88 353Z","@white","#b5b9b5",1.2);
  scene("pocketalk-catch",base + g("matrix(.95 .065 -.14 .99 130 80)",face),[319,381,220,20,3]);
}

{
  const print = casework(283,337,4,30,"@wood","@woodDark","#6b4c38") +
    rect(10,10,263,317,1,"@woodDark","#edcfa2",1) + rect(15,15,253,307,1,"#efeadd","#473226") +
    rect(39,42,205,251,0,"#a19c8c") + landscape(42,45,200,245) +
    run(6,i=>line(`M${1+i*1.3} 20V${295+i*4}`,"#674226",.6,.3)) +
    line("M1 1L14 14M282 1L268 15M282 336L268 321M1 336L15 322","#563d2a",.9,.83);
  scene("switchbot-ai-art-frame",g("matrix(.93 .11 -.12 .99 199 54)",print),[318,399,158,20,6]);
}

{
  const core = path("M84 170L186 101Q197 94 221 97L548 147Q571 150 571 171L566 267Q564 286 550 295L473 348Q459 359 436 354L96 305Q77 301 76 283L72 194Q72 179 84 170Z","@metal","#5a6469",1.4) +
    path("M77 176L190 102Q194 97 214 100L552 151Q568 152 566 160L470 226L432 228L98 191Z","@white","#d7dbd6") +
    path("M462 223L566 163L565 265Q565 280 554 287L463 348Z","#9fa8a6","#89908e",1) +
    line("M488 235L557 189M488 246L557 201M488 257L557 212M488 268L557 223M488 279L557 234","#737d7c",3,.57);
  const dial = (x,y,r)=>at(x,y,
    rect(-r,-15,2*r,25,5,"@nickel") + oval(0,7,r,11,"@metal") +
    rect(-r,-13,2*r,20,4,"@ice") + oval(0,-12,r,12,"@white","#aab2ac") +
    line(`M${-r+2} -14H-3`,orange,3));
  const top = g("matrix(1 .154 -.7 .46 196 99)",
    rect(55,21,206,63,14,"#a5acac","#fafaf4",2) +
    rect(61,24,195,48,12,"@white",white,1.5) +
    dot(74,48,3,orange)) + dial(150,150,18) + dial(474,170,32);
  const face = g("matrix(1 .15 0 1 74 166)",
    rect(0,0,404,139,22,"@white","#8d9390",1.4) + rect(9,8,385,122,17,"@black","#989e9e",1.4) +
    rect(14,13,375,112,11,"@leds") +
    run(28,i=>run(9,j=>{const x=i*8+63,y=j*8+35;
      return i<5||j===0||j===8||i===27||Math.abs(i-14)+Math.abs(j-4)<4 ? rect(x,y,5,5,1.2,i<5?"#ff805c":"#e4efed"):"";
    })) +
    run(8,i=>dot(330+21*Math.cos(i*Math.PI/4),69+21*Math.sin(i*Math.PI/4),2.7,i<5?"#e7e7d9":"#76878a")));
  scene("busy-bar",core+top+face,[309,319,233,36,7]);
}

// Two frame geometries. The R1 has a small monocular readout; the R2
// uses the wider tapered frame and optics in both lenses.
function glasses(binocular) {
  const edge = binocular ? "#47494a" : "#25282b";
  const rim = binocular ?
    "M0 18Q1 6 18 4Q95 -2 171 12Q190 18 187 45L183 78Q176 125 141 128L51 125Q15 123 9 83Z" :
    "M0 13Q4 6 25 5L145 4Q189 5 187 25L181 81Q172 130 129 128L53 124Q15 124 8 77Z";
  function arm(points, flip=false) {
    return path(points,"@rubber","#131518",2) +
      (flip ? line("M425 42L496 -61Q505 -78 517 -73L537 -57","#5b6060",4,.68)
        : line("M14 23L138 -100Q157 -112 198 -106","#56595b",4,.68));
  }
  function lens() {
    return path(rim,"@arm","#161718",5) + g("translate(-3 8)",path(rim,"@rubber",black,2)) +
      g("translate(10 18) scale(.855 .815)",path(rim,"@eglass",edge,2,.95) +
        path("M115 8L162 13Q181 16 179 36L116 119L56 119Z",white,null,1,.35) +
        path("M4 13L99 6L29 95L13 80Z","#869997",null,1,.32) +
        line("M11 24Q16 13 41 13L140 11","#fbfff9",2,.68));
  }
  const arms = arm("M8 48L140 -93Q149 -106 176 -105Q232 -104 245 -80Q253 -64 240 -60L217 -73Q189 -84 171 -75L24 77Z") +
    arm("M396 45L476 -54Q523 -123 562 -33L568 -11Q567 8 551 0Q526 -48 509 -39L414 73Z",true) +
    path("M66 -16L147 -96Q163 -107 191 -100L211 -92L198 -81L162 -76L78 6Z","@arm") +
    path("M427 11L487 -63L501 -46L449 23Z","@arm",black,1);
  const bridge = path("M166 19Q199 31 225 21L234 47Q193 31 167 50Z","@body",black,2) +
    line("M180 25Q200 32 219 25","#777f81",2.4) +
    oval(186,71,7,16,"@eglass","#798688",1,.75) + oval(218,72,7,16,"@eglass","#798688",1,.75);
  const frames = lens() + g("translate(413 8) scale(-1 1)",lens()) + bridge +
    rect(-6,14,19,22,5,"@black",black,2) + rect(394,21,21,19,5,"@arm",black,1.6) +
    run(2,i=>dot(3,20+i*9,1.7,"#cad3d1")) + dot(405,30,2,"#7c8685") +
    path("M12 24L36 29L33 51L16 60Z","#1b2c2f",null,1,.74) +
    (binocular ? path("M400 37L363 30L361 52L390 68Z","#1b2c2f",null,1,.7) : "") +
    line("M18 15Q61 11 134 14","#929999",1.3,.69) + line("M262 24Q325 15 389 20","#898f8d",1.3,.55);
  const cue = (x,y) => at(x,y,rect(0,0,40,4,2,"#56a98f",null,1,.72) + rect(4,-1,20,3,1.5,"#b7ffca"));
  return g(binocular?"matrix(.81 .17 -.1 1.01 76 172)":"matrix(.86 -.09 .02 .97 80 270)",
    arms + frames + (binocular ? line("M26 27Q85 17 147 24M273 26L389 32","#a6a8a8",2,.56) : "") + cue(52,54) + (binocular?cue(315,61):""));
}
scene("aroti-r1",glasses(false),[288,356,214,28,-5]);
scene("aroti-r2",glasses(true),[268,321,194,28,10]);

{
  const shell = dot(320,237,176,"@pearl","#707c7e",1) +
    line("M206 113C141 180 124 328 276 398","#e1efef",2,.46) +
    path("M182 278Q244 340 368 310Q462 283 490 199C494 305 453 380 390 395Q253 453 182 278Z","#293036",null,1,.22);
  const vents = run(12,i=>{
    const width = 30 + Math.sin(i*.22)*85;
    return run(19,j=>{
      const x=(j/18-.5)*width;
      return dot(391+x,320+i*5-x*.33-x*x*.002,1.12,"#323c3c",null,1,.81);
    });
  });
  const screen = g("translate(294 178) rotate(-21) scale(1 .82)",
    dot(0,0,148,"@nickel","#dce1dd",1.4) + dot(0,0,144,"@rubber",black,2) +
    dot(0,0,139,"@mirror","#292f38",2) +
    path("M-134 -10A135 135 0 0 1 81 -107Q-40 -64 -81 84Z","#6894b7",null,1,.1) +
    line("M-117 -60A130 130 0 0 1 -23 -128","#c5d9e3",2.4,.35) +
    dot(0,0,55,"@pulse",null,1,.31) + dot(0,0,36,"@pulse") +
    path("M-31 8Q-12 -14 10 2Q22 9 31 -3Q20 20 -2 9Q-19 2 -31 8Z","#b7ecff",null,1,.76) +
    run(5,i=>dot(-20+i*10,79,2.1,i===2?white:"#738393")));
  scene("xiaomi-smart-speaker-2-pro",shell+vents+screen+oval(248,347,5,4,"#485154","#b1bab7",1),[333,402,118,16]);
}

// Illustrated object in charging cradle. No character or branded screen art.
{
  const base = oval(322,359,158,53,"#7b8388","#687476",1) +
    oval(322,352,158,52,"@metal","#9ca5a3",1.1) + oval(322,349,141,42,"#aab5bc") +
    oval(293,394,7,2,"#7be1ec") + line("M182 360Q207 390 263 393","#e1e4df",2);
  function cloth(d) {
    return path(d,"@cotton","#b9b9ae",1) + path(d,"@weave",null,1,.45);
  }
  const body = cloth("M224 202Q174 221 195 305Q201 362 296 376Q429 390 449 304Q465 252 424 199Z") +
    cloth("M218 215C165 244 166 334 221 353Q246 357 253 326Q253 263 218 215Z") +
    cloth("M386 226Q362 255 318 314C290 348 302 386 348 374C406 351 441 264 414 229Z");
  const head = cloth("M211 116Q247 39 341 56Q425 65 438 158Q454 239 373 271Q304 299 235 258Q157 210 211 116Z") +
    path("M203 125Q231 94 280 121Q298 132 345 130Q421 127 403 206Q395 246 365 247Q319 250 276 224Q254 210 221 207Q170 202 203 125Z","@rim","#e2e1d9",3) +
    path("M210 135Q234 108 278 132Q302 146 345 143Q409 141 393 204Q386 234 360 235Q327 237 281 213Q248 199 225 197Q184 191 210 135Z","@mirror",black,2) +
    run(2,i=>g(`translate(${240+102*i} ${163+i*25}) rotate(14) scale(.82 1)`,
      dot(0,0,20,"#173748","#8fcfd4",1.4) + dot(0,0,15,"@pulse") + dot(-3,-5,4,"#cbf0f2")));
  scene("ludens-ai-cocomo",base+body+head,[327,390,164,25]);
}

{
  const back = dot(332,263,144,"@pearl","#879396",1.3) + dot(322,262,143,"@porcelain","#adbbb8",1.5) +
    dot(310,262,140,"@porcelain","#c6cfcd",2) +
    oval(303,260,66,70,"#abb5b0",null,1,.61) +
    oval(306,260,61,68,"@white",white,1.5) +
    path("M244 253Q274 304 354 275Q326 333 275 316Q241 305 244 253Z","#b8c3be",null,1,.48) +
    line("M218 173A131 131 0 0 0 195 321","#f8fffd",2.5,.8) +
    oval(380,334,2.3,3.3,"#4e595e");
  const clip = g("rotate(-10 298 250)",
    rect(265,61,76,213,38,"@metal","#a5adae",1.2) + rect(262,60,75,216,37,"@ice","#c0c7c3",.9) +
    line("M267 178V100Q267 73 286 68","#fff",2.5,.8) +
    oval(300,250,3.6,2.8,"#bec7c8") + dot(300,249,2,"#5d696a"));
  scene("oppo-ai-heart-ball",back+clip,[331,399,112,15]);
}

{
  const button = g("translate(105 288) rotate(-23)",
    rect(0,0,444,138,23,"@black","#15191d",2) + rect(4,0,441,109,26,"@body","#1c1f24",1) +
    path("M4 87Q4 111 27 111H426Q444 111 445 95V115Q445 138 425 138H25Q0 138 0 112Z","@rubber") +
    rect(16,4,426,103,23,"@black","#43484b",1) +
    line("M38 10H417","#92999e",2,.44) + line("M21 103H412","#62696f",1.8,.38) +
    line("M101 3V110L91 137",black,5) + line("M104 5V111L95 135","#60696b",1.6,.6) +
    line("M150 121H412","#4b5358",1.25,.64) +
    line("M20 18Q2 37 12 81","#919699",2,.7));
  scene("trustkernel-plugclaw",button,[354,334,220,20,-23]);
}

if (records.length !== drawings.size) throw Error("Optics data and art differ");
for (const {id} of records) {
  const svg = drawings.get(id);
  if (!svg || /NaN|undefined|Infinity|<(?:image|text|script|foreignObject)\b|href=|onload=/i.test(svg)) throw Error(`Invalid illustration: ${id}`);
}
mkdirSync(out, { recursive: true });
for (const [id,svg] of drawings) writeFileSync(new URL(id+".svg",out),svg);
console.log(`Drew ${drawings.size} optics and desk hardware illustrations.`);
