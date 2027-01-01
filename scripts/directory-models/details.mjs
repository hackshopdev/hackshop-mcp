import * as draw from "./geometry.mjs";
import { half, tau, paint, ink, silver, dark, steel } from "./geometry.mjs";

export const panel = paint("Display glass",0x0a111a,.17,.24);
export const paper = paint("Electronic paper",0xe7e7e3,.78);
export const graphite = paint("Print",0x232729,.72);
export const print = paint("Light ink",0x94999b,.76);
export const lit = paint("Ice",0xe3fafb,.42,.04,{emissive:0x7cafba,emissiveIntensity:.3});
export const cyan = paint("Lagoon",0x39d9ca,.26,.08,{emissive:0x169d90,emissiveIntensity:.3});
export const blue = paint("Ultramarine",0x2772f0,.31,.16,{emissive:0x105ee1,emissiveIntensity:.24});
export const orange = paint("Tangerine",0xff772b,.4);
export const yellow = paint("Sunflower",0xf5bf27,.54);
export const red = paint("Vermilion",0xdc3926,.54);

export function corners(w,h,r,steps=8) {
  const points=[];
  for (let i=0;i<4;i++) {
    const x=(i===1||i===2?-1:1)*(w/2-r), y=(i>1?-1:1)*(h/2-r);
    for(let k=0;k<=steps;k++) {
      const t=(i+k/steps)*half;
      points.push([x+r*Math.cos(t), y+r*Math.sin(t)]);
    }
  }
  return points;
}

// Keep the two labels beside each authored detail. Generated identifiers are
// internal only. A number distinguishes repeated marks in the same drawing.
export function illustration(id) {
  const root=draw.model(id);
  root.userData.labelVersion=1;
  const seen=new Map();
  function labeled(fn) {
    return (parent,title,...args) => {
      const [en,ja]=title.split("|");
      if (!en || !ja) throw new Error("Missing translation for " + title);
      const details=seen.get(title) ?? [];
      const key=en.toLowerCase().replace(/[^a-z0-9]+/g,"-") + "-" + (details.length+1);
      const mesh=fn(parent,key,...args);
      const info={en,ja};
      if (details.length===1) {
        details[0].en += " 1";
        details[0].ja += " 1";
      }
      if (details.length>0) {
        info.en += " " + (details.length+1);
        info.ja += " " + (details.length+1);
      }
      details.push(info);
      seen.set(title,details);
      mesh.userData.illustrationDetail=info;
      return mesh;
    };
  }
  const {box,disk,plaque,hoop,oval,cable,shaft,loft}=Object.fromEntries(
    ["box","disk","plaque","hoop","oval","cable","shaft","loft"].map(key => [key,labeled(draw[key])]));
  function slab(parent,title,mat,point,[w,h,d],radius,bevel=Math.min(.28,d*.22,radius*.23)) {
    return plaque(parent,title,mat,point,corners(w-2*bevel,h-2*bevel,radius-bevel),d-2*bevel,bevel);
  }
  function screw(parent,point,r=1.32,axis="z",sign=-1) {
    const center=[...point];
    const p=axis==="z"?2:axis==="y"?1:0;
    disk(parent,"Fastener rim|ねじの縁",silver,center,r,.32,axis,18);
    center[p]+=sign*.22;
    disk(parent,"Recessed head|ねじのくぼみ",dark,center,r*.64,.18,axis,6);
  }
  function socket(parent,point,axis="x",sign=1,width=8.5) {
    const part=draw.group(parent,"USB opening",point,axis==="x"?[0,sign*half,0]:[-sign*half,0,0]);
    slab(part,"USB-C surround|USB-C端子の縁",steel,[0,0,.05],[width,3.4,.44],1.55,.055);
    slab(part,"USB-C opening|USB-C端子の開口部",ink,[0,0,.31],[width-.55,2.81,.15],1.3,.02);
    box(part,"USB-C tongue|USB-C端子の中央部",silver,[0,0,.45],[width*.62,.55,.24],.1,1);
  }
  function line(parent,title,mat,point,w,h,angle=0,depth=.13) {
    const piece=box(parent,title,mat,point,[w,h,depth],0);
    piece.rotation.z=angle;
    return piece;
  }
  function ticks(parent,title,mat,[x,y,z],count,r,w,h) {
    for(let i=0;i<count;i++) {
      const a=i*tau/count;
      line(parent,title,mat,[x+Math.sin(a)*r,y+Math.cos(a)*r,z],w,h,-a);
    }
  }
  return {root,box,disk,hoop,oval,cable,shaft,loft,plaque,slab,screw,socket,line,ticks};
}
