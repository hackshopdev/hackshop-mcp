// Original shop illustrations. Run with node scripts/directory-art/wearables.mjs.
// Materials and geometry are drawn here. No external images, fonts or asset fetches.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const root = new URL("../../site/public/directory-art/", import.meta.url);
const records = ["wearables", "audio"].flatMap(name =>
  JSON.parse(readFileSync(new URL(`../../site/lib/directory-data/${name}.json`, import.meta.url), "utf8")));
const drawings = new Map();

// Coordinates are in a 640×480 studio. Light comes from the upper left.
const q = x => Math.round(10 * x) / 10;
const repeat = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const group = (t, a, opacity = 1) => `<g transform="${t}"${opacity === 1 ? "" : ` opacity="${opacity}"`}>${a}</g>`;
const paint = c => c.startsWith("@") ? `url(#${c.slice(1)})` : c;
const ink = (c, s, w = 1, opacity = 1) =>
  ` fill="${paint(c)}"${s ? ` stroke="${paint(s)}" stroke-width="${w}"` : ""}${opacity === 1 ? "" : ` opacity="${opacity}"`}/>`;
const rect = (x, y, w, h, r, ...colors) => `<rect x="${q(x)}" y="${q(y)}" width="${q(w)}" height="${q(h)}" rx="${r}"` + ink(...colors);
const oval = (x, y, a, b, ...colors) => `<ellipse cx="${q(x)}" cy="${q(y)}" rx="${q(a)}" ry="${q(b)}"` + ink(...colors);
const dot = (x, y, r, ...colors) => `<circle cx="${q(x)}" cy="${q(y)}" r="${r}"` + ink(...colors);
const path = (d, ...colors) => `<path d="${d}"` + ink(...colors);
const line = (d, c, w = 1, opacity = 1) => path(d, "none", c, w, opacity);
const move = (x, y, content, angle = 0) => group(`translate(${q(x)} ${q(y)})${angle ? ` rotate(${angle})` : ""}`, content);
const turn = (a, content) => group(`rotate(${a})`, content);
const white = "#fff";
const black = "#101215";
const definitions = new Map();
function material(name, colors, angle = 0, radial = false) {
  const stops = colors.split(" ");
  const tag = radial ? "radialGradient" : "linearGradient";
  const attrs = radial ? "" : ` gradientTransform="rotate(${angle} .5 .5)"`;
  definitions.set(name, `<${tag} id="${name}"${attrs}>` + stops.map((color, i) => {
    const [hex, a = "1"] = color.split(":");
    return `<stop offset="${q(100*i/(stops.length-1))}%" stop-color="#${hex}"${a === "1" ? "" : ` stop-opacity="${a}"`}/>`;
  }).join("") + `</${tag}>`);
}
material("shade", "1e2825:.59 2f3831:.39 344237:.12 38453b:0", 0, true);
material("steel", "595e63 c8d1cf fefefe 959b9c 626970 f0f5f3 85868a", 24);
material("titanium", "aeb2b1 f9f9f6 c8cbca 9b9c9d 666869", 42);
material("pearl", "fffcf0 e9e9e6 fbfbf9 c7c9cb 7f8586", 35);
material("paper", "fffef4 f2f1ea dbddd9 b9bfbb", 68);
material("nickel", "13161c 595f64 a1a7ab 353b40 11151c 575d63", 16);
material("brass", "72572f d09d54 fff2b0 b99459 77603e e2c58e", 27);
material("ink", "373e44 4d5258 25282f 17191f 101419", 44);
material("resin", "101317 303840 414852 21252b 11151a", 75);
material("rubber", "363a40 24262a 1d1f23 101215", 16);
material("rim", "16191c 4d5358 151719 0a0d10 32373b", 30);
material("glass", "2d3438 171d24 28323a 0c1219 131c20", 52);
material("shine", "ffffff:0 ffffff:.22 ffffff:.04 ffffff:0", 42);
material("optic", "050713 13243c 193749 162737 03040c", 55);
material("bloom", "ffffff:1 aff6ff:.65 4cdcff:.17 129aff:0", 0, true);

function camera(x, y, radius = 10) {
  return move(x, y, group(`scale(${radius / 10})`,
    dot(0, 0, 10, "@nickel", "#121416", .8) + dot(0, 0, 8, "#05090b") +
    dot(0, 0, 5.4, "@optic", "#355362", .5) + dot(0, 0, 2.5, "#091325") +
    oval(-2, -2, 1.5, .9, "#b3e4ff", null, 0, .83) + dot(2.5, 2.5, .7, "#488afa")));
}
function screw(x, y, size = 4) {
  return move(x, y, group(`scale(${size/4})`,
    dot(0, 0, 4, "@nickel", "#090d0c", .8) + line("M-2 0H2M0 -2V2", black, 1.3)), 27);
}
function status(x, y, color = "#8ff5fd", size = 4) {
  return dot(x, y, size * 2.7, "@bloom", null, 1, .5) + dot(x, y, size, color, "#171f20", .6) +
    dot(x - size * .27, y - size * .3, size * .35, white, null, 1, .68);
}
function plinth(x, y, w, h, r, face, metal, depth = 10, dx = 7) {
  // A shallow extruded rim, a broad simulated bevel, then a fine light-catching edge.
  return rect(x+dx, y+depth, w, h, r, metal, "#172027", 1) +
    rect(x+dx*.5, y+depth*.5, w, h, r, metal) +
    rect(x, y, w, h, r, face, metal, 2) +
    rect(x+3, y+3, w-6, h-6, r-3, "none", white, 1, .23);
}
function render(id, content, ground = [335, 385, 235, 40, -5]) {
  const [x, y, w, h, angle] = ground;
  const scene = rect(0, 0, 640, 480, 0, "#aeb6af") +
    move(x, y, oval(0, 0, w, h, "@shade") + oval(-w*.08, -h*.12, w*.65, h*.5, "@shade", null, 1, .45), angle) +
    content;
  const usedDefs = [...definitions].filter(([id]) => scene.includes(`url(#${id})`)).map(([, value]) => value).join("");
  if (drawings.has(id)) throw new Error(`Duplicate wearable artwork: ${id}`);
  drawings.set(id, `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 640 480" stroke-linecap="round" stroke-linejoin="round"><defs>${usedDefs}</defs>${scene}</svg>\n`);
}

// Eyewear. Lens perimeters are independent cubic curves, mirrored across the bridge.
material("lens", "ddfaf6:.16 f2fffe:.42 dff4f4:.08 679c99:.13 99adb3:.25", 54);
material("sun", "555962 2a303c 191d24 272a34 393e47", 58);
material("violet", "eeedff 949bb4 514f68 191b2c 473951 746883", 70);
material("forest", "0e2724 184338 284844 10312e 081e19", 48);
material("graphite", "232b33 464952 888f92 374249 27292a", 22);
material("acetate", "797877 a5a29a f3f0ed a8a6a0 7b7c7a", 36);
material("reflection", "ffffff:0 ffffff:.12 ffffff:.29 f8ffff:.02 e4fff7:.02 deeeff:.10", 39);
const rims = {
  halo: "M13 9Q101 -5 159 15Q182 22 177 62Q171 128 121 136C50 147 16 131 7 89L1 31Q0 13 13 9Z",
  frame: "M0 77C0 -27 179 -28 179 77C179 185 0 185 0 77Z",
  rokid2: "M7 13Q64 1 140 7Q176 11 176 46Q177 132 104 140Q23 149 11 85L1 32Q0 18 7 13Z",
  rokid: "M9 6Q88 -5 155 9Q181 14 177 56L165 108Q161 132 116 134L58 133Q22 133 16 103L0 26Q-2 10 9 6Z",
  ray: "M9 16Q35 6 106 9Q163 9 176 31Q183 58 168 94Q155 132 111 134Q38 142 20 112Q5 81 0 28Z",
  alden: "M2 26C26 -12 145 -3 169 30C194 66 162 145 98 146C27 147 8 112 2 26Z",
  memo: "M9 27Q90 13 161 28Q178 32 177 52L169 96Q164 116 134 117L37 114Q14 113 10 98L1 42Q0 30 9 27Z",
  max: "M4 11L152 9Q180 9 177 48L168 105Q165 122 132 124L49 123Q15 123 11 100L0 24Z",
  even: "M2 58Q0 1 88 1Q178 1 177 58Q175 146 93 146Q5 145 2 58Z",
  z100: "M2 24Q15 11 69 10L141 13Q176 17 177 37L163 100Q157 122 120 125L50 121Q17 119 12 98Z",
  tozo: "M2 62C4 0 115 -30 168 29C190 54 174 108 126 133C67 160 -1 129 2 62Z",
  leds: "M0 13Q72 -6 148 10Q186 16 178 65Q168 137 90 137Q22 137 11 89Z"
};
function eyewear(id, key, {frame = "@rim", width = 11, glass = "@lens", arm = 21, angle = 0, eye = "", bridge = "", outer = "", hinge = "", nose = true, mirrored = false} = {}) {
  const shape = rims[key];
  const panels = key === "leds";
  const lens = near => {
    const h = width + (panels ? 3 : 1);
    return move(7,-5,line(shape, frame, h+1)) +
      move(3,-2,line(shape, frame, h+2)) +
      line(shape, "#0a1017", h+2, .56) +
      path(shape, glass, frame, h) +
      path(shape, "@reflection", white, 1, .29) +
      group("translate(6 5) scale(.935 .93)", line(shape, "#fff", 1.6, .31)) +
      (key === "halo" && near ? rect(46,26,55,26,7,"#566568",null,1,.31) + rect(48,27,51,22,6,"none","#bed6cd",.8,.62) : "") +
      (key === "z100" && !near ? rect(21,27,71,42,7,"#83978d","#d3f5e0",.8,.32) + line("M31 42H69M31 49H58", "#96ffb2",2,.48) : "") +
      (key === "ray" ? path("M19 25L121 26L111 66L33 76Z","#455558",white,.7,.24) : "") +
      eye;
  };
  const temple = near => {
    const w = near ? arm : arm-3;
    const sweep = key === "frame" ? "M1 0L114 -105Q138 -122 150 -105L178 -69" : "M0 0L109 -98Q136 -122 155 -102Q175 -80 174 -42";
    return line(sweep, "#0a1010", w*.63+2) + line(sweep, frame, w*.63) +
      line("M-2 1L105 -96", "#171b22",w+1) + line("M-2 0L105 -96",frame,w-1) +
      move(-w*.2,-w*.29,line("M3 -1L107 -96","#dce8eb",1.8,.45)) +
      (key === "frame" ? oval(177,-69,11,16,"@acetate","@steel",2) : "") +
      (key === "halo" ? oval(173,-42,9,14,"@nickel",black,1) + line("M130 -109Q155 -112 168 -81","#94bfe1",4) : "") +
      (near ? move(44,-40, hinge || line("M0 0H42", "#fff",1.2,.35), -42) : "");
  };
  const pads = nose ? repeat(2, i => move(189+i*31,70,
    line(`M0 -20Q${i ? -13 : 13} -9 0 4`, "@steel", 3) +
    oval(0,8,7,17,"@pearl","#707979",1.1,.76), i ? -12:12)) : "";
  const middle = key === "frame" ? path("M151 28Q202 32 245 29L233 52Q202 43 163 52Z",frame,"#676866",1) :
    line("M155 29Q192 10 236 32", "#17191a", width+6) +
    line("M155 27Q192 8 236 30",frame,width+4) +
    line("M156 21Q194 3 234 24",white,1.2,.35);
  const body = move(9,32,temple(false)) + move(408,26,temple(true)) + pads + middle +
    group("translate(0 5) scale(.96 .93)",lens(false)) +
    group("translate(405 0) scale(-1 1)",lens(true)) + bridge +
    move(-2,30,outer) + move(406,25,outer) +
    (key === "tozo" ? line("M130 4L265 5","@steel",4) : "");
  const pose = group("translate(30 24) scale(.91)", group("matrix(.91 .225 -.06 1 70 157)",body));
  render(id, group(`rotate(${angle} 320 240)`, mirrored ? group("translate(640 0) scale(-1 1)",pose) : pose),
    [318,360,245,39,(mirrored ? -8 : 8)+angle*.5]);
}
eyewear("brilliant-labs-halo","halo",{
  width: 10, arm: 17, frame: "@rim", angle: -6,
  outer: dot(0, 0, 2.3, "@steel"), hinge: rect(3,-1,36,2,1,"#878d92") + dot(58,0,2,"#949fa2")
});
eyewear("brilliant-labs-frame","frame",{
  width: 8, arm: 12, frame: "@acetate", angle: -9, nose: false, mirrored: true,
  bridge: camera(201,39,6.5), outer: rect(-7,-8,12,16,4,"@titanium")
});
eyewear("rokid-glasses-2","rokid2",{
  width: 12, arm: 26, angle: 2, frame:"@resin",
  outer: camera(0,0,7), bridge: camera(198,21,6),
  hinge: rect(-6,-4,39,8,3,"#171b1e","@steel",.9)+dot(50,0,1.8,"#919593")
});
eyewear("rokid-glasses","rokid",{
  width: 14, arm: 24, angle: 2, glass: "@sun", mirrored: true,
  bridge: camera(197,22,9), outer: dot(0,0,3,"#9ea8a8"),
  hinge: repeat(3,i=>dot(i*6,0,1.7,"#060809"))
});
eyewear("rayneo-x3-pro","ray",{
  width: 14, arm: 31, frame: "@ink", angle: -3,
  bridge: rect(174,8,49,32,10,"@resin") + camera(198,22,10) + dot(216,24,3,black),
  outer: camera(0,0,8.5), hinge: rect(-17,-4,45,8,4,"#141820","#70777a",.8)
});
eyewear("warby-parker-alden","alden",{
  width: 8, arm: 17, frame: "@forest", angle: 8, mirrored: true, nose: false,
  outer: camera(1,1,7.8), hinge: dot(-26,0,3,"@brass") + dot(-15,0,3,"@brass")
});
eyewear("memomind-one","memo",{
  width: 5, arm: 13, frame: "@graphite", angle: -2,
  bridge: line("M164 34Q196 17 233 36","@steel",4),
  outer: rect(-7,-1,13,15,3,"@nickel"),
  hinge: rect(-42,-9,56,17,4,"@titanium")+rect(-13,-4,17,8,2,"#646b6c")
});
eyewear("rollme-maxview","max",{
  width: 11, arm: 21, angle: -15, glass: "@sun", frame: "@graphite",
  outer: camera(2,0,7), hinge: rect(-17,-4,39,8,4,"@steel") + dot(31,0,2,black)
});
eyewear("even-realities-g2","even",{
  width: 4, arm: 13, angle: -14, frame: "@nickel", mirrored: true,
  outer: rect(-2,-1,12,8,2,"@steel"),
  hinge: rect(-36,-10,55,21,4,"@ink") + path("M-34 -7L-24 -6L-31 3Z","@titanium")
});
eyewear("vuzix-z100","z100",{
  width: 8, arm: 15, angle: -11, frame: "@ink",
  outer: rect(-4,-9,10,16,2,"@graphite"), hinge: rect(-24,-5,30,10,3,"@nickel")
});
eyewear("tozo-vizo-z1-pro","tozo",{
  width: 3, arm: 34, glass: "@violet", frame: "@titanium", angle: 6, mirrored: true,
  hinge: rect(-41,-15,84,30,5,"@pearl") + line("M0 -14V14","#838793",1) +
    repeat(6,i=>rect(i*4+10,-5,1.2,10,1,"#898d98"))
});
material("pcb","142528 344a4b 162728",60);
eyewear("adafruit-led-glasses-starter-kit","leds",{
  width: 7, arm: 15, frame: "@pcb", glass: "@pcb", nose: false, angle: -6,
  eye: repeat(5,j=>repeat(7,i=>move(25+i*21,26+j*19,
    dot(0,0,6,"#e5d4b6") + dot(0,0,4.8,["#f3c087","#fd9c8b","#c09ad9","#8dcbd5","#75c8cf"][j])))) +
    oval(89,67,78,59,"none","#e3d0a2",2) +
    repeat(23,i=>move(89+77*Math.cos(i*.273),67+58*Math.sin(i*.273),dot(0,0,4,"#eaf8e7","#c0c0a2",1))),
  hinge: rect(-35,-11,91,22,4,"@pcb") + rect(-24,-9,16,18,3,black) +
    repeat(9,i=>rect(i*6,-4,3,8,1,"@brass"))
});

// Watches and fitness bands share a bent strap. The textile edge follows the strap, not the dial.
material("nylon", "333b2e 858b68 555c42 3d4237 181e16", 82);
material("coral", "ff8463 f25b41 e74a36 ae2e24 69241c", 78);
material("lilac", "e3e4fb c8c7ed b6b1de 9e9aca 6f719b", 63);
material("band", "444a51 2b3034 20232a 12151a 0a0d10", 60);
material("dawn", "6991a3 94bcc1 547875 2f4849 152524", 90);
material("orb", "2745bd 799bea cddbf5", 90);
function band(color, woven = false) {
  const rear = "M-26 -141Q39 -190 100 -167C180 -145 211 -60 201 55Q192 136 151 154Q100 178 11 169L-5 151C104 161 129 107 126 8Q129 -112 62 -145Q22 -160 -26 -127Z";
  const top = "M-75 -66Q-80 -174 23 -177Q80 -181 132 -158Q84 -173 63 -123L44 -65Z";
  const foot = "M-75 67L49 70Q64 167 151 154Q61 186 9 175Q-68 161 -75 67Z";
  return path(rear,color,"#22252a",1.3) +
    path("M86 -162Q188 -122 181 12Q182 127 128 162L77 164Q143 137 125 0Q125 -109 46 -149Z",black,null,1,.22) +
    line("M125 -153Q209 -107 196 47Q190 115 161 143",white,1.5,.21) +
    repeat(8,i=>move(164-Math.pow(i-3.5,2)*1.07,i*25-80,
      woven ? line("M-21 0L15 -7M-21 4L15 -3M-20 8L16 1",white,1,.28) :
        oval(0,0,6,4,black,"#c0c8c0",.7,.7),i*5-18)) +
    move(163,66,plinth(-38,-12,77,22,6,color, color,3,1),-6) +
    path(top,color,"#303437",1) + path(foot,color,"#303437",1) +
    line("M-66 -108Q-52 -181 61 -172M-63 119Q-29 184 86 171",white,2,.22) +
    (woven ? repeat(12,i=>move(i*8,0,
      line("M-61 -87Q-61 -143 -14 -160 M-63 93Q-54 137 -19 157",white,1.2,.16))) : "");
}
function dial(size, bg, fg, accent) {
  return dot(0,0,size,bg) + repeat(12,i=>turn(i*30,line(`M0 ${9-size}V${3-size}`,fg,i%3===0?4:2))) +
    line("M-23 -18L0 0L21 -37",fg,5) + line("M-5 -6L24 30",accent,2.7) + dot(0,0,4,accent);
}
const screenFlare = path("M-62 -63Q-62 -82 -43 -82L53 -82L-62 40Z",white,null,1,.045);
function watch(id, strap, body, angle, woven = false, scale = 1) {
  render(id, group(`translate(266 238) rotate(${angle}) scale(${scale})`,band(strap,woven) +
    group("matrix(.96 .105 -.05 1 -11 0)",body)),[341,405,191,42,-3]);
}
watch("sqfmi-watchy","@band",
  plinth(-92,-111,184,222,12,"@ink","@rubber",13,20) +
  repeat(2,i=>rect(105,-63+i*95,12,35,3,"@graphite",black,1.2) +
    rect(-100,-73+i*103,10,26,2,"@nickel",black,1)) +
  rect(-76,-92,152,160,4,"#090d10","@graphite",2) +
  rect(-68,-82,136,140,1,"#c9cac0","#83877a") +
  move(0,-11,dial(58,"#c9cac0","#212526","#3d4541")) +
  repeat(4,i=>rect(-89,78+i*7,177,3,1,"#12151a","#5d636f",.45)) +
  repeat(4,i=>screw(i%2 ? 82 : -82,i<2 ? -99 : 67,3)), -16);
watch("lilygo-t-watch-s3","@band",
  plinth(-90,-114,180,228,29,"@nickel","@steel",9,17) +
  rect(-85,-109,170,218,24,"@glass","#0a0f10",2) +
  rect(-76,-94,152,171,13,"#10171d") +
  move(0,-7,repeat(3,i=>turn(i*32,
    dot(0,0,57-i*14,"none","#283137",8) +
    line(`M0 ${-57+i*14}A${57-i*14} ${57-i*14} 0 1 1 -${47-i*11} -${32-i*9}`,["#ec8252","#cee575","#60d5cd"][i],8)))) +
  dot(0,92,5,"#29313a","#464b52",1.2) + screenFlare +
  rect(98,-60,16,24,7,"@steel",black,1.3) + rect(102,-7,10,42,4,"@nickel",black,1.7), -12);
watch("lilygo-t-watch-ultra","@nylon",
  plinth(-104,-113,211,223,34,"@ink","@nickel",16,25) +
  rect(-95,-107,194,211,27,"#23282d","#777974",1.6) +
  rect(-80,-99,167,194,25,"@glass","#0b1118",2) +
  rect(-69,-87,145,168,20,"@dawn") +
  dot(33,-50,13,"#ebd9a6") +
  path("M-69 3L-14 -31L7 -18L30 -25L76 15V52H-69Z","#475955") +
  path("M-69 27L-50 6L-33 13L15 -10L50 21L76 7V47Q76 81 59 81H-50Q-69 81 -69 60Z","#253b33") +
  line("M-22 57L-4 26L-28 19L13 7L9 -19L26 -32","#eea965",3) + dot(-22,57,4,"#d1f2e7") +
  repeat(2,i=>rect(117,-69+i*74,19,43,6,"@graphite",black,1.4)) +
  rect(-108,-31,10,54,4,"#bd633c",black) + screenFlare +
  repeat(4,i=>screw(i%2 ? -85 : 90,i<2 ? -82 : 82,3.5)), -13,true);
watch("pebble-time-2","@coral",
  plinth(-88,-104,177,211,22,"@ink","@rim",9,17) +
  rect(-82,-98,165,199,17,"#121a1e","#474b4f",1) +
  rect(-69,-83,138,168,11,"#ededde") +
  path("M-69 -73Q-69 -83 -59 -83H57Q69 -83 69 -73V-42H-69Z","#d65443") +
  move(0,21,dial(54,"#ededde","#21262a","#c24336")) +
  repeat(3,i=>rect(98,-64+i*50,13,29,4,"#292b30","#101213",1.3)) +
  rect(-96,-55,10,40,3,"#e0664f","#391b19"), -22);
watch("bee-frontier","@lilac",
  plinth(-72,-132,124,263,60,"@lilac","@titanium",5,11) +
  oval(-10,3,27,30,"@lilac","#7e799c",1.7) +
  oval(-11,1,23,28,"none",white,1,.63) +
  dot(-11,83,3,"@nickel") + dot(-11,-84,3.8,"@nickel") +
  status(-11,-50,"#80daaa",2.6),-12);
watch("memoket-gem","@band",
  plinth(-77,-124,131,247,32,"@nickel","@steel",4,12) +
  rect(-74,-123,126,244,29,"@ink") +
  path("M-65 -106Q-58 -122 -48 -122H29Q44 -119 46 -105L-10 -66Z","@graphite") +
  path("M-65 -105L-10 -66V60L-63 104Q-72 98 -72 76V-80Z","#393c42") +
  path("M-10 -66L46 -105Q51 -96 51 -81V84L46 104L-10 60Z","#1f2126") +
  path("M-64 104L-10 60L46 104Q42 121 20 121H-45Q-57 119 -64 104Z","#17191e") +
  rect(59,-43,9,45,4,"@steel") + line("M-10 -66V55",white,1,.14), -21,true);
render("voicetack-1",group("translate(307 222) rotate(-21) skewY(10) scale(1.17 1.08)",
  rect(-109,-42,248,191,68,"@rubber",black,3) +
  plinth(-123,-122,249,248,53,"@nickel","@steel",24,18) +
  rect(-114,-113,232,230,46,"@glass",black,2) +
  rect(-92,-94,190,183,33,"@paper","#7c8889",1.2) +
  dot(0,-19,39,"@orb") +
  path("M-36 -2Q-13 -14 5 -8Q26 -4 36 -15Q28 16 0 20Q-23 20 -36 -2Z","#c0d0ef") +
  rect(-58,42,118,19,9,"#dde1e5") + dot(48,52,7,"#5e7ce5") +
  repeat(3,i=>dot(-51+i*53,103,2.7,"#a3abad")) + camera(-89,-91,7.4) +
  rect(132,-56,18,54,6,"#d87338","#71391b",1.2) +
  rect(135,18,12,52,5,"@steel",black,1.1) +
  rect(-65,130,124,31,8,"@nickel",black,2) + rect(-58,139,109,14,4,black) +
  repeat(6,i=>dot(68+i*7,133,2.5,black))), [321,388,179,39,-3]);

// Sewable boards. Rings mark the large stitch pads and the central package is drawn lead by lead.
material("solder", "6f7976 e4e2d1 fffef5 aca993 6a706f", 12);
material("mask","32353d 171a20 21252b 0e1118 323540", 31);
function sewBoard(id, gemma) {
  const n = gemma ? 3 : 7;
  const pads = repeat(2, side => turn(180*side,repeat(n, j => {
    const radius = gemma ? 25 : 17;
    return turn((j-(n-1)*.5)*(gemma ? 38 : 20),
      move(gemma ? 137:147,0,
        rect(0,-radius-3,gemma ? 26 : 18,2*radius+6,3,"@brass") +
        dot(0,0,radius+5,"@brass","#eddaad",.7) +
        dot(0,0,radius-2,"#0f1117","#937144",1.2) +
        dot(0,3,radius-5,"#67716b") + oval(0,6,radius-6,radius-9,"#9ba59e")));
  })));
  const chip = move(gemma ? -16 : 0,gemma ? -6 : -24,
    repeat(4,i=>turn(i*90,repeat(9,j=>rect(-36+j*8,-59,4.8,16,1,"@solder")))) +
    plinth(-47,-48,95,96,4,"@rubber","@rim",3,2) +
    dot(-35,-35,4.5,"#191b1d","#595d61",.8) + rect(-39,-40,80,81,2,"none",white,.7,.10));
  const tracks = repeat(17,i=>turn(i*21,
    line(`M${i%2?53:57} 0H96L113 ${i%2 ? 12:-12}H130`,"#687871",1.6,.44) +
    line("M70 7H96L116 23","#9c9188",.9,.33)));
  const passives = repeat(2,i=>turn(i*180, repeat(7,j=> move(-95+j*1.8,-63+j*18,
    rect(-13,-5,27,10,2,"@solder","#151c22",.9) +
    rect(-7,-5,14,10,1,j%3 ? "#927357" : "#343a40"),j%3 ? 0:90)))) +
    repeat(2,i=>turn(i*180,repeat(4,j=>move(-27+j*18,-111,
      rect(-4,-10,9,20,1,"@steel") + rect(-4,-5,9,10,1,"#888471")))));
  const usb = move(0,-151,
    plinth(-34,-23,68,47,5,"@steel","@graphite",5,2) +
    rect(-36,-26,72,12,5,"@silverCase",black,.6) + rect(-27,-23,54,6,2,black) +
    repeat(2,i=>rect(-22+i*31,-8,10,13,1,"#272d33")));
  const battery = move(0,150,
    plinth(-32,-27,64,50,3,gemma?"#dec89f":"@ink","@rubber",6,4) +
    rect(-25,4,50,22,2,black) + rect(-3,4,6,22,1,"#646568") +
    repeat(2,i=>rect(-19+i*30,10,8,11,1,"@brass")));
  const led = move(5,63,rect(-19,-18,38,36,3,"@pearl","@steel",2) + dot(0,0,14,"#adaca4") +
    status(0,0,gemma?"#75e6fd":"#ffc6ef",10));
  const assembly = group(`translate(318 230) rotate(${gemma?24:-22}) scale(1.18 .94)`,
    oval(1,10,169,168,"@rim",black,1.5) + dot(0,0,167,"@mask","#857865",1.7) +
    dot(0,0,118,"none","#636860",.9,.6) + tracks + pads + passives + chip + usb + battery + led +
    move(gemma ? 58:-68,gemma ? 57 :55,
      rect(-16,-16,32,32,4,"@steel",black) + dot(0,0,11,"@ink","#b8b5a8",1.2)) +
    (gemma ? move(57,-75,rect(-11,-38,22,76,8,"@brass","#262827",1.2) +
      repeat(6,i=>dot(0,-30+i*12,4,"#b58b4c","#feefae",.8)), -16) : status(-69,-85,"#f64739",5)));
  render(id,assembly,[322,374,222,48,0]);
}
material("silverCase","515963 c3cccb 767e83",90);
sewBoard("adafruit-flora-v3",false);
sewBoard("adafruit-gemma-m0",true);

// The overlapping bores create an open ring. Front chamfer and interior wall have separate finishes.
material("ringSS","262b2f 91989d ffffff 9ea2a8 e1e4e1 898e94 434851 878b8b f4f3ee 7e8587 1e282b", 89);
material("ringAu","5e3717 ce9747 fff0b0 ab7132 d69f4f f4ca78 bf8939 72451d d69b55 f2db98 583816", 90);
material("ringBK","111316 323740 737679 202127 0b0d0e 494b4e 2e3137 13151a 53555a 0b0e10", 85);
material("ringW","989ea4 f5f8fa fefeff bec5c9 fbfdfd dbe2e5 a3acb4 ccd5df e2e6ec b6babf", 95);
material("cobalt","273646 4567bb 29478d 18234a",22);
function ring(id, side, inner, face, width, angle, addition, offset = 0, scale = 1) {
  const x = q(width/2);
  const edge = q(128*Math.sqrt(1-(x/94)**2));
  const body = `M0 -151H${width}A114 151 0 1 1 ${width} 151H0A114 151 0 1 1 0 -151Z`;
  const opening = `M${x} -${edge}A94 128 0 0 0 ${x} ${edge}A94 128 0 0 0 ${x} -${edge}Z`;
  const outer = `M0 -151H${width}A114 151 0 0 1 ${width} 151H0A114 151 0 0 0 0 -151Z`;
  const lip = "M0 -151A114 151 0 1 1 0 151A114 151 0 1 1 0 -151ZM0 -128A94 128 0 1 0 0 128A94 128 0 1 0 0 -128Z";
  const content = path(body+opening,inner,"#25282b",1.1) +
    line(`M${x} ${edge}A94 128 0 0 1 ${x} -${edge}`,white,1.4,.48) +
    path(outer,side,"#303336",.8) +
    path(lip,face,"#454b51",1.2) +
    oval(0,0,110,147,"none",white,1.1,.72) +
    oval(0,0,95,129,"none","#171b20",1.4,.46) +
    line("M-37 -139Q-114 -99 -109 13",white,2,.66) +
    line(`M0 -148H${width}M2 146H${width}`,white,1.1,.76) +
    move(109+x,0,addition);
  render(id, group(`translate(${320-x+offset} 230) rotate(${angle}) scale(${scale})`,content), [339,389,180,35,0]);
}
ring("pebble-index-01","@ringAu","@brass","@brass",81,-37,
  plinth(-41,-69,88,135,20,"@cobalt","@ringBK",7,9) +
  rect(-29,-50,61,86,13,"@cobalt","#0c1c3d",1.6) +
  line("M-16 -46H20","#a8bffc",1.5,.67) + rect(-10,46,23,5,2,black) +
  dot(4,-60,2,"#182335"),-15,1.05);
ring("aina-ring","@ringBK","@ringBK","@nickel",78,-28,
  group("skewY(-6)",plinth(-51,-105,112,214,23,"@nickel","@ringBK",11,24) +
    rect(-49,-102,106,205,20,"@glass","#656a75",1.1) + rect(-44,-96,95,191,18,"@shine") +
    path("M-44 -79Q-44 -101 -25 -101H36L-44 44Z",white,null,1,.1) +
    rect(72,-42,17,79,6,"@ringBK",black,2) + repeat(3,i=>dot(80,45+i*6,1.4,black)) +
    move(2,1,repeat(9,i=>rect(i*7-29,-[7,14,22,12,32,19,26,12,7][i],3.7,2*[7,14,22,12,32,19,26,12,7][i],2,"#d7dfda")))), -39);
ring("sotto-ring","@ringW","@ringW","@pearl",98,-14,
  dot(-17,-86,3.6,black) + oval(-3,-40,6,13,"#373e41","@titanium",2) +
  repeat(5,i=>line(`M-7 ${-47+i*3.6}h8`,"#b7bfc1",.7,.5)) +
  oval(3,39,17,21,"@ringW","@steel",2.2) + oval(2,38,15,19,"@pearl",white,.85,.76),-4,1.09);
ring("bkwat-bk-r02a","@ringSS","@ringBK","@steel",84,-42,
  oval(3,16,24,23,"@nickel","#1e1f20") + oval(1,14,20,21,"@titanium","@pearl",1.6) +
  rect(-37,-50,73,19,5,"@ringBK","#666",.8) + rect(-15,-45,36,8,4,"#6bed92") + dot(-19,63,3,black),-7,1.02);
ring("sandbar-stream-ring","@ringSS","@ringBK","@titanium",94,18,
  path("M-35 -104Q1 -108 41 -90Q64 -75 69 -51V54Q57 91 18 99L-37 99Q-4 9 -35 -104Z","@ringSS","#393a3b",1) +
  plinth(-14,-65,82,130,28,"@titanium","@nickel",6,4) +
  rect(-9,-60,72,120,25,"@titanium",white,1,.42) + dot(-16,-81,3,black),-23);

// Voice hardware. Each housing follows its own controls and mounting arrangement.
material("ceramic", "ecece7 e4e1d7 c4bfb2 f8f7ef e3e1d9", 45);
material("frost", "fcffff f6f9fe e6e9ee c2c8d2 8e959f", 52);
material("clay", "303136 3e4148 21242c 191b1f 363842", 26);
material("pewter", "4b4d51 b7b4b1 888884 656467 37383e", 8);
material("capsule", "181a20 4d4c50 34353c 18191f 111216", 16);
function wave(n, gap, color) {
  return repeat(n, i => {
    const h = 2 + (i*29 + i*i*8) % 16;
    return rect((i-(n-1)/2)*gap - 1.6,-h/2,3.2,h,1.6,color);
  });
}
render("seeed-respeaker-clip",group("translate(307 258) rotate(-18) skewY(7) scale(.95)",
  line("M-4 -139L-68 -201Q-90 -251 -29 -230Q24 -206 17 -140","@rubber",11) +
  line("M-5 -144L-64 -203Q-79 -244 -34 -228Q19 -205 14 -140","#676873",1.7) +
  rect(-18,-173,48,37,13,"@ink",black,2) +
  plinth(-140,-143,280,286,108,"@clay","@nickel",17,28) +
  rect(-129,-133,258,267,102,"@ink","#6c7176",1) +
  repeat(4,i=>rect(-116+i*2,-107+i*15,226-i*15,214-i*30,91-i*15,"none","#10151b",5,.5) +
    rect(-116+i*2,-104+i*15,226-i*15,214-i*30,91-i*15,"none","#afb1bb",1.2,.37)) +
  rect(-122,-63,177,126,49,"@rim","#080c10",2) +
  rect(-115,-55,161,110,41,"#181c22","#717780",1.6) +
  rect(-97,-33,126,66,13,"@glass","#050608",4) +
  move(-35,-2,wave(17,6,"#97cee8")) +
  rect(-82,18,73,2,1,"#638296") + dot(15,18,3,"#dd967e") +
  repeat(2,i=>dot(5,-120+i*240,5,"#05080e","#777f81",1)) +
  rect(149,-40,19,67,8,"@graphite","#16191b",1.4)),[323,411,193,40,-5]);
function chain(sign) {
  const points = Array.from({length: 21}, (_, i) => [q(sign*(i*4 + i*i*.16)),q(174-6.05*i)]);
  const d = "M"+points.map(([x,y])=>`${x} ${y}`).join("L");
  return line(d,"@steel",6.8) + points.map(([x,y],i) =>
    move(x,y,oval(0,0,i%2?3:4,6.4,"none","@steel",2.2),sign*(29+i*.86))).join("");
}
render("omi-pendant",move(309,8,
  chain(1)+chain(-1) +
  oval(4,172,15,23,"none","@steel",10) +
  rect(-10,169,21,33,9,"@frost","#948f8c",1.6) +
  move(0,290,group("scale(.94 1)",
    oval(18,8,126,128,"@silverCase","#777e83",1) +
    dot(8,3,128,"@pearl","#cfd5db",3) +
    dot(0,0,126,"@frost",white,2.6) + dot(0,0,106,"@pearl",white,1.8) +
    dot(0,0,97,"@titanium","#afb2bb",1.3) +
    repeat(14,i=>dot(0,0,19+i*5.5,"none",white,.8,.085)) +
    dot(0,0,94,"@shine") + status(0,0,"#348bf9",5.5)))),
  [328,411,150,36,0]);
render("flic-cue",group("translate(303 230) rotate(22) skewY(-10)",
  rect(-62,-121,172,272,71,"@titanium","#666b67",1.1) +
  plinth(-92,-165,184,330,90,"@paper","@ceramic",12,20) +
  oval(0,-55,77,81,"#b8b3a9","#a9a397",1.3) +
  oval(-1,-58,72,77,"@ceramic",white,2) +
  oval(-4,-61,69,73,"@paper","#efece8",1) +
  oval(0,84,45,47,"#a39e95","#a09b93",1.2) +
  oval(-1,81,42,45,"@paper",white,1.4) + status(0,-145,"#edb78c",3.1) +
  dot(0,146,2.1,"#898478") + rect(103,-5,8,42,4,"@titanium")),
  [303,408,156,31,1]);
render("switchbot-ai-mindclip",group("translate(313 244) rotate(-16) skewY(6) scale(.92)",
  plinth(-94,-127,184,292,55,"@capsule","@ink",13,23) +
  line("M-40 55C-88 10 -62 -153 -42 -176C-25 -196 15 -203 33 -168Q48 -141 47 -117","@nickel",51) +
  line("M-42 48C-88 10 -64 -149 -44 -174C-27 -194 14 -198 31 -167Q44 -145 46 -123","@resin",44) +
  line("M-57 -68Q-32 -83 -14 -78",black,2) +
  oval(-13,40,86,79,"#08090c",null,1,.62) + oval(-28,26,80,84,"@graphite",black,2.4) +
  oval(-36,20,73,79,"@nickel","#17191e",1.6) + oval(-42,17,69,74,"@ink","#707781",1) +
  oval(-46,11,62,68,"@shine") + repeat(3,i=>dot(-45+6*Math.sin(i*2.094),45+6*Math.cos(i*2.094),2.8,black,"#555961",.7)) +
  oval(55,28,8,16,"@ringSS","#0d0f12",1.3) + rect(105,53,9,37,4,"@graphite","#15191d")),
  [341,415,165,36,-3]);
render("plaud-notepin-s",group("translate(304 232) rotate(26) skewY(-6)",
  rect(-45,-159,135,335,66,"@rim","#1b1f22",1) +
  plinth(-71,-178,141,356,70,"@pewter","@nickel",11,13) +
  rect(-65,-172,130,342,64,"@shine") +
  oval(-1,0,32,34,"@pewter","#5f5e5e",1.2) + oval(-2,-2,30,32,"#8c8c8b",white,.6,.58) +
  dot(0,91,2.7,black) + rect(-5,-99,10,3,1.5,"#403633") +
  rect(76,29,6,43,3,"@graphite")), [327,402,158,33,1]);

// Over-ear systems show the inside of one cushion and the controls on the opposite earcup.
material("leather","101114 28292d 3a3b40 1b1c20 0a0c0f",48);
material("pads","080a0b 313439 131416 06070a 171819",72);
material("padCore","070809 13151a 202328 08090a 2a2d32",0,true);
function headset(id, gold) {
  const hoop = gold ? "M-135 44Q-156 -172 -5 -176Q147 -178 134 41" :
    "M-157 51C-170 -87 -78 -192 21 -188Q173 -179 144 31";
  const cap = gold ? "@brass" : "@nickel";
  const yoke = line(hoop,"#101115",44) + line(hoop,"@leather",40) +
    move(0,-9,line(hoop,"#717579",1.4,.42)) +
    move(0,12,line(hoop,"#0c0c10",1.8,.78)) +
    repeat(2,i=>move(i ? 132 : -135,4,
      rect(-16,-19,32,62,8,"@nickel","#101216",1.5) +
      rect(-18,-24,36,28,6,cap,"#2b2724",1.1) + rect(-11,8,22,43,5,cap), i ? 9 : -9));
  const cushion = group("translate(-103 106) rotate(-23)",
    oval(-21,-4,68,91,"@nickel",black,2) +
    oval(-9,0,68,93,"@leather","#08090c",1.7) +
    oval(4,0,65,92,"@pads",black,2) +
    oval(18,0,65,88,"@leather","#0e1015",1.5) +
    oval(18,0,59,82,"none",white,.8,.15) +
    oval(24,0,42,64,"@padCore",black,1.7) +
    oval(24,0,37,54,"none",white,.9,.10) +
    repeat(8,j=>line(`M8 ${j*6-25}h29`,"#202329",1.2,.67)));
  const cup = group(`translate(${gold ? 113:123} 100) rotate(${gold ? 19:29})`,
    oval(-40,5,79,96,"@pads",black,2) +
    oval(-28,4,75,96,"@rubber",black,1.5) +
    oval(-22,5,70,92,"@leather","#777981",.8) +
    oval(-11,6,71,98,"@ink",black,2) +
    oval(10,5,69,96,"@resin",black,2) +
    oval(19,5,69,94,"@leather","#090b0f",1.7) +
    oval(21,6,65,90,"none","#75777c",1,.4) +
    (gold ?
      path("M-14 -103Q1 -78 46 -74L60 -57Q24 -66 -4 -70L-40 -92Z","@brass","#6b5529",1) +
      repeat(5,i=>dot(-8+i*5,73,1.3,"#aa916a")) :
      rect(-37,-85,29,69,10,"@steel",black,1) +
      camera(37,-37,9.1) + rect(-19,78,37,7,3,black)) +
    line("M-37 -50Q-65 5 -30 61",white,1.4,.17));
  render(id, group(`translate(320 234) rotate(${gold ? -7:6}) scale(1.02 ${gold ? .92:.89})`,yoke+cushion+cup),
    [324,404,235,40,0]);
}
headset("tacit-founder-edition",true);
headset("rollme-auracam",false);

// In-ear kits. The case paths are independent of stems so the pairs can sit on their actual hinge axes.
material("slate","162433 394e63 263547 101c2c 202d38",52);
material("deep","07101b 192535 182637 33415a",65);
material("mint","397d76 4c8b7e 26615d 1d333e",90);
function bud({clear = false, navy = false, blackShell = false, tip = true, short = false, wide = false} = {}) {
  const body = blackShell ? "@ink" : navy ? "@slate" : "@pearl";
  const gloss = blackShell ? "@nickel" : navy ? "@deep" : "@titanium";
  const len = short ? 89:112;
  return oval(-9,-26,42,48,body,gloss,1.4) +
    (tip ? move(-46,-20,
      rect(-19,-17,44,35,14,gloss) +
      oval(-13,0,22,27,body,gloss,1.2) +
      oval(-20,0,11,14,gloss) + oval(-21,0,7,9,"#161719"),-10) :
      oval(-33,-33,14,24,"@rubber",gloss,1.8)) +
    (clear ? move(23,13,rect(-11,-9,23,len,8,"@mint") +
      repeat(5,i=>rect(-8,-3+i*14,16,9,1,"@graphite","@steel",1.1))) : "") +
    group(`translate(15 -9) scale(${wide ? 1.17:1} 1)`,
      rect(-14,-41,43,len+44,20,clear?"@shine":body,gloss,2) +
      rect(-7,-32,26,len+25,13,"@shine") +
      rect(-6,-27,6,14,3,"#21272b") +
      rect(-5,len-12,23,5,2.2,gloss) +
      line(`M-8 -14V${len-26}`,"#e3eeec",1.7,.49) +
      dot(8,len-23,1.7,"#272c2e") +
      (wide ? repeat(3,i=>rect(-2+i*5,11,3,9,.9,black)):""));
}
function duo(config, width, y, angle, scale = 1, stagger = 0) {
  return repeat(2,i=>group(`translate(${i?width:-width} ${y+stagger*i}) rotate(${i?angle:-angle}) scale(${i?-scale:scale} ${scale})`,bud(config)));
}
render("openearable-2",group("translate(316 218) rotate(-11) scale(.96)",
  repeat(2,i=>group(`translate(${i?101:-102} ${i?-24:41}) rotate(${i?22:14}) scale(${i?-1.15:1.15} 1.15)`,
    rect(-14,-47,91,185,33,"@mint","@silverCase",2) +
    repeat(5,j=>rect(52,-3+23*j,19,15,2,"@steel",black,.4)) +
    plinth(-45,-64,98,194,24,"@frost","@titanium",8,5) +
    rect(-34,101,66,13,5,"@pearl","@graphite",.9) +
    roundGrille(-28,37) +
    rect(5,8,32,3,1,"#748a83") +
    oval(-22,-52,62,59,"@pearl","@frost",1.7) +
    oval(-46,-43,41,47,"@frost","@titanium",1.5) +
    oval(-71,-38,33,36,"@pearl","@frost",1.8) +
    oval(-85,-36,15,19,"@rim","@pearl",1.4) +
    rect(-51,-89,20,14,4,"@rim")))),
  [330,399,222,44,-14]);
function roundGrille(x, y) {
  return move(x,y,rect(-8,-5,29,22,3,"#40434a") +
    repeat(3,j=>repeat(5,i=>dot(-3+i*5,1+j*5,1.8,"#151519"))));
}
render("nothing-ear-note",group("translate(315 237) rotate(-10) skewX(2)",
  plinth(-156,-145,311,196,16,"@titanium","@silverCase",7,13) +
  rect(-144,-119,286,153,22,"@graphite","#20232a",1.1) +
  repeat(2,i=>move(i?75:-75,-50,rect(-37,-54,78,110,31,"@graphite","#13171a",2) +
    rect(-32,-48,68,98,28,"none","#969ba1",1.2),i?37:-37)) +
  rect(-156,106,312,53,7,"@titanium","@silverCase",1) +
  rect(-156,2,313,109,14,"@frost","@silverCase",1.2) +
  repeat(2,i=>oval(i?75:-75,44,66,39,"@nickel","@silverCase",2)) +
  duo({clear:true,short:true},74,39,66,.76) +
  rect(57,118,85,31,5,"@pearl","@nickel",.8) + dot(122,134,6,"#cf4b45") +
  rect(-132,124,5,15,2,"#646b71")), [328,409,216,39,0]);
render("plaud-one",group("translate(302 220) rotate(-9)",
  plinth(-136,54,283,124,23,"@titanium","@nickel",10,7) +
  rect(-133,115,277,58,13,"@paper") +
  rect(-137,25,285,101,24,"@pearl","@silverCase",1.7) +
  repeat(9,i=>rect(-122+i*28,30,27,90,8,"@titanium",white,.48,.75)) +
  rect(-87,129,201,6,3,"#34393b") + status(107,154,"#6fc5ba",2.4) +
  duo({short:true},68,-81,11,.89,5)),[326,400,191,42,-4]);
render("timekettle-livetalk",group("translate(312 226) rotate(17) skewY(-7)",
  plinth(-142,-157,289,177,49,"@slate","@deep",9,12) +
  rect(-126,-141,256,145,45,"@deep","#4a637a",2.2) +
  rect(-116,-135,237,129,39,"none","#82909f",1,.32) +
  rect(-146,1,303,163,42,"@deep","#18202e",2) +
  plinth(-148,-8,302,148,42,"@slate","@deep",14,2) +
  rect(-131,0,266,128,37,"@deep","#567083",1.7) +
  repeat(2,i=>rect(i?20:-102,6,82,109,28,"#111d26","#344659",2)) +
  duo({navy:true,short:true,tip:false,wide:true},63,47,15,.7) + status(1,150,"#6da5ae",2.2)),
  [318,405,190,40,5]);
render("timekettle-w4-plus",group("translate(313 229) rotate(-13)",
  plinth(-170,-111,102,230,13,"@nickel","@rim",17,14) +
  rect(-140,-103,71,219,9,"@rim") +
  rect(-129,-54,50,151,7,"@rubber",black,1) +
  plinth(-79,53,235,95,13,"@graphite","@rim",18,18) +
  rect(-70,65,220,75,9,"@ink") +
  rect(151,67,19,85,6,"@rim") + rect(155,90,11,34,4,black) +
  move(4,-52,group("scale(.77)",bud({blackShell:true,tip:false})), -19) +
  move(126,-91,group("scale(-.79 .79)",bud({blackShell:true,tip:false})),31)), [310,390,202,44,-3]);

// Camera glasses and open-ear devices. The shell follows the primary product's frame or hook.
material("umber","33251f 77594c b99b7f 674d3a 2c221c",38);
material("jade","114447 359992 2f7474 063440",48);
material("lavender","f1e2ff c5bed9 aa9fbc 7a7188 635966",37);
rims.mi = "M3 11Q91 -3 155 14Q188 23 175 71Q158 141 90 139Q22 143 11 93Q0 49 3 11Z";
rims.sutyo = "M1 34Q11 13 88 10Q159 6 175 31Q185 69 166 102Q146 126 64 123Q10 121 4 84Z";
rims.qwen = "M2 24Q65 -11 141 11Q182 23 177 56Q161 146 78 137Q11 136 2 24Z";
rims.qpro = "M3 18Q100 -10 160 18Q185 29 176 81Q170 139 89 140Q16 140 7 77Z";
rims.tozoAR = "M2 25Q20 6 95 7L149 11Q183 12 178 42Q169 127 91 135Q13 135 2 25Z";
eyewear("xiaomi-ai-glasses-pro","mi",{
  frame:"@rim",width:14,arm:27,angle:-12,
  outer:camera(1,1,8.4) + dot(14,0,2,"#474f5b"),bridge:camera(197,20,6),
  hinge:rect(-24,-6,54,12,5,"@nickel") + rect(26,-7,11,14,3,"#15181d")
});
eyewear("sutyo-cue","sutyo",{
  frame:"@graphite",width:3.5,arm:11,angle:4,mirrored:true,
  bridge:line("M164 33Q193 19 228 32","@brass",2.1),outer:rect(-4,-2,12,7,2,"@nickel"),
  hinge:rect(3,-6,59,13,4,"@rubber") + dot(12,0,1.5,"#bdb4a4")
});
eyewear("qwen-glasses-n1","qwen",{
  frame:"@ink",width:10,arm:20,angle:4,
  outer:camera(0,1,8.6),hinge:rect(-16,-6,61,12,5,"@rim") + dot(32,0,2,"#81878e")
});
eyewear("qwen-glasses-n1-pro","qpro",{
  frame:"@umber",width:9,arm:19,angle:-3,mirrored:true,
  bridge:camera(198,20,5.3),outer:camera(0,0,7.4),hinge:rect(-27,-3,18,7,2,"@brass")+
    repeat(4,j=>dot(j*5+26,0,1.4,"#201813"))
});
eyewear("tozo-aivu","tozoAR",{
  frame:"@graphite",width:13,arm:29,angle:1,mirrored:true,
  outer:camera(0,1,7),hinge:rect(-29,-10,51,19,5,"@titanium")+rect(-9,-7,6,14,2,"@graphite"),
  eye:repeat(4,i=>rect(38,42+i*9,76+i*6,3,1.5,"#5fcc92",null,1,.61))
});
function hook(whiteBody) {
  const rim = whiteBody ? "@pearl" : "@ink";
  const arc = whiteBody ? "M25 86C114 54 101 -130 7 -125Q-76 -117 -53 5" :
    "M39 65C118 22 77 -115 -8 -112Q-78 -106 -60 -7";
  return line(arc,whiteBody?"#868886":"#090b0d",39) + line(arc,rim,36) +
    move(-5,-1,line(arc,white,.9,.63)) +
    (whiteBody ?
      path("M5 73Q83 7 86 -46Q120 42 40 115Q14 104 5 73Z","@paper","@titanium",1.3) +
      path("M-60 -44Q-32 -40 -26 -8L9 17Q13 40 -10 42L-68 27Q-89 14 -77 -13Z","@graphite","@steel",4) +
      rect(-67,-31,9,50,4,"@titanium") + status(-49,-26,"#d98a6f",3) :
      move(41,66,plinth(-25,-46,51,96,24,"@resin","@rim",5,4) + line("M-16 -9V23",white,1,.3),26) +
      move(-59,5,plinth(-31,-54,64,112,28,"@pearl","@nickel",5,5) +
        camera(1,28,18) + repeat(4,i=>rect(-14+i*8,-35,3,15,1.5,"#5c5e64")),-6));
}
render("glidic-ai-plus-u-buds",move(323,227,
  move(-115,15,hook(true),-18) + group("translate(115 -14) rotate(12) scale(-1 1)",hook(true)) +
  move(25,119,plinth(-110,-34,220,66,20,"@pearl","@titanium",8,4)+
    rect(-84,-14,35,25,10,"@graphite") + dot(-66,-2,5,"#bb5640") + status(74,-3,"#7cceaf",2.4), -8)),
  [319,397,218,35,-5]);
render("guangfan-ai-earphones",group("translate(316 220) rotate(-6) scale(1.06)",
  move(-118,-4,hook(false),-10) + group("translate(115 4) rotate(3) scale(-1 1)",hook(false)) +
  move(0,107,plinth(-119,-33,244,71,30,"@pearl","@titanium",13,5) +
    rect(-97,-21,204,42,19,"@frost","#b6c0c1",1.1) + status(0,4,"#69ce91",3.3))),
  [331,381,226,41,-3]);
function clipEar() {
  const d = "M26 -50Q-3 -142 -60 -84Q-111 -17 -51 45";
  return line(d,"#565566",35) + line(d,"@lavender",31) + move(-3,-6,line(d,white,1.4,.58)) +
    move(38,-15,oval(0,0,49,77,"@lavender","@titanium",2.2) +
      oval(-7,-6,43,69,"@shine") + dot(1,-56,2.5,"#504951"),-18) +
    move(-33,55,oval(0,0,43,48,"@lavender","@nickel",1.2)+
      oval(6,-7,34,37,"@lavender",white,1,.76) + oval(19,4,9,16,"@rubber","@silverCase",1.6), -31);
}
render("qwen-clip",group("translate(320 214) rotate(-6) scale(1.08)",
  move(-114,34,clipEar(),-18) + group("translate(100 -4) rotate(17) scale(-1 1)",clipEar())),
  [318,379,231,33,-2]);

// Desktop devices and translators.
material("pumpkin","ffab67 ed8735 ba5522 7c3919",72);
material("screenSmoke","788b8d 44505b 213040 11191f",38);
material("charcoal","474951 26292f 10171c 1d2429",48);
function keypad(x,y,w,h) {
  return move(x,y,plinth(0,0,w,h,11,"@resin","@rubber",5,3) +
    rect(3,2,w-6,h-6,9,"#2f3034","#666870",.9) + rect(5,5,w-11,h-10,7,"@shine"));
}
render("genspark-secondbrain-voicepad",group("translate(317 227) rotate(-24) skewY(10)",
  plinth(-106,-178,212,353,18,"@titanium","@silverCase",11,21) +
  rect(-101,-174,202,344,16,"@paper","#e5e2d5",1.8) +
  repeat(7,j=>repeat(26,i=>dot(-87+i*6.9,-159+j*7.6,2.2,"#23272b"))) +
  repeat(2,j=>repeat(2,i=>keypad(-90+i*93,-97+90*j,83,79))) +
  keypad(-90,84,176,76) + rect(115,-26,9,52,4,"@graphite")),
  [334,401,201,38,-4]);
render("meta-muse-charm",group("translate(313 225) rotate(-17) skewY(5) scale(1.46 1.2)",
  rect(-129,-76,263,198,87,"@rubber",black,2) +
  plinth(-133,-114,265,216,70,"@nickel","@rim",20,8) +
  rect(-126,-111,251,207,66,"@glass","#888e92",1.7) +
  rect(-112,-103,221,191,57,"@shine") +
  rect(-96,-88,191,161,47,"#121b23","#414950",1.2) +
  dot(0,-5,62,"@bloom",null,1,.21) + move(0,-6,group("scale(1.15 2.4)",wave(17,5,"#a2bde8"))) +
  camera(0,-82,6.5) +
  rect(131,-56,10,44,5,"@steel",black,1.3) + rect(131,3,11,52,5,"@graphite",black) +
  rect(-28,107,55,17,8,"@silverCase",black) + rect(-22,111,43,9,4,"#14191d") +
  repeat(7,i=>dot(-85+i*7,104,1.9,"#121417")) +
  path("M-123 -36Q-119 -106 -60 -109H61L-78 83Q-124 71 -123 11Z",white,null,1,.049)),
  [321,380,209,50,0]);
function conversation(start, accent, panel) {
  return rect(0,0,163,180,12,panel) +
    dot(20,19,7,accent) + rect(35,16,61,6,3,"#d5dedc",null,1,.74) +
    repeat(4,i=>rect(15,46+i*17,[127,92,118,61][i],7,3,i===start?accent:"#dce1df",null,1,.8)) +
    rect(12,132,139,33,11,accent,null,1,.18) + move(82,149,wave(17,6,accent));
}
render("pocketalk-z",group("translate(306 243) rotate(-12) skewY(6)",
  path("M-139 99H90L164 146H-73Z","@graphite",black,1.2) +
  plinth(-209,-121,419,245,22,"@ink","@graphite",12,19) +
  rect(-196,-111,394,224,13,"@glass","#1f2429") +
  move(-172,-89,conversation(2,"#a0cfeb","#202933")) +
  move(8,-89,conversation(0,"#deb371","#222831")) +
  rect(-2,-75,2,154,1,"#596068") +
  repeat(7,i=>dot(218,-48+i*12,2.5,black)) +
  rect(214,50,10,31,4,"#0a0b0d","#757a7b",1)),
  [324,389,218,41,-1]);
function counterMic(x,y) {
  return move(x,y,oval(0,0,43,13,"@nickel",black,1.6) + oval(-1,-5,42,12,"@resin","#5e686d",1.2) +
    line("M0 -5 Q0 -92 22 -131","#161c21",11) +
    line("M-3 -6 Q-3 -92 19 -131","#6e747b",1.8) +
    move(20,-138,rect(-15,-37,30,61,14,"@resin",black,1.5)+
      repeat(5,i=>rect(-10,-27+i*6,20,3,1,black)) + rect(-14,7,28,4,1,"#83cfc6"),19));
}
render("pocketalk-x",group("translate(313 246) rotate(-4)",
  plinth(-138,66,308,63,27,"@rim","@ink",9,7) +
  path("M-78 -116L-25 -140L179 -107L181 85L113 101Z","@rubber","#32373a",2) +
  group("translate(-23 -154) skewY(9) scale(.96 .79)",
    plinth(0,0,218,224,22,"@ink","@nickel",7,13) +
    rect(15,17,185,171,17,"@resin",black,1) + repeat(9,i=>rect(43+i*15,99,5,65,2,"#17191c"))) +
  group("translate(-139 -98) skewY(-7) scale(1.22 .95)",
    plinth(0,0,211,222,18,"@ink","@graphite",7,9) +
    move(24,21,conversation(1,"#74c6cd","@glass")) + camera(106,11,6)) +
  counterMic(-201,128) + counterMic(196,155)),
  [327,394,255,41,1]);
function wheel(x,y) {
  return move(x,y,oval(20,0,39,56,"@rubber",black,1.5) +
    rect(-4,-55,34,110,11,"@resin") +
    repeat(15,i=>line(`M-8 ${i*7-47}l29 4`,"#101115",2.6)) +
    oval(-5,0,37,55,"@leather",black,1.5) +
    oval(-5,0,29,45,"@resin","#363b42",1.1) + oval(-4,1,13,20,"@nickel",black,1.1));
}
render("wyndme-o1-pro",group("translate(306 222) rotate(-8) skewY(4)",
  wheel(-74,132) + wheel(87,128) +
  rect(-69,-10,171,150,32,"@ink",black,2) +
  rect(-30,-98,79,111,13,"@nickel",black,2) +
  plinth(-103,-48,182,137,14,"@pumpkin","@umber",14,46) +
  repeat(19,i=>line(`M${-83+i*7} -12l12 44`,"#2d2522",3.8)) +
  rect(-94,59,166,17,3,"@rubber") + oval(113,20,37,53,"@ink",black,3) +
  oval(116,18,21,35,"@pumpkin","#1b2528",2) +
  oval(118,18,13,25,"@nickel") +
  move(99,49,rect(-12,-45,29,88,11,"@graphite",black,1),-22) +
  group("translate(0 -124) rotate(4)",
    plinth(-126,-53,243,106,24,"@pumpkin","@umber",15,39) +
    rect(-112,-39,214,78,19,"@rim",black,1.7) + camera(-66,0,33) +
    camera(56,0,33) + camera(-6,-11,6) + line("M120 -37V29","#662f16",1.7) +
    repeat(3,i=>screw(133,1+i*10,2.5)))),[325,414,183,34,-2]);

// Card recorders vary in panel, microphone placement, finish, buttons, display and proportions.
material("slab","48474a 323337 27292c 101316",43);
material("citron","f7f6a5 e8ef93 d5dc6e aab347",39);
material("cream","f8f6e6 f7edca e4dab0 b7ac83",34);
material("flute","484e56 5c6268 676c72 4a4f56 393b43",0);
function voiceCard(id,w,h,r,angle,face,metal,detail,slope=6) {
  render(id,group(`translate(316 230) rotate(${angle}) skewY(${slope})`,
    plinth(-w/2,-h/2,w,h,r,face,metal,8,13) +
    line(`M${-w/2+6} ${-h/2+r}V${h/2-r}`,white,1.25,.33) +
    move(-w/2,-h/2,detail)), [329,402,188,36,-4]);
}
function monitor(width,height) {
  return rect(0,0,width,height,8,"#0b1013","#161718",1.7) +
    dot(12,height/2,3.5,"#e18168") +
    move(width/2,height/2,wave(11,6,"#d6e8e9")) +
    rect(width-16,height/2-4,9,7,1,"#a9d3bd");
}
voiceCard("notta-memo-pro",229,324,15,-17,"@slab","@graphite",
  rect(11,19,207,69,11,"@nickel","#111318",2) + move(21,30,monitor(134,46)) +
  dot(187,51,24,"@ink",black,1.7) + dot(187,51,7,"#a15144") +
  path("M28 106L200 106L216 121V287L197 309H32L12 285V124Z","@ink","#16171b",3) +
  line("M29 110H201L209 118",white,1.3,.5) +
  repeat(4,i=>screw(i%2?218:12,i<2?9:314,3.6)));
voiceCard("lynse-spark-card",218,347,13,18,"@graphite","@nickel",
  rect(5,4,208,338,10,"@slab") + rect(55,17,106,26,13,"@glass","#1a1a1d",2) +
  move(108,30,wave(12,5,"#d0dbce")) + dot(27,30,15,"@graphite",black,1.3) +
  dot(27,30,5.5,"#ca664c") + dot(188,30,14,"@ink","#19191a",1.1) +
  repeat(3,i=>dot(224,70+i*12,2,black)), -10);
voiceCard("plaud-note-pro-flow",220,355,17,-19,"@ink","@nickel",
  rect(5,6,210,60,11,"@slab") + move(15,20,monitor(126,32)) +
  dot(185,35,18,"@resin","#282a31",.95) +
  repeat(10,i=>rect(5+i*21,67,21,281,5,"@flute")) +
  line("M8 67H212","#828286",1.1,.41));
voiceCard("iflytek-air2611",224,346,14,25,"@titanium","@steel",
  rect(5,5,214,65,10,"@glass",black,2) + move(18,18,monitor(128,37)) +
  dot(182,37,24,"@nickel","#050606",1.8) + dot(182,37,18,"@rim","#9a9d9e",1.1) +
  rect(5,76,214,264,8,"@graphite","#ced5da",1,.66) +
  repeat(2,i=>dot(229,38+i*12,2,black)), -10);
voiceCard("bee-eclipse",218,351,37,-22,"@cream","@brass",
  dot(42,42,21,"#beae86","#faf2ce",1.8) + dot(42,42,18.4,"@cream") +
  status(84,41,"#f4fffb",3.4) +
  rect(223,76,7,49,3,"@brass") + rect(219,257,8,33,3,"@graphite","#a9a58d",1) +
  repeat(6,i=>dot(222,211+5*i,1.5,"#4e463b")));
voiceCard("boya-notra-neo",286,314,55,-14,"@citron","@titanium",
  rect(29,27,230,47,22,"none","#9ea447",1,.82) +
  rect(31,29,226,43,21,"none","#fbf9ca",1) +
  oval(231,48,19,20,"@citron","#8b913e",1.4) + dot(58,49,4,"#f0faf3") +
  repeat(7,i=>dot(291,112+i*7,1.9,"#44472f")) +
  rect(289,216,7,40,3,"@graphite"),1);

// Wearable pucks and their attachment hardware.
material("spun","303e53 8996b0 435671 303f51 63708a 223148",54);
material("porcelain","f4edea f0f2ec fcfcf8 c6cdcd",38);
material("curve","4d535b 2c3038 151920 2b2f36",65);
render("withecho-ai-pendant",move(309,0,
  line("M-175 43Q-79 166 -7 178Q61 164 183 46","@rubber",10) +
  line("M-175 39Q-79 162 -7 174Q61 160 183 42","#65656a",1.8) +
  rect(-29,154,42,43,12,"none","@steel",9) +
  move(-6,289,plinth(-114,-116,228,232,78,"@porcelain","@titanium",9,22) +
    rect(-96,-98,192,196,61,"@frost",white,1.4) +
    rect(-32,-101,55,8,4,"@silverCase") + status(-6,-68,"#81cbf3",3.4) +
    rect(124,-35,9,58,4,"@pearl"),-6)),
  [320,409,166,31,2]);
function roundDevice(id,top,rim,detail,depth,rot) {
  render(id,group(`translate(313 227) rotate(${rot}) scale(1.06 .92)`,
    dot(depth,depth,165,rim,"#22262c",1.2) +
    dot(depth*.55,depth*.55,165,rim) +
    dot(0,0,165,top,rim,2.4) +
    dot(0,0,160,"none",white,1.2,.48) +
    detail),[329,388,191,38,0]);
}
roundDevice("actra-mag-4g","@pearl","@steel",
  dot(0,0,146,"@porcelain","@steel",2.8) + dot(0,0,134,"@paper",white,2.8) +
  dot(0,-112,3,black) + status(0,111,"#acd8ec",3.5) +
  repeat(2,i=>dot(-12+i*24,156,3,black)) + move(119,131,
    rect(-22,-5,56,9,4,"@graphite"),-45),24,17);
roundDevice("yandex-pin","@curve","@ringSS",
  dot(0,0,145,"@nickel","#14171b",1.5) + dot(0,0,128,"@porcelain","@steel",3) +
  dot(0,-46,4,"#bd574d") +
  repeat(8,i=>turn(i*3.5-7,dot(1,180,2.7,"#24272a"))) +
  move(141,116,rect(-22,-6,50,13,6,"@steel","#17191a",1),-49),26,-21);
roundDevice("iflytek-ai-recorder-ring","@nickel","@graphite",
  dot(0,0,151,"@spun","#37445c",1.5) +
  repeat(24,i=>turn(i*15,
    path("M0 0L-13 -146L-6 -147Z",i%2?white:black,null,1,.045))) +
  repeat(12,i=>dot(0,0,27+i*10,"none",white,.55,.09)) +
  dot(0,-91,26,"@nickel","#7890a9",1.6) + dot(0,-91,22,"@spun") +
  status(0,129,"#87ccf3",3.4) + rect(-20,162,54,9,4,black),12,-15);
render("anker-soundcore-work-for-notta",group("translate(314 232) rotate(-17) skewY(6)",
  plinth(-184,-70,250,223,46,"@resin","@nickel",14,13) +
  rect(-176,-64,237,202,38,"@slab") +
  oval(-57,38,89,80,"@rim","#68717b",1.2) +
  oval(-55,35,79,69,"@rubber","#3d4147",.8) +
  repeat(3,i=>dot(-9+i*10,40,2,"@brass")) +
  group("translate(109 -68) rotate(3)",
    rect(-8,-28,108,64,19,"@nickel",black,1.1) +
    rect(26,-22,66,48,11,"@rubber") + dot(15,14,90,"@nickel","#16171b",2.1) +
    dot(0,0,88,"@curve",black,1.6) + dot(-1,0,80,"@leather","#505660",1) +
    dot(0,0,67,"@ink","#343941",1.1) + status(3,56,"#d89676",3.7) +
    repeat(5,i=>dot(i*8-17,-59,2.7,black)))), [314,396,251,39,-4]);

// Handheld controls. Small plated cuts, vents and ribs carry the material across the side faces.
function recorder(id,width,height,angle,face,side,body) {
  render(id, group(`translate(311 229) rotate(${angle}) skewY(${-angle/3})`,
    plinth(-width/2,-height/2,width,height,14,face,side,9,19) +
    move(-width/2,-height/2,body)),[339,399,156,35,-3]);
}
recorder("hidock-p1",115,367,-26,"@slab","@graphite",
  rect(10,12,95,28,5,"#32383b","#818184",1.3) +
  rect(14,16,87,19,3,"@shade") +
  repeat(2,i=>rect(12,48+11*i,92,7,3,"#101416")) +
  dot(94,82,9,"#ca493d","#1e2024",1.5) +
  dot(57,131,40,"@ringBK",black,1.8) + dot(56,126,38,"@graphite","#1e262a",1.3) +
  rect(2,199,111,36,4,"#888c92",null,1,.58) +
  repeat(4,i=>move(5+(i%2)*53,239+(i>1?63:0),
    rect(0,0,51,60,2,"@ink","#15181f",.9) + dot(26,30,6,"none","#999ea1",1))) +
  rect(120,251,8,47,3,"#11151a","#868890",.9));
render("hidock-p1-mini",group("translate(316 235) rotate(29) skewY(-8)",
  plinth(-57,-172,114,344,9,"@graphite","@rim",5,31) +
  rect(-57,-171,115,102,9,"@slab") + rect(-57,-73,115,7,2,"#11161b") +
  group("translate(-119 -24)",
    plinth(0,0,61,51,9,"@steel","@nickel",6,4) +
    rect(1,2,14,48,6,"@nickel",black,1.1) + rect(48,-4,13,65,5,"#14181e")) +
  rect(67,-25,15,61,6,"@steel","#141719",1) + rect(69,-19,10,51,4,black) +
  status(28,-45,"#4fd6b3",3.2) + repeat(4,i=>dot(73,69+i*8,2,black))),
  [313,394,129,33,0]);
recorder("iflytek-recorder-magic",117,370,21,"@spun","@nickel",
  rect(13,6,92,42,14,"@steel",black,1.3) +
  repeat(5,j=>repeat(12,i=>dot(24+i*6.2,13+j*6.2,1.9,"#2c3b45"))) +
  rect(5,46,107,318,13,"@glass","#111722",1.8) +
  rect(14,59,89,289,6,"#111b26") + move(58,146,wave(13,5,"#8faaca")) +
  repeat(9,i=>rect(25,204+i*11,[39,49,58,57,42,54,67,49,29][i],3,1,"#596b80")) +
  rect(124,76,7,48,3,"@steel") + rect(122,164,9,31,3,"@graphite",black) +
  status(81,77,"#87decb",2.5));
recorder("iflytek-s6-plus",173,354,-17,"@ink","@graphite",
  rect(6,5,161,24,4,"@brass") +
  repeat(3,j=>repeat(25,i=>dot(14+i*6.1,9+j*7,1.7,"#4d403b"))) +
  rect(10,35,153,307,4,"@glass",black,1.2) +
  move(85,83,group("scale(1.08 1.5)",wave(19,6,"#83a8da"))) +
  rect(19,109,135,177,6,"@paper") +
  repeat(11,i=>rect(31,122+i*14,113-i%4*11,5,2,i===3?"#6794ae":"#9dabb6")) +
  repeat(3,i=>rect(25+i*44,301,35,19,6,"@ink","#545963",1)) +
  dot(86,310,6,"#db6153") + rect(181,94,7,46,4,"@nickel",black));
render("newyes-as1505",group("translate(312 221) rotate(28) skewY(-9)",
  plinth(-53,-182,106,334,39,"@rim","@nickel",7,16) +
  rect(-47,-175,95,310,29,"@glass","#0c161a",1.6) +
  rect(-40,-166,80,291,26,"none","#4cceb9",2) +
  repeat(4,j=>move(0,-122+j*60,
    rect(-25,-23,50,48,14,["@jade","@orb","@pumpkin","@spun"][j]) +
    dot(0,0,10,"none",white,2.7,.76))) +
  rect(62,-101,8,62,3,"@jade") + rect(61,27,10,32,4,"@graphite") +
  path("M-43 137L-30 188H33L45 137Z","@silverCase","#1f2a2b",2) +
  rect(-30,175,62,24,6,"@jade",black,1.4) + rect(-20,182,42,10,4,"#0d1b20") +
  repeat(2,i=>dot(-23+i*52,159,3,black))),
  [304,404,132,36,-5]);

if (drawings.size !== records.length || records.some(r => !drawings.has(r.id))) {
  throw new Error("Wearable records and illustrations differ");
}
mkdirSync(root, { recursive: true });
for (const [id, svg] of drawings) {
  if (/NaN|undefined|Infinity/.test(svg)) throw new Error(`Invalid artwork for ${id}`);
  writeFileSync(new URL(`${id}.svg`, root), svg);
}
