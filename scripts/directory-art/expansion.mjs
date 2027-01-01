// Original product studies drawn in a 640 × 480 studio. No external art or fonts.
// Run from the repository root with node scripts/directory-art/expansion.mjs.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const data = JSON.parse(readFileSync(new URL("../../site/lib/directory-data/expansion.json", import.meta.url), "utf8"));
const output = new URL("../../site/public/directory-art/", import.meta.url);
const drawings = new Map();

const q = n => Math.round(n * 10) / 10;
const rep = (n, f) => Array.from({length:n}, (_, i) => f(i)).join("");
const mat = id => id.startsWith("@") ? `url(#${id.slice(1)})` : id;
const attr = (color, stroke, width=1, alpha=1) =>
  ` fill="${mat(color)}"${stroke ? ` stroke="${mat(stroke)}" stroke-width="${width}"` : ""}${alpha !== 1 ? ` opacity="${alpha}"` : ""}/>`;
const rect = (x,y,w,h,r,...ink) => `<rect x="${q(x)}" y="${q(y)}" width="${q(w)}" height="${q(h)}" rx="${r}"` + attr(...ink);
const ring = (x,y,r,...ink) => `<circle cx="${q(x)}" cy="${q(y)}" r="${q(r)}"` + attr(...ink);
const ellipse = (x,y,w,h,...ink) => `<ellipse cx="${q(x)}" cy="${q(y)}" rx="${q(w)}" ry="${q(h)}"` + attr(...ink);
const path = (d,...ink) => `<path d="${d}"` + attr(...ink);
const line = (d,s,w=1,opacity=1) => path(d,"none",s,w,opacity);
const group = (t,c) => `<g transform="${t}">${c}</g>`;
const move = (x,y,c,theta=0,scale=1) => group(`translate(${q(x)} ${q(y)})${theta?` rotate(${q(theta)})`:""}${scale===1?"":` scale(${scale})`}`,c);
const turn = (theta,c) => group(`rotate(${q(theta)})`,c);
const defs = {};
function gradient(id, stops, angle=45, radial=false) {
  const colors = stops.split(" ");
  const tag = radial ? "radialGradient" : "linearGradient";
  defs[id] = `<${tag} id="${id}"${radial ? "" : ` gradientTransform="rotate(${angle} .5 .5)"`}>` + colors.map((s,i)=>{
    const [color,a] = s.split(":");
    return `<stop offset="${q(i*100/(colors.length-1))}%" stop-color="#${color}"${a ? ` stop-opacity="${a}"` : ""}/>`;
  }).join("") + `</${tag}>`;
}
gradient("ambient","0d1613:.62 25342e:.36 3e4a42:.12 41564d:0",0,true);
gradient("shell","f4f4ee fefefa e7e8e3 d7dbd9",53);
gradient("porcelain","929993 cdd0cb aab0ae 969d9a 747b79 b5bcb7",18);
gradient("ink","465057 2a3339 191e24 0c1015",52);
gradient("edge","171d22 444d50 1e2428 0d1117 2e3335",18);
gradient("alloy","646f73 e7edeb 9ca5a5 6e7b83 c4cbcc f4f7f4 707878",22);
gradient("nickel","939ca4 dbdcda 969da3 777f82",65);
gradient("gold","af741e fde5a2 f8c05a ffe3a5 b77616",40);
gradient("copper","ea5c13 ffa931 f57918 c94613",45);
gradient("lime","fbdf35 fcf578 ffe52c e3b40a",66);
gradient("brass","a56807 dcad21 eca526 a06110",14);
gradient("paper","fbf8ea e5e5d9 d1d4c5",39);
gradient("panel","223449 151d2b 0b1422 07101b",65);
gradient("glass","485259 12191e 1a2228 06090e",43);
gradient("azure","5778fe 296bb6 123c74 0d2545",70);
gradient("violet","9260f9 5138b6 241960 14174c",66);
gradient("ocean","2de7d0 0086b6 064871",45);
gradient("ember","fbd35d f69252 e85d30",66);
gradient("shine","ffffff:.27 ffffff:.05 ffffff:0 ffffff:.03 ffffff:0",37);
const white="#f8faf2", black="#10151a", teal="#55ebbf", cyan="#53cfff", poppy="#f45042", yellow="#ffd04e", cobalt="#5376fa";
const dark="@ink", side="@edge", glass="@glass", steel="@alloy", paper="@paper", ivory="@shell", warm="@porcelain";

// Sweep a rounded face toward its rear plane. Tangent points keep both side walls
// flush with the bevel, including deep enclosures viewed at an oblique angle.
function body(x,y,w,h,r,t,face=ivory,wall=warm,dx=.27) {
  const X=q(x+dx*t),Y=y+t;
  const rx=r/Math.hypot(1,dx),ry=rx*dx;
  const left=q(x+r-rx),right=q(x+w-r+rx);
  const a=q((dx>=0?y+h-r:y+r)+ry),b=q((dx>=0?y+r:y+h-r)-ry);
  const arc=(u,v)=>`A${r} ${r} 0 0 0 ${q(u)} ${q(v)}`;
  const corner=dx<0?arc(X,Y+r)+`V${Y+h-r}`:"";
  const ridge=dx>0?arc(X+w,Y+h-r)+`V${Y+r}`:"";
  const sweep=`M${left} ${a}l${q(dx*t)} ${t}`+corner+
    arc(X+r,Y+h)+`H${q(X+w-r)}`+ridge+arc(right+dx*t,b+t)+`L${right} ${b}Z`;
  return path(sweep,wall,"#19232c",.6)+rect(x,y,w,h,r,face,wall,1.4)+
    rect(x+1.6,y+1.6,w-3.2,h-3.2,Math.max(0,r-1),"none","#fff",.95,.44);
}
function recess(x,y,w,h,r=8) {
  return rect(x-4,y-4,w+8,h+8,r+4,black,"#6c7679",1) + rect(x,y,w,h,r,"@panel");
}
function cover(x,y,w,h,r=8) {
  return rect(x,y,w,h,r,"@shine");
}
function usb(x,y,s=1) {
  return move(x,y,rect(-25,-9,50,18,8,steel,"#585f63",1)+rect(-21,-6,42,12,6,"#0c1015")+
    rect(-15,-1.8,30,4,1.5,"#6a7379")+rep(8,i=>rect(-12+i*3.1,-1,1.5,2,0,"#d0a762")),0,s);
}
function grille(x,y,n,m,gap,r) {
  return path(rep(n*m,i=>`M${q(x+(i%n)*gap)} ${q(y+Math.floor(i/n)*gap)}h.1`),"none","#50555b",r*2);
}
function through(x,y,r=7) {
  return ring(x,y,r,"@gold","#af8332",.85)+ring(x,y,r*.62,"#9da7a0","#3e382f",1.2);
}
function mounts(x,y,r=6) {
  return rep(4,i=>through(i%2?x:-x,i<2?-y:y,r));
}
function screw(x,y,r=6) {
  return ring(x,y,r,steel,"#23292d",1)+move(x,y,line("M-3 0h6M0 -3v6",black,1.8),-26,r/6);
}
function lamp(x,y,c=teal,r=4) {
  return ring(x,y,r*1.8,c,null,1,.14)+ring(x,y,r,c,black,.8)+ring(x-1,y-1,r*.45,"#fff");
}
function gauge(x,y,r,color,value=.68,start=-135,end=135,width=9,base="#3a4755") {
  const xy = a=>[q(r*Math.sin(a*Math.PI/180)),q(-r*Math.cos(a*Math.PI/180))].join(" ");
  const arc = a=>`M${xy(start)} A${r} ${r} 0 ${a-start>180?1:0} 1 ${xy(a)}`;
  const angle=start+(end-start)*value;
  return move(x,y,line(arc(end),base,width)+line(arc(angle),color,width)+turn(angle,ring(0,-r,width*.7,white,color,1.5)));
}
function wave(x,y,scale=1,color=teal) {
  return move(x,y,[7,15,20,9,29,46,60,38,14,25,39,11,6].map((h,i)=>rect(i*8-50,-h/2,4,h,2,color)).join(""),0,scale);
}
function spark(x,y,w,h,ink=teal,shade="#225f60") {
  const pts=[0.1,.29,.21,.33,.27,.61,.5,.6,.43,.7,.83,.64,.55,.72,.65,.93];
  const d="M"+pts.map((v,i)=>`${q(w*i/15)} ${q((1-v)*h)}`).join("L");
  return move(x,y,rep(4,i=>line(`M0 ${q(h*i/3)}h${w}`,"#b4cddd",1,.22))+
    path(`${d}V${h}H0Z`,shade,null,0,.5)+line(d,ink,3.4)+ring(w,h*.07,4.7,white,ink,1.4));
}
function checker(x,y,w,h,colors) {
  return rep(4,i=>{
    const X=x+(i%2)*w,Y=y+Math.floor(i/2)*h;
    return rect(X,Y,w-6,h-6,9,colors[i])+ring(X+17,Y+16,5,white,null,1,.93)+
      rect(X+11,Y+h-22,w*.46,4,2,white,null,1,.67)+rect(X+11,Y+h-14,w*.26,2,1,white,null,1,.4);
  });
}
function sun(x,y,r,color=yellow) {
  return move(x,y,ring(0,0,r,color)+rep(10,i=>turn(36*i,line(`M0 ${q(-r*1.3)}v${q(-r*.28)}`,color,3))));
}
function scene(id,art,pose=[.96,-.19,.26,.83],position=[315,218],shadow=[330,375,226,38,-8]) {
  const [x,y,rx,ry,angle]=shadow;
  const canvas=rect(0,0,640,480,0,"#aeb6af")+
    move(x,y,ellipse(0,0,rx,ry,"@ambient")+ellipse(-6,1,rx*.68,ry*.57,"@ambient",null,1,.54),angle)+
    group(`matrix(${[...pose,...position].join(" ")})`,art);
  const materials=Object.entries(defs).filter(([id])=>canvas.includes(`url(#${id})`)).map(([,def])=>def).join("");
  if(drawings.has(id)) throw new Error("Duplicate illustration "+id);
  drawings.set(id,`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 640 480" stroke-linecap="round" stroke-linejoin="round"><defs>${materials}</defs>${canvas}</svg>\n`);
}

// Draw all the screen graphics in situ so each device has its own view.
function peaks(x,y,w,h,scheme) {
  const [sky,disc,ridge,shade,bank,foreground] = scheme;
  const art=rect(0,0,300,220,0,sky)+ring(214,63,34,disc)+
    path("M0 99L53 62L109 88L169 45L226 114L272 73L300 94V220H0Z",ridge)+
    path("M20 91L53 62L77 76L53 71L46 78L41 74ZM111 87L169 45L198 80L169 64L163 73L151 67Z",white)+
    path("M0 72L49 91L101 132L155 149L236 91L300 117V220H0Z",shade)+
    path("M0 120L87 139L143 161L201 133L300 154V220H0Z",bank)+
    path("M300 127L196 167L114 185L0 202V220H300Z",foreground)+
    rep(7,i=>move(242-32*i,156+7*i,path("M-9 0L-4 -10H-7L-2 -18H-5L0 -32L5 -18H2L7 -10H4L9 0Z",foreground),0,1.12-i*.1));
  return group(`translate(${x} ${y}) scale(${w/300} ${h/220})`,art);
}
const mono=["@paper","#faf8ec","#a3a69e","#7b7c70","#595f58","#1f2727"];
const sunrise=["@paper","#f5b925","#ead590","#cb4535","#4a4a46","#151919"];
const day=["@azure","#ffe996","#bdc8e3","#4276ba","#225a85","#0f334d"];
const flip=[.96,.16,-.31,.83];

// HachimoDock. The keys and joystick sit on a shallow shelf, below a tilted display.
{
  const deck=body(-154,47,308,145,27,32)+
    rect(-136,170,140,5,2,warm)+rep(3,i=>move(i*66-129,84,
      body(0,0,55,56,10,17,ivory,warm)+ring(27,27,9,"none",["#9f9161","#bca15a","#987947"][i],3.5)));
  const lever=ellipse(97,120,34,33,side)+ellipse(97,117,26,25,"#aa471c")+
    rect(73,89,48,29,6,"@copper")+ellipse(97,94,27,25,"@copper","#c76624",2)+ellipse(97,93,19,17,"#fb8622","#ffb95c",2);
  const consoleArt=rect(-146,-154,292,231,24,ivory,warm,2)+
    rect(-132,-141,264,202,17,black,"#999995",2)+recess(-121,-129,242,177,12)+
    rep(4,i=>rect(-97,-105+i*16,[61,82,46,66][i],5,2,[teal,"#6e80a5","#6e80a5","#475774"][i]))+
    ring(58,-62,37,"none","#345462",4)+gauge(58,-62,37,teal,.76,-175,175,5)+
    line("M43 -63l9 10 22 -24",teal,6)+wave(0,8,1.5,cyan)+cover(-132,-141,264,202,17);
  scene("ai-maker-lab-hachimodock-wifi6",deck+consoleArt+lever,[.99,-.1,.025,.93],[319,195],[328,394,208,37,-4]);
}
// M5Dial K130, knurled ring and orange annulus.
{
  const grip=rep(6,i=>ring(7-i,59-i*9,161,side,black,1))+
    rep(31,i=>{
      const a=(i-15)*Math.PI/31;
      const x=q(Math.sin(a)*159),y=q(Math.cos(a)*159);
      return line(`M${x} ${y}l6 54`,"#0e1316",4,.7);
    });
  const control=ring(0,0,162,side,"#101216",3)+ring(0,0,152,"@copper","#dcd4ba",1.5)+
    ring(0,0,125,glass,"#a03f13",3)+ring(0,0,112,"@panel","#5b626b",1.4)+
    rep(33,i=>turn(i*8-128,line("M0 -102v"+(i%4?4:9),i<23?yellow:"#889394",i%4?1.8:3)))+
    gauge(0,0,79,"@ember",.69,-128,128,11)+
    path("M-9 29L-17 10L6 -30L1 -4H18L-6 31L-2 10H-12Z",yellow)+ring(0,79,6,teal)+ring(0,0,122,"@shine");
  scene("m5stack-dial-k130",grip+control,[1.03,-.15,.2,.87],[315,201],[326,383,199,42,-4]);
}
function note(color) {
  const top = color ?
    sun(-62,-81,28,"#e6a613")+path("M-95 -39Q-108 -54 -91 -62Q-80 -88 -59 -70Q-38 -75 -34 -55Q-19 -46 -34 -37H-95Z",white,black,3)+
      rect(9,-117,85,18,2,"#c53428")+rect(9,-88,99,8,1,black)+rect(9,-71,63,7,1,black)+
      rep(5,i=>rect(-103+i*44,-14,38,48,4,i===2?black:"#dfd9c7")+ring(-84+i*44,2,7,i===2?"#f4bc1d":black)+rect(-97+i*44,19,25,5,1,i===2?white:black)) :
    rect(-111,-131,222,37,4,black)+
      rect(-100,-118,73,9,2,white)+rect(72,-118,23,7,2,white)+
      rep(5,i=>rect(-101,-78+24*i,12,12,2,i<2?black:"none",black,2)+
        rect(-76,-76+24*i,[156,129,143,107,146][i],6,1,black)+line(`M-103 ${-61+i*24}h206`,"#acafa6",1));
  return body(-145,-164,290,328,23,25)+rect(-130,-147,260,205,6,paper,"#959995",2)+
    top+grille(-117,99,8,4,9,2.25)+ring(67,111,3.5,black)+
    ring(100,112,21,warm,"#b4b3a9",1)+ring(99,110,17,ivory,white,1.5)+
    rect(-128,-146,256,203,6,"@shine");
}
scene("zectrix-note4",note(false),[.97,-.15,.24,.87],[316,218],[328,385,201,34,-8]);
scene("zectrix-note4c-devkit",note(true),flip,[322,220],[320,383,211,40,7]);

scene("m5stack-papers3-c139",
  body(-114,-194,228,388,12,17)+rect(-103,-182,206,339,4,paper,warm,2)+
  rect(-84,-161,52,9,1,black)+rect(-84,-141,163,4,2,"#72776e")+
  peaks(-89,-116,178,145,mono)+rep(7,i=>rect(-87,46+12*i,i===6?98:172,3,.5,i%3?"#71776d":black))+
  rect(-20,173,40,3,1,warm)+rep(2,i=>rect(-117+i*225,-92,9,40,2,steel))+
  usb(21,203,.66),[.92,.19,-.4,.83],[320,223],[307,394,179,36,9]);
function atom(chat) {
  const base=chat ?
    body(-171,-30,236,232,28,57,dark,side,-.575)+grille(-151,229,9,2,10,2.5)+
    rect(-47,230,69,15,3,"#16191d",steel,1):
    "";
  const print=chat ?
    rep(5,i=>line(`M${-58+i*9} ${41-i*3}q${56-i*10} -95 ${114-i*17} -46`,[poppy,yellow,teal,cyan,cobalt][i],12)):
    ring(0,0,49,teal)+path("M-20 4L-3 -20L21 0L-1 23Z","@ocean")+
    ring(0,0,32,"none",white,2)+ring(0,-32,5,white);
  return base+body(-120,-120,240,239,29,91,ivory,warm,-.59)+
    rect(-86,-87,172,173,8,ivory,warm,2)+recess(-71,-72,142,144,3)+
    print+cover(-75,-75,150,150,6)+rect(-104,131,188,18,3,black)+
    rep(8,i=>rect(-94+i*23,135,10,8,1,"@gold"))+usb(-35,178,1.7)+
    rect(-150,17,10,48,4,"#202629",steel,1.6);
}
scene("m5stack-atoms3-c123",atom(false),[.94,-.37,.58,.69],[320,181],[322,366,190,37,-9]);
scene("m5stack-atoms3r-chatbot-k147",atom(true),[.92,-.35,.52,.68],[320,154],[319,379,192,36,-10]);

// The handhelds have different finger controls, key count and layout.
{
  const keys=rep(4,j=>rep(14,i=>{
    const x=i*27-187,y=j*27+4;
    const tint=i===0?[poppy,cyan,yellow,teal][j]:i===1&&j===3?"#d4b091":i===13&&j>0?"#7f8d90":dark;
    return rect(x+1,y+3,23,22,4,side)+rect(x,y,23,21,4,tint,"#545a5b",.65)+rect(x+5,y+5,6,2,1,"#efeee3",null,1,.72);
  }));
  const card=body(-215,-135,430,270,18,39)+
    rect(-210,154,432,8,3,"#a3a9a6")+usb(-84,155,1.14)+
    rect(-189,-100,59,61,9,warm)+grille(-177,-87,5,5,9,2.4)+
    rect(-111,-116,191,102,5,glass)+recess(-94,-107,157,85,1)+
    spark(-78,-83,124,45)+rep(3,i=>rect(-77+i*20,-99,16,3,1,[teal,cyan,yellow][i]))+
    cover(-111,-116,191,102,5)+rect(96,-114,91,91,10,ivory,warm,2)+
    rep(6,i=>rect(107+12*i,-103,7,18,2,[poppy,yellow,teal,cobalt,"#999387",cyan][i])+
      rect(107+12*i,-51,7,18,2,side))+rect(119,-79,47,20,4,steel)+
    line("M-196 -6h385","#adb3af",1.4)+keys;
  scene("m5stack-cardputer-v1-1",card,[.97,-.21,.29,.84],[312,207],[334,369,270,45,-9]);
}
{
  const lcd=body(-112,-187,224,374,32,17,dark,side)+
    rect(-111,-187,222,167,7,glass,black,2)+peaks(-104,-181,208,155,day)+cover(-111,-187,222,167,7)+
    rect(-103,-13,206,62,12,"#252931",black,2)+ring(0,16,28,"@gold",black,2)+
    ring(0,16,22,side,"#edf1d9",1)+ring(-1,13,14,ivory)+ring(-5,7,4,white)+
    rep(2,j=>rep(3,i=>move((43+i*17)*(j===0?-1:1),16,line("M-3 -7L4 0L-3 7","#bcc7c6",3),j*180)));
  const keys=rep(3,j=>rep(10,i=>rect(-104+i*21,57+j*23,19,21,5,ivory,warm,1)+
    rect(-97+i*21,65+j*23,4,4,1,"#767b7d")))+
    rect(-50,126,100,19,4,ivory)+rep(4,i=>rect([-104,-78,54,80][i],126,24,19,4,ivory));
  scene("lilygo-t-deck-h666",lcd+keys+grille(-32,168,9,1,8,1.7)+usb(8,195,.67),
    [.97,.12,-.26,.9],[318,223],[314,404,171,32,6]);
}
// Round breakout, square touch consoles and the tiny exposed T-QT board.
{
  const pcb=ring(6,17,158,"#14517c",black,2)+ring(0,7,158,steel)+
    rect(-48,133,102,36,8,"#0c598d",steel,1)+usb(6,174,1.8)+
    ring(0,0,157,side,"#262d36",2)+ring(0,0,149,glass,"#52636e",1.5)+
    ring(0,0,138,"@panel")+
    rep(60,i=>turn(i*6,line(`M0 -128v${i%5?4:12}`,i%5?"#5d707a":white,i%5?1.5:3.4)))+
    gauge(0,0,101,cyan,.78,-176,175,10)+gauge(0,0,83,"#fa613f",.5,-176,175,9)+
    gauge(0,0,68,yellow,.86,-176,175,7)+
    line("M-28 -21L0 0L51 -33",white,7)+line("M-6 -11L33 52",poppy,3)+ring(0,0,7,"@gold",white,1)+ring(0,0,149,"@shine");
  scene("waveshare-esp32-s3-touch-lcd-1-28",pcb,flip,[317,218],[310,374,199,36,9]);
}
{
  const core=body(-157,-152,314,304,26,52)+rect(-147,-142,294,284,17,glass,black,2)+
    recess(-124,-105,248,186,2)+rect(-124,-105,248,186,2,"@azure")+
    sun(-61,-48,21)+rect(1,-67,91,8,3,white)+rect(1,-48,64,5,2,"#b4d8ff")+
    spark(-101,5,198,52,teal,"#376189")+rep(3,i=>ring(-86+i*86,110,8,"none","#737d80",1.2))+
    cover(-147,-142,294,284,17)+usb(-48,176,1.2)+rect(82,169,31,11,4,side)+rect(85,171,24,7,3,poppy);
  scene("m5stack-core2-v1-1",core,[.96,-.26,.35,.8],[310,200],[330,376,211,41,-10]);
}
{
  const board=body(-106,-159,212,318,17,23,dark,side)+
    rep(2,i=>through(i?84:-84,-137,15)+ring(i?83:-83,110,18,steel,black,2)+ring(i?83:-83,110,11,"@gold",black,1))+
    rect(-45,-146,90,12,2,"#121619",steel,1.6)+grille(-32,-140,7,1,10,2)+
    rect(-99,-108,198,188,5,glass,black,2)+recess(-84,-99,168,168,0)+
    ring(0,-15,74,"@violet")+move(0,-15,rep(12,i=>turn(i*30,line("M0 -66v6",white,2)))+
    line("M-31 -20L0 0L39 -27",white,6)+line("M0 0L-5 54",yellow,2)+ring(0,0,5,yellow))+
    cover(-99,-108,198,188,5)+rect(-44,101,88,68,6,steel,"#474f52",1.5)+
    rep(2,i=>rect(-38+i*63,109,12,26,2,"#606969"))+usb(0,169,1.82)+
    rep(8,i=>rect((i%2?-85:82)+Math.floor(i/2)*3,145,2,6,0,"@gold"));
  scene("lilygo-t-qt-pro-h579",board,[1.03,-.18,.35,.96],[313,218],[330,394,180,36,-8]);
}
{
  const shell=body(-142,-142,284,284,31,95,ivory,warm,.65)+recess(-101,-101,202,202,4)+
    peaks(-101,-101,202,202,day)+cover(-103,-103,206,206,4)+
    rep(2,i=>rect(-48+i*119,176,36,29,8,warm,"#888e8e",2)+
      rect(-49+i*119,172,34,28,8,ivory))+
    ring(29,187,3.5,black)+rect(166,6,14,51,5,side);
  scene("waveshare-esp32-s3-touch-lcd-1-54-en",shell,[.93,.34,-.61,.73],[320,181],[321,383,199,44,9]);
}
{
  const shell=rect(-193,43,302,177,20,steel,black,1)+screw(-181,195,9)+screw(96,195,9)+
    body(-132,-135,264,262,24,88,"@nickel","@alloy",-.49)+
    rect(-119,-122,238,238,19,glass,black,1.5)+recess(-102,-82,204,153,4)+
    gauge(-3,-9,56,teal,.74)+line("M-36 0h16l11 -26 11 33 12 -15 14 0",cyan,4)+
    rep(3,i=>rect(-48+i*35,43,25,4,2,[teal,teal,"#536675"][i]))+cover(-119,-122,238,238,19)+
    screw(-119,160,6)+screw(80,160,6)+lamp(-89,160)+
    line("M-9 168C69 248 211 221 222 153C234 84 202 42 252 24","#11181c",15)+
    line("M-9 164C69 244 211 217 222 149C234 80 202 38 252 20","#566165",2,.75)+
    move(-10,169,rect(-29,-19,64,42,9,side,black,2)+rep(5,i=>rect(1+i*8,-17,6,38,2,dark,black,1)),51);
  scene("m5stack-toughc5-k162",shell,[.93,-.32,.46,.76],[301,193],[311,376,223,41,-11]);
}

// Panel studies. Different PCB margins, mounts, aspect ratios and custom interfaces.
{
  const bezel=body(-231,-140,462,280,7,15,"@nickel",side)+
    rect(-217,-139,434,278,3,glass,black,1.5)+
    rep(4,i=>screw(i%2?224:-224,i<2?-130:130,5.5));
  const plot=recess(-201,-120,402,240,3)+
    rect(-179,-93,137,11,4,white)+rect(-179,-74,92,5,2,"#87aabc")+
    rep(3,i=>rect(87+i*33,-91,25,10,4,[teal,cyan,cobalt][i]))+
    spark(-178,-40,352,92,teal,"#1a706f")+
    rep(30,i=>rect(-178+i*12,76,7,9+Math.round((1+Math.sin(i*2.36))*7),2,i%3?cyan:cobalt))+
    cover(-217,-139,434,278,3);
  scene("elecrow-crowpanel-advance-7",bezel+plot,[.97,-.18,.29,.87],[316,221],[334,370,259,44,-9]);
}
{
  const frame=body(-115,-83,232,225,17,40,dark,side)+
    body(-164,-164,328,328,8,17,glass,side)+recess(-139,-139,278,278,1);
  const app=rect(-139,-139,278,278,1,"@azure")+sun(84,-84,20)+
    rect(-117,-105,92,13,3,white)+rect(-117,-82,67,6,2,white,null,1,.61)+
    checker(-118,-39,121,79,["#4797f4","#fa8858","#218293","#2f5288"])+cover(-164,-164,328,328,8);
  scene("guition-esp32-4848s040c-i",frame+app,[.93,.18,-.27,.84],[321,210],[315,374,204,37,9]);
}
{
  const card=body(-195,-118,390,236,10,17,"@lime","@brass")+
    mounts(180,104,9)+rep(5,i=>rect(-187,-51+i*23,13,14,2,steel,black,.8))+
    rect(165,-36,29,73,2,side)+grille(172,-26,2,6,10,2.5)+
    rect(-162,-117,324,234,3,glass,black,1.6)+recess(-143,-105,286,210,2);
  const audio=wave(0,-14,2.15,cyan)+rect(-98,69,183,5,2,"#38464a")+
    rect(-98,69,99,5,2,teal)+ring(0,72,6,white)+cover(-163,-117,325,234,3);
  scene("guition-jc2432w328c",card+audio,[1.01,-.23,.34,.91],[314,216],[329,364,218,43,-10]);
}
{
  const card=body(-205,-124,410,248,4,18,dark,side)+
    rep(4,i=>move((i%2?1:-1)*216,i<2?-112:112,ring(0,0,16,side,black,2)+ring(0,0,9,"#a7afa9",steel,2)))+
    rect(4,124,68,19,1,"@copper")+rep(9,i=>rect(8+i*7,126,2,16,0,"@gold"))+
    rect(-194,135,390,6,1,side)+recess(-191,-107,382,214,1);
  const poster=rect(-191,-107,382,214,1,"@violet")+
    path("M-191 107V-34Q-87 -21 6 107Z","@azure")+
    path("M-124 107Q-63 -32 33 -21Q134 -9 157 107Z","@ember")+
    ring(120,-54,44,yellow)+path("M-191 89L-89 13L35 107H-191Z","@ocean")+
    cover(-200,-121,400,242,2);
  scene("guition-jc4827w543r-i",card+poster,[.96,.2,-.37,.89],[324,219],[315,364,251,42,11]);
}
{
  const frame=body(-229,-144,458,288,7,17,"@lime","@brass")+
    mounts(220,135,6)+rect(-212,-136,424,272,4,glass,black,1.2)+
    rect(213,-41,16,53,2,dark)+grille(217,-32,2,6,7,1.7)+
    recess(-203,-122,406,244,2);
  const cards=rect(-186,-105,131,210,9,"@ocean")+
    sun(-122,-54,24)+rect(-162,1,86,12,3,white)+rect(-162,24,49,7,2,white)+
    rep(3,i=>rect(-162+i*31,74,21,8,2,[teal,yellow,poppy][i]))+
    checker(-37,-104,115,108,["#39427a","#40315f","#1d564e","#294060"])+cover(-212,-136,424,272,4);
  scene("guition-esp32-8048s070c",frame+cards,[.94,-.14,.35,.83],[314,221],[333,365,253,39,-8]);
}
{
  const lcd=body(-129,-179,258,358,8,17,glass,side)+recess(-106,-157,212,314,1)+
    rect(-89,-133,65,12,4,white)+rect(-89,-108,95,6,3,"#a1bfcc")+sun(59,-117,16)+
    checker(-90,-64,94,80,["#3656c3","#29335a","#493567","#2b364d"])+
    rect(-88,102,175,31,12,"#34445b")+rect(-83,107,84,21,8,teal)+ring(-69,117,6,white)+
    cover(-126,-178,252,355,4);
  scene("wireless-tag-wt32-sc01-plus",lcd,[.99,-.19,.21,.92],[317,220],[333,390,182,37,-10]);
}
{
  const panel=body(-217,-151,434,302,10,19,glass,side)+recess(-183,-110,366,220,2)+
    rect(-183,-110,366,220,1,ivory)+rect(-156,-89,95,11,2,black)+
    rect(88,-86,66,6,3,"#a0a8a6")+line("M-159 -59H159","#c3c9c9",2)+
    rep(3,i=>move(-108+108*i,9,
      gauge(0,0,42,[cobalt,"#149e8d",poppy][i],[.77,.55,.3][i],-136,136,8,"#c7cdcf")+
      turn([79,8,-49][i],line("M0 -27V0",black,3))+ring(0,0,4,black)+
      rect(-21,59,42,6,2,"#687275")))+cover(-214,-148,428,296,9);
  scene("wireless-tag-wt32p4c5-43s",panel,flip,[323,220],[310,368,250,44,8]);
}
// The paper displays have a different palette, housing and purpose from one another.
{
  const board=body(-202,-156,404,312,6,14,"#6d428f","#30183e")+
    mounts(194,149,5)+rep(2,i=>rect(i===0?-198:193,149,6,30,2,steel))+
    rect(-189,-145,378,289,3,black,"#999c98",1.3)+
    rect(-177,-135,354,268,2,paper)+peaks(-167,-125,334,210,mono)+
    rep(4,i=>rect(-164+i*84,99,71,7,1,i===0?black:"#7d8278")+
      rect(-164+i*84,113,43,4,1,"#99a09b"));
  scene("soldered-inkplate-6",board,[.96,.24,-.42,.75],[320,218],[303,379,248,43,13]);
}
{
  const monitor=body(-221,-145,442,290,11,31)+
    rect(-199,-122,398,244,2,paper,"#b6bcb6",3)+
    peaks(-185,-109,234,218,sunrise)+
    rect(65,-107,117,15,2,black)+rep(7,j=>rep(5,i=>rect(65+24*i,-73+24*j,17,17,2,
      (i===2&&j===1)||(i===4&&j===4)?poppy:(i+j)%4?"#c6c9bc":"#262c28")))+
    rect(65,99,116,9,2,"#e5aa28");
  scene("trmnl-bwry-white",monitor,[.98,-.16,.2,.9],[315,215],[330,378,264,39,-8]);
}
{
  const reader=rect(-31,-225,62,31,8,"none",steel,6)+
    body(-115,-203,230,406,5,16,"@lime","@brass")+
    rect(-105,-189,210,351,2,paper,"#ae9b44",1.8)+
    rect(-92,-174,185,26,2,black)+rect(-78,-163,83,5,2,white)+
    rect(-81,-133,73,8,2,black)+rect(29,-131,55,5,2,"#888d81")+
    peaks(-84,-108,168,112,mono)+rep(8,i=>rect(-83,20+14*i,i===7?84:i===0?133:165,4,1,i?"#818478":black))+
    rep(5,i=>rect(-88+i*39,176,25,4,2,"#ac8a1f"))+usb(0,212,.64);
  scene("lilygo-t5-e-paper-basic-h822",reader,[.94,.16,-.26,.87],[326,237],[305,409,163,34,7]);
}

// The three sizes have different panel footprints and button counts.
const miniWidgets = [
  spark(-52,-87,104,78)+rect(-52,-114,37,5,2,white)+rect(-52,19,104,32,9,"#24605d")+
    ring(-32,35,8,teal)+rect(-16,32,51,5,2,white)+rect(-52,69,104,19,8,cobalt),
  gauge(0,-52,48,"#b281ff",.72,-144,144,7)+wave(0,-58,.63,cyan)+
    rect(-51,19,102,6,2,"#827bba")+rect(-51,34,65,4,1,"#939dbd")+
    ring(0,78,23,"@violet","#9c92ca",2)+ring(0,78,9,white),
  sun(0,-49,18)+rect(-34,-2,68,9,3,white)+rect(-26,16,52,4,2,"#8ec6de")+spark(-36,36,72,35,cyan),
  rep(3,i=>move(0,-56+i*53,ring(-27,0,10,[teal,cyan,poppy][i])+
    rect(-7,-6,39,6,2,white)+rect(-7,6,29,3,1,"#759abf"))),
  rect(-22,-49,44,6,2,yellow)+spark(-25,-24,50,36,yellow,"#83452d")+rect(-22,37,27,5,1,white),
  ring(0,-20,24,"none",cyan,3)+line("M-13 -32L13 -8",white,2)+ring(8,-13,5,teal)+
    rect(-21,26,42,5,1,cyan)+rect(-21,38,31,3,1,white),
];
for (let i=0;i<6;i++) {
  const size=Math.floor(i/2),nrf=Boolean(i%2);
  const w=[170,124,93][size],h=[286,216,175][size];
  const W=[206,201,169][size],H=[381,346,293][size];
  const top=-H/2+6,y=top+h/2,base=H/2-35,round=size?3:21;
  const cols=size===2?12:14;
  const header=rep(2,j=>rep(cols,k=>{
    const Y=-H/2+17+k*((H-45)/(cols-1)),X=(j?1:-1)*(W/2-11);
    return ring(X,Y,5.1,steel)+ring(X,Y,3.3,"#78837e",black,.7);
  }));
  const keys=rep(size===1?3:2,k=>{
    const x=(k-(size===1?1:.5))*(size===1?44:83);
    return rect(x-12,base-12,24,24,3,steel,black,1.5)+ring(x,base,8,"#1a1e23")+ring(x-1,base-2,6,"#62696a");
  });
  const guts=body(-W/2,-H/2,W,H,13,15,dark,side)+header+
    (size===2?rep(12,k=>rect(W/2-3,-H/2+18+k*19,9,6,1,"@gold")):"")+
    rect(-20,top+h,40,22,1,"@copper")+
    rep(10,j=>rect(-17+j*3.6,top+h+3,1.7,16,0,"@gold"))+
    rep(2,j=>screw((W/2-26)*(j?1:-1),H/2-11,5))+
    keys+(size===1?"":rect(-12,base-12,24,24,1,"@gold",steel,1)+ring(0,base,3,black))+
    grille(-26,H/2-11,7,1,9,1.8);
  const panel=body(-w/2,top,w,h,round,13,glass,side)+
    rect(-w/2+7,top+10,w-14,h-20,Math.max(round-6,1),"@panel")+
    move(0,y,miniWidgets[i])+cover(-w/2,top,w,h,round);
  const id=`seeed-xiao-${nrf?"nrf52840":"esp32-s3"}-plus-${["1-47-touch","1-14","0-96"][size]}`;
  const sign=nrf?1:-1,s=[1,1.06,1.23][size];
  scene(id,group(`scale(${s})`,guts+panel),[.94,.32*sign,-.55*sign,.8],[320,223],[320-26*sign,394,202,40,sign*10]);
}

if (drawings.size!==data.length || data.some(({id})=>!drawings.has(id))) throw new Error("Check the expansion IDs.");
mkdirSync(output,{recursive:true});
for (const [id,svg] of drawings) {
  if (/NaN|undefined|Infinity/.test(svg)) throw new Error("Invalid illustration "+id);
  writeFileSync(new URL(id+".svg",output),svg);
}
