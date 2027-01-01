import * as T from "three";
import {
  paint, model, group, box, oval, disk, hoop, cable, loft, plaque, loop, signed,
  tau, signs, dark, black, ink, silver, steel, lens, glint, gold,
} from "./geometry.mjs";

export function halo() {
  const root = model("brilliant-labs-halo");
  const acetate = paint("Midnight acetate",0x13151c,.22,.12);
  const optical = paint("Smoke tint",0x8191af,.21,.18,{
    side:T.DoubleSide, transparent:true, opacity:.22, depthWrite:false,
  });
  const cobalt = paint("Cobalt insert",0x387deb,.33,.15);
  const violet = paint("Violet coating",0x5d5bd2,.14,.65);
  const pad = paint("Soft touch",0x262832,.68);
  // A flatter top line with clipped lower corners and a narrow bridge.
  const rim = (s, width, height) => loop(56, t => {
    const x = signed(Math.cos(t),.6), y = signed(Math.sin(t),.6);
    return [width*x*(1+.087*y) + s*y*1.27, height*y + s*x*1.62];
  });
  for (const s of signs) {
    const side = group(root,"Eyepiece " + s,[s*34,0,0],[0,s*.055,0]);
    plaque(side,"Tapered rim " + s,acetate,[0,0,0],rim(s,29.2,19.6),3.6,.76,[rim(s,26.4,16.8)]);
    plaque(side,"Tinted lens " + s,optical,[0,0,.15],rim(s,26.55,17),.74,.16);
    oval(side,"Nose rest " + s,pad,[-s*25.8,-3.8,-4.2],[2.8,7.6,3.65]).rotation.z = -s*.3;
    box(side,"Outer corner " + s,acetate,[s*29.7,15.9,-.5],[9.6,8,7.6],2.7,3);
    disk(side,"Corner detail " + s,s===-1?ink:silver,[s*30.5,16.1,3.46],s===-1?1.57:.72,.68);
    if (s===-1) {
      disk(side,"Outer optic",lens,[-30.5,16.1,3.87],1.03,.17);
      oval(side,"Pinpoint",glint,[-30.82,16.47,3.99],[.24,.19,.11],12);
      box(side,"Upper optical housing",black,[6.5,15.5,-4.5],[11,9.8,6],2.2);
      disk(side,"Rear eyepiece",lens,[6.5,15.3,-7.8],3.84,1.2);
      hoop(side,"Coated rim",violet,[6.5,15.3,-8.4],3.3,.26);
      oval(side,"Rear glass",glint,[6.5,15.3,-8.4],[2.65,2.65,.61]);
    }
    const arm = group(root,"Temple " + s,[s*65.4,16,-4.5],[0,-s*.025,0]);
    disk(arm,"Hinge post " + s,steel,[0,0,-1],2.68,7.6,"y");
    disk(arm,"Hinge head " + s,black,[0,4,-1],1.3,.45,"y",8);
    box(arm,"Acetate temple " + s,acetate,[0,-.22,-31],[5.9,8,59],2.4);
    loft(arm,"Curved temple " + s,acetate,[0,0,0],[
      [1.7,2,-131,.7,-s*7,-20],[2.18,2.8,-128,.7,-s*6,-17.9],
      [2.3,2.95,-122,.65,-s*3.7,-11.6],[2.4,3.2,-115,.59,-s*2,-7.5],
      [2.45,3.45,-105,.55,-s*.6,-4],[2.5,3.55,-98,.55,0,-2.55],
      [2.6,3.65,-88,.55,0,-1.44],[2.68,3.72,-77,.55,0,-.7],
      [2.75,3.8,-59,.55,0,-.25],[2.8,3.85,-56,.55,0,-.23],
    ],"z",20);
    box(arm,"Blue insert " + s,cobalt,[-s*2.02,-1.77,-88],[2.25,5.5,21],1.1,3).rotation.x = -.096;
    for (const pin of signs) disk(arm,"Temple dot " + s + "." + pin,steel,[-s*3.05,0,-38+pin*4],1,.54,"x",16);
    box(arm,"Lower edge " + s,dark,[0,-4.05,-24],[3.9,.73,29],.34);
    disk(arm,"End housing " + s,acetate,[-s*9,-19,-130],7.2,7.6,"x",32);
    disk(arm,"End pad " + s,pad,[-s*13,-19,-130],6.8,1.9,"x",32);
    hoop(arm,"End trim " + s,dark,[-s*14,-19,-130],6.25,.38,"x");
  }
  plaque(root,"Bridge",acetate,[0,0,.95],[
    [-13.8,15.65],[-10.4,15.1],[-6,14.35],[-2,14],[2,14],[6,14.35],[10.4,15.1],[13.8,15.65],
    [9.3,8],[6.7,6.5],[4.9,8.3],[2.5,9.1],[0,9.3],[-2.5,9.1],[-4.9,8.3],[-6.7,6.5],[-9.3,8],
  ],4.6,.7);
  return root;
}

export function omi() {
  const root = model("omi-pendant");
  const milk = paint("Frosted sleeve",0xf3f3ed,.42,.08);
  const edge = paint("Pale lip",0xe3e6e4,.35,.14);
  const satin = paint("Fine aluminum",0xc5c6c8,.43,.78);
  const blue = paint("Blue indicator",0x2488ff,.2,.13,{emissive:new T.Color(0x116aff),emissiveIntensity:1.23});
  const bail = group(root,"Necklace eye",[0,19.9,-.5]);
  hoop(bail,"Soft bail",milk,[0,0,0],3.26,1.23,"x",36);
  box(bail,"Bail foot",milk,[0,-2.8,0],[3.18,4.5,5.4],1.45,3);
  loft(root,"Pale surround",milk,[0,0,0],[
    [14.65,14.65,4.5],[14.65,14.65,-4.2],[15,15,-5.5],[16.1,16.1,-5.8],
    [17.7,17.7,-5.25],[18.56,18.56,-3.7],[18.92,18.92,-1.55],
    [18.96,18.96,.1],[18.74,18.74,2.65],[18,18,4.12],[16.92,16.92,4.94],
    [15.55,15.55,5.3],[14.8,14.8,5.22],[14.65,14.65,4.5],
  ],"z",64,true);
  hoop(root,"Outer glimmer",edge,[0,0,-.45],18.9,.19,"z",64);
  hoop(root,"Inside trim",edge,[0,0,5.22],15.33,.31,"z",64);
  disk(root,"Silver enclosure",silver,[0,0,-.27],14.98,9,"z",64);
  loft(root,"Curved face",satin,[0,0,0],[
    [14.85,14.85,3.25],[14.82,14.82,4.43],[14.36,14.36,5.46],
    [13.76,13.76,6.07],[12.15,12.15,6.56],[9.5,9.5,6.79],[4,4,6.89],
  ],"z",64);
  hoop(root,"Fine metal lip",steel,[0,0,5.5],14.14,.12,"z",64);
  disk(root,"Light seat",glint,[0,0,6.92],.84,.21);
  oval(root,"Blue light",blue,[0,0,7.09],[.63,.63,.32],16);
  loft(root,"Rear pebble",satin,[0,0,0],[
    [5,5,-6.55],[12.8,12.8,-6.2],[13.95,13.95,-5.9],[14.65,14.65,-5.12],[14.9,14.9,-4.1],
  ],"z",56);
  hoop(root,"Back rim",steel,[0,0,-5.77],14.1,.13,"z",48);
  // A short braided segment keeps the pendant readable at narrow widths.
  for (let k=0;k<4;k++) {
    const points = Array.from({length:181},(_,i) => {
      const t = (i-90)/90;
      const phi = tau*9*t+k*Math.PI/2;
      const slope = Math.atan2(50*t, 18);
      const l = .7*Math.cos(phi);
      return [19.5*t - Math.sin(slope)*l,20.2+26*t*t+Math.cos(slope)*l,-.5+.72*Math.sin(phi)];
    });
    cable(root,"Braided strand " + k,k%2?silver:steel,points,.48,180,6);
  }
  return root;
}

export function clip() {
  const root = model("seeed-respeaker-clip");
  const basalt = paint("Basalt",0x292b31,.48);
  const graphite = paint("Graphite alloy",0x555761,.25,.73);
  const satin = paint("Satin edge",0x676972,.32,.79);
  const display = paint("Dark glass",0x11171b,.17,.36);
  const lit = paint("White pixels",0xb9e5ea,.34,.09,{emissive:new T.Color(0xb7e8ef),emissiveIntensity:.72});
  const tier = (label,color,z,r,h,p=.76) => loft(root,label,color,[0,0,z],[
    [r-.89,r-.89,-h/2,p],[r-.3,r-.3,-h/2+.17,p],
    [r,r,-h/2+.54,p],[r,r,h/2-.54,p],
    [r-.37,r-.37,h/2-.13,p],[r-1,r-1,h/2,p],
  ],"z",56);
  tier("Back shell",dark,-3.35,17.21,3.6);
  tier("Narrow edge",ink,-1.49,17.27,1.22);
  tier("Brushed center band",graphite,1.16,17.39,5.3);
  tier("Front trim",black,4.04,17.48,1.28);
  tier("Rounded face",basalt,5.2,17.46,2.32);
  const window = (r,left) => [
    [left,-r], ...Array.from({length:25},(_,i) => [1+r*Math.sin(Math.PI*i/24),-r*Math.cos(Math.PI*i/24)]), [left,r],
  ];
  plaque(root,"Inset lip",dark,[0,0,6.44],window(11.87,-13.65),.13,.19);
  plaque(root,"Display edge",black,[0,0,6.68],window(7.46,-15.27),.24,.26);
  plaque(root,"OLED window",display,[0,0,6.99],window(6.65,-15.34),.24,.13);
  // An original illustrative waveform, not a screenshot of the manufacturer's UI.
  const bars = [1.1,2.3,1.52,3.3,4.4,2.9,1.2,1.7,3,5.1,7.55,5.1,2.56,1.9,4.25,2.7,1.68,2.49,1.14];
  bars.forEach((h,i) => box(root,"Display line " + i,lit,[-10+i*.74,0,7.24],[.394,h,.12],.055,1));
  for (const s of signs) {
    box(root,"Microphone rim " + s,graphite,[0,s*14.24,6.35],[4.7,1.63,.47],.226);
    box(root,"Microphone opening " + s,ink,[0,s*14.24,6.59],[3.9,1.12,.18],.085);
    for (const p of signs) disk(root,"Mic port " + s + "." + p,black,[p*1.23,s*14.24,6.76],.43,.2,"z",12);
  }
  box(root,"Switch seat",ink,[17.34,0,1.12],[.58,8.7,3.48],.28);
  box(root,"Side key",satin,[17.72,0,1.12],[.85,7.35,3],.42);
  box(root,"Key face",graphite,[18.12,0,1.12],[.18,6.55,2.5],.08);
  disk(root,"Back seat",ink,[0,3.06,-5.19],10.35,.57,"z",48);
  disk(root,"Circular seat",graphite,[0,3.06,-5.52],9.91,.31,"z",48);
  disk(root,"Magnetic pad",dark,[0,3.06,-5.77],9.21,.31,"z",48);
  hoop(root,"Rear trim",satin,[0,3.06,-5.77],9.46,.17,"z",48);
  box(root,"Rear contact bed",black,[0,-11.43,-5.38],[15.6,4.53,.85],.41);
  for (let k=0;k<4;k++) {
    const x = (k-1.5)*2.4;
    disk(root,"Pin seat " + k,ink,[x,-11.43,-5.85],1,.23,"z",16);
    disk(root,"Gold pin " + k,gold,[x,-11.43,-6.03],.72,.22,"z",16);
  }
  return root;
}
