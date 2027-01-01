// Original vector studies of the devices in companions.json. No downloaded artwork.
// Run node scripts/directory-art/companions.mjs from anywhere in this checkout.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const site = new URL("../../site/", import.meta.url);
const out = new URL("public/directory-art/", site);
const records = JSON.parse(readFileSync(new URL("lib/directory-data/companions.json", site), "utf8"));
const works = new Map();
const materials = new Map();

const round = n => Math.round(n * 10) / 10;
const repeat = (n, fn) => Array.from({length: n}, (_, i) => fn(i)).join("");
const group = (transform, body, opacity=1) => `<g transform="${transform}" opacity="${opacity}">${body}</g>`;
const at = (x,y,body,a=0) => group(`translate(${round(x)} ${round(y)}) rotate(${a})`,body);
const rotate = (degrees,body) => group(`rotate(${degrees})`,body);
const paint = c => materials.has(c) ? `url(#${c})` : c;
function ink(c,stroke,width=1,opacity=1) {
  return ` fill="${paint(c)}"` + (stroke ? ` stroke="${paint(stroke)}" stroke-width="${width}"` : "") +
    (opacity===1 ? "" : ` opacity="${opacity}"`) + "/>";
}
const rect = (x,y,w,h,r,...c) => `<rect x="${round(x)}" y="${round(y)}" width="${round(w)}" height="${round(h)}" rx="${r}"` + ink(...c);
const oval = (x,y,rx,ry,...c) => `<ellipse cx="${round(x)}" cy="${round(y)}" rx="${round(rx)}" ry="${round(ry)}"` + ink(...c);
const disc = (x,y,r,...c) => oval(x,y,r,r,...c);
const path = (d,...c) => `<path d="${d}"` + ink(...c);
const wire = (d,c,w=1,o=1) => path(d,"none",c,w,o);

function material(id, specification, direction=0) {
  const stops = specification.split(" ").map(s => s.split("/"));
  const node = direction===2 || direction===4 ? "radialGradient" : "linearGradient";
  const attrs = ['x1="0" y1="0" x2=".83" y2="1"', 'x1="0" y1="0" x2="1" y2="0"',
    'cx=".31" cy=".18" r=".85"', 'x1="0" y1="0" x2="0" y2="1"', 'cx=".5" cy=".5" r=".5"'][direction];
  const colors = stops.map(([c,opacity],i) =>
    `<stop offset="${round(i*100/(stops.length-1))}%" stop-color="#${c}" stop-opacity="${opacity||1}"/>`).join("");
  materials.set(id,`<${node} id="${id}" ${attrs}>${colors}</${node}>`);
}
material("shadow","182520/.6 15231c/.4 1a2421/.15 13201a/0",4);
material("contact","101916/.87 101916/.68 101916/.34 121a16/0",4);
material("ivory","ffffff f3f1eb e5e2d9 c2c0b9");
material("porcelain","ffffff fbfbfa eeeeed d8d9d8 a6a8a6",2);
material("pearl","ffffff e2e4e6 b4b9bc 919597");
material("stone","dbd9d2 b0afa8 7e807f 9a9e99",1);
material("ceramic","fdfbf4 eae6d9 dfd8cb bcb4a7 928c84",2);
material("ice","f3faff d8eaf6 b6cddf 9caebd 7d8f9e",2);
material("aluminium","989c9c e6e9e7 9fa3a4 b3b6b8 74797c",1);
material("steel","868a8f 464b4f 222728 121516",3);
material("dark","5a5d63 313438 191c1e 25282a");
material("charcoal","777b7d 505456 2f3033 17181a 121416",2);
material("graphite","696a6c 353739 15171b 090b0e 24282b",1);
material("fabric","5c5f62 383a3c 242629 111315 212425",2);
material("glass","424950 262a30 101519 090f13 1f252a");
material("edge","858a90 484e54 23262a 292c31 63666c");
material("optics","a8bfd7 465d73 172430 0c1224 26516a",2);
material("shine","ffffff/.51 ffffff/.09 ffffff/.01");
material("blue","739edf 3e66ad 1f4274");
material("gilt","fbe7a9 e7be63 b48c3a c88c2f");
material("amber","fff8bf ffd676 f8972d fb7d0a",2);
material("apricot","ffcb9b f8aa70 eb8d4b a8552e",2);
material("orange","ffae56 ff9235 f5731c de560d");
material("rust","a6592c b5501c 913519 643021",1);
material("jade","dffaf6 97dad3 5ca39f 416e70",2);
material("melon","fb9c6a e46643 b3332b 4e2624");
material("mint","aaede7 40d7cb 18b5b7");
material("brass","f3deb2 ecca76 cf9e3c b98231");
materials.set("penumbra",'<filter id="penumbra" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="11"/></filter>');
const white = "#fff";
const black = "#101317";

// Extrude a filleted face through a short offset. A hairline traces the parting seam.
function prism(x,y,w,h,r,dx,dy,front,side,rim) {
  const ends = [x+r,x+w-r];
  const top = dy>0 ? y+h : y;
  const edge = dx>0 ? x+w : x;
  const join = `M${ends[0]} ${top}l${dx} ${dy}h${w-2*r}l${-dx} ${-dy}z M${edge} ${y+r}l${dx} ${dy}v${h-2*r}l${-dx} ${-dy}z`;
  // Sweep only the curved silhouette. The face hides the inner joins.
  return rect(x+dx,y+dy,w,h,r,side) + path(join,side,side,.65) +
    repeat(6,i=>rect(x+dx*i/6,y+dy*i/6,w,h,r,side)) +
    rect(x,y,w,h,r,front,rim,1.5);
}
function optic(x,y,r) {
  return at(x,y,disc(0,0,r,"steel","#777d80",.8) + disc(0,0,r*.82,"#0c0f14") +
    disc(0,0,r*.59,"optics") + disc(0,0,r*.31,"#070f18") +
    oval(-r*.23,-r*.3,r*.21,r*.11,"#b0e1ff",null,1,.78));
}
function screw(x,y,r=4,c="aluminium") {
  return disc(x,y,r,c,"#30322f",.6) + wire(`M${x-r/2} ${y+r/3}l${r} ${-r*.67}`,black,1.1);
}
function slot(x,y,w,h=5) {
  return rect(x,y,w,h,h*.45,"#101215","#888c8d",.7) + rect(x+w*.15,y+h*.46,w*.7,1,.5,"#7e8282");
}
function holes(x,y,cols,rows,gap=6,r=1.5,color="#272a2c") {
  return repeat(cols*rows,i=>disc(x+i%cols*gap,y+Math.floor(i/cols)*gap,r,color));
}
function tiltShadow(x,y,rx,ry,a=0) {
  return at(x,y,oval(10,1,rx*1.15,ry*1.18,"shadow") + oval(0,-3,rx*.84,ry*.62,"contact"),a);
}
function flatShadow(pose,w,h) {
  return '<g filter="url(#penumbra)">'+group(pose,rect(0,0,w,h,19,"#19231e"),.54)+'</g>';
}
function draw(id,model,shadow) {
  const body = shadow+model;
  const defs = [...materials].filter(([key])=>body.includes(`url(#${key})`)).map(([,v])=>v).join("");
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 640 480" stroke-linecap="round" stroke-linejoin="round"><defs>${defs}</defs><rect width="640" height="480" fill="#aeb6af"/>${body}</svg>\n`;
  if (/NaN|undefined|Infinity|<text|<image|<script/i.test(svg)) throw Error(`Invalid illustration: ${id}`);
  if (works.has(id)) throw Error(`Duplicate illustration: ${id}`);
  works.set(id,svg);
}

// GD32 DeskBuddy: a leaning white shell with a mechanical stand and round touch face.
const clockFace = disc(0,0,141,"glass","edge",3) + disc(0,0,130,"#171f25","#40484c",1) +
  repeat(60,i=>rotate(i*6,rect(-1.65,-120,3.3,i%5 ? 5 : 12,1.65,i%5 ? "#67747d" : "#f0f3df"))) +
  wire("M-59 -43L0 0L45 -72","#e6f3ed",10) + wire("M-7 -16L36 88","#ec8a47",3.4) +
  disc(0,0,10,"aluminium") + disc(0,0,5,black) +
  path("M-130 32Q-153 -69 -56 -121Q43 -161 114 -78Q-43 -110 -130 32Z","shine",null,1,.25);
draw("tuya-gd32h7-deskbuddy",
  path("M410 159L491 361Q496 374 486 375L431 367L398 253Z","stone","#8e8f8c") +
  path("M429 218L493 364L486 369L415 248Z","ivory") +
  group("matrix(.936 .124 -.212 .941 197 48)",
    prism(0,0,316,354,70,54,-19,"ivory","stone","#d1d4cf") +
    rect(3,3,310,348,68,"none",white,1.8,.65) + at(158,178,clockFace) +
    optic(159,20,9) + disc(192,20,5.5,"mint",white,1.2) +
    oval(98,20,2,2,"#8a8e8e") + holes(129,335,10,1,6,1.25,"#9e9d99") +
    at(346,124,oval(0,0,14,32,"steel") + oval(4,-1,12,30,"aluminium") +
      repeat(11,i=>wire(`M-4 ${i*4.6-24}l15 -4`,"#787d7c",1.2))) +
    wire("M330 65V246","#8b8f8d",1.3,.8)),
  tiltShadow(310,384,209,43,6));

function waveform(x,y,w,color,amount=25) {
  return repeat(amount,i=>{
    const v=(5+Math.abs(Math.sin(i*1.39))*35)*(1-.7*Math.abs(i/amount-.5));
    return rect(x+w/amount*i,y-v/2,3,v,1.5,color);
  });
}
function knob(x,y) {
  return at(x,y,disc(0,0,48,"gilt","#d9bb67",1) +
    repeat(32,i=>rotate(i*11.25,rect(-.8,-46,1.6,i%4 ? 4:8,.8,"#916b2c"))) +
    disc(0,0,36,"#152e53") + rect(-36,-14,72,14,1,"blue") +
    repeat(18,i=>wire(`M${round(-34+i*4)} ${round(Math.sqrt(36**2-(-34+i*4)**2))}v-17`,"#163d72",1.4)) +
    disc(0,-16,36,"blue","#557fc5",1.4)+disc(0,-16,31,"none","#9abeef",.8,.54));
}
function keycap(x,y,w,fill) {
  return at(x,y,prism(0,0,w,40,6,1,8,fill,"stone","#e6e6df") +
    rect(4,4,w-8,32,5,"none",white,1.3,.45));
}
const keys = repeat(13,i=>keycap(21+(i%5)*45,171+Math.floor(i/5)*52,40,
  ["#cadcf4","#d9e3f4","#e1eaf7","#e6edfa","#fff5d6","#d4def2","#eaedf6",
    "#ebeff6","#d4def6","#ffb78b","#a1dec5","#e39395","#c1bae4"][i])) +
    keycap(21,327,85,"#d0b6ed") + keycap(111,327,40,"#cdd7e0");
draw("phg1024-abra-v2",group("matrix(.973 .214 -.453 .786 272 50)",
  prism(-2,18,264,392,22,0,5,"blue","blue") + prism(-2,8,264,392,22,0,9,"brass","gilt") +
  prism(-2,0,264,392,22,0,10,"ivory","stone",white) +
  rect(34,26,193,127,6,"glass","#919898",2) + waveform(57,91,151,"#77c7f6")+
  repeat(6,i=>rect(53+i*27,45,18,5,2,i===2?"#ffd773":"#657288")) +
  rect(113,126,35,4,2,"#465562") + rect(155,9,45,10,4,"#757d83") +
  rect(175,6,22,13,3,"gilt") + disc(229,15,5,"mint") + disc(29,14,4.5,black) +
  keys+knob(200,330)),flatShadow("matrix(.973 .214 -.453 .786 271 77)",264,392));

// Exposed mounting joints, separate feet and audio grille on the six-servo biped.
function ankle(x,y,angle) {
  return at(x,y,
    prism(-32,2,70,65,12,13,-6,"orange","rust","#c47646") +
    prism(-46,56,88,16,5,19,-20,"apricot","rust","#d98052") +
    rect(-34,17,52,36,5,"apricot","#bd652d",1.4)+
    screw(-6,35,6,"gilt") + screw(-34,64,2.5) + screw(28,64,2.5),angle);
}
function arm(x,y,angle) {
  return at(x,y,
    oval(2,84,19,30,"rust") + rect(-19,9,40,66,17,"apricot","#d8804f",1.1) +
    oval(0,0,26,23,"apricot","#da8a55",1.3) +
    oval(0,0,13,14,"orange","#b9693b",1.3) + screw(-2,0,4) +
    rect(-20,74,40,41,13,"apricot","#dc8552") +
    path("M-15 112Q-30 133 -16 144L-8 142L-8 128L7 127L10 142Q30 139 18 114Z","apricot","#bf6f40",1.4),angle);
}
draw("lceda-eda-superbear",
  at(311,211,
    ankle(-46,113,3)+ankle(39,114,-3)+arm(-100,-33,18)+
    prism(-97,-62,175,175,16,35,-10,"apricot","rust","#c97a41") +
    prism(-104,51,190,61,8,29,-9,"orange","rust","#d78143") +
    rect(-102,55,185,54,6,"none","#ffc79a",1,.82) +
    holes(-19,-40,6,4,7,2.1,"#733e29") + disc(41,-30,5.5,"#59372a") +
    repeat(4,i=>rect(-58,1+i*11,85,6,3,"#4d3328","#9f5d37")) +
    rect(38,3,22,32,5,"rust") + rect(42,6,14,17,3,"steel") +
    screw(-88,83,3)+screw(70,83,3)+arm(113,-44,-12) +
    oval(-11,-62,47,13,"rust") + oval(-7,-73,43,12,"apricot") +
    at(-9,-114,disc(-51,-34,20,"apricot")+disc(-52,-35,11,"rust")+
      disc(52,-33,21,"apricot")+disc(51,-33,11,"rust")+
      oval(0,0,66,53,"apricot","#d58953")+
      optic(-36,-8,5.5) + optic(16,-9,5.5) + oval(-9,17,34,19,"#fbbe89")+
      oval(-11,10,8,5,"#5e392d") + holes(-18,22,4,1,5,1.45,"#99552e"))
  ,4),tiltShadow(315,394,195,41,5));

function lines(x,y,n,width,space) {
  const colors=["#f0ba63","#91d6ca","#a8bcfb","#97d8be","#ecb467","#c598d9"];
  return repeat(n,i=>at(x,y+i*space,
    disc(0,0,3.7,colors[i%6]) + rect(14,-3,width*(.34+(i%3)*.12),5,2,"#a5b1bd")+
    rect(width-34,-2.5,34,4.5,2,colors[i%6],null,1,.68) +
    rect(12,9,width-10,1.1,.5,"#30383e")));
}
const dash = group("matrix(.97 .221 -.245 .92 240 46)",
  prism(0,0,288,181,9,10,-5,"dark","graphite","#676b6e")+
  rect(5,5,278,169,5,"glass","#0b1115",2)+lines(25,26,6,236,24)+
  path("M7 7H275L7 77Z","shine",null,1,.26) + rect(17,176,255,7,3,"steel"));
const control = group("matrix(.99 .229 -.728 .545 148 272)",
  prism(0,0,284,99,10,14,26,"dark","graphite","#707577") +
  rect(3,2,279,96,8,"none","#bbbfc1",.65) +
  repeat(4,i=>prism(8+(i%2)*84,6+Math.floor(i/2)*44,81,40,4,2,7,"dark","graphite","#7c8185"))+
  repeat(2,i=>disc(47+i*84,27,1.9,"#a7acad")) +
  disc(229,46,43,"steel",black,2)+disc(229,45,37,black)+
  disc(229,38,32,"charcoal","#696d6c",1)+disc(229,31,25,"dark",black,2) +
  disc(229,30,21,"none","#85888a",1.1,.53)+disc(270,83,3,"#9ddc74") + slot(118,105,26,10));
draw("slashvibe-v1",
  group("matrix(.97 .221 -.753 .52 183 173)",
    prism(0,0,304,112,10,28,35,"dark","graphite","#565a60")+
    rect(14,43,278,42,6,"steel") + wire("M14 91H283","#747679",1.4)) +
  dash + control,tiltShadow(310,281,224,68,14)+tiltShadow(227,366,214,67,13));

function visor(w,h,r) {
  return rect(-w/2,-h/2,w,h,r,"glass","edge",2) +
    path(`M${-w*.48} ${-h*.06}Q${-w*.48} ${-h*.46} ${-w*.29} ${-h*.46}L${w*.3} ${-h*.46}Q0 ${-h*.35} ${-w*.48} ${h*.18}Z`,"shine",null,1,.28);
}
function pair(offset,rx,ry,color) {
  return oval(-offset,0,rx,ry,color)+oval(offset,0,rx,ry,color);
}
const strap="M109 128Q120 30 225 56Q375 85 442 61C586 47 521 294 411 293M108 126C106 228 180 280 259 280";
draw("livingai-aibi-pocket",
  wire(strap,"#777d80",11)+wire(strap,"#d0d4d4",7.5)+wire(strap,white,1.7,.75)+
  group("matrix(.976 .081 0 1 246 226)",
    prism(0,0,165,173,45,26,-12,"porcelain","pearl",white)+
    wire("M165 46V117Q164 160 131 171","#a2aaad",1.4) +
    oval(78,15,45,13,"stone") + rect(38,-22,78,34,10,"pearl") +
    at(21,42,rect(-11,-5,31,69,15,"pearl","#c0c6c7"),-20)+
    at(119,36,rect(-11,-5,31,71,15,"porcelain","#c0c6c7"),20)+
    disc(80,149,3.1,"#818d90"))+
  group("matrix(.962 -.079 0 1 191 119)",
    prism(0,0,224,143,45,32,10,"porcelain","pearl",white)+
    at(111,72,visor(197,112,33)+pair(40,6.6,19,"#9ddb75")) +
    optic(109,9,4.1) + oval(242,74,5.7,18,"stone")),
  tiltShadow(330,404,149,32,2));

function ringEyes() {
  return [-1,1].map(side=>at(side*37,0,
    oval(0,0,18,23,"none","#d8f3fa",5.5)+disc(3,-8,2.7,white))).join("");
}
draw("timu-senling-xiaomu-programming",
  at(331,303,
    oval(0,28,82,79,"ice") + rect(-61,60,45,49,18,"ice")+rect(18,60,47,51,18,"ice")+
    at(-77,-23,oval(0,0,17,57,"ice"),22) +
    path("M-49 -82Q-24 -91 34 -84C70 -80 94 58 66 88Q17 115 -57 93C-101 68 -76 -70 -49 -82Z","ice","#8aa6b4")+
    wire("M-72 66Q-33 33 9 63T77 63","#8bafc1",1.5) +
    wire("M-25 -38l17 17m-17 0l17 -17","#fff2cd",6)+
    at(79,-23,oval(0,0,20,59,"ice","#afc8db"),-24)+
    oval(0,-82,45,9,"stone")+rect(-33,-100,63,23,8,"pearl"))+
  group("matrix(.98 .064 -.045 1 215 55)",
    rect(-8,3,7,67,3.5,"ice") + oval(-4,82,15,31,"ice")+
    prism(0,0,214,156,57,20,-6,"ice","pearl","#dbeaf0")+
    at(102,77,visor(187,129,43)+ringEyes()) +
    oval(231,72,18,31,"ice","#acbfd0") + rect(228,-4,7,61,3.5,"ice","#b9cedd")),
  tiltShadow(330,406,137,30,0));

// Harness Pro's display rests on a low, angled aluminum wedge.
draw("autonomous-harness-pro",
  path("M98 252L218 130L536 147L537 263Q537 271 528 277L433 372Q421 384 404 379L110 302Q97 298 97 285Z","dark","#2b2d30",2) +
  path("M417 336L536 150L537 263Q537 271 528 277L433 372Q423 383 412 380Z","graphite") +
  wire("M99 286Q103 296 115 297L404 374Q414 377 424 371L531 271","#707574",1,.67) +
  at(493,276,slot(-17,-4,34,9),-43) +
  group("matrix(1.124 .297 -.46 .71 220 61)",
    prism(0,0,287,273,15,5,16,"dark","graphite","#747779") +
    rect(10,7,267,254,12,"glass","#868689",1.6) +
    rect(17,14,253,239,9,"melon",black,1.5) +
    at(142,126,disc(0,0,54,"none","#f7d8b7",8,.22)+
      wire("M0 -54A54 54 0 1 1 -48 25","#fff3d6",8,.96)+
      repeat(4,i=>rect(-24+i*14,-7-i%2*8,7,21+i%2*16,3,"#f8edd4"))) +
    rect(91,231,98,5,2.5,"#fff1d6",null,1,.76)+
    path("M12 20L19 9H259L20 95Z","shine",null,1,.3) +
    holes(90,282,19,1,6,1.1,"#8c9294")),
  tiltShadow(312,330,247,77,11));

// The module's lens rises from the orange frame. Its rear connector block is white.
draw("hiwonder-wondermind-ai-module",
  group("matrix(.951 .104 0 1 133 88)",
    prism(140,6,176,300,37,104,-52,"pearl","stone")+
    at(366,90,group("skewY(-28)",rect(-28,-74,70,217,15,"pearl","#7c8182")+
      repeat(4,i=>rect(-11,i*37-36,34,18,4,"#61686d","#81898f",2)) +
      screw(7,-60,4) + screw(7,125,4))) +
    prism(0,0,314,318,32,41,-24,"orange","rust","#c7743c") +
    prism(119,-24,81,56,14,25,-15,"orange","rust","#ed853e") +
    path("M111 14H212L207 42H114Z","#ff9436") +
    rect(127,-15,65,45,10,"rust","#fac495",1.4)+optic(159,7,15)+
    disc(65,58,4,black) + disc(253,58,4,black) +
    at(157,182,rect(-136,-117,272,235,38,"steel","#994f21",2)+
      visor(255,216,34)+pair(44,29,34,"mint"))+
    wire("M12 79V42Q12 12 42 12H110",white,2,.54)),
  tiltShadow(325,411,234,42,4));

function dome(x,y) {
  return at(x,y,
    oval(0,45,140,47,"graphite",black,1.5) +
    path("M-137 45C-138 -35 -109 -109 0 -109C105 -109 135 -43 138 42Q32 113 -137 45Z","fabric","#323638",1.3) +
    repeat(26,i=>wire(`M${-111+i*8.5} -24q-4 48 1 83`,"#d9ddd6",.6,.1)) +
    wire("M-132 40Q-85 77 8 72T135 28","#95999c",1,.52) +
    rect(43,43,60,11,5,black,"#4b5053") + slot(48,46,22,5) + slot(74,46,22,5) +
    oval(0,-100,46,15,"graphite","#1d2325",1.5));
}
draw("loona-deskmate",
  group("translate(0 51) scale(1 .88)",dome(324,331))+
  path("M251 169Q297 199 302 248Q322 260 345 248L366 163Z","graphite","#202326",2)+
  oval(323,244,22,8,"steel")+
  path("M227 95Q147 115 146 142Q145 184 277 222L371 187L368 97Z","fabric","#26292a")+
  group("matrix(.942 -.166 .226 .94 160 100)",
    prism(0,0,347,171,27,-12,9,"edge","graphite","#959ba2") +
    rect(4,4,339,163,25,"glass",black,2) +rect(9,56,12,60,6,"#070a0d") +
    at(181,84,[-1,1].map(s=>at(54*s,0,
      rect(-18,-42,36,84,18,"amber","#ffc774",1) +
      rect(-8,-35,16,67,8,"#fff4ba")+
      wire("M-26 14V-20Q-25 -50 0 -50","#f68d26",2.7,.34))).join("")) +
    path("M9 39Q8 7 41 7H329Q190 13 12 124Z","shine",null,1,.22)),
  tiltShadow(321,391,180,49,-2));

draw("energize-lab-eiliko-blue",
  at(328,309,
    group("rotate(18)",oval(-87,13,30,60,"porcelain"))+
    oval(0,21,78,85,"porcelain","#b4bbb8")+
    path("M-43 -48Q-55 -25 -37 4Q-28 14 -16 -1Q-9 -13 -12 -51Z","jade")+
    at(87,9,oval(0,0,29,56,"porcelain"),-24)+
    oval(-8,-48,52,17,"jade"))+
  group("matrix(.99 .046 -.035 1 315 161)",
    oval(-111,0,20,34,"jade","#819ca0")+
    path("M-110 -29Q-103 -109 3 -110Q119 -111 128 -12C137 62 82 105 8 105C-72 107 -126 70 -110 -29Z","porcelain","#b3bdb9")+
    oval(0,-102,47,7,"jade") + oval(121,0,16,31,"jade","#93ada9") +
    at(-10,10,visor(175,139,59)+
      wire("M-61 1Q-50 1 -46 2L-37 -13L-26 16L-16 -22L-4 31L10 -40L23 16L37 -9L47 3H63","#6dcef5",5)+
      wire("M-59 33Q-9 41 53 34","#71bfdf",1.5,.5))),
  tiltShadow(319,416,140,32,1));

// Noa in the original white fabric option. Use a fine nap rather than a repeated texture image.
material("wool","fbfaf5 f5f3ef e8e6dc d2cfc7 b6b4ae",2);
material("fleece","a9a397 968e82 7c766e 68645e",2);
function nap(x,y,w,h,n,tint) {
  return repeat(n,i=>{
    const theta=i*2.399963;
    const radius=Math.sqrt((i+.5)/n);
    const dx=round(w*Math.cos(theta)*radius);
    const dy=round(h*Math.sin(theta)*radius);
    return wire(`M${x+dx} ${y+dy}q2 2 ${i%5-2} 5`,tint,1.6,.36);
  });
}
draw("switchbot-kata-friends-noa",
  at(321,309,
    at(-65,68,rect(-23,-18,46,57,17,"pearl","#939895")+oval(-7,22,14,24,"steel"),7)+
    at(67,70,rect(-23,-18,46,57,17,"pearl","#939895")+oval(-6,22,14,24,"steel"),7)+
    at(-118,-45,oval(0,0,25,77,"wool"),-47)+
    path("M-75 -112Q-137 -95 -123 -12C-113 51 -76 68 9 70Q135 77 124 -31Q116 -117 66 -123Z","wool") +
    nap(-2,-17,107,75,84,white) +
    at(123,-54,oval(0,0,28,79,"wool"),-56)+
    at(-20,-17,disc(0,0,25,"pearl")+optic(-2,0,20)+disc(1,40,20,"pearl")+optic(1,40,16)) )+
  at(312,150,oval(-76,-60,28,39,"wool") + oval(72,-65,29,40,"wool") +
    path("M-106 -16Q-103 -89 -18 -87L27 -87Q98 -90 106 -6Q121 82 3 94Q-125 92 -106 -16Z","wool")+
    nap(-2,-30,91,50,70,white) + oval(-8,4,82,58,"fleece")+
    at(-14,5,pair(43,18,21,"porcelain")+pair(43,14,18,"optics")+
      pair(43,9,13,black)+at(-4,-6,pair(43,4,4,white))+
      oval(0,5,9,7,"graphite")), -7),
  tiltShadow(322,412,170,32,1));

// FP01's dark IR window sits just above the stepped, circular carrier.
draw("dfrobot-fp01-sen0736",
  at(322,208,
    oval(0,66,221,135,"graphite","#191c1f",1.5)+
    rect(-220,-1,440,76,4,"graphite")+
    wire("M-219 48C-202 212 202 225 218 47","#111316",5) +
    wire("M-219 55C-205 219 192 230 219 53","#7e8788",1.8,.73) +
    oval(0,23,228,141,"steel","#111316",1.8)+
    rect(-228,0,456,22,0,"graphite")+
    oval(0,-2,228,140,"edge",black,2)+
    oval(0,-7,221,135,"glass","#52585c",1.5) +
    oval(0,-11,211,130,"#101317","#6b7171",2.4) +
    group("scale(1 .608)",disc(0,-20,204,"glass","#272b2f",2) +
      optic(-73,-8,29) +
      rect(40,-43,70,58,11,"edge","#54595b") +
      rect(45,-38,60,48,8,"#242932") +
      rect(56,-34,39,39,6,"optics")+
      disc(76,-15,12,"#2c3036")+
      path("M-183 -104Q-133 -225 8 -222Q131 -218 181 -120Q-4 -143 -183 -104Z","shine",null,1,.28)+
      path("M-198 -53L-152 104L133 -167Q57 -253 -19 -218Z","shine",null,1,.13))
    ,-10),tiltShadow(330,355,261,76,-7));

material("petal","ffe494 ffd153 f6b128 e18d0d d87b12",2);
material("leaf","a5b96b 859c45 5b742e 465925",2);
material("pot","b96230 d08345 bf6a30 975329 663318",1);
material("disc","a76b39 84502c 65421f 4c3119",2);
draw("folotoy-sunflower-buddy-2",
  at(323,344,
    path("M-79 -15L-60 62Q-42 85 42 68Q56 65 59 58L79 -14Z","pot","#975022")+
    oval(0,-9,79,23,"pot") + rect(-82,-28,164,23,9,"pot") +
    oval(0,-27,82,25,"pot") + oval(0,-28,71,17,"disc")+
    disc(-19,32,8,"disc","#f3c592",2)+disc(-19,32,2,"jade"))+
  wire("M324 313C325 255 257 254 295 188","#485d22",31) +
  wire("M321 312C325 247 247 252 296 186","#829b39",24)+
  wire("M313 305Q312 282 297 270","#bbcd72",5,.53)+
  path("M297 260Q205 261 193 194Q252 191 297 260Z","leaf")+
  path("M305 286Q316 224 392 251Q365 311 305 286Z","leaf") +
  wire("M299 260Q241 232 218 210M309 285Q344 259 371 259","#d5df8c",2,.62)+
  at(298,146,group("scale(.963 1)",
    repeat(11,i=>rotate(i*360/11,oval(0,-77,31,43,"petal","#d58f25",.65)))+
    oval(0,0,70,64,"disc") + nap(0,0,61,55,52,"#b88653")+
    at(-7,-14,pair(21,15,15,"ivory")+pair(21,8.5,9.4,"graphite"))+
    at(-7,19,rect(-41,-14,82,29,14,"melon","#8b3525")+rect(-36,-2,72,6,3,"#59291a")+
      wire("M-30 -7L21 -7","#ffab84",2))),
    -8),
  tiltShadow(329,414,123,21,0));

material("pcb","313538 16191b 202428 101416");
material("copper","fcefc5 d3b16c a48756 f3cf81",1);
function smd(x,y,w,h) {
  return rect(x,y,w,h,1.4,"aluminium") + rect(x+w*.19,y-.75,w*.62,h+1.5,1.6,"#675949");
}
function chip(x,y,w) {
  return at(x,y,
    repeat(4,j=>rotate(j*90,repeat(13,k=>rect(-w*.42+k*w*.068,-w*.56,w*.036,w*.122,1,"aluminium")))) +
    rect(-w*.5,-w*.5,w,w,4,"#151718","#52565b",1.4)+
    rect(-w*.47,-w*.47,w*.94,w*.94,3,"dark") +
    disc(-w*.4,-w*.4,4,"#13181c"));
}
draw("bitmerse-romu-rp2354a",
  group("matrix(1.025 .363 -.71 .766 309 52)",
    path("M32 223L60 303Q116 331 174 304L198 217","none","graphite",24)+
    path("M32 220L60 300Q116 328 174 301L198 214","none","#3c4143",4)+
    prism(0,0,226,251,14,9,15,"pcb","graphite","#43494b")+
    repeat(8,i=>wire(`M${25+i*19} 23v24l16 16v48l-16 16v90`,"#46483e",1.7,.85))+
    repeat(10,i=>disc(19+i*21,10,4.4,"copper")) +
    repeat(10,i=>disc(15+i*21,235,3.5,"copper")) +
    chip(143,98,130) + chip(30,146,32) +
    at(30,42,rect(-18,-16,36,30,5,"aluminium","#d4d3cb")+rect(-14,-12,28,22,4,"steel"),-8) +
    rect(10,185,44,36,4,"aluminium","#84888b")+disc(32,203,13,"graphite")+
    rect(171,187,43,40,6,"graphite","#637070")+rect(179,216,27,18,2,"dark")+
    repeat(6,i=>smd(63+(i%3)*31,185+Math.floor(i/3)*19,21,10))+
    repeat(5,i=>smd(22,i*13+70,22,6.2))+
    repeat(9,i=>disc(8.5,28+i*16,2.35,"#79674b"))+
    repeat(5,i=>disc(214,74+i*16,2.7,"#79674b")) +
    rect(67,19,140,151,4,"none","#8f947d",1.4,.68)),
  flatShadow("matrix(1.025 .363 -.71 .766 310 78)",226,251));

// Camera-free focus coach, shown in a neutral idle position on its low plinth.
draw("pixl-robotics-nub",
  at(323,366,oval(0,13,145,37,"stone")+
    rect(-144,-21,288,34,15,"ceramic") + oval(0,-19,146,39,"ceramic")+
    wire("M-121 2Q-28 47 115 15","#81796c",1.4,.5),7) +
  at(319,314,
    oval(0,6,61,53,"ceramic","#a49f95")+
    rect(-28,-54,55,44,20,"stone")+
    at(-74,-3,oval(0,0,20,44,"ceramic"),37)+
    at(73,0,oval(0,0,20,44,"ceramic"),-53)+
    at(-43,33,oval(0,0,22,31,"ceramic","#afa89a"),-32)+
    at(20,34,oval(0,0,21,31,"ceramic","#afa89a"),-27))+
  at(333,174,
    path("M-173 31C-184 -46 -120 -119 -1 -121C110 -129 188 -49 177 39Q165 121 6 122Q-172 132 -173 31Z","ceramic","#c9c2b7")+
    wire("M100 -99Q174 -34 159 36Q154 88 79 114","#9b9384",1.6,.45)+
    wire("M98 -98Q171 -33 157 37Q151 90 77 113",white,1.4,.63) +
    oval(-84,18,18,24,"#4d4134")+oval(27,20,20,24,"#493e35") +
    path("M-111 6Q-95 -13 -63 -1L-61 22L-111 17Z","ceramic")+
    path("M2 3Q30 -14 50 6L54 22L4 17Z","ceramic") +
    wire("M-104 16l43 4M6 17l47 4","#918273",2.5) +
    holes(96,46,4,2,5,1.1,"#8b8578"),6),
  tiltShadow(324,404,178,35,4));

if (records.length !== works.size || records.some(({id}) => !works.has(id))) {
  throw Error("The companion directory and artwork disagree");
}
mkdirSync(out, {recursive:true});
for (const [id, svg] of works) writeFileSync(new URL(id+".svg",out),svg);
