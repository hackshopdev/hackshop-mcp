// Original vector product studies. Run "node scripts/directory-art/makergear.mjs" from any directory.
// Shapes are composed in face coordinates, with a separate projection for each device.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const out = resolve(root, 'site/public/directory-art');
const items = JSON.parse(readFileSync(resolve(root, 'site/lib/directory-data/makergear.json'), 'utf8'));
const art = new Map();
const bg = '#aeb6af';
const shade = '#12171d', jet = '#090f15', cream = '#f0eee6', gold = '#dbb673';
const color = {
  coal:   ['#484f56','#1f252d','#111821'],
  shell:  ['#fdfdf8','#e7e8e4','#c3c6c3'],
  slate:  ['#88939b','#45505d','#29323d'],
  side:   ['#212631','#11161d','#343b42','#0c1015'],
  silver: ['#f2f2ec','#abb0b2','#e2e4e1','#777f84'],
  pewter: ['#a9adae','#737b81','#bcc0be','#51595e'],
  toner:  ['#d3d5ce','#faf9ee','#c9ccc6'],
  pcb:    ['#39424a','#21272e','#13191f'],
  wine:   ['#e9433a','#b22129','#831c25'],
  violet: ['#8663a5','#4a2f63','#59396d'],
  green:  ['#2fa878','#137556','#105b49'],
  ice:    ['#81ded7','#30b9bd','#168c98'],
  blue:   ['#63bcff','#2496f2','#136fbe'],
  copper: ['#ffc666','#df8838','#b96228'],
  brass:  ['#fee1a0','#bb8b51','#f8d08b','#a3723a'],
  bond:   ['#6e747a','#292f38','#151b23'],
  glass:  ['#313b4b','#111926','#060911','#1f2432'],
  quartz: ['#5f5673','#281836','#170d23','#3c2349'],
  dawn:   ['#5878a0','#98b8be','#ffc083'],
  dusk:   ['#221f45','#865377','#fa9e6b'],
  water:  ['#1b3159','#158694','#9bc5ba'],
  edge:   ['#343940','#5e6669','#252a35'],
  film:   ['#e2eeff','#899bb9','#e4f4f4'],
};
const f = n => Math.round(n*100)/100;
const ref = id => `url(#${id})`;
const repeated = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('');
const group = (transform, body, attrs = '') => `<g transform="${transform}"${attrs}>${body}</g>`;
const move = (x,y,body) => group(`translate(${f(x)} ${f(y)})`,body);
const scale = (x,y,w,h,body) => group(`translate(${f(x)} ${f(y)}) scale(${f(w)} ${f(h)})`,body);
const turn = (a,x,y,body) => group(`rotate(${a} ${x} ${y})`,body);
const fill = (fg,stroke,width=1,opacity=1) => ` fill="${color[fg]?ref(fg):fg}"${stroke?` stroke="${stroke}" stroke-width="${f(width)}"`:''}${opacity<1?` opacity="${opacity}"`:''}/>`;
const rect = (x,y,w,h,r,...p) => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${f(r)}"`+fill(...p);
const dot = (x,y,r,...p) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}"`+fill(...p);
const oval = (x,y,w,h,...p) => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(w)}" ry="${f(h)}"`+fill(...p);
const path = (line,...p) => `<path d="${line}"`+fill(...p);
const line = (d,c,w=1,o=1) => path(d,'none',c,w,o);
const symbol = (id,body) => `<g id="${id}">${body}</g>`;
const use = (id,x,y,s=1) => `<use xlink:href="#${id}" transform="translate(${f(x)} ${f(y)}) scale(${f(s)})"/>`;

// A single SVG references only the gradients, filters and reusable parts that it needs.
function definitions(content) {
  const defs = new Map();
  for (const [id,colors] of Object.entries(color)) {
    const axis = ['dawn','dusk','water','toner'].includes(id)? 'x2="0" y2="1"':
      ['pewter','brass','silver','side','edge'].includes(id)?'x2="1" y2="0"':'x2=".77" y2="1"';
    defs.set(id,`<linearGradient id="${id}" ${axis}>`+colors.map((s,i)=>`<stop offset="${f(i/(colors.length-1))}" stop-color="${s}"/>`).join('')+'</linearGradient>');
  }
  defs.set('iris',`<radialGradient id="iris" cx=".39" cy=".33" r=".73"><stop stop-color="#6593aa"/><stop offset=".35" stop-color="#123244"/><stop offset=".67" stop-color="#080e19"/><stop offset=".89" stop-color="#314359"/><stop offset="1" stop-color="#0a1018"/></radialGradient>`);
  defs.set('shadow','<filter id="shadow" x="-40%" width="180%" y="-180%" height="460%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="11"/></filter>');
  defs.set('contact','<filter id="contact" x="-25%" width="150%" y="-150%" height="400%"><feGaussianBlur stdDeviation="3"/></filter>');
  defs.set('screw',symbol('screw',dot(0,0,5.2,shade)+dot(-.3,-.5,4.3,'silver')+path('M-2.3 0l1.1-2h2.4l1.1 2-1.1 2h-2.4z','#30333a')));
  defs.set('hole',symbol('hole',dot(0,0,5.5,'brass')+dot(0,0,3.52,jet)+dot(0,.65,2.92,bg)));
  defs.set('diode',symbol('diode',rect(-3.7,-1.9,7.4,3.8,.6,'silver')+rect(-2.1,-2,4.2,4,.2,'#b09e82')));
  defs.set('vent',symbol('vent',dot(0,.7,2,'#c1c3bc',null,1,.6)+dot(0,0,2,jet)));
  defs.set('key',symbol('key',rect(-7,-5.5,14,13.4,3.5,'#0d1014')+rect(-6.45,-6.1,12.9,11.8,3,'slate','#a4aab0',.5)+rect(-2.2,-2,4.4,1.1,.5,'#e3e2d9')));
  defs.set('socket',symbol('socket',rect(-7,-7,14,14,2,'edge')+rect(-3.7,-3.7,7.4,7.4,1,jet)));
  const used = new Set();
  function scan(s) {
    for (const [,id] of s.matchAll(/(?:url\(#|xlink:href="#)([a-z]+)/g)) {
      if (used.has(id)) continue;
      if (!defs.has(id)) throw Error(`Missing SVG definition ${id}`);
      used.add(id);
      scan(defs.get(id));
    }
  }
  scan(content);
  return [...used].map(k=>defs.get(k)).join('');
}

// Material thickness is visible along the lower and right edge.
function casework(x,y,w,h,r,dx,dy,face,side='side',rim='#10151b') {
  const length=Math.hypot(dx,dy)||1, tx=r*dy/length,ty=r*dx/length;
  const x1=f(x+w-r+tx), y1=f(y+r-ty), x2=f(x+r-tx), y2=f(y+h-r+ty);
  const bridge=`M${x1} ${y1}l${dx} ${dy}L${f(x2+dx)} ${f(y2+dy)}l${-dx} ${-dy}Z`;
  return rect(x+dx,y+dy,w,h,r,side)+path(bridge,side)+rect(x,y,w,h,r,face,rim,1.1)+rect(x+1.4,y+1.2,w-2.8,h-3,Math.max(r-1.5,0),'none','#fff',.86,.26);
}
const bench = [.944,.255,-.46,.806];
const lean = [.967,.205,-.335,.894];
const upright = [.943,.17,-.015,.998];
const leftward = [.965,-.17,.29,.896];

function stage(id,w,h,body,{matrix=bench,ex=0,ey=0,stand=false,baseY=0,margin=0,high=358,wide=482}={}) {
  const [a,b,c,d] = matrix, W=w+ex, H=h+ey;
  const bw=Math.abs(a*W)+Math.abs(c*H)+2*margin, bh=Math.abs(b*W)+Math.abs(d*H)+2*margin;
  const k=Math.min(wide/bw,high/bh);
  const tx=320-(a*W+c*H)*k/2,ty=229-(b*W+d*H)*k/2;
  const transform=`matrix(${[a*k,b*k,c*k,d*k,tx,ty].map(n=>Math.round(n*10000)/10000).join(' ')})`;
  const dark='#1e2924';
  const floorY=229+bh*k/2-12;
  const shadow = stand==='pyramid'?group(transform,
    `<g filter="${ref('shadow')}">${path('M18 222L207 133 402 237 230 340Z',dark,null,1,.53)}</g>`+
    `<g filter="${ref('contact')}">${path('M18 222L210 138 395 233 228 340Z',dark,null,1,.52)}</g>`):
    stand==='bar'?
     group(transform, `<g filter="${ref('shadow')}">${rect(1,H-18,448,24,12,dark,null,1,.46)}</g><g filter="${ref('contact')}">${rect(10,H-6,394,9,4,dark,null,1,.33)}</g>`):stand?
     `<g filter="${ref('shadow')}">${oval(328,floorY-4,bw*k*.44,16,dark,null,1,.38)}</g>`+
     `<g filter="${ref('contact')}">${oval(322,floorY-5,bw*k*.35,5,dark,null,1,.27)}</g>`:
     group(transform,`<g filter="${ref('shadow')}">${rect(ex+8,ey+11+baseY,w-2,h-2-baseY,Math.min(w,h)*.12,dark,null,1,.49)}</g>`+
     `<g filter="${ref('contact')}">${rect(ex+3,ey+5+baseY,w-3,h-4-baseY,Math.min(w,h)*.1,dark,null,1,.38)}</g>`);
  const main=rect(0,0,640,480,0,bg)+shadow+group(transform,body);
  if(art.has(id)) throw Error(`Duplicate sketch for ${id}`);
  art.set(id,`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 640 480" width="640" height="480" stroke-linejoin="round" stroke-linecap="round"><defs>${definitions(main)}</defs>${main}</svg>\n`);
}

function corners(w,h,i=11,style='screw',s=1) {
  return [[i,i],[w-i,i],[w-i,h-i],[i,h-i]].map(([x,y])=>use(style,x,y,s)).join('');
}
const grill = (x,y,m,n,g=7,k=1) => repeated(n,b=>repeated(m,a=>use('vent',x+a*g,y+b*g,k)));
const grilleSlits = (x,y,w,n,g=5,h=2.2) => repeated(n,i=>rect(x,y+i*g,w,h,h/2,jet,'#6c747b',.55));
const usbc = (x,y,w) => scale(x,y,w/40,w/40,rect(0,0,40,15,7,'silver',shade,.9)+rect(2,2,36,11,5,jet)+rect(7,6.5,26,2.1,1,'#848b8c'));
const button = (x,y,w,h) => casework(x,y,w,h,3,1.2,2,'bond','side')+dot(x+w/2,y+h/2,h*.32,'pewter',jet,.7)+dot(x+w/2,y+h/2,h*.23,'coal');
const led = (x,y,c='#a1effd') => dot(x,y,4,c,null,1,.22)+dot(x,y,1.95,c,'#fff',.46);
function lens(x,y,r,metal='bond') {
  return scale(x,y,r/50,r/50,
    dot(0,1,50,jet,'#080b10',1)+dot(-.6,-.8,48,metal,'#8f98a1',.8)+
    dot(-1,-1,40,shade,'#01050a',2)+dot(-1,-1,35,ref('iris'),'#617287',1.1)+
    dot(-1,-1,28,'none','#afbcdb',.6,.42)+dot(-1,-1,17,jet,'#598096',1)+
    path('M-33 -6Q-27 -36 2 -34L-5 -23Q-21 -23 -27 -7Z','#accfed',null,1,.35)+
    dot(-13,-15,5,'#e1f7ff',null,1,.74)+dot(-4,-9,2.2,'#c6e6fc')+
    path('M10 27Q24 21 28 8Q31 22 10 27Z','#aee7ee',null,1,.45));
}
function barrel(x,y,r,dx,dy) {
  const circle=dot(x+dx,y+dy,r,'side',shade,1);
  const edge=repeated(6,i=>dot(x+dx*(1-i/6),y+dy*(1-i/6),r,'side','#444b54',.67));
  return circle+edge+lens(x,y,r);
}
function chip(x,y,w,h=w,p=7) {
  const pins=(a,b,n,d,vertical)=>path(repeated(n,i=>vertical?`M${f(a)} ${f(b+i*d)}h${w+4}`:`M${f(a+i*d)} ${f(b)}v${h+4}`),'none','#c2bbb1',1.35);
  return pins(x-2,y+3,p,(h-6)/(p-1),true)+pins(x+3,y-2,p,(w-6)/(p-1),false)+
    casework(x,y,w,h,2,.8,1.6,'coal','side',jet)+dot(x+4.2,y+4.2,1.75,'#59636b')+
    line(`M${x+5} ${y+h-6}h${w*.33}`,'#8b9296',.6,.5);
}
function shield(x,y,w,h) {
  return casework(x,y,w,h,2,1,2.6,'silver','pewter',shade)+rect(x+4,y+4,w-8,h-8,1,'none','#696e70',.69,.65)+
    repeated(4,i=>dot(x+(i%2?w-8:8),y+(i>1?h-8:8),1.25,'#616366'));
}
function traces(x,y,w,h,count=7) {
  return repeated(count,i=>line(`M${f(x+i*3.5)} ${y}v${f(h*.34)}l${f(w*.39)} ${f(h*.37)}v${f(h*.29)}h${f(w*.61)}`,'#879692',.75,.46));
}
const parts = (x,y,n,g=8,angle=0,s=1) => turn(angle,x,y,repeated(n,i=>use('diode',x+g*i,y,s)));
function fingers(x,y,n,g=14) {
  return repeated(n,i=>rect(x-4,y+g*i-4,13,8,2,'brass','#c99852',.45)+dot(x-3.5,y+g*i,3.1,bg,'#764b29',.7));
}
const socket = (x,y,n,horizontal=false) => turn(horizontal?-90:0,x,y,repeated(n,i=>use('socket',x,y+14*i)));
const solder = (x,y,n,g=14) => repeated(n,i=>dot(x,y+g*i,4,'brass')+dot(x,y+g*i,2.3,jet));
const flex = (x,y,w,n=12) => rect(x,y,w,16,2,'toner',shade,.7)+rect(x,y+9,w,6,1,shade)+
  repeated(n,i=>rect(x+4+i*(w-6)/n,y-3,1.4,6,.2,gold));
const header = (x,y,n=4) => casework(x,y,12*n+8,21,2,1.3,3,'shell','pewter','#696d67')+
  rect(x+4,y+3,12*n,14,1,'#604e3d')+repeated(n,i=>rect(x+8+12*i,y+5,3,9,.8,'brass'));
function field(w,h,base) {
  return casework(0,0,w,h,6,3.5,6,base,'side')+rect(3,3,w-6,h-6,4,'none','#bccac1',.65,.39);
}

// The small screens show original landscapes and instrument graphics, with no brand assets.
function hillside(x,y,w,h,tone='dawn') {
  const bw=tone==='toner', night=tone==='dusk';
  const hills=bw?['#9b9d99','#6c7472','#333c3d']:night?['#ae6871','#643f69','#251e3b']:['#78999b','#396871','#183e49'];
  const p=(X,Y)=>`${f(w*X)} ${f(h*Y)}`;
  return move(x,y,rect(0,0,w,h,2,tone)+dot(w*.7,h*.32,Math.min(w,h)*.13,bw?'#9b9e9a':'#ffe4b0')+
    repeated(5,i=>line(`M${p(.1,.17+i*.032)}h${f(w*(.18-i*.023))}`,bw?'#babdb4':'#f3e6d6',1.1,.53))+
    path(`M${p(0,.58)}L${p(.32,.29)} ${p(.48,.47)} ${p(.53,.41)} ${p(.72,.62)} ${p(1,.44)}V${h}H0Z`,hills[0])+
    path(`M${p(0,.65)}L${p(.19,.48)} ${p(.42,.69)} ${p(.74,.49)} ${p(.97,.64)} ${p(1,.58)}V${h}H0Z`,hills[1])+
    path(`M${p(0,.76)}Q${p(.15,.69)} ${p(.4,.77)}T${p(1,.69)}V${h}H0Z`,hills[2])+
    repeated(7,i=>line(`M${p(.46+i*.011,.795+i*.026)}h${f(w*(.22-.026*i))}`,bw?'#d5d8ce':'#ffdcab',.8,.67))+
    repeated(9,i=>{
      const u=.028+i*.037, v=.8-(i%3)*.042;
      return path(`M${p(u,v)}l${p(.019,-.14)} ${p(.019,.14)}Z`,hills[2]);
    }));
}
function arcs(x,y,r,tint='#6acdbf',mono=false) {
  return scale(x,y,r/100,r/100,
    dot(0,0,99,'none',mono?'#9b9f98':'#75889a',.8)+
    repeated(40,i=>turn(i*9,0,0,line(`M0 -94v${i%5?5:13}`,mono?'#45494a':'#cad9e3',i%5?1:2.7)))+
    repeated(3,i=>{const q=72-i*16;return turn(-27+i*62,0,0,
      dot(0,0,q,'none',tint,7,.16)+line(`M0 ${-q}A${q} ${q} 0 1 1 ${-q} 0`,[tint,mono?'#686a69':'#f0af73',mono?'#484a45':'#849feb'][i],7))})+
    dot(0,0,12,tint));
}
function sound(x,y,w,h,c) {
  const g=w/31;
  return repeated(31,i=> {
    let a=h*(.08+.8*Math.cos((i-15)/10)**2*(.39+.61*Math.sin(i*.77)**2));
    return rect(x+i*g,y-a/2,g*.59,a,g*.29,c,null,1,.95);
  });
}
function shine(x,y,w,h) {
  return move(x,y,path(`M0 ${f(h*.48)}L0 0H${w}L${f(.79*w)} ${f(.34*h)}Z`,'#ecf9ff',null,1,.055));
}

// Stereo cameras have a tilted lens plane plus separate machined top and end surfaces.
function stereo(id,variant) {
  const aero=variant===0, lite=variant===1;
  const w=400,h=aero?151:122,d=aero?70:lite?36:54,r=aero?13:19;
  const top=path(`M0 19Q1 9 12 2L${d} -${d*.58}H${w+d-19}Q${w+d} -${d*.58} ${w+d} ${20-d*.58}V${h-d*.58-12}Q${w+d} ${h-d*.58} ${w+d-17} ${h-d*.58+5}L${w-11} ${h}H17Z`,'silver','#525961',1);
  const end=path(`M391 8L${w+d-4} ${8-d*.58}V${h-d*.58-14}Q${w+d-4} ${h-d*.58-2} ${w+d-14} ${h-d*.58+2}L390 ${h}Z`,aero?'#94979e':'edge');
  const face=rect(0,0,w,h,r,aero?'silver':lite?'slate':'coal',shade,1)+
    rect(5,5,w-10,h-10,r-3,aero?'quartz':'glass','#0b121b',1)+
    [aero?68:45,aero?154:200,aero?326:355].map((x,i)=>lens(x,aero?75:46,i===1?18.3:aero?24:19.6,aero?'#35284d':'coal')).join('')+
    (aero?rect(5,5,w-10,h-10,r-3,'#45275a',null,1,.59)+rect(164,127,72,4,2,'#b1dcff'):dot(212,77,2.2,lite?'#73b5eb':'#82b2ad'))+
    path(`M8 17Q8 8 18 8H${w-15}L${w-156} ${h-8}H18Q8 ${h-8} 8 ${h-17}Z`,'#dce8ff',null,1,.047);
  const roof=aero?
    repeated(14,i=>path(`M${40+23*i} -7l32 -20h11l-32 20Z`,'#333948','#c9c9cb',.8)):
    repeated(2,i=>oval(72+i*274,-d*.29,6,3,'#313941','#d8ddd9',1.4));
  const details=group(`matrix(1 -.58 0 1 400 0)`,repeated(aero?1:3,i=>rect(7+i*8,20,3,h-44,1.5,'#5b636e'))+use('screw',d-12,18,.8)+use('screw',d-12,h-18,.8));
  const body=move(0,d*.58,top+end+roof+details+face);
  stage(id,w+d,h+d*.58,body,{matrix:[.965,aero?.29:lite?.14:.24,0,1],stand:'bar',wide:492});
}
stereo('luxonis-oak-4-lite-af-poe',0);
stereo('luxonis-oak-d-lite',1);
stereo('luxonis-oak-d-s2',2);

// View each Atom from above, preserving the separate base on the camera kit.
function atom(id,variant) {
  const cam=variant===0, turquoise=variant===2;
  const side=turquoise?'#197479':'#9b9ea0', base=turquoise?'ice':'shell';
  const w=196,h=196,ex=cam?78:53,ey=cam?132:89;
  const bottom=group(`matrix(1 0 ${ex/ey} 1 0 196)`,
    rect(15,2,166,ey-4,5,turquoise?'#309fa5':'#cccecb')+
    (cam?line('M11 68H189','#6b747a',2)+usbc(63,31,72)+header(71,83,4)+grilleSlits(19,87,25,4):usbc(58,27,78)+line('M66 67H130',side,1.5)));
  const right=group(`matrix(${ex/ey} 1 0 1 196 0)`,rect(7,46,11,47,4,shade)+
    (cam?rect(66,15,2,171,1,shade)+grill(83,53,4,7,10,1.3):rect(16,117,30,24,6,turquoise?'#13535f':'#656d75')));
  const upper=cam?
    dot(98,97,76,'copper',shade,.8)+repeated(18,i=>turn(i*20,98,97,dot(98,29,2.3,shade)))+lens(98,97,56)+
    dot(46,39,3.1,jet)+dot(148,156,2.7,jet):
    path('M60 13V67C60 122 136 122 136 67V13','none',shade,2.8)+
    line('M61 14V65C61 119 135 119 135 65V14','#fff',1.2,.57)+
    grill(39,126,9,3,14.7,1.66)+dot(31,41,3,jet)+led(161,42,turquoise?'#ffc380':'#90a4a2');
  stage(id,w,h,casework(0,0,w,h,21,ex,ey,base,side,side)+bottom+right+
    rect(0,0,w,h,21,base,side,1)+rect(3,3,w-6,h-6,18,'none','#fff',1.25,.5)+upper,
    {matrix:[.856,.382,-.67,.633],ex,ey,high:394,wide:532});
}
atom('m5stack-atoms3r-cam-chatbot-v1b',0);
atom('m5stack-atom-voice-c008-c',1);
atom('m5stack-atom-voices3r',2);
{
  const face=casework(0,0,158,296,15,36,57,'blue','#064285','#0c4c86')+
    line('M8 188H149L157 180','#1671c2',1.5)+
    path('M19 17L123 144H140V17Z','#b2dafa',null,1,.12)+
    lens(75,80,35)+dot(130,30,2.7,shade)+grilleSlits(22,243,35,4)+
    rect(128,190,21,43,3,'#136dbc')+led(134,267)+
    group('matrix(1 0 .63 1 0 296)',usbc(43,16,71))+
    group('matrix(.63 1 0 1 158 0)',rect(15,89,13,71,4,'#072e50')+rect(28,193,9,51,4,'#082354'));
  stage('m5stack-unitv2-gc2145',158,296,face,{ex:36,ey:57,matrix:[.91,-.29,.42,.83]});
}
{
  const ears=path('M17 79L10 18Q9 6 24 9L96 28H206L278 10Q293 6 291 27L288 82Z','bond',shade,3)+
    path('M25 63L21 22L80 37ZM222 38L280 21L277 66Z','#181e2d');
  const disk=ears+dot(174,163,145,'side',shade,2)+dot(162,156,146,'edge')+
    dot(150,154,146,'bond',jet,1.2)+dot(150,154,140,'glass',shade,2)+dot(150,154,119,'#19243a','#414b54',2)+
    path('M36 119A119 119 0 0 1 265 125L158 213Z','#9db3d3',null,1,.066)+
    sound(54,154,195,95,'#7cd4d6')+dot(150,19,3,jet)+led(150,274);
  stage('espressif-esp-vocat-v1-2',320,309,disk,{matrix:[.93,.06,-.05,1],stand:true});
}
{
  const eye=field(148,288,'pcb')+corners(148,288,16,'hole',1.63)+
    traces(23,32,44,60,8)+parts(38,13,7,10)+button(8,34,20,18)+button(8,58,20,18)+button(121,34,20,18)+button(121,58,20,18)+
    rect(58,65,28,42,2,'copper')+casework(46,31,55,52,3,2,4,'coal')+lens(73,55,20)+
    rect(4,96,140,151,3,'coal',jet)+rect(12,105,124,124,2,'glass')+
    arcs(74,167,48)+shine(12,105,124,124)+flex(44,245,59,12)+usbc(50,276,45)+parts(15,255,3,9)+led(117,253);
  stage('espressif-esp32-s3-eye-v2-2',148,288,eye,{matrix:lean,ex:5,ey:8});
}

// Compact displays, each with a different interaction surface.
function currents(x,y,w,h,cold=false) {
  const palette=cold?['#173758','#1f708d','#53bdc5','#bdeddb']:['#753a58','#b85c67','#ed916c','#f6cc8a'];
  return move(x,y,rect(0,0,w,h,3,'glass')+
    repeated(24,i=>{
      const q=f(h*(.25+i/53));
      return line(`M0 ${q}C${f(.32*w)} ${f(q-.7*h*Math.sin(i/6))} ${f(.6*w)} ${f(q+.7*h*Math.sin(i/9))} ${w} ${f(h-q)}`,palette[Math.floor(i/6)],Math.max(1,h/120),.96);
    }));
}

function contour(x,y,w,h) {
  const pen='#454d4a';
  return move(x,y,rect(0,0,w,h,2,'toner')+
    repeated(11,i=>oval(w*.54,h*.48,w*(.05+i*.035),h*(.04+i*.037),'none',i%3===0?pen:'#949c96',i%3===0?1.38:.7))+
    turn(-28,w*.5,h*.5,line(`M${f(w*.05)} ${f(h*.54)}H${f(w*.95)}`,pen,1.25)+
      repeated(3,i=>dot(w*(.16+.31*i),h*.54,6.4,i===1?pen:'#ebede8',pen,1.4)))+
    path('M17 17L23 35L17 31L11 35Z',pen)+line(`M16 ${h-16}h48M16 ${h-20}v7M64 ${h-20}v7`,pen,1.3));
}

function forecast(x,y,w,h,color='#303938') {
  return move(x,y,rect(0,0,w,h,2,'toner')+dot(w*.72,h*.26,h*.119,color,null,1,.82)+
    repeated(12,i=>turn(i*30,w*.72,h*.26,line(`M${f(w*.72)} ${f(h*.095)}v${f(h*.026)}`,color,1.5)))+
    repeated(9,i=>line(`M${f(w*(.075+.034*i))} ${f(h*.098)}v${f(h*(.06+.13*Math.sin(i*.6)**2))}`,i%3?color:'#919691',w*.016))+
    line(`M${f(w*.07)} ${f(h*.41)}h${f(w*.86)}`,color,1)+
    repeated(5,i=>line(`M${f(w*.07)} ${f(h*(.515+.092*i))}h${f(w*.86)}`,'#969891',.6,.61))+
    path(`M${f(w*.07)} ${f(h*.82)}L${f(w*.21)} ${f(h*.66)} ${f(w*.33)} ${f(h*.75)} ${f(w*.46)} ${f(h*.52)} ${f(w*.58)} ${f(h*.67)} ${f(w*.69)} ${f(h*.64)} ${f(w*.78)} ${f(h*.74)} ${f(w*.93)} ${f(h*.57)}`,'none',color,2)+
    dot(w*.46,h*.52,4,color));
}
{
  const w=176,h=279;
  const face=casework(0,0,w,h,9,7,13,'shell','pewter','#827f76')+
    rect(13,22,150,219,4,'#bfc1bc','#a4a5a0',1)+
    rect(15,24,146,215,3,'toner')+arcs(88,99,57,'#424e4c',true)+
    sound(29,195,121,49,'#49514f')+grill(76,11,5,1,6,.65)+grill(69,256,7,2,6.4,.75)+dot(149,251,2.1,shade);
  stage('m5stack-xiaozhi-card-k146',w,h,face,{matrix:leftward,ex:7,ey:13});
}
{
  const w=203,h=250;
  const face=casework(0,0,w,h,37,28,35,'coal','side')+
    rect(6,6,191,238,31,'glass',jet,2)+arcs(101.5,118,79,'#28ced9')+rect(70,222,63,3.1,2,'#a9bac2')+
    group('matrix(.8 1 0 1 203 0)',rect(12,45,11,62,5,'pewter')+turn(90,17,136,usbc(0,128,37)))+
    path('M15 85Q11 15 43 13H155L113 97Z','#f9f9ff',null,1,.04);
  stage('waveshare-esp32-s3-touch-amoled-1-8',w,h,face,{matrix:lean,ex:28,ey:35});
}
{
  const frame=casework(0,0,240,240,29,19,25,'glass','edge')+rect(6,6,228,228,23,'#0d1522',jet,1)+
    sound(23,115,200,136,'#81d9bd')+dot(120,188,8,'#f49c82')+dot(120,188,13,'none','#ea917f',1)+
    dot(47,19,2,'#657380')+dot(194,19,2,'#657380')+rect(81,219,78,3.4,2,'#bac6cf')+shine(12,13,211,212)+
    group('matrix(1 0 .76 1 0 240)',usbc(95,4,43)+grill(51,12,4,1,6,.68)+grill(175,12,4,1,6,.68));
  stage('waveshare-esp32-c6-touch-amoled-2-16',240,240,frame,{matrix:bench,ex:20,ey:25});
}
{
  const face=casework(0,0,360,220,9,12,19,'glass','pewter')+
    hillside(20,19,320,180)+shine(20,19,320,180)+lens(180,9,5)+
    rect(158,207,44,2,1,'#a8b3b6')+grill(272,209,9,1,5.3,.59)+
    group('matrix(1 0 .632 1 0 220)',usbc(129,3,32)+rect(198,3,45,12,2,jet,'#a3a8ab',1)+rect(201,5,38,4,1,'#32629b')+dot(271,9,6,jet,'#d6dbdb'));
  stage('m5stack-tab5-k145',360,220,face,{matrix:lean,ex:13,ey:19});
}
{
  const casing=casework(0,0,166,327,27,18,23,'slate','#c8661d')+
    rect(3,3,160,321,25,'glass',shade,2)+
    rect(9,11,148,303,19,'#110f23')+currents(12,49,142,215)+
    rect(56,299,54,3,2,cream)+grill(73,22,5,1,5,.58)+
    group('matrix(.78 1 0 1 166 0)',rect(6,93,8,66,4,'#994f16')+rect(6,167,8,35,4,'#994f16'));
  stage('lilygo-t-display-p4-amoled',166,327,casing,{matrix:lean,ex:18,ey:23});
}
{
  const face=field(133,307,'pcb')+rect(0,0,132,276,2,'glass',jet,2)+
    currents(6,7,120,261,true)+rect(51,275,34,32,3,'silver',shade)+
    rect(54,281,28,17,2,'none','#8b8983',1)+usbc(49,301,38)+button(10,279,21,17)+button(101,279,21,17)+parts(41,290,2,11,90);
  stage('lilygo-t-display-s3-amoled',133,307,face,{matrix:[.77,-.41,.68,.67],ey:7,ex:4});
}

// Large e-paper fronts keep the paper tones muted. Short standoffs distinguish the exposed PCBs.
{
  const w=378,h=286;
  const front=casework(0,0,w,h,7,10,13,'coal','side')+
    rect(16,16,346,254,1,'#737976',jet,.9)+forecast(19,18,340,250)+
    repeated(5,i=>rect(161+i*12,277,7,2,1,'#a7aba4'))+dot(323,277,1.3,cream);
  stage('trmnl-x',w,h,front,{matrix:[.945,.21,-.09,.985],ex:10,ey:13});
}
{
  const face=casework(0,0,365,236,10,10,16,'shell','pewter','#8e9290')+rect(19,19,327,198,2,'#535957')+
    hillside(22,22,321,192,'toner')+rect(300,-2,31,3,1,'silver')+dot(342,225,1.8,'#707c77');
  stage('trmnl-og',365,236,face,{matrix:leftward,ex:10,ey:16});
}
{
  const face=casework(0,0,395,286,4,9,12,'coal','edge')+
    rect(16,16,363,254,2,'shell')+hillside(18,18,359,250,'dusk')+
    repeated(3,i=>rect(119+16*i,-3,10,3,1,'slate'))+
    rect(346,-2,24,2,1,'#e69756')+shine(18,18,359,250);
  stage('seeed-reterminal-e1004',395,286,face,{matrix:[.961,-.16,.127,.94],ex:9,ey:12});
}
function paperboard(id,w,h,depth,panel,small=false) {
  const bd=small?18:12;
  const feet=small?repeated(4,i=>{const x=i%2?w-11:11,y=i>1?h-11:11;return rect(x-2,y+4,17,28,6,'brass')+oval(x+9,y+30,8,5,'pewter')}):'';
  const p=feet+casework(0,0,w,h,4,3,depth,'violet','#281938')+
    rect(bd-3,bd-3,w-2*bd+6,h-2*bd+6,2,'silver','#3e3444',.92)+
    panel(bd,bd,w-2*bd,h-2*bd)+corners(w,h,small?8:5.5,'screw',small?.86:.69)+
    repeated(small?14:25,i=>dot(w*.34+i*(small?8:5),small?6:4,small?2.35:1.33,'brass')+dot(w*.34+i*(small?8:5),small?6:4,small?1.38:.75,jet))+
    group(`matrix(1 0 ${3/depth} 1 0 ${h})`,rect(w*.66,0,26,depth-1,1,'silver')+rect(w*.66+2,1,22,depth-3,1,jet));
  stage(id,w,h,p,{matrix:small?[.893,.32,-.565,.84]:bench,ey:small?27:depth,ex:4});
}
paperboard('soldered-inkplate-10',384,269,6,(x,y,w,h)=>contour(x,y,w,h));
paperboard('soldered-inkplate-2',271,151,9,(x,y,w,h)=>move(x,y,rect(0,0,w,h,1,'toner')+
  repeated(22,i=>rect(14+5*i,17,i%3?2:4,49,0,shade))+
  repeated(6,i=>rect(14+17*i,82,12,12,2,i<2?'#ab3f38':'#a4a697'))+
  dot(181,57,42,'none','#ad3a36',8)+path('M161 59l15 14 27 -34','none',shade,7)),true);
paperboard('soldered-inkplate-6color',297,224,8,(x,y,w,h)=>hillside(x,y,w,h,'dawn'));
{
  const face=casework(0,0,205,335,5,8,13,'shell','pewter','#858886')+
    rect(11,17,183,303,2,'#848883')+rect(13,19,179,299,2,'toner')+hillside(17,37,171,150,'toner')+sound(30,249,152,82,'#4d534f')+
    repeated(3,i=>rect(-3,88+i*35,4,18,1,'pewter'))+dot(182,9,2,'#9faba7');
  stage('m5stack-paperdiy-k159-b',205,335,face,{matrix:leftward,ex:8,ey:13});
}

function keypad(x,y,w,h,spacing=16) {
  const k=spacing/16;
  return move(x,y,rect(-9*k,-9*k,w*spacing+2*k,h*spacing+3*k,9*k,'#191c24','#666c72',.7)+
    repeated(h,row=>repeated(w,col=>{
      if(row===h-1&&col>=3&&col<w-3) return col===3?rect(3*spacing-5*k,row*spacing-5*k,(w-6)*spacing-3*k,11*k,3*k,'slate','#a6a9ac',.8):'';
      return use('key',col*spacing,row*spacing,k);
    })));
}
{
  const top=casework(0,0,211,329,31,13,20,'coal','side')+
    rect(10,17,191,171,13,'glass',jet)+rect(16,34,179,134,3,'#132532')+currents(16,34,179,134,true)+
    grill(83,24,9,1,5.6,.69)+grill(54,202,4,2,6,.52)+grill(136,202,4,2,6,.52)+
    dot(106,203,15,'pewter',jet,2)+dot(106,203,10,'shell')+repeated(3,j=>rect(21+8*j,198,4,12,2,'#a0aaae'))+
    repeated(3,j=>rect(169+8*j,198,4,12,2,'#a0aaae'))+keypad(24,234,10,4,18)+
    rect(81,310,52,3,1,'pewter')+led(185,178)+group('matrix(1 0 .65 1 0 329)',usbc(82,3,43));
  stage('lilygo-t-deck-plus',211,329,top,{matrix:lean,ex:13,ey:20});
}
{
  const top=casework(0,0,199,346,25,10,18,'shell','pewter','#8a9495')+
    rect(11,17,177,211,7,'#aeb2af','#707578')+
    rect(15,21,169,203,3,'toner')+arcs(99,116,69,'#42484a',true)+
    grill(85,10,6,1,5,.56)+keypad(21,247,10,5,17.5)+
    repeated(8,i=>rect(52+12*i,204,5,4,1,i===2?shade:'#a9b0af'))+
    group('matrix(.56 1 0 1 199 0)',rect(5,116,7,40,2,'coal')+rect(5,168,7,26,2,'coal'));
  stage('lilygo-t-deck-pro-pcm5102a',199,346,top,{matrix:leftward,ex:10,ey:18});
}
{
  const frame=casework(0,0,119,302,24,11,15,'pewter','edge','#686f74')+
    rect(9,9,101,284,18,'pcb','#cacecf',2)+
    rect(19,10,81,78,4,'silver','#666974')+rect(23,14,73,67,3,'none','#f2f3ea')+
    repeated(2,i=>rect(32+39*i,34,15,16,1,'#3a434a','#777f82',.75))+
    parts(29,94,7,10)+parts(32,273,6,11)+
    rect(14,106,91,153,4,'glass',jet,1.5)+arcs(59,157,34,'#e88464')+sound(26,220,67,37,'#96e4d4')+
    rect(2,2,115,298,23,'film','#dbdfe4',3,.18)+line('M7 166V34Q7 10 30 10H85','#f9fcff',2,.82);
  stage('lilygo-t-dongle-s3-k193',119,302,frame,{matrix:[.846,.391,-.7,.735],ex:9,ey:17});
}
{
  const antennas=repeated(2,i=>move(20+i*252,0,
    casework(0,0,20,157,9,5,6,'bond','side')+rect(-1,97,22,47,3,'edge',jet)+
    repeated(6,j=>line(`M0 ${111+j*5}h21`,'#151a20',1.1))));
  const body=move(0,144,casework(0,0,310,217,24,15,22,'slate','side')+
    rect(36,15,219,77,4,'glass',shade)+currents(42,20,207,66,true)+
    grilleSlits(13,28,16,8,7)+grilleSlits(264,22,28,6,6)+
    dot(277,79,13,'silver',jet,2)+dot(277,79,10,'slate')+keypad(21,108,15,5,18.8)+led(17,15)+
    rect(132,211,48,4,2,'copper'));
  stage('lilygo-t-lora-pager',310,361,antennas+body,{matrix:[.985,.106,-.142,.958],ex:15,ey:22,baseY:144});
}

// MaixCAM bodies face away from the viewer to expose the lens assembly.
{
  const face=casework(0,0,320,209,23,12,24,'side','coal')+
    rect(3,4,314,202,19,'coal',jet)+corners(320,209,18,'screw',1.2)+
    grilleSlits(34,80,52,4,7,3)+grilleSlits(236,80,52,4,7,3)+
    grilleSlits(44,130,231,7,7,1.7)+rect(34,13,52,12,6,jet)+
    casework(119,13,81,92,9,4,7,'bond')+barrel(150,40,34,11,17)+
    dot(208,51,4,'#93969a')+led(216,32);
  stage('sipeed-maixcam2',320,209,face,{matrix:lean,ex:12,ey:26});
}
{
  const face=casework(0,0,289,218,20,25,46,'coal','side')+
    rect(62,4,134,210,5,'pcb')+traces(84,47,48,145)+flex(95,10,73)+
    grilleSlits(12,18,44,16,8,3)+grilleSlits(208,19,65,16,8,3)+
    parts(181,37,17,9,90)+chip(112,144,31)+rect(85,119,33,43,2,'copper')+
    casework(58,40,102,92,3,9,23,'coal')+barrel(96,73,54,19,36)+
    shield(128,168,44,37)+usbc(116,200,42)+use('screw',27,190,1.25)+use('screw',260,190,1.25);
  stage('sipeed-maixcam',289,218,face,{matrix:bench,ex:22,ey:47});
}
{
  const shell=casework(0,0,309,195,13,26,41,'coal','side')+
    grilleSlits(20,71,94,16,6,3)+grilleSlits(195,71,94,16,6,3)+
    rect(16,82,33,93,4,'copper')+
    casework(122,7,62,61,8,2,4,'bond')+barrel(146,30,25,6,7)+
    rect(15,9,35,25,4,'glass')+rect(257,9,35,25,4,'glass')+
    dot(32,20,7,jet,'#51565b')+dot(273,20,7,jet,'#51565b')+
    use('screw',168,159)+dot(147,160,3.1,jet)+
    group('matrix(1 0 .634 1 0 195)',header(33,7,3)+rect(119,14,67,13,3,jet,'#bb9553',2)+usbc(218,14,40))+
    group('matrix(.634 1 0 1 309 0)',rect(13,71,8,81,3,jet));
  stage('dfrobot-huskylens-2-tf',309,195,shell,{matrix:[.91,-.296,.461,.772],ex:26,ey:41});
}
{
  const face=field(195,313,'pcb')+rect(1,21,193,263,3,'glass',jet)+
    hillside(14,53,167,214,'dawn')+shine(14,53,167,214)+
    lens(97,34,10)+solder(7,30,4,9)+led(165,36)+
    repeated(5,i=>scale(7+i*37,290,.49,.66,header(0,0,4)))+
    button(11,2,21,15)+parts(51,11,6,9)+usbc(129,1,42)+
    line('M59 125v-9h11M127 116h10v9M59 180v11h11M127 191h10v-11','#fbf5de',2);
  stage('dfrobot-unihiker-k10',195,313,face,{matrix:lean,ex:5,ey:7});
}

// Double rows of gold pads, sockets and traces distinguish these embedded boards.
{
  const pcb=field(151,323,'pcb')+corners(151,323,9,'hole')+
    traces(30,23,70,261,11)+traces(9,137,50,125,9)+
    shield(36,10,79,61)+chip(48,154,54,54,10)+chip(48,221,28,32,4)+
    parts(112,153,13,9,90)+parts(27,94,6,9,90)+parts(12,232,6,8,90)+
    repeated(2,i=>rect(20+i*61,80,54,29,2,i?'#1f72ad':'#b0323b',shade)+rect(26+i*61,86,42,17,2,jet)+
      repeated(5,j=>rect(28+i*61+j*8,88,4,10,1,'brass')))+
    flex(52,121,61)+dot(126,257,11,'silver',shade)+dot(126,257,4,shade)+
    shield(19,273,47,39)+shield(83,273,47,39)+usbc(21,307,42)+usbc(85,307,42)+header(10,33,2)+
    header(108,33,2)+solder(8,115,8,13)+solder(143,115,8,13);
  stage('m5stack-llm630-compute-kit',151,323,pcb,{matrix:[.86,-.36,.59,.764],ex:3,ey:9});
}
{
  const pcb=field(191,231,'pcb')+corners(191,231,12,'hole',1.1)+
    fingers(5,39,9,19)+turn(180,95.5,115.5,fingers(5,39,9,19))+
    traces(53,71,53,122,6)+rect(61,-3,69,41,3,'silver','#616565')+usbc(60,-7,71)+
    parts(24,51,4,9)+parts(147,45,4,8,90)+chip(132,152,25,22,4)+
    rect(69,129,55,56,3,'copper',shade)+flex(59,173,76)+
    casework(50,54,89,85,6,6,12,'coal','side')+barrel(88,87,39,8,14)+
    rect(48,198,94,20,2,'shell',shade)+grilleSlits(55,204,80,2,5)+
    button(25,189,16,22)+led(149,95);
  stage('seeed-xiao-esp32s3-sense',191,231,pcb,{matrix:lean,ey:6,ex:5});
}
{
  const pcb=field(179,271,'#214681')+
    traces(27,40,57,183,11)+traces(84,63,27,130,6)+
    corners(179,271,9,'hole')+rect(22,12,135,42,3,'shell','#879297')+
    flex(24,21,130,22)+rect(37,41,105,7,1,'#bab9ae')+
    solder(21,112,8,17)+solder(158,112,8,17)+
    parts(40,165,6,8,90)+parts(127,146,6,9,90)+parts(76,115,8,8)+
    chip(56,133,52,51,9)+chip(48,83,20,24,4)+header(13,59,2)+
    dot(149,75,10,'silver',shade)+dot(149,75,4.5,jet)+button(45,205,24,24)+
    button(111,205,24,24)+shield(63,222,54,51)+usbc(62,262,56);
  stage('seeed-grove-vision-ai-v2',179,271,pcb,{matrix:leftward,ex:3,ey:9});
}
{
  const pcb=field(157,249,'pcb')+solder(9,21,14,16)+solder(148,21,14,16)+
    traces(17,38,63,155,11)+flex(39,3,82,16)+parts(28,28,10,10)+
    chip(34,73,63,60,8)+chip(103,58,28,34,6)+chip(99,150,30,32,4)+
    shield(31,156,61,53)+parts(98,143,5,8)+parts(23,65,11,8,90)+parts(55,138,4,8)+
    led(114,211)+button(31,219,18,15)+button(106,219,18,15)+
    rect(55,206,44,44,2,'silver',shade)+usbc(54,241,45)+
    rect(35,40,55,18,2,shade)+grilleSlits(40,44,44,2,5)+use('screw',124,14,.7);
  stage('sipeed-licheerv-nano-we',157,249,pcb,{matrix:bench,ex:4,ey:6});
}
{
  const pcb=field(219,219,'green')+traces(29,25,78,139,10)+
    corners(219,219,16,'hole',1.59)+solder(12,55,5,15)+solder(197,68,4,17)+
    parts(29,44,7,9)+parts(41,92,9,7.4,90)+parts(172,88,9,8.5,90)+
    chip(153,34,30,29,6)+flex(42,6,135,20)+rect(61,163,76,45,2,'copper')+flex(32,187,150,22)+
    casework(48,59,118,116,4,5,9,'pcb')+barrel(99,103,52,13,18)+
    dot(15,172,7,'brass')+dot(15,172,4,jet)+dot(197,172,7,'brass')+dot(197,172,4,jet);
  stage('raspberry-pi-ai-camera',219,219,pcb,{matrix:lean,ex:4,ey:8});
}
function nicla(id,cam) {
  const w=213;
  const base=field(w,w,'pcb')+fingers(5,13,9,23)+turn(180,w/2,w/2,fingers(5,13,9,23))+
    traces(41,11,71,168,11)+traces(30,102,61,66,6)+
    parts(24,86,4,9)+parts(25,163,6,8)+parts(188,122,7,8,90)+
    chip(135,31,42,43,8)+chip(28,168,36,36,6)+chip(78,168,34,35,6)+
    button(24,18,20,27)+use('hole',29,62,1.15)+solder(31,98,3,11)+
    rect(67,202,55,15,2,'silver')+usbc(68,209,54);
  const face=cam?
    rect(62,0,45,80,3,'copper')+
    casework(55,7,62,59,3,3,7,'coal')+lens(85,34,25)+
    chip(66,93,66,62,10)+shield(143,99,42,68)+
    parts(49,79,13,9)+parts(185,31,7,8,90)+
    use('screw',157,189,1.8)+led(46,111):
    shield(47,11,55,64)+
    chip(61,90,32,32,5)+chip(136,123,36,32,6)+
    traces(97,72,36,80,7)+parts(119,100,6,9)+parts(76,141,8,8)+
    use('hole',132,185,1.4)+header(146,183,3)+led(42,140);
  stage(id,w,w,base+face,{matrix:cam?lean:leftward,ex:4,ey:10});
}
nicla('arduino-nicla-vision',true);
nicla('arduino-nicla-voice',false);

{
  const board=field(302,174,'pcb')+traces(50,29,88,117,11)+
    parts(129,156,12,9)+parts(220,71,9,9,90)+
    chip(93,136,21,22,4)+header(14,62,3)+header(235,60,3)+
    corners(302,174,19,'hole',1.76)+use('screw',26,121,1.35)+use('screw',276,121,1.35)+
    dot(67,17,14,'silver')+dot(67,17,4,jet)+dot(232,17,14,'silver')+dot(232,17,4,jet)+
    casework(77,26,145,95,5,10,16,'coal','side')+
    repeated(24,i=>line(`M84 ${31+i*3.5}H217`,'#48525d',.56,.4))+
    button(53,141,23,20)+led(249,143);
  stage('dfrobot-gravity-sen0539-en',302,174,board,{matrix:[.88,-.36,.5,.76],ex:3,ey:7});
}

{
  const w=330,h=233;
  const board=field(w,h,'pcb')+corners(w,h,10,'hole')+
    traces(18,65,126,93)+traces(146,12,100,185,10)+traces(84,118,61,58)+
    shield(15,8,67,65)+flex(14,91,57)+flex(11,152,76)+
    parts(96,12,19,9)+parts(270,41,12,8,90)+parts(22,135,11,8)+
    parts(143,82,8,9)+parts(97,24,7,9,90)+parts(124,123,8,9,90)+
    chip(131,31,24,24,4)+chip(193,27,30,29,5)+chip(78,100,25,25,5)+
    chip(136,95,38,36,6)+chip(213,83,32,27,5)+chip(241,147,29,30,6)+
    rect(13,180,45,51,2,'silver',shade)+rect(18,191,36,38,1,'#b8b9b7')+
    dot(85,12,5,'silver')+dot(85,12,2,jet)+dot(254,12,5,'silver')+dot(254,12,2,jet)+
    repeated(8,i=>button(65+i*27,202,19,22))+
    repeated(4,i=>scale(293,52+i*40,.56,1.2,header(0,0,4)))+
    button(152,156,43,22)+led(119,185)+led(134,185,'#d98a5b')+usbc(265,213,37);
  stage('espressif-esp32-s3-korvo-2-v3-1',w,h,board,{matrix:lean,ey:6,ex:4});
}
{
  const board=field(337,261,'pcb')+corners(337,261,12,'hole',1.3)+
    traces(51,40,143,151,11)+traces(169,60,74,134,12)+traces(40,93,36,111,8)+
    socket(29,9,15,true)+socket(29,23,15,true)+
    chip(71,108,72,69,12)+chip(204,87,35,36,6)+chip(265,63,27,26,5)+
    parts(37,51,12,10)+parts(65,97,12,8)+parts(159,121,11,9,90)+
    parts(225,164,8,9)+parts(75,188,9,9)+parts(266,105,5,10,90)+
    shield(253,6,58,43)+button(157,43,22,24)+button(161,80,22,24)+
    turn(90,28,67,flex(28,67,69,14))+turn(90,28,154,flex(28,154,60,14))+
    shield(20,213,58,43)+rect(25,248,49,12,1,jet)+rect(26,250,45,3,1,cream)+
    shield(254,183,64,73)+rect(260,224,52,34,2,shade)+rect(268,228,36,8,1,'brass')+
    repeated(3,i=>shield(90+54*i,225,39,33)+usbc(90+54*i,250,39))+
    rect(142,186,48,21,2,shade)+rect(148,183,19,18,2,'silver')+
    use('screw',60,84)+dot(227,53,10,'silver')+dot(227,53,3.5,jet)+led(317,102)+led(317,120,'#e88671');
  stage('espressif-esp32-p4-function-ev-board',337,261,board,{matrix:[.89,-.31,.45,.738],ex:4,ey:7});
}
function openMV(id,n6) {
  const w=213,h=266;
  const top=field(w,h,'wine')+corners(w,h,12,'hole',1.3)+
    traces(44,30,59,192,13)+parts(182,34,21,9,90)+
    parts(24,53,11,9,90)+parts(27,187,11,9)+
    chip(40,120,54,56,8)+shield(108,124,49,60)+
    rect(48,14,111,97,4,'pcb',shade,1.7)+
    rect(131,5,24,10,2,'shell',shade)+rect(27,36,21,14,2,'toner')+
    shield(71,212,57,51)+usbc(72,252,54)+header(137,221,3)+
    button(28,224,22,21)+led(122,196)+
    (n6?socket(12,126,10)+socket(195,126,10)+rect(33,193,54,20,2,'coal',shade):
        solder(11,32,14,15)+solder(202,32,14,15)+shield(28,192,36,67)+chip(162,133,24,33,5))+
    barrel(n6?76:85,n6?14:32,51,n6?27:17,n6?52:31);
  stage(id,w,h,top,{matrix:n6?[.958,.215,-.295,.845]:leftward,ex:4,ey:9,margin:n6?16:8});
}
openMV('openmv-n6',true);
openMV('openmv-ae3',false);

// Alternating fins and a white center layer wrap around both visible sides.
{
  const w=192, ex=97, ey=144;
  const side = right=>rect(0,0,w,ey,6,'coal',jet)+
    rect(0,17,w,55,2,right?'#b1b4b0':'shell')+repeated(22,i=>rect(3+8.5*i,60,5.1,54,1.45,jet,'#61656b',.48))+
    line('M1 115H190','#8a8d8c',.78)+
    (right?usbc(78,119,34)+dot(132,126,2,jet):rect(53,124,87,7,2,jet)+led(22,124));
  const face=group(`matrix(1 0 ${ex/ey} 1 0 192)`,side(false))+
    group(`matrix(0 1 ${ex/ey} 1 192 0)`,side(true))+
    rect(0,0,192,192,8,'glass',jet,1.6)+rect(5,5,182,182,6,'none','#46505e',1.1)+
    repeated(4,i=>turn(90*i,96,96,dot(40,40,11,'bond',jet,1.1)+dot(40,40,6,'#545969')))+
    lens(96,96,22)+shine(9,8,174,176);
  stage('seeed-recamera-2002w-8gb',w,w,face,{matrix:[.86,.382,-.656,.564],ex,ey,high:398,wide:546});
}
{
  // The transparent polycarbonate shell of the Pyramid sits over a populated base.
  const foot=path('M13 131L177 55 397 144 228 266Z','pewter',shade,2)+
    path('M13 131L226 231 397 144V173L228 277 13 164Z','coal',shade,1.5)+
    path('M16 128L180 36 396 140 226 233Z','pcb',shade,2);
  const card=group('matrix(.84 .405 -.72 .414 180 46)',traces(24,19,126,146,10)+traces(81,44,136,138,8)+
    rect(28,18,189,179,2,'none','#baad89')+chip(79,67,72,75,12)+shield(43,24,44,36)+
    parts(55,168,14,9)+parts(27,77,10,7,90)+chip(172,72,29,32,5)+chip(171,118,29,32,5));
  const ports=group('matrix(1 -.59 0 1 229 224)',repeated(4,i=>rect(8+39*i,1,34,31,2,'silver',shade)+
    rect(10+39*i,6,30,20,1,jet)+rect(11+39*i,9,28,i%2?9:6,1,i%2?'#5276a5':'brass')))+
    group('matrix(1 .47 0 1 18 128)',grilleSlits(12,7,118,4,5)+usbc(159,8,35));
  const shell=path('M14 125L198 -51 396 139 226 233Z','film','#e6efec',2,.41)+
    path('M14 125L198 -51 226 233Z','#dce6f0','#edf7f7',2,.42)+
    path('M14 125L198 -51 57 145Z','#edfaff',null,1,.4)+
    path('M198 -51L300 194 353 166Z','#e2f3fd',null,1,.26)+
    line('M14 126L198 -51 396 139 226 233 14 126M198 -51L226 233','#eff7fb',2.8,.82)+
    dot(199,-26,16,'#9ed8ff',null,1,.42)+dot(199,-26,7,'#63a8e6','#dcf8ff',2.6)+
    line('M44 105L179 -21M238 1L366 125','#fff',2,.59);
  stage('m5stack-ai-pyramid-4gb',407,343,move(0,58,foot+card+ports+shell),{matrix:[1,0,0,1],stand:'pyramid',high:355});
}

if (art.size !== items.length) throw Error(`Expected ${items.length} studies, got ${art.size}`);
for (const {id} of items) {
  const picture = art.get(id);
  if(!picture || !/^[a-z0-9-]+$/.test(id)) throw Error(`No illustration for ${id}`);
  if (/NaN|undefined|Infinity|<(image|text|foreignObject|script)\b|href="[^#]/i.test(picture)) throw Error(`Invalid illustration for ${id}`);
}
mkdirSync(out, { recursive: true });
for (const [id,svg] of art) writeFileSync(resolve(out,`${id}.svg`),svg);
console.log(`Drew ${art.size} hardware illustrations.`);
