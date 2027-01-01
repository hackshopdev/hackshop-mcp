import {
  paint, model, group, box, oval, disk, hoop, shaft, cable, loft, plaque,
  half, tau, signs, white, bone, dark, black, ink, silver, steel, lens, glint,
} from "./geometry.mjs";

export function reachy() {
  const root = model("reachy-mini-wireless");
  const shell = paint("Cloud", 0xf0eff4, .35);
  const trim = paint("Soft seam", 0xc7c5cf, .48);
  const vitreous = paint("Black glass", 0x090c12, .105, .28);
  const base = group(root, "Plinth");
  loft(base, "Base skirt", black, [0,0,0], [
    [28,28,0],[33,33,.5],[36,36,1.6],[39.2,39.2,9],[38.4,38.4,10],
  ], "y");
  hoop(base,"Bottom rim", dark,[0,1.5,0],34,.8,"y",48);
  box(base, "Rear inset", ink,[0,5,-37.7],[17,4.4,.9],.44);
  box(base, "Rear socket", silver,[2.8,5,-38.2],[6,2.5,.55],.26);
  box(base, "Rear recess", ink,[2.8,5,-38.58],[5,1.6,.42],.2);
  disk(base, "Round rear inlet", ink,[-5.1,5.1,-38.1],1.8,1.6);
  hoop(base, "Round inlet rim", silver,[-5.1,5.1,-38.87],1.8,.35);
  loft(base,"Lower bowl", white,[0,0,0],[
    [36.5,36.5,9],[38.5,38.5,9.5],[40.8,40.8,11.5],[43,43,16],[45.4,45.4,25],[46.5,46.5,36],[46.45,46.45,39],
  ],"y",64);
  disk(base,"Shell joint",trim,[0,39.15,0],46.25,.55,"y",64);
  const lip = t => 102 - 32 * ((1 + Math.sin(t)) / 2) ** .81;
  const rad = t => 38.5 - (lip(t)-70) * .16;
  loft(root, "Swept upper shell", shell, [0,0,0], [
    [46.4,46.4,39.4],[46.2,46.2,45.5],[45,45,54],
    t => [43.5,43.5,59+(lip(t)-70)*.23],
    t => [rad(t)+3,rad(t)+3,lip(t)-7],
    t => [rad(t)+.8,rad(t)+.8,lip(t)-1.2],
    t => [rad(t),rad(t),lip(t)],
    t => [rad(t)-.85,rad(t)-.85,lip(t)-.15],
    t => [rad(t)-1.35,rad(t)-1.35,lip(t)-.85],
    t => [rad(t)+1.1,rad(t)+1.1,lip(t)-7.5],
    [36,36,63],[31,31,61],
  ],"y",64);
  disk(root,"Neck recess",dark,[0,63,0],34.8,2,"y",48);
  disk(root,"Inner seat",silver,[0,65,0],25,2.5,"y",48);
  // The six exposed struts are stylised. Their poses are visual cues only.
  for (let i=0; i<6; i++) {
    const a = i * tau / 6, b = a + (i%2 ? -.42 : .42);
    const p = [24*Math.cos(a),65.5,24*Math.sin(a)];
    const q = [14*Math.cos(b),102,14*Math.sin(b)];
    shaft(root,"Bright neck link " + i, steel,p,q,1.55);
    oval(root,"Pivot " + i, dark,q,[3.1,3.1,3.1],12);
  }
  const head = group(root, "Tilted head", [0,130,1.5], [-.04,-.06,.055]);
  disk(head, "Swivel", bone, [0,-27,0],17,5,"y");
  box(head, "Head casing", white, [0,0,0],[87,53,57],16,5);
  box(head, "Optical bridge", black,[0,.6,29.6],[34,3.3,2.9],1.35);
  for (const s of signs) {
    const r = s < 0 ? 12.35 : 10.1;
    const eye = group(head, "Front optic " + s, [s*17.6,.6,28.3]);
    disk(eye,"Outer bezel " + s,black,[0,0,.9],r,3.2,"z",48);
    hoop(eye,"Lens trim " + s, dark,[0,0,2.6],r-.55,.55,"z",48);
    oval(eye,"Lens dome " + s, vitreous,[0,0,2.1],[r-.33,r-.33,r*.44],32);
    oval(eye,"Studio glint " + s, glint,[-.32*r,.32*r,.4*r+2.1],[.06*r,.085*r,.035*r],12);
    oval(eye,"Pin glint " + s, silver,[-.16*r,.37*r,.43*r+2.1],[.24,.26,.18],10);
    disk(head, "Lower dimple " + s, ink, [s*35,-16,-25.45],1.7,1.3);
    const aerial = group(head,"Aerial " + s,[s*32,14,-26],[0,0,-s*.205]);
    disk(aerial,"Pivot boss " + s,bone,[0,0,0],5.2,9);
    oval(aerial,"Outer cap " + s,white,[0,0,-4.7],[4.9,4.9,2.3]);
    disk(aerial,"Rear fastener " + s,dark,[0,0,-7.2],1.4,.5);
    shaft(aerial,"Stem " + s,black,[0,2,0],[0,10,0],1.03);
    shaft(aerial,"Whip " + s,black,[0,7,0],[0,88,0],.63);
    shaft(aerial,"Aerial tip " + s,black,[0,84,0],[0,93,0],1.02);
    oval(aerial,"Tip rounding " + s,black,[0,93,0],[1,1,1],10);
    const coil = Array.from({length:81}, (_,i) => [2.3*Math.cos(i*tau/10),16+i*.164,2.3*Math.sin(i*tau/10)]);
    cable(aerial,"Spring " + s, dark,coil,.83,80,7);
  }
  return root;
}

const yolk = paint("Saffron",0xffb718,.36);
const amber = paint("Amber trim",0xd88205,.38);
const blue = paint("Indigo optic",0x233960,.12,.47);
const ivory = paint("Ivory print",0xfbf5ec,.48);
function arch(rx, height, bottom) {
  return Array.from({length:37},(_,i) => {
    const angle = i * Math.PI / 36;
    return [Math.cos(angle)*rx, bottom + height * Math.sin(angle)];
  });
}
function pin(parent, name, at, side = "z") {
  disk(parent,name + " rim",silver,at,1.55,.84,side,12);
  const p = [...at];
  if (side === "z") p[2] += .45;
  if (side === "x") p[0] += Math.sign(p[0]) * .45;
  disk(parent,name + " hex",ink,p,.78,.4,side,6);
}
export function duck() {
  const root = model("xgo-duck");
  const neck = group(root,"Neck",[0,103,0],[-.04,-.03,.035]);
  const head = group(neck, "Camera hood",[0,60,6],[-.025,-.07,-.09]);
  plaque(head,"Vaulted shell",ivory,[0,0,-4],arch(40,36,-11),43,2.2);
  plaque(head,"Hood lip",white,[0,0,20],arch(42,38,-11),6,1,[arch(37,32,-8.3)]);
  plaque(head,"Recessed face",bone,[0,0,19.35],arch(37,32,-8.5),1,.5);
  disk(head,"Camera surround",amber,[0,5.5,21],13.2,3.4,"z",40);
  disk(head,"Amber bezel",yolk,[0,5.5,23.1],12.6,4,"z",40);
  hoop(head,"Optic rim",yolk,[0,5.5,25.2],10.95,1.5,"z",40);
  disk(head,"Camera barrel",ink,[0,5.5,25.4],9,2.9,"z",40);
  hoop(head,"Barrel edge",dark,[0,5.5,27],7.1,1.06);
  oval(head,"Camera glass",lens,[0,5.5,27.1],[6.65,6.65,2.95]);
  oval(head,"Coating reflection",blue,[.5,5.5,29],[4.9,4.9,1.12]);
  oval(head,"Lens glint",glint,[-1.3,7.25,29.98],[1.5,.8,.18],12);
  disk(head,"Small silver eye",silver,[-21,2,21.7],4.7,2.8);
  disk(head,"Light diffuser",white,[-21,2,23.2],2.9,1.2);
  box(head,"Sensor inset",black,[22,2,22],[10.6,5.8,4.8],2.35,3);
  for (const s of signs) disk(head,"Sensor glass " + s,lens,[22+s*2.5,2,24.5],1.63,.6);
  box(head,"Upper lip",yolk,[0,-11,11],[84,4.6,31],2.15,3);
  box(head,"Beak underside",ivory,[0,-14,1],[71,2,38],1);
  const jaw = group(head,"Lower beak",[0,-20,-6],[.092,0,0]);
  box(jaw,"Saffron bill",yolk,[0,0,9],[83,5.5,53],2.6,4);
  box(jaw,"Inner lip",amber,[0,2.55,9],[75,1,44],.46);
  box(jaw,"Inner plate",ivory,[0,3.15,8],[72,1.2,39],.55);
  for (const s of signs) {
    const side = group(head,"Jaw side " + s,[41*s,-10,-8]);
    disk(side,"Round hinge " + s,yolk,[0,0,0],11.8,5.5,"x");
    box(side,"Hinge return " + s,yolk,[0,-6.7,.5],[5.5,12.6,21],2.3);
    disk(side,"Axle " + s,amber,[s*2.95,0,0],3,.4,"x");
    for (let i=0;i<4;i++) disk(side,"Hinge dot " + s + "." + i,ink,
      [s*2.95,6.2*Math.cos(i*half),6.2*Math.sin(i*half)],1.24,.6,"x",10);
  }
  for (let i=0;i<2;i++) {
    const link = group(neck,"Neck pack " + i,[0,7+i*19,-i*2.3],[.11,0,0]);
    box(link,"Dark housing " + i,dark,[0,0,0],[22,21,22],1.8);
    box(link,"Housing seam " + i,black,[0,5,0],[22.4,1.35,22.3],.6,1);
    box(link,"Connector " + i,bone,[-9,1.5,10.95],[5.4,5,2.8],.52,1);
    disk(link,"Side bearing " + i,steel,[11.7,2.5,0],6.6,3.2,"x");
    disk(link,"Recessed hub " + i,dark,[13.4,2.5,0],2.2,.85,"x");
  }
  cable(neck,"Neck wiring",black,[[-9,-4,11],[-16,6,12],[-9,11,11],[-15,23,12],[-7,39,8]],1.22);
  box(root,"Bridge",ivory,[0,95,0],[56,19,44],4.7);
  box(root,"Neck seat",ink,[0,104.4,0],[27,1.4,30],.62);
  cable(neck,"Front lead",dark,[[-8,6,11],[-11,9,12],[-15,11,12.5],[-13,16,13],[-9,20,12]],.68);
  box(neck,"Lower plug",white,[-8.6,7,12.55],[5,3.8,1.6],.65,1);
  box(neck,"Upper plug",white,[-8.25,23,10.85],[5,3.8,1.6],.65,1);
  box(root,"Waist seam",black,[0,84,0],[54,5,41],1.6);
  for (const s of signs) {
    const leg = group(root,"Leg " + s,[0,0,2.7*s]);
    const nacelle = plaque(leg,"Collar " + s,white,[s*18,102,0],[
      [-19,-.5],[-19,5],[-18,8],[-15.5,10.8],[-11,13],[-3,14.4],[6,14.6],
      [12,13.5],[16,11.1],[18.3,8.1],[19.2,5],[19.2,-.5],
    ],10,1.45);
    nacelle.rotation.y = s * half;
    pin(leg,"Collar fastener " + s,[s*17,107,20.1]);
    disk(leg,"Shoulder disk " + s,bone,[s*24.8,109,-3],5,.7,"x");
    pin(leg,"Shoulder bolt " + s,[s*25.3,109,-3],"x");
    box(leg,"Hip block " + s,dark,[s*16,71,1],[26,24,37],3);
    box(leg,"Hip fascia " + s,white,[s*16,71,21],[25,20,4.5],2.2);
    disk(leg,"Hip inset " + s,bone,[s*17,71,23.5],8.15,1.55);
    disk(leg,"Hip cap " + s,white,[s*17,71,24.3],7.4,.9);
    for (let i=0;i<4;i++) pin(leg,"Hip fastener " + s + "." + i,[s*17+4.8*Math.cos(i*half),71+4.8*Math.sin(i*half),25]);
    disk(leg,"Outer joint " + s,silver,[s*32,68,0],10,11,"x");
    const knee = group(leg,"Bend " + s,[s*43,64,-1],[.24,0,-s*.08]);
    box(knee,"Upper actuator " + s,black,[0,0,0],[24,23,31],2.25);
    box(knee,"Side bracket " + s,ivory,[s*12,0,0],[5,27,35],2.4);
    disk(knee,"Knee pivot " + s,bone,[s*14.6,0,1],9.3,1.8,"x");
    pin(knee,"Knee bolt " + s,[s*15.65,0,1],"x");
    for (const t of signs) pin(knee,"Outer fastener " + s + "." + t,[s*14.7,7*t,11*t],"x");
    box(leg,"Lower actuator " + s,dark,[s*39,38,2],[22.5,31,23.5],2.5);
    box(leg,"Shin stripe " + s,black,[s*39,37,13.82],[19,.75,.45],.18,1);
    box(leg,"Shin clasp " + s,bone,[s*32,44,13.75],[2.9,4.3,1.45],.52,1);
    box(leg,"Lower seam " + s,black,[s*39,48,2],[23.1,1.2,24],.5,1);
    box(leg,"Inner strut " + s,ivory,[s*26,46,4],[4,31,12],1.5).rotation.z = -s*.19;
    cable(leg,"Cable loop " + s,black,[[s*11,65,-10],[s*15,53,-9],[s*22,55,-3],[s*36,54,10],[s*39,49,9]],1.08);
    disk(leg,"Ankle boss " + s,yolk,[s*40,24,2],11.3,29,"x");
    disk(leg,"Ankle insert " + s,amber,[s*55,24,2],6.35,1.9,"x");
    disk(leg,"Ankle cap " + s,silver,[s*56,24,2],4.6,1.9,"x");
    pin(leg,"Ankle fastener " + s,[s*57,24,2],"x");
    box(leg,"Foot shell " + s,yolk,[s*40,11,9],[34,15,53],4);
    box(leg,"Pale sole " + s,white,[s*40,2.7,9],[34.5,5.4,53.4],1.9);
    box(leg,"Sole grip " + s,dark,[s*40,.42,9],[29,.8,46],.36,1);
  }
  return root;
}
