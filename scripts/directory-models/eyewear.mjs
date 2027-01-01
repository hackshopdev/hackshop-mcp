import { DoubleSide, Shape } from "three";
import { paint, group, signs, silver, dark, ink, black, glint, lens } from "./geometry.mjs";
import { illustration } from "./details.mjs";

const amber = paint("Amber acetate",0x85441e,.21,.09,{transparent:true,opacity:.9});
const bronze = paint("Bronze edge",0xa56436,.25,.29);
const smoke = paint("Ink acetate",0x191a1e,.23,.14);
const titanium = paint("Gunmetal",0x494951,.24,.64);
const ice = paint("Blue-grey lens",0xbcdbee,.12,.14,{side:DoubleSide,transparent:true,opacity:.19,depthWrite:false});
const honey = paint("Clear warm lens",0xe0d6b4,.17,.1,{side:DoubleSide,transparent:true,opacity:.15,depthWrite:false});
const pad = paint("Clear nose pad",0xc8d4df,.3,.14,{transparent:true,opacity:.64});
const grip = paint("Temple finish",0x302824,.62);

// The amber frame has a soft round lower curve and a narrow brow. The dark
// frame has a flatter bottom and a more prominent arched metal nose rest.
function outline(round,side,inside) {
  const path=new Shape();
  if (round) {
    path.moveTo(-25.5,11);
    path.bezierCurveTo(-21,24,4,25.5,23,20.4);
    path.bezierCurveTo(32.5,17.6,29.7,7.6,26.6,-1.9);
    path.bezierCurveTo(22,-17.3,11.4,-23.8,-1.5,-23.8);
    path.bezierCurveTo(-15.7,-23.8,-23.6,-13.1,-26.2,-1);
    path.bezierCurveTo(-27.1,3.2,-27.1,7.6,-25.5,11);
  } else {
    path.moveTo(-27,12);
    path.bezierCurveTo(-23,24,6.1,25,24,21);
    path.bezierCurveTo(32.7,19.1,31.9,12.3,27.3,-3.2);
    path.bezierCurveTo(23.5,-17.7,21,-22.7,3,-23.4);
    path.bezierCurveTo(-13.9,-24,-20.2,-18.8,-25,-6);
    path.bezierCurveTo(-27,-.7,-28.7,6.3,-27,12);
  }
  return path.getPoints(10).slice(0,-1).map(({x,y})=> [
    side*x*(inside ? .923 : 1), inside ? y*.903-.89 : y,
  ]);
}

function frame(round) {
  const d=illustration(round?"xiaomi-ai-glasses-pro":"qwen-glasses-n1-pro"), a=d.root;
  const acetate=round?amber:smoke, metal=round?bronze:titanium;
  const spacing=round?33.38:34.65;
  for (const s of signs) {
    const face=group(a,"Lens surround "+s,[s*spacing,0,0],[0,s*(round ? .094 : .052),0]);
    const opening=outline(round,s,true);
    d.plaque(face,round?"Round amber rim|丸みのある茶色のリム":"Dark frame rim|黒いリム",acetate,[0,0,0],
      outline(round,s,false),4.4,.57,[opening]);
    d.plaque(face,"Lens|レンズ",round?honey:ice,[0,0,0],opening,.82,.13);
    d.plaque(face,"Outer shoulder|フレームの外端",acetate,[0,0,-.61],[
      [21.3,20.56],[27.6,20.27],[35.8,19.4],[36.6,10.4],[32.1,8.4],[26.55,2.21],[24.2,9.9],
    ].map(([x,y])=>[s*x,y]),6.11,.74);
    const eye=group(face,"Outer inset",[s*31.08,15.2,2.94],[round ? .11 : 0,0,0]);
    d.disk(eye,"Circular corner inset|フレーム端の円形パーツ",black,[0,0,.29],3.56,.69,"z",30);
    d.hoop(eye,"Corner trim|円形パーツの縁",metal,[0,0,.64],3.15,.22);
    d.disk(eye,"Dark window|黒い窓",ink,[0,0,.67],2.46,.41);
    d.oval(eye,"Curved cover|丸いカバー",lens,[0,0,.89],[1.94,1.94,.49],16);
    d.oval(eye,"Reflected light|光の反射",glint,[-.69,.55,1.26],[.51,.49,.13],12);
    if (round) {
      d.oval(face,"Moulded nose rest|一体型の鼻当て",amber,[-s*25.25,-3.1,-3.6],[2.28,8.35,4.1],20).rotation.z=-s*.32;
    } else {
      d.cable(face,"Nose pad arm|鼻パッドのアーム",silver,[[-s*26.7,10,-1.7],[-s*29.6,7.5,-3.2],
        [-s*30,3,-4.35],[-s*27.9,.64,-5.45]],.78,18,8);
      d.oval(face,"Clear nose pad|透明の鼻パッド",pad,[-s*27.5,-2.42,-6.4],[2,6.57,3.25],18).rotation.z=-s*.27;
    }
    const arm=group(a,"Temple "+s,[s*(spacing+32.24),14.2,round?-7:-5.2],[0,-s*.028,0]);
    d.box(arm,"Corner joint|角の接合部",acetate,[0,0,-.3],[7.64,10.98,12.1],1.78);
    d.disk(arm,"Hinge|ヒンジ",metal,[0,.33,-7.1],3.12,9.62,"y",22);
    d.disk(arm,"Hinge cap|ヒンジの頭",silver,[0,5.17,-7.1],1.19,.51,"y",16);
    const length=round?85:63;
    d.loft(arm,"Upper temple|テンプルの前部",acetate,[0,0,0],[
      [3.3,5.4,-length,.44,0,-2.3],[3.48,5.55,-length*.78,.44,0,-1.63],
      [3.51,5.62,-18,.42,0,-.47],[3.51,5.51,-9.4,.43,0,-.19],[3.23,5.2,-7.5,.47,0,-.11],
    ],"z",28);
    d.box(arm,"Temple inset|テンプルの側面",metal,[s*3.47,-.43,-31.5],[.52,1.06,29],.22,1).rotation.x=-.03;
    d.box(arm,"Joint line|継ぎ目",metal,[0,-2.3,-length],[6.72,10.9,.94],.42);
    const tail=round?[
      [1.98,2.08,-141,.69,-s*8,-22],[2.51,4.11,-138,.65,-s*7.1,-19],
      [2.44,3.28,-132,.63,-s*6.2,-11.79],[2.36,2.27,-121,.57,-s*4.44,-5.68],
      [2.15,2.01,-109,.58,-s*2.7,-3.8],[2.1,2.04,-101,.55,-s*1.8,-3.65],
      [2.6,3.25,-94,.52,-s*1,-3.55],[3.22,5.02,-89,.47,-s*.3,-2.9],[3.32,5.42,-85,.45,0,-2.34],
    ]:[
      [2.16,2.75,-143,.63,-s*8.1,-15],[3.28,4.95,-139,.63,-s*7.7,-13.4],
      [3.37,5.1,-129,.59,-s*6.44,-10.55],[3.65,4.63,-113,.54,-s*3.75,-6.9],
      [3.48,4.15,-104,.52,-s*2.8,-5.28],[3.16,3.92,-96,.52,-s*1.56,-4.27],
      [3.06,4.1,-79,.54,-s*.61,-3.4],[3.31,5.31,-63,.47,0,-2.37],
    ];
    d.loft(arm,round?"Swept ear hook|湾曲した耳掛け":"Temple end housing|テンプルの先端ケース",round?grip:smoke,[0,0,0],tail,"z",26);
    if(!round) d.box(arm,"Temple end trim|テンプル先端の縁",titanium,[-s*2.93,-5.62,-106],[6.56,8.71,.96],.41).rotation.x=-.23;
  }
  d.plaque(a,"Bridge|ブリッジ",acetate,[0,0,.8],[
    [-12,17.3],[-6.3,15.7],[0,15.21],[6.3,15.7],[12,17.3],[8.54,9.88],
    [6.36,7.3],[4.76,8.21],[2.5,9.12],[0,9.4],[-2.5,9.12],[-4.76,8.21],[-6.36,7.3],[-8.54,9.88],
  ],4.71,.64);
  return a;
}

export const xiaomi=()=>frame(true);
export const qwenGlasses=()=>frame(false);
