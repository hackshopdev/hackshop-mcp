// Generate original device illustrations with node scripts/directory-art/boards.mjs.
// Parts are laid out in board coordinates. These visual studies are not dimensioned drawings.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const records = JSON.parse(readFileSync(new URL("../../site/lib/directory-data/boards.json", import.meta.url), "utf8"));
const output = new URL("../../site/public/directory-art/", import.meta.url);
const pictures = new Map();
const definitions = new Map();
const count = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const q = n => Math.round(100*n)/100;
const fill = c => c.startsWith("@") ? "url(#" + c.slice(1) + ")" : c;
const paint = (c, stroke, width = 1, opacity = 1) => ' fill="' + fill(c) + '"' +
  (stroke ? ' stroke="' + fill(stroke) + '" stroke-width="' + width + '"' : "") +
  (opacity === 1 ? "" : ' opacity="' + opacity + '"') + '/>';
const box = (x,y,w,h,r,c,...p) => '<rect x="'+q(x)+'" y="'+q(y)+'" width="'+q(w)+'" height="'+q(h)+'" rx="'+q(r)+'"'+paint(c,...p);
const dot = (x,y,r,c,...p) => '<circle cx="'+q(x)+'" cy="'+q(y)+'" r="'+q(r)+'"'+paint(c,...p);
const path = (d,...p) => '<path d="'+d+'"'+paint(...p);
const line = (d,c,w=1,o=1) => path(d,"none",c,w,o);
const shell = (attr,s) => '<g '+attr+'>'+s+'</g>';
const group = (t,s) => shell('transform="'+t+'"',s);
const move = (x,y,s,rotation=0,k=1) => group('translate('+q(x)+' '+q(y)+') rotate('+rotation+') scale('+q(k)+')',s);
const use = (id,x,y,k=1,angle=0) => '<use href="#'+id+'" transform="translate('+q(x)+' '+q(y)+') rotate('+angle+') scale('+q(k)+')"/>';
const def = (id,body) => definitions.set(id,'<g id="'+id+'">'+body+'</g>');
const white="#f8faf9", black="#080e13", silver="#c1c9c9", brass="#d6a557", ink="#283132", ice="#9cf7f2";
function gradient(name, colors, angle=0) {
  const stops = colors.split(" ");
  definitions.set(name, '<linearGradient id="'+name+'" gradientTransform="rotate('+angle+' .5 .5)">'+
    count(stops.length, i=>'<stop offset="'+q(100*i/(stops.length-1))+'%" stop-color="#'+stops[i]+'"/>')+
    '</linearGradient>');
}
gradient("carbon","444d52 282e36 192026 303638 171a20",49);
gradient("black","20292d 484e50 292e34 10151a 30383e 171e24",14);
gradient("edge","11181d 333c41 1b2029 151a21 090e12 242c2e");
gradient("deep","112333 080e14 182932 0b171d",42);
gradient("chrome","8a9093 f5faf9 b9bbbb f6fcfa 747e84 b3bbbd 626d74",39);
gradient("steel","51585b bdc1c2 697478 484f54 d1d4d2 889196 606a6e");
gradient("silk","eff2ec d0d5d0 f6f9f6 a6aeb4",43);
gradient("silver","aab1b6 d5d8da c3c8cc 959b9f",56);
gradient("gold","946625 ffd788 c59144 fff4be dcaf63 87622e",32);
gradient("post","5a4227 c4914e fff5bb bb8033 7c5b30");
gradient("paper","e9e9df f5f5ef d9ddd8",45);
gradient("ceramic","f9ffff d3d9d9 fffef7 dbe0df",28);
gradient("blue","2d7197 114d7f 145691 113c69",37);
gradient("graphite","404449 1a2227 0d1318",52);
gradient("porcelain","f5efc4 eae1a5 d3c995",21);
gradient("oled","1e353d 0d171e 0f1d24 090e12",43);
gradient("aqua","ddfff7 65e4e5 569ccf",55);
gradient("copper","844514 db8432 fca531 d66e26 934b08",51);
for (const [id,blur] of [["ambient",11],["contact",4]]) {
  definitions.set(id,'<filter id="'+id+'" x="-45%" y="-55%" width="195%" height="220%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="'+blur+'"/></filter>');
}
def("via", dot(0,0,4.6,"@gold","#44331d",.7)+dot(0,0,2.8,"#11191a")+line("M-2.2 1 Q0 4 2.2 1","#88988e",.8));
def("screw",dot(.7,1.2,5.6,black)+dot(0,0,5.1,"@steel","#212529",.75)+dot(0,0,3.5,"#535958")+
  path("M-1-3 H1V-1H3V1H1V3H-1V1H-3V-1H-1Z","#10151a"));
def("darkbolt",dot(0,0,6.2,"#151a1e","#606567",1)+dot(-.2,-.2,4.7,"#30373b")+
  path("M-2.8 0L-1.4 -2.4H1.4L2.8 0L1.4 2.4H-1.4Z",black));
def("resistor",box(.8,1.2,10,4,1,"#050905",null,1,.46)+box(0,0,10,4,.6,"@chrome")+box(2,-.2,6,4.3,.5,"#292826"));
def("cap",box(.7,1,10,5,1,black,null,1,.34)+box(0,0,10,5,.7,"@chrome")+box(2,0,6,5,.6,"#b69d74"));
def("pin",box(0,0,7,7,1.5,"#222a2c",black,.8)+box(2,1,3,4,1,"@gold"));
def("led",box(-4,-2,8,4,.7,"@steel")+box(-2.7,-2,5.4,4,.8,"#c5faea","#8ab7ae",.7));
def("pad",box(0,0,3,9,.5,"@gold"));
def("leg",box(0,0,2.6,8,.5,"@chrome"));
def("micro",box(0,0,9,9,1.1,"#161b22","#656768",.5)+dot(2,2,.8,"#787b7e"));
def("coax",box(-8,-8,16,16,2,"@chrome",ink,1)+dot(0,0,7,"@gold")+dot(0,0,4,"#825b32")+dot(0,0,3,"#eeeece")+dot(0,0,1.4,"#9d7924"));

// Orthographic top, front and end planes. All raised parts share the same basis.
let X, Y, U, V, Z;
const at = (x,y,z) => [q(x*X+y*U),q(x*Y+y*V-z*Z)];
const matrix = (a,b,c,d,x,y,body) => group("matrix("+[a,b,c,d,x,y].map(v=>Math.round(v*10000)/10000).join(" ")+")",body);
const top = (z,body) => matrix(X,Y,U,V,0,-z*Z,body);
const front = (x,y,z,body) => matrix(X,Y,0,Z,...at(x,y,z),body);
const end = (x,y,z,body) => matrix(U,V,0,Z,...at(x,y,z),body);
const shadow = (shape,z=0,shift=0) => {
  const layer = (id,dx,dy,opacity) => shell('filter="url(#'+id+')" opacity="'+opacity+'"',move(dx,dy,top(z,shape)));
  return layer("ambient",9+shift,16+shift,.32)+layer("contact",3+shift/4,6+shift/4,.32);
};
function studio(id,w,d,h,angle,flatten,draw,maxWidth=485,maxHeight=365) {
  const a=angle*Math.PI/180;
  X=Math.cos(a); U=-Math.sin(a); Y=-U*flatten; V=X*flatten; Z=Math.sqrt(1-flatten*flatten);
  const center=at(w/2,d/2,h/2);
  const k=Math.min(maxWidth/(Math.abs(X*w)+Math.abs(U*d)),maxHeight/(Math.abs(Y*w)+Math.abs(V*d)+h*Z));
  const scene=box(0,0,640,480,0,"#aeb6af")+group("translate(320 234) scale("+k.toFixed(4)+") translate("+(-center[0])+" "+(-center[1])+")",draw());
  const needed=new Set();
  function include(s) {
    for(const [,name] of s.matchAll(/(?:url\(#|href="#)(\w+)/g)) {
      if(needed.has(name)) continue;
      if(!definitions.has(name)) throw new Error(name);
      needed.add(name);
      include(definitions.get(name));
    }
  }
  include(scene);
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 640 480" stroke-linecap="round" stroke-linejoin="round"><defs>'+
    [...needed].map(key=>definitions.get(key)).join("")+'</defs>'+scene+'</svg>\n';
  pictures.set(id,svg);
}

// Extrude the visible rim of a rounded rectangle before painting its upper face.
function solid(x,y,w,h,r,z,depth,face,wall="@edge",border="#8a9294",stroke=.9) {
  const points=[];
  for(const [i,cx,cy] of [[0,x+w-r,y+h-r],[1,x+r,y+h-r],[2,x+r,y+r],[3,x+w-r,y+r]]) {
    const n=r>=20?12:r>=5?5:3;
    for(let j=0;j<=n;j++) {
      const a=(i+j/n)*Math.PI/2;
      points.push(at(cx+r*Math.cos(a),cy+r*Math.sin(a),z+depth));
    }
  }
  const xp=points.map(p=>p[0]);
  const first=xp.indexOf(Math.max(...xp)), last=xp.indexOf(Math.min(...xp));
  const arc=points.concat(points).slice(first,(last<=first?last+points.length:last)+1);
  const rim=arc.concat(arc.slice().reverse().map(([u,v])=>[u,q(v+depth*Z)]));
  return path("M"+rim.map(p=>p.join(" ")).join("L")+"Z",wall,wall,.65)+top(z+depth,box(x,y,w,h,r,face,border,stroke));
}
const recess=(x,y,w,d,z,r=2)=>top(z,box(x+1,y+2,w+4,d+3,r,"#071217",null,1,.45));
const pads=(x,y,n,step=12,k=1,vertical=false)=>count(n,i=>use("via",x+(vertical?0:i*step),y+(vertical?i*step:0),k));
const caps=(x,y,n,step=12,rot=0,k=1)=>move(x,y,count(n,i=>use(i%3?"cap":"resistor",step*i,0,k)),rot);
const resistors=(x,y,n,step=8,k=.88)=>count(n,i=>use(i%4?"resistor":"cap",x,y+step*i,k));
const corners=(x,y,w,d,id="via",k=1.8)=>[[x,y],[x+w,y],[x,y+d],[x+w,y+d]].map(([u,v])=>use(id,u,v,k,23)).join("");
function chip(x,y,w,h,n=0,material="@carbon") {
  const spacing=(w-8)/n;
  return move(x,y,(n?count(n,i=>use("leg",3.5+i*spacing,-6,.85)+use("leg",3.5+i*spacing,h-1,.85)):"")+
    box(1.7,2,w,h,2,"#0b1014",null,1,.68)+box(0,0,w,h,2,material,"#07090c",.8)+
    line("M1 "+(h-2)+"V1H"+(w-2),"#bcc0bd",.8,.45)+dot(4.5,4.5,1.6,"#777c7a"));
}
function traces(x,y,n,run=32,delta=15,material="#8ba69f",spacing=4) {
  return count(n, i=>{
    const u=q(x+i*spacing), turn=q(y+run+i*1.5);
    return line("M"+u+" "+y+"V"+turn+"l"+delta+" "+Math.abs(delta)+"v8",material,.92,.45) +
      dot(u+delta,turn+Math.abs(delta)+8,1.25,material,null,1,.67);
  });
}
function button(x,y,z,light=false){
  return recess(x-10,y-10,20,20,z)+solid(x-10,y-10,20,20,2,z,6,"@chrome","@edge",ink)+
    top(z+6,dot(x,y,7,black)+dot(x,y-1,6,light?"@ceramic":"@black","#545759",.6)+
    corners(x-7.6,y-7.6,15.2,15.2,"darkbolt",.24));
}
function usbC(x,y,z){
  return recess(x,y,32,44,z,3)+solid(x,y,32,44,4,z,14,"@chrome","@steel",silver)+
    end(x-.2,y+1,z+14,box(0,0,42,14,6,"@chrome",ink,1)+box(2,1.8,38,10.6,5,black)+
      box(8,6.3,27,2.2,.8,"#697072")+count(10,i=>box(10+i*2.25,6.3,1,1,.4,brass)))+
    top(z+14,box(x+12,y+6,13,3,1,"#636a6e")+box(x+12,y+35,13,3,1,"#636a6e")+
      line("M"+(x+5)+" "+(y+3)+"v38",white,1.25,.72));
}
function goldRing(x,y,z,size=10){
  return solid(x-size,y-size,2*size,2*size,size,z,10,"@gold","@post","#e6bf6e")+
    top(z+10,dot(x,y,size*.68,"@post")+dot(x,y,size*.53,"#ece9d9")+dot(x,y,size*.2,"#53391e"));
}
function ribbon(x,y,z,w,n){
  return solid(x,y,w,16,1.5,z,5,"@ceramic","@steel","#696f71")+
    top(z+5,box(x+4,y+2,w-8,8,.9,black)+count(n,i=>box(x+6+i*(w-12)/n,y+10,1.5,5,.3,brass)));
}
function display(x,y,w,h,z,light=false) {
  return top(z,box(x,y,w,h,4,light?"@paper":"@oled",light?"#b9bcb6":"#464f55",1.35)+
    path("M"+(x+3)+" "+(y+2)+"h"+(w*.6)+"l"+(-w*.32)+" "+(h-4)+"H"+(x+3)+"Z",white,null,1,.045));
}
function graph(x,y,w,h,c,levels=[.6,.42,.56,.35,.39,.1,.32,.7,.54,.84,.74,.9]) {
  const data=levels.map((v,i)=>[q(i*w/(levels.length-1)),q(h-v*h)]);
  const last=data.at(-1);
  return move(x,y,line("M0 0H"+w+"M0 "+(h/2)+"H"+w+"M0 "+h+"H"+w,c,.9,.26)+
    line("M"+data.map(p=>p.join(" ")).join("L"),c,2.8)+dot(...last,4.2,c));
}
function sun(x,y,r,c) {
  return move(x,y,dot(0,0,r,"none",c,2.8)+count(8,i=>move(0,0,line("M0 "+(-r-4)+"v-5",c,2.6),i*45)));
}


// Two generations of WiFi LoRa 32. The V3 has an exposed clear cover and
// header tails; the larger V4 screen sits inside a four-fastener black guard.
for(const newer of [true,false]) {
  const id=newer?"heltec-wifi-lora-32-v4-r8":"heltec-wifi-lora-32-v3";
  const surface=newer?10:34;
  studio(id,380,190,surface+42,newer?-23:-31,.72,()=>{
    const pcb=newer?"@graphite":"@ceramic";
    const z=surface;
    let s=shadow(box(0,0,380,190,13,black))+
      (!newer?top(0,count(18,i=>box(20+i*20,170,9,11,2,"@steel")))+front(20,178,z,
        count(18,i=>box(i*20,0,4.6,z,1,"@steel",ink,.6)+box(-2+i*20,1,9,10,1,"@black"))):"")+
      solid(0,0,380,190,13,z-10,10,pcb,newer?"#43483a":"#c9b785",newer?"#727e70":"#f6fcfb")+
      top(z,pads(21,12,18,19.8,1.24)+pads(21,178,18,19.8,1.24)+
        traces(52,21,7,30,14,"#849897")+traces(76,92,7,17,-16,"#94948e")+
        chip(64,71,35,47,7)+chip(95,34,18,16,3)+caps(56,49,4)+caps(55,136,5)+
        resistors(41,67,8)+resistors(106,72,7)+use("led",60,121)+use("led",47,36)+
        count(5,i=>use("micro",97+48*i,147))+box(122,33,222,126,6,"#11191d",null,1,.48))+
      button(21,39,z,true)+button(21,149,z,true)+usbC(-9,73,z)+
      (newer?top(z,use("coax",73,151)+use("coax",78,34))+ribbon(301,25,z,42,9):
        goldRing(63,147,z,9)+top(z,use("coax",87,148)))+
      solid(126,29,225,132,5,z,14,"@black","@edge","#686f6d")+
      top(z+14,box(184,145,86,14,1,"@copper")+count(16,i=>box(193+i*4,145,1,11,0,"#fab554")))+
      solid(119,21,236,148,newer?11:6,z+14,20,newer?"@black":"@silk",newer?"@edge":"@silver",newer?"#595f60":"#ffffff")+
      top(z+34,box(134,34,207,122,6,"@deep",newer?"#323b44":"#a4b4b9",2)+
        (newer?corners(130,31,214,128,"darkbolt",1.01):
          line("M125 160V27H348",white,2,.9)+line("M351 40V162H151","#d9dbdf",1,.88)))+
      display(148,45,178,100,z+34);
    if(newer) {
      s+=top(z+34,box(164,62,47,20,3,"none",ice,2)+box(212,68,4,8,1,ice)+
        count(3,i=>box(168+i*11,66,8,12,1,ice))+
        count(4,i=>box(280+i*8,79-i*5,5,6+i*5,1,ice))+
        graph(163,95,145,34,ice));
    } else {
      s+=top(z+34,graph(166,65,136,61,"#a0dcf2",[.52,.54,.45,.51,.9,.12,.88,.48,.56,.5,.54])+
        path("M145 36H225L190 154H145Z",white,null,1,.081)+line("M140 39H333",white,1,.43));
    }
    return s;
  });
}

studio("heltec-vision-master-e290",445,186,37,-19,.78,()=>{
  const z=33;
  return shadow(box(0,0,445,186,9,black))+
    solid(0,0,445,186,9,0,11,"@carbon","@edge",ink)+
    top(11,box(4,7,437,172,6,"#20252b",silver,.6)+
      box(11,65,41,58,2,"@copper")+caps(80,163,6)+caps(240,165,3))+
    solid(22,3,401,180,4,11,21,"@ceramic","@steel",white)+
    display(50,15,353,156,z,true)+
    top(z,box(35,65,7,58,1,"#c0c1b7")+sun(105,76,22,"#323e42")+
      line("M67 125H141M76 136H132M77 147H105M159 33V152",ink,2,.51)+
      graph(184,37,189,69,ink)+
      count(13,i=>box(181+i*15,145-[18,14,9,13,18,27,27,17,12,15,28,29,11][i],9,[18,14,9,13,18,27,27,17,12,15,28,29,11][i],1.5,"#54605c")))+
    top(11,corners(10,13,425,160,"screw",1.42)+use("led",433,47,1.35))+
    front(134,185,10,box(0,0,38,11,3,"@steel")+box(4,2,30,7,2,black)+box(86,0,17,8,1,silver));
});

studio("heltec-wireless-paper",356,202,58,-26,.77,()=>{
  let s=shadow(box(3,3,350,196,7,black))+
    solid(0,0,356,202,7,0,6,"@silk","@steel",white)+
    top(6,box(9,8,338,184,6,"#e8eee8",silver)+chip(95,29,45,61)+caps(50,175,13)+caps(50,13,9))+
    solid(31,26,294,146,4,6,13,"@ceramic","#b1b3ac",white)+
    top(19,box(6,75,63,49,3,"@copper")+count(9,i=>box(9,81+i*4,54,1,0,"#f8c16c")))+
    solid(34,22,287,152,3,20,9,"@ceramic","@silver",white)+display(52,31,257,132,30,true);
  s+=top(30,box(64,43,232,23,3,ink)+dot(77,54,5,white)+dot(94,54,5,"#8e9b9a")+
    box(71,86,55,51,5,"none",ink,3)+line("M81 97H117M82 111L94 123L114 99",ink,3)+
    count(12,i=>box(149+12*i,86,7,45,2,i<8?ink:"#b7bdb8"))+
    line("M150 141H284",ink,2));
  for(const x of [13,343])for(const y of [13,189]) {
    s+=solid(x-7,y-7,14,14,7,5,35,"@gold","@post",brass);
  }
  s+=top(40,box(0,0,356,202,8,"#e5f8fb",white,1.5,.14)+box(1,1,354,200,7,"none","#fffffc",1.3,.8)+
    path("M8 3H97L20 196H5Z",white,null,1,.14));
  for(const x of [13,343])for(const y of [13,189]) {
    s+=goldRing(x,y,40,9)+top(50,use("screw",x,y,.95));
  }
  return s;
});

function timer(x,y,r,color,filled=.62) {
  return move(x,y,count(32,i=>move(0,0,box(-2,-r,4,7,1.6,i<32*filled?color:"#505c62"),i*360/32))+
    dot(0,0,4,color)+line("M0 0L"+q(r*.4)+" "+q(-r*.53),color,3.5));
}

studio("lilygo-t-embed-cc1101-k230",445,175,54,-24,.82,()=>{
  const outline=box(0,0,445,175,87,black);
  let s=shadow(outline)+solid(0,0,445,175,87,0,37,"@silk","@steel","#f8fdf9",1.4)+
    top(37,box(6,6,433,163,81,"#8c9696","#b7c3c6",2)+box(11,11,423,153,76,"@carbon","#606b70",1.4)+
      caps(61,25,14)+caps(47,143,13)+resistors(39,64,7)+chip(29,68,22,28)+
      traces(317,35,6,16,29)+traces(245,99,9,13,18)+
      box(58,42,41,87,2,"@copper")+corners(60,34,211,109,"screw",1.2)+
      count(3,i=>dot(29,88+i*11,3,i===0?"#ef7960":"#ded5bd")))+
    solid(71,26,214,123,6,37,7,"@black","@edge",silver)+display(81,37,194,102,45)+
    top(45,timer(138,88,36,"#8bf8db")+
      count(3,i=>box(193,60+23*i,59-i*6,11,5,i===0?"#ffac69":"#8997a5")))+
    top(46,box(3,3,439,169,83,"#ebffff",white,2,.1)+
      line("M18 116C-2 51 49 7 96 7H355C414 7 447 54 435 110",white,2.2,.68)+
      path("M63 18H161L100 155H69Q21 145 16 88Q17 46 63 18Z",white,null,1,.093));
  s+=solid(292,22,131,131,65.5,38,12,"@edge","@edge",silver,2)+
    top(50,count(36,i=>move(357.5,87.5,
      line("M-1 -62V-56",i%3?"#919a9c":"#ffb899",i%3?1.2:4,.88),10*i))+
      dot(357.5,87.5,51,"@steel","#9da8ac",1)+dot(357.5,87.5,47,"@black",black,2)+
      count(12,i=>move(357.5,87.5,line("M0 -40V-26","#10161d",4),30*i))+
      dot(357.5,87.5,21,"@steel",black,1.5)+dot(357.5,87.5,17,"@edge",white,.65));
  return s;
});

studio("lilygo-t-echo",190,414,51,17,.885,()=>{
  const body=box(6,214,178,199,20,black)+box(65,165,117,92,13,black)+box(104,0,45,201,18,black);
  return shadow(body)+
    top(1,box(103,0,44,188,18,"@black","#1a2025",1.2)+
      count(4,i=>box(103,14+i*6,44,2,1,i%2?"#4b555a":"#171d22"))+
      line("M112 33V148","#c8d2d3",1.6,.3)+box(98,146,54,47,6,"@black",black)+
      box(94,172,62,18,4,"@carbon",black))+
    solid(15,218,168,192,17,0,40,"@carbon","@edge","#12191b")+
    solid(68,174,115,92,14,0,40,"@carbon","@edge","#2d343c")+
    top(40,box(68,202,115,61,2,"@carbon")+
      box(86,188,80,39,6,"#11171c","#434c50",1.4)+
      count(6,i=>box(99+i*10,199,4,17,1,"#303d44"))+
      corners(27,236,143,157,"darkbolt",1.18)+box(33,247,132,136,10,"@edge","#606666"))+
    display(42,255,114,118,42,true)+
    top(42,move(43,257,
      count(7,i=>line("M2 "+(18+i*14)+"Q34 "+(i*10-4)+" 54 "+(i*11+20)+"T109 "+(i*8+25),"#939d91",1.1,.81))+
      path("M9 96L21 69L38 81L66 58L80 72L96 47","none",ink,4)+
      path("M95 53Q70 25 95 20Q120 25 95 53Z",ink)+dot(95,33,5,white)+dot(9,96,5,ink)))+
    end(14,255,31,box(0,0,41,22,4,"#333940",black)+line("M6 5H34","#666a6d",1))+
    top(40,dot(126,401,4,"#91cfba"));
},470,390);


// T-Beam Supreme, with the display and header strips at the antenna end.
studio("lilygo-t-beam-supreme",477,139,48,-29,.79,()=>{
  const plate=box(0,0,422,139,9,black);
  const socket=box(401,8,40,38,3,"@steel",ink,.8)+box(417,12,20,30,1.5,"@gold",ink,.8)+
    box(436,13,38,28,2,"@gold","#986e3b",.8)+box(437,10,10,34,1,"@gold",ink,.7)+
    count(8,i=>box(449+i*3,13,1.7,28,.6,"@post","#684a29",.45))+
    line("M441 16H472",white,1.3,.8);
  return shadow(plate+box(412,10,62,37,2,black))+
    solid(2,3,417,134,10,0,14,"@black","@edge","#4a5357")+
    solid(0,0,422,139,9,14,7,"@graphite","#535447","#838885")+
    top(21,corners(11,11,399,117,"screw",1.3)+traces(65,24,15,37,15)+traces(155,31,16,46,-22)+
      caps(38,18,8)+caps(42,98,6)+caps(119,117,10)+resistors(38,42,5)+resistors(113,50,7)+
      chip(130,35,38,40,7)+chip(122,86,27,21,4)+chip(177,86,47,31,8)+use("coax",49,114,.88)+
      use("coax",162,92,.89)+use("led",35,95)+use("micro",85,113)+use("micro",97,113)+
      pads(260,9,13,11.5,1)+pads(260,130,13,11.5,1)+socket)+
    usbC(-5,38,21)+solid(51,28,58,63,2,21,10,"@silver","@steel",silver)+
    top(31,box(55,32,50,55,3,"@chrome","#7a8283",1)+dot(63,39,2.1,"#a69278"))+
    solid(178,9,61,70,3,21,7,"@steel","@edge",silver)+
    top(28,box(181,14,54,60,2,"@silver",white,.85)+box(184,15,8,58,1,"#abb0af"))+
    solid(245,18,163,104,4,21,17,"@steel","@edge","#848c8e")+
    top(38,box(247,20,159,100,3,"@graphite",ink)+line("M248 119H405","#6a7571",1.3))+
    display(254,26,144,88,38)+
    top(38,graph(266,49,119,50,ice)+count(4,i=>box(266+i*7,40-i*2,4,2+i*2,.5,ice))+
      box(363,35,20,7,1,"none",ice,1.4)+box(365,37,13,3,.5,ice)+box(384,37,1.7,3,0,ice))+
    button(74,126,21)+button(105,126,21)+
    front(181,136,20,count(3,i=>box(i*28,0,21,14,1.9,"@steel",ink)+box(3+i*28,3,15,8,1,"#171f21")));
});

// Fifteen separate key lenses, each with its own generic control glyph.
const apricot="#ffbc86", mist="#bcaaf7";
const marks=[
  path("M-8-14L15 0L-8 14Z",ice),
  box(-10,-12,7,24,1,white)+box(3,-12,7,24,1,white),
  box(-11,-11,22,22,3,apricot),
  count(7,i=>box(-17+i*5,-[5,10,6,15,11,4,8][i],3,[10,20,12,30,22,8,16][i],1.5,ice)),
  sun(0,0,7,white),
  path("M8-12A14 14 0 1 0 12 10A15 15 0 0 1 8-12",mist),
  dot(0,0,14,"none",white,2.5)+line("M0 -9V0L7 5",white,2.7),
  path("M-15-5H-9L-2-11V11L-9 5H-15Z",ice)+line("M4-5Q9 0 4 5M10-10Q20 0 10 10",ice,2.7),
  box(-16,-10,32,22,4,"none",white,2.7)+box(-7,-14,14,4,1,white)+dot(0,1,6,"none",white,2.7),
  count(3,i=>box(-13,-10+i*9,26,3,1,apricot)+dot(i%2?-6:5,-8.5+i*9,4,apricot)),
  line("M-13 0L-4 9L14-9",ice,5),
  timer(0,0,17,white,.75),
  count(4,i=>box(-13+i*7,8-i*6,5,6+i*6,1.3,mist)),
  box(-5,-14,10,17,5,white)+line("M-10-1Q-10 9 0 9T10-1M0 9V14M-5 14H5",white,2.6),
  dot(0,0,14,"none",apricot,2.4)+dot(0,0,8,apricot),
];
studio("elgato-stream-deck-module-15-classic",391,248,44,-19,.74,()=>{
  let s=shadow(box(0,0,391,248,6,black))+
    solid(4,6,382,236,6,0,12,"@carbon","@edge","#546262")+
    solid(0,0,391,248,4,12,5,"@graphite","@steel","#7c8184",1.3)+
    top(17,corners(8,8,375,232,"darkbolt",.77));
  for(let row=0;row<3;row++) for(let col=4;col>=0;col--) {
    const x=16+col*73, y=17+row*73;
    s+=top(17,box(x-2,y-2,71,71,10,black,"#4f5659",.85))+
      solid(x+1,y+1,65,65,9,17,19,"@steel","@black","#757b7d",1)+
      solid(x+2.5,y+2.5,62,62,9,36,4,"@carbon","@edge","#777f83",1.2)+
      top(40,move(x,y,box(5,5,57,57,8,"@oled",black,1.3)+move(33.5,33.5,marks[row*5+col])+
        path("M6 15Q6 6 15 6H55L31 61H14Q6 61 6 53Z",white,null,1,.072)+
        line("M6 27V14Q6 6 15 6H48","#f6faff",1.4,.35)));
  }
  return s;
});

// A finned aluminum reComputer enclosure, viewed from the carrier's I/O face.
function pairedUsb(x,y,w=47) {
  return move(x,y,box(0,0,w,57,2,"@chrome",black,1)+
    count(2,i=>move(4,4+i*27,box(0,0,w-8,21,1,black)+box(2,8,w-12,10,1,"#2c79ac")+
      box(2,7,w-12,3,.45,"#6fbaee")+count(4,j=>box(5+j*8,12,3,5,.4,"#b7a066")))));
}
function network(x,y) {
  return move(x,y,box(0,0,56,54,1.3,"@steel","#11171c",1.5)+
    path("M6 5H50V37H40V43H35V48H21V43H16V37H6Z",black,"#abaeae",1.2)+
    box(4,43,8,5,1,"#9ab66f")+box(44,43,8,5,1,"#d9a457")+
    count(8,i=>box(12+i*4.15,7,1.9,11,1,"@gold")));
}
function typeC(x,y,k=1){
  return move(x,y,box(0,0,38,16,8,"@chrome",black,1.8)+box(2,2,34,12,6,black)+
    box(8,6,22,4,2,"#60676c")+count(8,i=>box(10+i*2.5,6,1.2,1,0,brass)),0,k);
}
const hdmi=(x,y)=>move(x,y,path("M0 0H54V15L46 23H8L0 15Z",black,"@chrome",2.2)+
  box(8,7,38,5,.5,"#787b7e")+count(12,i=>box(10+i*3,8,1.5,3,0,brass)));
studio("seeed-recomputer-j4012",355,319,154,-27,.49,()=>{
  let s=shadow(box(3,0,350,318,13,black),0,6)+
    solid(17,12,321,293,14,0,19,"@black","@graphite",black)+
    solid(0,0,355,319,13,19,46,"@black","@graphite",black)+
    solid(0,0,355,319,13,65,58,"@graphite","@carbon","#565f63",1.1)+
    end(0,6,109,box(0,0,307,88,8,"@carbon","#555e61",1.4)+
      line("M0 44H305",black,1.7)+count(20,i=>box(45+i*11.3,59,6,17,3,"#12171c"))+
      corners(15,13,277,60,"darkbolt",.91))+
    front(0,319,123,box(10,3,335,96,9,"@black","#717577",1.5)+box(22,11,311,80,7,"@graphite","#060c0f",1.25)+
      use("darkbolt",21,50)+use("darkbolt",335,50)+
      dot(47,49,14,black,"#74797a",1.4)+dot(47,49,10,"#11191d","#383e3f",1)+dot(47,49,3.3,"@gold")+
      network(71,23)+pairedUsb(137,21)+pairedUsb(191,21)+hdmi(250,40)+typeC(256,19,.8)+
      dot(316,52,2.7,ice)+box(251,72,54,4,1,"#0a1014","#6c7376",.7));
  for(let i=22;i>=0;i--) {
    const x=8+i*14.95;
    s+=solid(x,3,6.3,313,2,123,29,"@carbon","@edge","#5c6466",.74)+
      top(152,line("M"+(x+.8)+" 5v309","#a2a4a5",.8,.58));
  }
  return s;
},485,369);

studio("arduino-portenta-h7",430,170,33,-28,.8,()=>{
  const mask=box(0,0,430,170,10,black);
  const land=move(177,40,count(21,i=>use("leg",4+i*3.7,-4,.65)+use("leg",4+i*3.7,83,.65)+
    use("leg",-3,5+i*3.7,.65,-90)+use("leg",83,5+i*3.7,.65,-90)));
  return shadow(mask)+solid(0,0,430,170,10,0,9,"#242331","#373635","#555462",1.3)+
    top(9,pads(88,10,21,13,.92)+pads(88,160,21,13,.92)+corners(13,13,404,144,"via",1.76)+
      traces(105,18,10,21,14,"#646269")+traces(245,57,11,53,14,"#656667")+
      traces(76,89,8,21,-14,"#716969")+traces(312,37,8,35,12,"#6e6967")+
      land+chip(178,39,86,86)+chip(284,31,55,54)+chip(282,97,64,40)+
      chip(112,42,27,30,5)+chip(98,90,24,24,4)+chip(133,100,28,21,4)+chip(48,65,26,24,4)+
      caps(144,22,10,12,0,.78)+caps(177,136,13,11.4,0,.87)+resistors(163,39,11,7.7,.78)+
      resistors(268,39,10,9,.7)+resistors(141,36,5)+resistors(77,67,7)+resistors(35,60,8)+
      use("coax",401,73)+use("led",94,40)+use("led",94,49)+use("micro",80,51)+
      use("via",381,100,1.45)+use("via",381,115,1.45)+
      count(3,i=>box(413,80+i*9,12,6,1,"@gold"))+
      box(179,41,83,82,1,"none","#46464d",1.4)+dot(186,46,2.4,"#949598"))+
    solid(354,13,38,55,1.8,9,7,"@silver","@steel",silver)+
    top(16,box(356,15,34,51,2,"@chrome","#9ea4a6",.9))+
    usbC(-5,63,9)+ribbon(28,10,9,44,8)+ribbon(31,140,9,39,5)+
    solid(76,29,18,19,3,9,5,"@chrome","@steel",silver)+
    solid(79,32,12,12,6,14,7,"#71a4c8","#324654","#afcde2");
});


// Orange Pi O1 with the square heat spreader, stand-up header, and port bank.
studio("orange-pi-o1",342,313,66,-24,.66,()=>{
  const board=box(0,0,342,293,9,black);
  let s=shadow(board)+solid(0,0,342,293,9,0,8,"@blue","#112d43","#7f97ae",1.4)+
    top(8,corners(14,14,314,264,"via",2.4)+traces(43,29,10,35,24,"#50a3cb")+
      traces(251,42,16,117,-31,"#559ecb")+traces(107,124,20,26,25,"#75aacb")+
      traces(215,15,6,27,14,"#448fc5")+traces(107,29,8,40,13,"#3898c7")+
      chip(230,53,41,45)+chip(153,155,53,34)+chip(52,43,21,36,4)+chip(69,125,22,27,4)+
      chip(239,146,34,39,6)+chip(48,92,18,21,3)+chip(255,226,22,28)+caps(93,134,11)+caps(91,210,13)+
      caps(252,118,5)+caps(125,27,11,12,0,.72)+caps(181,193,13,10,0,.7)+resistors(218,42,10)+
      resistors(105,53,9)+resistors(78,41,9)+resistors(299,91,11)+resistors(136,156,6)+
      pads(38,273,13,11,.74)+pads(38,262,13,11,.74)+pads(182,12,6,16,1.08)+
      count(4,i=>use("led",246+i*13,16,.91))+use("coax",302,33)+use("coax",290,33))+
    ribbon(62,10,8,86,25)+ribbon(116,218,8,74,21)+
    solid(118,43,94,89,3,8,12,"@silver","@steel",silver)+
    top(20,box(122,47,86,81,4,"@silk",white,1.4)+dot(128,53,1.75,"#9caaaa"))+
    solid(279,48,47,50,1.8,8,7,"@chrome","@steel",silver)+
    solid(11,36,25,135,2,8,8,"@black","@edge",ink);
  for(let i=0;i<13;i++)for(const x of [28,17]) {
    const y=40+10*i;
    s+=solid(x,y,2.9,3,0,16,22,"@gold","@post","#f6d691",.4);
  }
  s+=solid(0,188,61,34,4,8,11,"@chrome","@steel",silver)+
    end(-.2,190,19,box(0,0,29,11,4,black,"#c3ccc7",1.2)+line("M7 6H22","#9c9d9f",2))+
    solid(19,235,52,73,3,8,57,"@chrome","@steel","#d4d9d9")+
    front(21,308,65,pairedUsb(0,0,47))+
    solid(127,229,111,81,3,8,55,"@silver","@steel",white)+
    top(63,box(131,232,103,74,1.5,"@silk")+line("M184 237V304","#bfc2c0",1.8))+
    front(127,310,63,network(0,0)+network(55,0))+
    solid(274,236,52,71,3,8,57,"@chrome","@steel",silver)+front(276,307,65,pairedUsb(0,0,47))+
    solid(84,270,25,33,2,8,14,"@chrome","@steel",silver)+front(84,303,22,typeC(0,0,.66))+
    goldRing(253,224,8,7.5);
  return s;
});

// The two ASUS accelerators have different connectors, packaging and cooling.
gradient("alloy","7f8388 a3a6a8 ccd0d2 969ba1 757b83",40);
gradient("alloyWall","5b5e63 85888d 52575e 25272f 13171c 464850",83);
studio("asus-ugen300-usb-8gb",434,173,63,-26,.73,()=>{
  const body=box(0,0,434,173,16,black);
  const ribs=count(19,i=>move(8,11+i*8.2,
    box(0,0,65,4.3,2,"#3a3e42")+line("M2 2H62","#1c2126",1.4)+line("M1 5H63","#e6e9e8",1.2)));
  return shadow(body,0,3)+
    solid(2,1,430,171,16,0,8,"@alloy","@steel","#62656b")+
    solid(0,0,434,173,15,8,47,"@alloy","@alloyWall","#c8d0d4",1.7)+
    solid(1,1,432,171,15,55,6,"@alloy","@steel","#dcdfdf",1.1)+
    top(61,box(2.5,2,80,169,12,"@silver")+box(27,2,55,169,1,"@silver")+ribs+
      line("M82 1V171","#525a5f",2.2)+line("M84 1V171","#dcdfdf",1.1)+
      line("M421 2V170","#646769",2)+line("M423 3V169","#f4f7f5",1.1)+
      line("M91 4H413",white,1.2,.65)+line("M91 169H413","#62666a",1.2,.68)+
      dot(403,154,2.8,"#a2d9de","#717f84",1.3))+
    front(0,173,55,box(81,0,337,46,2,"@graphite","#62676d",1)+
      count(6,i=>line("M87 "+(4+i*7.4)+"h326","#47494c",1))+
      use("screw",98,23,1.22)+use("screw",401,23,1.22))+
    end(0,12,53,box(0,0,150,43,5,"@silver","#84888d",.9)+typeC(46,9,1.46)+
      use("darkbolt",14,21,.78)+use("darkbolt",135,21,.78));
});

studio("asus-ugen200-m2-bm",465,128,21,-28,.83,()=>{
  const plate="M21 0H465V50A14 14 0 0 0 465 78V128H21V118H0V104H21V96H0V32H21V24H0V10H21Z";
  const fingers=count(34,i=>{
    if(i===5||i===6||i===27||i===28)return "";
    return box(1,11+3.12*i,15,2.52,.4,"@gold");
  });
  const vias=count(31,i=>count(9,j=>dot(233+i*7.3,10+j*13.4,1.25,"#566066")));
  const tabs=count(2,i=>move(242+i*106,0,
    count(18,j=>box(-1,3+j*7,3,4,.64,j>6&&j<12?"#10181c":"@chrome"))+
    dot(0,64,16,"@gold")+dot(0,64,13,"#252e32")+dot(1,62,11,"#929c97")));
  return shadow(path(plate,black))+
    top(0,path(plate,"#60583e",ink,.7))+front(21,128,7,box(0,0,444,7,.5,"#4b4637"))+
    top(7,path(plate,"@graphite","#656a62",1.15)+fingers+vias+tabs+
      path("M465 47A17 17 0 0 0 465 81V78A14 14 0 0 1 465 50Z","@gold")+
      box(27,8,140,112,1,"none","#777d80",1.4)+traces(28,14,6,23,11)+traces(165,10,6,39,22)+
      caps(38,5,10,12,0,.76)+caps(38,118,10,12,0,.8)+caps(176,113,5)+resistors(172,17,11)+
      chip(190,19,25,22,4)+chip(189,78,26,24,4)+chip(183,54,16,14)+resistors(218,12,13,8,.72)+
      use("micro",204,59)+use("micro",208,45)+use("led",51,114)+
      count(11,i=>use("leg",44,16+i*9,.76,-90)+use("leg",153,16+i*9,.76,-90)))+
    solid(53,13,97,101,2.5,7,5,"@steel","@edge","#9fa795",1.2)+
    solid(60,20,83,87,7,12,7,"@silk","@steel","#e7ece4",1)+
    top(19,box(66,26,71,75,3,"@paper","#b1b1a7",.85)+dot(73,33,1.5,"#b2b5a7"));
});

// Synaptics' preliminary Coral Board SR layout, with its pale board and
// contrasting passives. Avoid implying that this is a production photograph.
studio("synaptics-coralboard-sr",314,315,32,-18,.74,()=>{
  const mask=box(0,0,314,315,4,black);
  const sockets=move(0,0,
    count(2,side=>move(211*side+56,0,box(-9,59,18,191,1,"none","#8d875c",1.1)+
      pads(0,69,8,24.3,1.72,true)))+
    count(2,side=>move(267*side+13,0,
      count(2,row=>pads(row*21,37,11,21.7,1.61,true)))));
  return shadow(mask)+solid(0,0,314,315,4,0,9,"@porcelain","#aaa275","#fff1bc",1.3)+
    top(9,sockets+caps(11,9,3,13)+caps(274,9,3,12)+caps(133,14,4)+resistors(125,48,5,10)+
      traces(103,133,12,42,10,"#b9ab70")+traces(181,71,12,39,-12,"#b8a25c")+
      traces(69,18,9,15,-9,"#bba56c")+resistors(141,135,5,6,.72)+resistors(212,125,7,7,.68)+
      chip(97,167,53,79)+chip(180,81,37,37)+chip(128,85,21,21)+chip(211,52,19,15,3)+
      count(6,i=>chip(71,102+i*23,15,14))+use("coax",94,72,1.63)+
      count(9,i=>move([152,192,160,215,105,251,77,221,293][i],[61,70,98,134,131,163,90,101,269][i],
        box(0,0,13,8,1,"@steel")+box(2,0,9,8,.6,["#d63e21","#2575cc","#c6b928","#2585bf"][i%4])))+
      count(4,i=>use("micro",155+i*13,139,.89))+caps(157,247,5)+caps(124,268,8)+
      box(219,258,29,18,2,"#2f393e")+use("led",277,264)+use("led",45,286))+
    solid(161,165,54,71,1.6,9,7,"@silver","@steel","#d0d1c8")+
    top(16,box(164,168,48,65,2,"@silk")+dot(170,174,1.6,"#888986"))+
    solid(119,-6,77,56,3,9,19,"@chrome","@steel",silver)+
    top(28,line("M135 0V42M179 0V42","#757f82",1.7)+line("M137 0V42M181 0V42",white,1.1))+
    solid(87,274,144,44,2,9,12,"@black","@edge",ink)+
    top(21,count(23,i=>box(104+i*5,274,2.8,7,1,"@gold"))+box(91,280,6,27,.7,"@steel")+box(220,280,6,27,.7,"@steel"))+
    front(89,318,21,box(0,0,140,12,1,black)+count(24,i=>box(10+i*5,2,2,5,.6,"@post")))+
    solid(266,278,41,32,2,9,11,"@chrome","@steel",silver)+button(24,296,9);
});

// A custom touch interface on the VIEWE screen, with its rear carrier just visible.
gradient("canvas","161c2a 24364a 182637 111925",38);
gradient("glow","fbc78d e8776a a05d89 787ab1",54);
studio("viewe-esp32-s31-43-ues31s043h800v480c-u",410,244,45,-19,.76,()=>{
  const mask=box(0,0,410,244,4,black);
  const dial=move(122,119,
    dot(0,0,74,"#14202d","#304259",1.5)+dot(0,0,64,"none","#354555",8)+
    path("M0-64A64 64 0 1 1-60 22","none","@glow",8.5)+dot(-60,22,6,apricot)+
    count(40,i=>move(0,0,line("M0-53V-49",i%5===0?white:"#617081",i%5===0?2.7:1.5),i*9))+
    dot(0,0,35,"@glow")+path("M-7-13L14 0L-7 13Z",white));
  const wave=move(238,82,count(19,i=>{
    const h=[12,20,13,31,26,19,42,31,16,25,38,57,30,46,24,15,29,18,10][i];
    return box(i*6.2,-h/2,3.9,h,1.85,i<12?ice:"#5b7085");
  }));
  const controls=move(254,160,count(3,i=>dot(44*i,0,17,i===1?"@aqua":"#2e4255"))+
    path("M-6 0L4-6V6ZM-7-6H-5V6H-7Z",white)+box(39,-6,3.6,12,1,ink)+box(45.5,-6,3.6,12,1,ink)+
    path("M94 0L84-6V6ZM95-6H93V6H95Z",white));
  return shadow(mask)+solid(1,1,408,242,6,0,8,"@blue","#173d62","#607596")+
    front(10,243,8,count(11,i=>box(i*12,0,6,5,.7,"@gold")))+
    solid(11,10,386,221,6,8,18,"@carbon","@edge",black)+
    end(9,62,27,box(0,0,82,22,1.5,"@copper","#a14f21")+
      count(18,i=>box(6+i*4,3,1.2,18,.5,"#eca15b")))+
    front(140,231,25,typeC(0,1,.9)+typeC(70,1,.9)+box(164,3,57,12,2,"#397d6b","#163e36")+
      count(5,i=>use("screw",171+i*10,9,.57)))+
    solid(0,0,410,244,4,26,10,"#0b1016","@steel","#9aa8ac",1.2)+
    top(36,box(16,13,378,218,1,"@canvas","#354451",.95)+dial+wave+controls+
      line("M237 120H355","#617186",3)+line("M237 120H310",ice,3)+dot(310,120,5,ice)+
      count(4,i=>dot(175+i*17,214,3,i?"#566676":white))+
      path("M4 4H259L124 240H4Z",white,null,1,.041)+line("M1 2H405","#d3dde1",.96,.6));
});
if(records.length!==pictures.size) throw Error("Every board needs one illustration");
mkdirSync(output,{recursive:true});
for(const [id,svg] of pictures) {
  if(!records.some(r=>r.id===id) || /NaN|undefined|Infinity/.test(svg)) throw Error(id);
  writeFileSync(new URL(id+".svg",output),svg);
}
