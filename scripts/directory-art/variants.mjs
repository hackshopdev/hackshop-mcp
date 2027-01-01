// Original vector drawings for the individual variants in variants.json.
// Rebuild with node scripts/directory-art/variants.mjs from any working directory.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const site=fileURLToPath(new URL('../../site/', import.meta.url));
const models=JSON.parse(readFileSync(site+'lib/directory-data/variants.json','utf8'));
const out=site+'public/directory-art/';
const results=new Map();
const sage='#aeb6af', ink='#0c1219', lead='#353d42', cream='#f4f2ec', gold='#e1b869';
const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const num=n=>Math.round(n*100)/100;
const palette={
  pcb:['#353d40','#22282b','#111619'],
  chip:['#414950','#292e32','#141820'],
  edge:['#383f43','#12181a','#4a5257','#191d23'],
  metal:['#eeeeec','#a3adb5','#e9e7e1','#70787f'],
  ivory:['#fdfbf1','#eaeae7','#c5c7c5'],
  night:['#142033','#283e55','#235765'],
  plug:['#1a1d20','#454a50','#131518','#090b0c','#1b1e23'],
  tea:['#29434c','#c17d5f','#f1b46a'],
  amber:['#fed589','#ffc261','#f79139'],
  copper:['#ffd08c','#eb9242','#a25b29'],
};
const paint=c=>palette[c]?`url(#${c})`:c;
const style=(fill,stroke,width=1,op=1)=>` fill="${paint(fill)}"${stroke?` stroke="${stroke}" stroke-width="${num(width)}"`:''}${op<1?` opacity="${op}"`:''}/>`;
const box=(x,y,w,h,r,...p)=>`<rect x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}" rx="${r}"`+style(...p);
const disk=(x,y,r,...p)=>`<circle cx="${num(x)}" cy="${num(y)}" r="${num(r)}"`+style(...p);
const poly=(d,...p)=>`<path d="${d}"`+style(...p);
const line=(d,c,w=1,op=1)=>poly(d,'none',c,w,op);
const group=(transform,inside)=>`<g transform="${transform}">${inside}</g>`;
const move=(x,y,body)=>group(`translate(${num(x)} ${num(y)})`,body);
const rotate=(a,x,y,body)=>group(`rotate(${a} ${x} ${y})`,body);
const mount=(x,y,r=5)=>disk(x,y,r+2,'metal',ink,.8)+disk(x,y,r,ink)+disk(x+.4,y+.9,r-1,sage);
const corners=(w,h,m=10,r=5)=>mount(m,m,r)+mount(w-m,m,r)+mount(m,h-m,r)+mount(w-m,h-m,r);
const aux=(x,y,n)=>move(x,y,range(n,i=>box(i*8,0,6,3.6,.5,'metal')+box(i*8+1.7,-.1,2.7,3.8,.2,i%3?'#bba77d':lead)));
const plated=(x,y,w,h,r,dx,dy,surface,side='edge')=>{
  const k=Math.hypot(dx,dy);
  const left=num(x+r-r*dy/k),bottom=num(y+h-r+r*dx/k),right=num(x+w-r+r*dy/k),top=num(y+r-r*dx/k);
  return box(x+dx,y+dy,w,h,r,side)+poly(`M${left} ${bottom}l${dx} ${dy}L${num(right+dx)} ${num(top+dy)}l${-dx} ${-dy}Z`,side)+
    box(x,y,w,h,r,surface,ink,.7)+box(x+1,y+1,w-2,h-2,r,'none','#fff',.8,.23);
};
const shell='M8 61L48 8Q54 1 69 1H312Q324 1 331 11L377 81Q386 94 380 108L361 143Q356 152 341 152H58Q44 152 38 142L5 93Q0 75 8 61Z';
function collect(id,w,h,face,angle=[.95,.25,-.4,.78],dy=8,dx=3) {
  const [a,b,c,d]=angle,xSize=Math.abs(a)*(w+dx)+Math.abs(c)*(h+dy),ySize=Math.abs(b)*(w+dx)+Math.abs(d)*(h+dy);
  const s=Math.min((id==='flipper-zero'?570:484)/xSize,356/ySize);
  const pose=[a*s,b*s,c*s,d*s,320-(a*(w+dx)+c*(h+dy))*s/2,231-(b*(w+dx)+d*(h+dy))*s/2].map(i=>Math.round(i*1e4)/1e4);
  const shadow=id==='flipper-zero'?
    `<g filter="url(#penumbra)">${move(12,36,poly(shell,'#152120',null,1,.49))}</g>`+
    `<g filter="url(#rim)">${move(8,30,poly(shell,'#152120',null,1,.46))}</g>`:
    `<g filter="url(#penumbra)">${box(dx+10,dy+13,w-3,h-3,11,'#1e2627',null,0,.48)}</g>`+
    `<g filter="url(#rim)">${box(dx+2,dy+6,w-2,h-2,9,'#263031',null,0,.37)}</g>`;
  const gradients=Object.entries(palette).map(([key,list])=>{
    if(!face.includes(`url(#${key})`))return '';
    const [tx,ty]=['metal','edge','plug'].includes(key)?[1,0]:['tea','night'].includes(key)?[0,1]:[.66,1];
    return `<linearGradient id="${key}" x2="${tx}" y2="${ty}">`+list.map((color,i)=>`<stop offset="${num(i/(list.length-1))}" stop-color="${color}"/>`).join('')+'</linearGradient>';
  }).join('');
  const filters=['penumbra','rim'].map((tag,k)=>`<filter id="${tag}" x="-50%" y="-60%" width="200%" height="230%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="${k?3:11}"/></filter>`).join('');
  const src=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" width="640" height="480" stroke-linejoin="round" stroke-linecap="round"><defs>${filters}${gradients}</defs>${box(0,0,640,480,0,sage)}${group(`matrix(${pose.join(' ')})`,shadow+face)}</svg>\n`;
  if(results.has(id)||/undefined|NaN|Infinity|<(script|text|image|foreignObject)\b/.test(src)) throw Error(`Bad artwork for ${id}`);
  results.set(id,src);
}
function traces(x,y,n,k=22) {
  return move(x,y,range(n,i=>line(`M${i*4} 0h${k}l31 30h${2*k}l18 -18`,'#a2afaa',.6,.54)));
}
function ic(x,y,w,h,n=6) {
  const runs=range(n,i=>`M${num(x+5+i*(w-10)/(n-1))} ${y-3}v${h+6}M${x-3} ${num(y+5+i*(h-10)/(n-1))}h${w+6}`);
  return line(runs,'#c4bca8',1.45)+plated(x,y,w,h,2,1,1.4,'chip')+disk(x+5,y+5,1.62,'#6f7d7f');
}
const usb=(x,y)=>move(x,y,box(0,0,53,15,7,'metal',ink,.74)+box(3,2,47,11,5,ink)+box(8,7,37,2,1,'#a9acab'));

// Capacitive glass, exposed display edge, and the larger amber board have different bezels.
function viewports() {
  const glass=plated(0,0,367,208,10,7,13,'pcb')+corners(367,208,11,6.6)+
    box(20,7,327,193,2,'chip',ink)+box(24,11,319,185,2,'night',ink)+
    range(3,j=>move(84+99*j,96,
      disk(0,0,39,'none','#88a9b5',5,.21)+
      rotate(j*49,0,0,line('M-29 27A39 39 0 1 1 39 0',['#faac6f','#5bd1bb','#96b8e3'][j],5.4))+
      range(12,i=>rotate(30*i,0,0,line('M0 -31v4','#c5d6d7',1.15)))+
      rotate(23+j*48,0,0,line('M0 6v-29','#f1f4ef',2.1))+disk(0,0,4,cream)))+
    range(3,j=>box(57+99*j,163,54,4,2,'#a1c2cc',null,1,.52))+
    poly('M25 12H343V34L25 172Z','#fff',null,1,.055)+aux(251,202,7);
  collect('guition-jc4827w543c-i',367,208,glass,[.94,.25,-.36,.839],13,7);
  const bare=plated(0,0,367,208,10,6,11,'pcb')+corners(367,208,10,6.5)+
    box(19,0,329,208,2,'ivory','#979999')+box(27,12,313,179,1,'tea')+
    disk(242,72,29,'#ffe1aa')+
    poly('M27 147L81 96 147 140 176 115 224 142 296 83 340 111V191H27Z','#6c5e6b')+
    poly('M27 142L81 124 135 155 256 131 340 165V191H27Z','#254859')+
    range(6,i=>line(`M${190+i*4} ${162+i*5}h${75-i*9}`,'#e7ae83',1.1,.77))+
    poly('M340 12H352L361 20V32H340Z','#4a866b')+
    line('M34 19H245',cream,1,.52);
  collect('guition-jc4827w543n-i',367,208,bare,[.945,-.261,.32,.84],11,6);
  const large=plated(0,0,399,253,5,9,15,'copper','#784927')+corners(399,253,8,3.1)+
    box(10,8,379,237,1,'ivory','#916835')+box(21,16,357,214,1,'night',ink)+
    range(17,i=>{const height=31+83*Math.sin(i*.46)**2;return box(42+19*i,198-height,10,height,2,i===11?'#f4ae6c':'#6ec8be',null,1,.82)})+
    range(5,i=>line(`M36 ${44+i*37}H359`,'#d5e2df',.72,.46))+
    line('M41 114L79 58 117 66 155 108 193 78 231 41 269 57 307 46 350 54','#f1e7d6',2.2)+
    disk(231,41,4.5,'#f4bd78',cream,1)+aux(46,246,9)+aux(291,246,5);
  collect('guition-esp32-8048s070n',399,253,large,[.975,.15,-.19,.9],15,9);
}
viewports();

// The three Sipeed variants share a core board. Show the back of the B, the
// Ethernet jack of the E, and the green wireless module on the W.
function nano(version,angle) {
  const e=version==='e',wireless=version==='w';
  const base=plated(0,0,157,249,4,3,6,'pcb')+
    range(2,i=>range(14,j=>disk(i?148:9,20+j*16,4.5,gold)+disk(i?148:9,20+j*16,2.5,ink)))+
    rotate(90,47,30,traces(47,30,9,28))+rotate(90,123,57,traces(123,57,8,26))+
    aux(27,125,13)+aux(73,196,6)+aux(41,57,5)+
    ic(37,136,42,44,7)+ic(99,143,21,26,4)+
    plated(55,203,46,46,1,1,2,'metal')+usb(52,241)+
    range(2,i=>move(i?107:24,218,box(0,0,22,17,1,'metal',ink,.8)+disk(11,8,6.5,lead,ink,.8)))+
    disk(130,184,2,'#eaab82')+disk(32,196,2.1,'#9bddad');
  let top;
  if(e) {
    top=plated(21,20,111,114,3,15,29,'metal','edge')+
      box(27,26,99,86,2,ink,'#d2d3cb',1.5)+
      poly('M32 37H120V89H96V100H57V89H32Z','#262b32')+
      range(8,i=>box(43+i*9,38,3,29,1,gold))+
      box(30,115,20,10,2,'#8fc368')+box(103,115,20,10,2,'#dfb468')+
      line('M41 137H135M43 145H137','#a5b4b4',1.35,.65);
  } else if(wireless) {
    top=plated(27,10,104,114,1,3,5,'#237456')+
      range(2,i=>range(11,j=>box(i?127:25,18+j*9,8,3,1,gold)))+
      ic(43,40,39,40,8)+ic(89,79,27,26,4)+aux(51,93,4)+
      box(74,15,28,17,3,'metal',ink,.6)+aux(47,110,9)+
      disk(112,43,10,'copper','#e6d4a2')+disk(112,43,6.1,cream)+disk(112,43,2.5,lead)+
      rotate(90,121,6,aux(121,6,6));
  } else {
    top=ic(42,45,69,67,11)+box(27,3,102,17,1,'ivory',ink)+
      range(20,i=>box(34+i*4.7,14,2,9,.4,gold))+aux(30,30,13)+
      rotate(90,125,45,aux(125,45,9))+plated(84,135,51,48,1,2,3,'metal')+
      line('M91 139H130V170H91Z','#878988',.8)+disk(119,153,3,lead);
  }
  collect('sipeed-licheerv-nano-'+version,157,249,base+top,angle,7,3);
}
nano('b',[.75,.411,-.654,.659]);
nano('e',[.95,.24,-.33,.81]);
nano('w',[.946,-.19,.333,.881]);

function accelerator(size,angle) {
  const board=plated(0,0,395,110,2,2,4,'pcb')+
    range(28,i=>i===4||i===5?'':box(-2,3+i*3.75,15,2.7,.2,gold))+
    box(-4,18,23,6,1,sage)+poly('M396 41A14 14 0 0 0 396 69H405V41Z',sage)+line('M396 40A15 15 0 0 0 396 70','#979fa1',2)+
    traces(154,18,12,39)+traces(174,44,8,45)+
    ic(33,16,63,80,11)+ic(111,9,89,89,14)+ic(271,32,33,31,6)+
    aux(212,12,10)+aux(214,95,8)+aux(301,8,8)+aux(334,74,6)+
    range(4,i=>move(214+i*13,32,box(0,0,10,16,1,'metal')+box(2,3,6,10,.6,'#b0a285')+
      box(0,21,10,16,1,'metal')+box(2,24,6,10,.6,'#998979')))+
    range(7,i=>mount(328+i*6.5,18,1.9))+
    ic(316,38,28,25,5)+ic(274,73,41,19,6)+
    aux(226,80,6)+aux(330,88,5)+disk(363,51,3.8,gold)+disk(363,51,2,ink)+
    line('M30 12V99H95M109 13V98H202','#acaca4',.88,.65);
  collect(`asus-ugen300-m2-${size}gb`,395,110,board,angle,4,2);
}
accelerator(2,[.91,.326,-.46,.82]);
accelerator(8,[.811,-.454,.48,.766]);

{
  const stick=plated(0,0,117,258,11,17,23,'plug','edge')+
    box(29,-51,63,54,3,'metal',lead,.9)+box(29,-51,63,18,8,'metal',ink,.85)+
    box(32,-48,57,12,6,ink)+box(39,-43,43,3,1.5,'#919797')+
    line('M13 4H106M7 21V236Q7 251 17 252H109','#e6eaed',.91,.28)+
    line('M109 10V240','#080b10',1.5,.51)+
    line('M9 246H110','#0b0f13',1.2,.71);
  const cap=plated(0,1,116,62,10,15,20,'plug')+
    box(4,4,107,20,7,'edge',ink,.9)+box(10,8,96,11,4,ink)+
    line('M8 29V54H109','#c3c9ce',1,.34);
  collect('trustkernel-plugmate-4gb-128gb',117,399,move(0,149,stick)+cap,[.854,.44,-.69,.698],17,15);
}
{

  const body=range(5,k=>move(5-k,26-k*5,poly(shell,k===0?'#5c656c':k===1?'#a3a8aa':'#c4c9c9')))+
    poly(shell,'ivory','#81898d',1)+
    line('M51 13L19 72Q13 79 20 89L42 117H335Q360 117 354 98L332 67H305','#929797',1.2,.87)+
    box(53,19,154,94,10,'ivory','#838b8e',1.1)+box(61,28,137,74,4,'amber','#888579',1.3)+
    line('M72 93H187M127 36V52M127 61V76','#7d5525',1.7)+
    box(91,55,8,17,1,'#593817')+box(158,71,8,17,1,'#593817')+
    disk(251,65,44,'edge')+disk(251,63,42,'copper','#cf6c2c',.84)+
    disk(251,63,17,'amber','#9a4721',.93)+
    range(4,i=>rotate(90*i,251,63,poly('M243 37L251 28L259 37Z','#ab491d')))+
    disk(307,91,14,'edge')+disk(306,89,12,'copper')+
    line('M300 89H309Q312 89 312 94M300 89L305 85M300 89L305 93',cream,1.1)+
    range(4,i=>box(268+i*11,133,5,3,1,lead));
  collect('flipper-zero',383,152,body,[.945,.277,-.54,.726],26,5);
}
if(models.length!==results.size)throw Error('Check hardware record and drawing counts.');
mkdirSync(out,{recursive:true});
for(const model of models) {
  if(!results.has(model.id))throw Error(`No drawing for ${model.id}`);
  writeFileSync(out+model.id+'.svg',results.get(model.id));
}
console.log(`Drew ${results.size} hardware variants.`);
