import {ja, tr} from './locale.mjs'

// The original engraving is also the stable Three.js mesh name. Translate
// only its painted face, leaving dimensions, switches and fit logic intact.
const engravingJa = {
  OFF: '切', ON: '入', ZERO: 'ゼロ',
  'DIGITAL    /    0.01 mm': 'デジタル  /  0.01 mm',
  'SLOT   /   7.40 mm': '溝幅  /  7.40 mm',
  CLEARANCE: '隙間あり', 'AT LIMIT': '隙間なし', 'TOO WIDE': '厚すぎ',
  THREAD: 'ねじ規格', RATCHET: 'ラチェット'
}

/**
 * Two bench instruments, drawn at hardware scale. Public transforms are metres.
 * The child group carries millimetres so that nominal dimensions remain legible.
 */
export function createInstrument(THREE, type) {
  const T=THREE, pi=Math.PI, tau=2*pi
  const root=new T.Group()
  root.name=type==='caliper'?'Digital caliper':'Ratcheting driver'
  function group(parent,name,x=0,y=0,z=0){
    const g=new T.Group()
    g.name=name; g.position.set(x,y,z); parent.add(g)
    return g
  }
  const rig=group(root,'Instrument geometry')
  rig.scale.setScalar(.001)
  const limit=(n,lo,hi)=>Number.isFinite(+n)?Math.max(lo,Math.min(hi,+n)):lo
  const paint=(color,metalness,roughness)=>new T.MeshStandardMaterial({color,metalness,roughness})
  const flat=color=>new T.MeshBasicMaterial({color,toneMapped:false})
  const alloy=paint(0xabc1cc,.72,.28), shine=paint(0xe4eff0,.74,.21)
  const dark=paint(0x344049,.49,.35), black=paint(0x151b1e,.15,.56)
  const rubber=paint(0x1d2427,.035,.78),orange=paint(0xff631c,.03,.36)
  const warm=paint(0xefae55,.62,.3), charcoal=paint(0x141719,.24,.32)
  const ivory=flat(0xeaeae5),good=flat(0x48e5c0),warn=flat(0xff812a),ink=flat(0x172328)
  function mesh(parent,name,geometry,material,x=0,y=0,z=0){
    const m=new T.Mesh(geometry,material)
    m.name=name;m.position.set(x,y,z);m.castShadow=!material.isMeshBasicMaterial;m.receiveShadow=m.castShadow
    parent.add(m)
    return m
  }
  function extrude(parent,name,shape,mat,x,y,z,d,b=0){
    const depth=d-2*b
    const g=new T.ExtrudeGeometry(shape,{depth,curveSegments:5,bevelEnabled:b>0,bevelThickness:b,bevelSize:b,bevelSegments:3})
    g.translate(0,0,-depth/2)
    return mesh(parent,name,g,mat,x,y,z)
  }
  function plate(parent,name,mat,x,y,z,w,h,d,r=0,b=0){
    if(!r)return mesh(parent,name,new T.BoxGeometry(w,h,d),mat,x,y,z)
    const A=w/2-b,B=h/2-b,R=Math.min(A,B,Math.max(.01,r-b))
    const p=new T.Shape()
    p.moveTo(-A+R,-B);p.lineTo(A-R,-B);p.quadraticCurveTo(A,-B,A,-B+R)
    p.lineTo(A,B-R);p.quadraticCurveTo(A,B,A-R,B)
    p.lineTo(-A+R,B);p.quadraticCurveTo(-A,B,-A,B-R)
    p.lineTo(-A,-B+R);p.quadraticCurveTo(-A,-B,-A+R,-B)
    return extrude(parent,name,p,mat,x,y,z,d,b)
  }
  function contour(parent,name,mat,points,z,d,b=0){
    return extrude(parent,name,new T.Shape(points.map(p=>new T.Vector2(...p))),mat,0,0,z,d,b)
  }
  function pin(parent,name,mat,x,y,z,r,h,axis='z',n=36){
    const item=mesh(parent,name,new T.CylinderGeometry(r,r,h,n),mat,x,y,z)
    if(axis==='z')item.rotation.x=pi/2
    if(axis==='x')item.rotation.z=-pi/2
    return item
  }
  // Single draw call per set of parallel engravings or flutes.
  function bars(parent,name,mat,boxes){
    const coords=[], b=new T.BoxGeometry(1,1,1).toNonIndexed()
    const pos=b.getAttribute('position')
    for(const [x,y,z,w,h,d,ax=0,az=0] of boxes){
      const rot=new T.Euler(ax,0,az)
      for(let i=0;i<pos.count;i++){
        const v=new T.Vector3(pos.getX(i)*w,pos.getY(i)*h,pos.getZ(i)*d).applyEuler(rot)
        coords.push(v.x+x,v.y+y,v.z+z)
      }
    }
    b.dispose()
    const geom=new T.BufferGeometry()
    geom.setAttribute('position',new T.Float32BufferAttribute(coords,3))
    geom.computeVertexNormals()
    return mesh(parent,name,geom,mat)
  }
  function title(parent,str,x,y,z,width,height,color='#edf3ec',bold=650){
    if(typeof document==='undefined') return
    const el=document.createElement('canvas')
    el.width=Math.max(96,Math.round(width/height*96));el.height=96
    const ctx=el.getContext('2d')
    if(!ctx)return
    const label=tr(str,engravingJa[str]??str)
    ctx.font=bold+(ja&&label!==str
      ?' 70px "Hiragino Sans","Yu Gothic",Meiryo,"Noto Sans CJK JP",sans-serif'
      :' 76px "Helvetica Neue",Arial,sans-serif')
    ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.fillText(label,el.width/2,49,el.width-4)
    const map=new T.CanvasTexture(el)
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
    const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false})
    return mesh(parent,str,new T.PlaneGeometry(width,height),material,x,y,z)
  }
  function bolt(parent,x,y,z,r){
    pin(parent,'Fastener',shine,x,y,z,r,.8)
    pin(parent,'Socket',ink,x,y,z+.44,r*.56,.1,'z',6)
  }
  if(type==='caliper'){
    const datum=-76
    const bed=group(rig,'Beam and fixed jaw',datum,0,0)
    plate(bed,'Ground steel scale',alloy,79,13,-2,213,19,4,1.1,.39)
    plate(bed,'Recess',black,84,8,.15,200,4.6,.5)
    plate(bed,'Enamel rule',orange,84,7.1,.43,200,.7,.1)
    const scale=[]
    for(let i=0;i<=175;i++){
      const l=i%10===0?5.7:(i%5===0?4.1:2.3)
      scale.push([i,22-l/2,.1,i%5===0?.23:.115,l,.12])
    }
    bars(bed,'Millimetre ticks',ink,scale)
    for(let n=70;n<=170;n+=10)title(bed,String(n),n,13.8,.25,8.9,4.7,'#22292a')
    plate(bed,'Tail stop',dark,184,13,-1.9,3,18,4.5,1,.45)
    const slide=group(bed,'Carriage')
    plate(slide,'Depth rod',shine,73,8.3,-4.8,160,2.3,1.3,.5,.18)
    for(const side of [-1,1]){
      const mount=side<0?bed:slide
      const mirrored=pts=>pts.map(([x,y])=>[x*side,y])
      contour(mount,'Forged cheek',alloy,mirrored([[1.4,23],[20,23],[20,5],[13.7,-17],[6,-39],[2,-43],[1.4,-31]]),1.25,7,.67)
      contour(mount,'Jaw bevel',shine,mirrored([[1.5,-7],[8.6,-5],[7,-31],[3,-42],[1.6,-42]]),4.77,.48,.15)
      plate(mount,side===1?'Sliding jaw':'Fixed jaw',shine,side*1.03,-24,1.1,2.06,38,7.2,.27,.12)
      contour(mount,'Inside jaw',shine,mirrored([[1,21],[.64,37],[5.2,44],[12,49],[9,32],[16,22]]),-1,3.4,.36)
    }
    plate(bed,'Rail cap',dark,-21,13,2,10.5,18,5.4,2,.67)
    bolt(bed,-23.4,15,4.8,1.82)
    const edge=group(bed,'Tablet edge')
    plate(edge,'Mini 4 aluminum shell',shine,2.57,-37,0,5.14,42,23,2.38,.92)
    plate(edge,'Screen gasket',rubber,5.25,-37,0,.3,40.7,22.1,.13,.08)
    plate(edge,'Cover glass',charcoal,5.75,-37,0,.7,40.4,21.8,.33,.15)
    plate(edge,'Machined lip',dark,4.86,-37,11.15,.25,36,.13)

    plate(edge,'Control opening',dark,2.54,-24,11.54,2.45,3.2,.35,1.2,.11)
    plate(edge,'Side control',alloy,2.54,-24,11.8,1.77,2.69,.59,.82,.22)
    for(const y of [-35,-46]){
      plate(edge,'Button surround',dark,2.58,y,11.54,2.7,9,.36,1.34,.1)
      plate(edge,'Volume rocker',shine,2.58,y,11.9,2.17,8.45,.6,1.08,.27)
    }
    plate(slide,'ABS housing',rubber,39.5,13,4,76,44,14,5.2,1.45)
    plate(slide,'Display fascia',dark,39.5,13,11,74,41,3.3,4,.8)
    plate(slide,'Display well',black,39.5,16,13,64,25,1.7,2.1,.53)
    const lcd=group(slide,'LCD',39.5,16,14)
    plate(lcd,'Polarizer',flat(0xc7d8c7),0,0,0,60,21,.5,1,.18)
    title(lcd,'mm',22.25,-4,.38,10,5.55,'#1b2626')
    title(lcd,'ABS',22.3,5,.38,10.5,3.6,'#3f514b')
    // Segment bit order is upper, right upper/lower, lower, left lower/upper, middle.
    const mask=[63,6,91,79,102,109,125,7,127,111]
    const layouts=[[0,7,6.7,1.48],[3.72,3.6,1.47,5.7],[3.72,-3.6,1.47,5.7],[0,-7,6.7,1.48],[-3.72,-3.6,1.47,5.7],[-3.72,3.6,1.47,5.7],[0,0,6.7,1.48]]
    const sets=[], ghosts=[]
    for(const origin of [-22.6,-12,-.1,10.5]){
      const glyph=[]
      for(const [x,y,w,h] of layouts)ghosts.push([origin+x+.064*y,y,.31,w,h,.06])
      for(let d=0;d<11;d++){
        const label='Digit '+(d===10?' ':String(d))
        const lit=layouts.map(([x,y,w,h])=>[origin+x+.064*y,y,.39,w,h,.07]).filter((_,i)=>mask[d]&(1<<i))
        glyph.push(lit.length?bars(lcd,label,ink,lit):group(lcd,label))
      }
      sets.push(glyph)
    }
    bars(lcd,'Inactive LCD segments',flat(0xbacdbf),ghosts)
    pin(lcd,'Decimal',ink,-6.09,-6.75,.4,.99,.1)
    for(const [x,label,mat] of [[17,'OFF',black],[34,'ON',orange],[56,'ZERO',black]]){
      plate(slide,'Soft key',mat,x,-1.6,13.25,label==='ZERO'?18:14,6.6,2.55,2.56,.64)
      title(slide,label,x,-1.6,14.64,12.3,4.42,label==='ON'?'#321c14':'#edf3ec')
    }
    title(slide,'DIGITAL    /    0.01 mm',39.5,30.75,12.72,47,4.4)
    for(const x of [5.7,73.3])bolt(slide,x,30,12.85,1.4)
    pin(slide,'Clamp shaft',dark,57,36,4,3,6,'y')
    pin(slide,'Brake screw',alloy,57,41,4,6,6,'y')
    const ribs=[]
    for(let i=0;i<28;i++){
      const a=i*tau/28
      ribs.push([57+6*Math.cos(a),41,4+6*Math.sin(a),.49,5.43,.5])
    }
    bars(slide,'Clamp knurl',dark,ribs)
    pin(slide,'Feed wheel',shine,55,-11,4,5.4,21,'x')
    const teeth=[]
    for(let k=0;k<22;k++)teeth.push([45+k*.95,-11,9.34,.31,3.22,.3])
    bars(slide,'Wheel knurl',dark,teeth)
    // Reproduce the 25 x 16 mm profile of Slot-test.stl, including its 16-degree tilt.
    const tile=group(rig,'Slot inspection',46,-39,-2)
    plate(tile,'Test tray',black,0,0,-4,122,38,4,4,1)
    plate(tile,'Inset plate',dark,-37,0,-1.9,40,30,1.3,2,.45)
    const coupon=[[0,0],[25,0],[25,16],[19.86745,16],[17,6],[9.8867,8.0397],[10.851,11.404],[10.908,11.713],[10.85,12.33],[10.54,12.88],[10.046,13.27],[9.754,13.383],[7.718,13.967],[7.142,14.023],[6.584,13.871],[0,9.103]]
    contour(tile,'Printed test coupon',orange,coupon.map(([x,y])=>[x-49.5,y-8]),4.85,12)
    title(tile,'SLOT   /   7.40 mm',22,8.4,-1.7,64,8.1)
    plate(tile,'Divider',dark,22,1.91,-1.76,65,.47,.35)
    const states=['CLEARANCE','AT LIMIT','TOO WIDE'].map((s,i)=>title(tile,s,26,-6.3,-1.7,55,7.85,i?'#ff9952':'#7af0cd'))
    const lamp=pin(tile,'Fit indicator',good,-8,-6.3,-1.4,1.68,.55)
    const update=value=>{
      const mm=limit(value,6.1,24)
      slide.position.x=mm
      const code=mm.toFixed(2).replace('.','').padStart(4)
      sets.forEach((glyphs,k)=>glyphs.forEach((obj,j)=>{obj.visible=j===(code[k]===' '?10:+code[k])}))
      const gap=Number((7.4-mm).toFixed(4))
      const stage=gap>.005?0:(gap<-.005?2:1)
      lamp.material=stage?warn:good
      states.forEach((s,i)=>{if(s)s.visible=i===stage})
      root.userData.clearanceMm=gap
      root.userData.readingMm=mm
    }
    update(6.1)
    return {root,update}
  }
  if(type!=='driver')throw new TypeError('Expected caliper or driver')

  rig.rotation.order='ZYX'
  rig.rotation.y=-.14
  rig.rotation.z=.145
  function turned(parent,name,mat,profile){
    const pts=profile.map(([x,r])=>new T.Vector2(r,x))
    const geo=new T.LatheGeometry(pts,64)
    geo.rotateZ(-pi/2)
    return mesh(parent,name,geo,mat)
  }
  function flutes(parent,x,r,len,w,h,n,mat){
    const ribs=[]
    for(let j=0;j<n;j++){
      const a=j*tau/n
      ribs.push([x,-r*Math.sin(a),r*Math.cos(a),len,w,h,a])
    }
    bars(parent,'Flutes',mat,ribs)
  }
  const face=-54
  const jig=group(rig,'Workpiece',face,0,0)
  plate(jig,'Anodised fixture',dark,-28,0,-3,49,84,34,4.25,1.66)
  plate(jig,'Bead blasted face',alloy,-28,0,14,48.2,83.2,2.2,4,.55)
  plate(jig,'Reference plate',black,-28,0,15.05,45,50,1.4,2,.4)
  plate(jig,'Identification stripe',orange,-28,17,15.91,39,7,.4,.8,.12)
  title(jig,'THREAD',-28,17,16.2,31,6.7,'#141917')
  title(jig,'M8',-28,4.8,15.88,36,21)
  title(jig,'× 1.25',-28,-10.5,15.88,36,10.5)
  const indices=[]
  for(let n=-9;n<=9;n++)indices.push([-28+2*n,-20,15.93,.6,n%3?2.6:4,.2])
  bars(jig,'Witness marks',ivory,indices)
  for(const y of [-33.5,33.5]){
    for(const x of [-43,-13]){
      pin(jig,'Recess',dark,x,y,15.15,5,.5)
      bolt(jig,x,y,15.48,4.25)
    }
    plate(jig,'Datum groove',dark,-28,y,15.14,13,2,.3,.8,.07)
  }
  const seat=group(jig,'Seat')
  turned(seat,'Bronze bushing',warm,[[-5,3.9],[-5,10],[-.85,10],[0,9.15],[0,4.15],[-1,3.9],[-5,3.9]])
  const screw=group(rig,'Screw')
  const pitch=1.25
  pin(screw,'Thread root',dark,-8.8,0,0,3.32,18,'x')
  const path=[]
  for(let i=0;i<=336;i++){
    const t=i/336,a=14*tau*t
    path.push(new T.Vector3(-17.7+14*pitch*t,3.61*Math.cos(a),3.61*Math.sin(a)))
  }
  mesh(screw,'M8 helical thread',new T.TubeGeometry(new T.CatmullRomCurve3(path),336,.4,7),shine)
  turned(screw,'Socket cap',alloy,[[0,0],[0,6],[.5,6.5],[7.15,6.5],[8,5.65],[8,3.5],[4,3.5],[4,0]])
  flutes(screw,4,6.47,5.9,.28,.14,36,dark)
  const spindle=group(rig,'Spindle')
  pin(spindle,'Hex bit',dark,5,0,0,3.46,15,'x',6)
  turned(spindle,'Magnetic bit holder',shine,[[10.5,0],[10.5,4.3],[11.25,5.15],[24,5.15],[25.5,4.1],[48,4.1],[48,0]])
  pin(spindle,'Bit band',black,16,0,0,5.28,4,'x')
  pin(spindle,'Band accent',orange,16,0,0,5.33,1.35,'x')
  plate(spindle,'Spindle stripe',ink,34,0,4.05,14,1.5,.22)
  turned(spindle,'Drive sleeve',dark,[[46,0],[46,7.8],[49,11.35],[61,11.35],[62,10],[62,0]])
  pin(spindle,'Pawl ring',warm,49.6,0,0,11.45,1.45,'x')
  flutes(spindle,55.8,11.32,8.65,.87,.56,44,black)
  const handle=group(rig,'Handle')
  turned(handle,'Direction switch',rubber,[[61,0],[61,12],[62,13.45],[71,13.45],[72,12.2],[72,0]])
  for(let j=0;j<4;j++){
    const control=group(handle,'Detent')
    control.rotation.x=j*pi/2
    plate(control,'Selector',orange,66.5,0,13.1,6.8,7.25,1.8,1.8,.51)
    plate(control,'Index',ink,66.5,0,14.1,.95,5.2,.3)
  }
  turned(handle,'Moulded core',orange,[[71,0],[71,12.4],[73,15.6],[76,16.1],[77.8,16],[81,14.6],[86,14.15],[92,15],[100,17.35],[109,18.35],[138,18.35],[143,17.7],[147,16.5],[150,14.6],[151.5,12],[151.5,0]])
  turned(handle,'Elastomer collar',rubber,[[79.7,14.4],[80.25,15.6],[85,15.35],[91,15.9],[92,15.1],[92,14.7]])
  flutes(handle,85.5,15.41,9,1.9,.7,24,black)
  for(let j=0;j<8;j++){
    const pad=group(handle,'Grip')
    pad.rotation.x=tau*j/8
    plate(pad,'Soft inlay',j===0?dark:rubber,120,0,17,49,10,4,4.3,1.42)
    if(j===0)title(pad,'RATCHET',120,0,19.08,40,7.9)
    else{
      const tread=[]
      for(let i=-5;i<=5;i++)tread.push([120+3.55*i,0,19.09,.86,5.66,.44,0,.36])
      bars(pad,'Anti-slip texture',black,tread)
    }
  }
  turned(handle,'End plug',rubber,[[151,0],[151,12.1],[152.5,11.7],[153,10],[153,0]])
  // Six turns with a 90-degree freewheel return on each stroke.
  const update=value=>{
    const t=limit(value,0,1)*6, stroke=Math.floor(t),phase=t-stroke
    const turns=stroke+Math.min(1,phase/.8)
    const x=face+pitch*(6-turns)
    screw.position.x=x
    spindle.position.x=handle.position.x=x+7
    screw.rotation.x=spindle.rotation.x=-tau*turns
    handle.rotation.x=-tau*turns+pi/2*(stroke+Math.max(0,(phase-.8)/.2))
    root.userData.travelMm=turns*pitch
    root.userData.seated=turns===6
  }
  update(0)
  return {root,update}
}
