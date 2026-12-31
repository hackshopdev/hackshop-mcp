import {Detector,servo} from './vision.mjs'
import {ja,tr} from './locale.mjs'
export function makeTracker({T,scene,cam,gl,controls,props,field,dirty,mark,enter,leave,report=()=>{}}){
 const $=id=>document.getElementById(id),set=(id,fn)=>$(id).onclick=fn
 const V=(...xyz)=>new T.Vector3(...xyz),clamp=T.MathUtils.clamp,rad=T.MathUtils.degToRad
 const canvas=gl.domElement,hidden=new Map()
 const grp=(parent,x=0,y=0,z=0)=>{const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g}
 const rig=grp(scene,0,.004,.018),station=grp(rig,178),foot=grp(station),host=grp(station)
 const bearing=grp(station),pan=grp(bearing),tilt=grp(pan,0,134.18),head=grp(tilt,0,-134.18)
 const cables=grp(station),pedestal=grp(rig),cube=grp(rig),casing=grp(cube,126,-134.2,-46)
 rig.scale.setScalar(.001);rig.visible=false;station.rotation.y=-Math.PI/2
 const sensor=new T.PerspectiveCamera(40,16/9,.0025,22)
 const w=320,h=180,rt=new T.WebGLRenderTarget(w,h),pix=new Uint8Array(w*h*4)
 rt.texture.colorSpace=T.SRGBColorSpace
 const ctx=$('ptFeed').getContext('2d',{alpha:false}),picture=ctx.createImageData(w,h)
 let view='ptWide'
 let on=false,pending,doc,stage=6,moving,gap=0,sliding,drag,fitted=false,installed=false
 let follow=true,found=false,yaw=0,pitch=0,fov=64,speed=45,sweep=false,phase=0,sample=true,last=0
 let paused=false,frames=0,seen=0,steps=[],find,events=[],startTime=0,wasFound,ptPan=0,ptTilt=0,latch=false,passed=false
 // Contact occlusion on the cutting mat, at millimetre scale.
 function contact(x,z,width,depth,strength){
   const n=96,alpha=new Uint8Array(n*n*4)
   for(let i=0;i<n*n;i++){
      const a=Math.abs((i%n+.5)*2/n-1),b=Math.abs((Math.floor(i/n)+.5)*2/n-1)
      alpha[4*i+3]=255*Math.max(0,1-(a**3+b**3)**.66)**2
   }
   const map=new T.DataTexture(alpha,n,n);map.magFilter=T.LinearFilter;map.needsUpdate=true
   const m=new T.Mesh(new T.PlaneGeometry(width,depth),new T.MeshBasicMaterial({map,transparent:true,opacity:strength,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}))
   m.position.set(x,.14,z);m.rotation.x=-Math.PI/2;rig.add(m);return m
 }
 contact(178,0,147,137,.54)
 const footShadow=contact(-186,0,133,133,.59),shade=contact(-186,0,78,78,.29)
 const mid=m=>new T.Box3().setFromObject(m).getCenter(V())
 const pixel=m=>{const p=mid(m).project(cam);return [(p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2]}
 const say=(id,msg)=>{if($(id).textContent!==msg)$(id).textContent=msg}
 const select=(id,b)=>{$(id).classList.toggle('selected',b);$(id).setAttribute('aria-pressed',b)}
 function record(action){if(events.length<500)events.push({ms:Math.round(performance.now()-startTime),action,pan:+yaw.toFixed(2),tilt:+pitch.toFixed(2)})}
 async function makeRig(){
   const asset=await field.tracking();doc=asset.doc
   for(const group of asset.object.children)for(const mesh of [...group.children]){
      const k=group.userData.group,n=Number(mesh.name.split('-')[1])
      const parent=k==='base'?(n===14||n>=28?foot:group.userData.step===6||n>=24?host:bearing):
       ({pan,tilt:head,tower:pedestal,target:casing})[k]
      mesh.visible=true;mesh.position.set(0,0,0)
      if(parent===casing){
        mesh.material=mesh.material.clone();mesh.material.color.set(0x134ef4)
        mesh.material.emissive.set(0x00149c);mesh.material.emissiveIntensity=.42
      }
      parent.add(mesh)
   }
   // Illustrative service loops. Connector orientation is shown in the vendor photos.
   function lead(path,r,col,flat=false){
     const curve=new T.CatmullRomCurve3(path.map(p=>V(...p)))
     const geom=new T.TubeGeometry(curve,40,r,10)
     if(flat)geom.scale(5,1,1)
     const m=new T.Mesh(geom,new T.MeshStandardMaterial({color:col,roughness:.48,side:T.DoubleSide}))
     cables.add(m)
   }
   lead([[0,16,-25],[0,28,-54],[0,98,-49],[0,119,-27],[0,126,6]],1.18,0xe3d7c2,true)
   for(let i=0;i<3;i++)lead([[24,34,-40],[34,54+i*2,-31],[33,74+i*2,-10],[15,77+i*2,0]],.92,[0x161719,0xbc3926,0xe5992e][i])
 }
 function frame(){
   if(!on)return
   const mobile=innerWidth<=820,wide=stage>=4,r=innerWidth/innerHeight
   let center=wide?V(-.01,.108,.018):V(.178,stage===0?.059:stage===1?.112:.124,.018)
   let direction=wide?V(-.62,.33,.88):stage===3?V(.76,.36,.63):V(-.67,.43,.84)
   let desired=wide?(mobile?.625:.567):stage===0?.227:.328
   if(view==='ptTopdown'){
      direction=V(0,1,.003);center.y=.065;desired=wide?(mobile?.635:.627):.254
   }else if(view==='ptMacro'){
      direction=V(-1,.31,.54);center=V(.16,.13,.018);desired=.182
   }
   for(const k of ['ptWide','ptTopdown','ptMacro'])select(k,k===view)
   const visible=mobile?Math.min(.92*r,.466):Math.min((innerWidth-380)/innerHeight,.84)
   cam.fov=31
   cam.position.copy(center).addScaledVector(direction.normalize(),desired/(2*Math.tan(rad(cam.fov/2))*visible))
   cam.setViewOffset(innerWidth,innerHeight,mobile?0:-175,mobile?innerHeight*.196:-22,innerWidth,innerHeight)
   controls.target.copy(center);controls.update();cam.updateProjectionMatrix();cam.updateMatrixWorld()
   dirty()
 }
 function aim(){
   pan.rotation.y=rad(yaw);tilt.rotation.x=-rad(pitch)
   rig.updateWorldMatrix(true,true);mark()
 }
 function place(x,y,z){
   x=clamp(x,-311,-60);y=clamp(y,20,273);z=clamp(z,-185,185)
   // Keep the printed tower in place. Its socket is 134.2 mm above the work surface.
   if(Math.abs(x+186)<46&&Math.abs(z)<46)y=Math.max(y,134.2)
   cube.position.set(x,y,z)
   shade.position.set(x,.16,z);shade.scale.setScalar(1+(y-20)/125);shade.material.opacity=.47*Math.exp(-(y-20)/89)
   $('across').value=z;$('raisePT').value=y
   say('ptX',Math.round(z)+' mm');say('ptH',Math.round(y)+' mm')
   sample=true;dirty()
 }
 function stopSweep(){sweep=paused=false;say('sweepPT',tr('▶ Sweep','▶ 自動移動'));select('sweepPT',false)}
 function recenter(){
   stopSweep();paused=false;phase=yaw=pitch=0;aim()
   pedestal.position.set(-186+126,0,-46)
   place(-186,134.2,0);record('recenter')
 }
 function changeMode(v){
   follow=v;select('holdPT',!v);select('followPT',v)
   sample=true;record(v?'follow':'lock')
 }
 function optics(){
   fov=+$('ptFov').value;speed=+$('ptSpeed').value
   sensor.fov=T.MathUtils.radToDeg(2*Math.atan(Math.tan(rad(fov/2))*h/w))
   sensor.updateProjectionMatrix();sample=true
   say('ptRate',speed+'°/s');say('ptLens',fov+'°')
 }
 function capture(dt){
   // The detector only receives the 320 x 180 pixels of the simulated lens.
   tilt.localToWorld(sensor.position.set(-.8,4.1,63))
   tilt.getWorldQuaternion(sensor.quaternion);sensor.rotateY(Math.PI)
   const previous=gl.getRenderTarget()
   try{
     gl.setRenderTarget(rt);gl.render(scene,sensor)
     gl.readRenderTargetPixels(rt,0,0,w,h,pix)
   }finally{gl.setRenderTarget(previous)}
   const hit=find(pix)
   frames++;found=!!hit;if(found)seen++
   if(found!==wasFound){record(found?'acquired':'lost');wasFound=found}
   for(let y=0;y<h;y++)picture.data.set(pix.subarray(4*y*w,4*(y+1)*w),4*(h-1-y)*w)
   ctx.putImageData(picture,0,0)
   ctx.lineWidth=1.5;ctx.strokeStyle='#f6fff2';ctx.beginPath();ctx.moveTo(151,90);ctx.lineTo(169,90);ctx.moveTo(160,81);ctx.lineTo(160,99);ctx.stroke()
   if(hit){
     ctx.strokeStyle='#6bffb9';ctx.strokeRect(hit.x0-2,h-3-hit.y1,hit.x1-hit.x0+5,hit.y1-hit.y0+5)
     ctx.fillStyle='#71ffba';ctx.beginPath();ctx.arc(hit.x,h-1-hit.y,3,0,Math.PI*2);ctx.fill()
   }
   say('ptYaw',yaw.toFixed(1)+'°');say('ptPitch',pitch.toFixed(1)+'°');say('ptArea',(hit?.n||0)+' px')
   say('ptBadge',!hit?tr('LOST','未検出'):follow?tr('TRACKING','追尾中'):tr('LOCKED','固定中'))
   for(const k of ['ptBadge','ptSignal'])$(k).classList.toggle('lost',!found)
   sample=false
   if(follow&&hit){
      const cmd=servo(hit,yaw,pitch,dt,w,h,fov,speed)
      if(cmd.yaw!==yaw||cmd.pitch!==pitch){
         yaw=cmd.yaw;pitch=cmd.pitch;aim();sample=true
         if(steps.length===6&&Math.abs(yaw)>8&&!passed){
           passed=true;record('tracked pass');steps.push('Tracked a lateral pass')
           report('pass','tracking-camera')
           say('ptTip',tr('PASS   /   Blue target followed   ·   Save your test log','追尾成功　/　シミュレーションの結果を保存できます'))
         }
      }
   }
   // On phones the floating tip is hidden. Announce a pass in the same frame.
   say('ptSignal',!hit
     ?tr('Cube out of view. The head holds its angle. Recenter to find it again.','キューブを見失ったため、向きを固定しました。「中央に戻す」で探し直せます。')
     :follow
       ?tr('Drag the blue cube on the mat or run a sweep. The lens follows the blue pixels.',passed
         ?'仮想カメラで追尾成功。「テスト記録」で結果を保存できます。'
         :'青いキューブをドラッグするか「自動移動」を押すと、カメラが青い部分を追います。')
       :tr('Head locked. Move the cube in the feed, then choose Follow to turn both axes.','カメラは固定中です。キューブを動かして検出枠を確認し、「追尾」を押すと左右・上下に動きます。'))
 }
 // The original meshes remain available on failure and for still inspection.
 // Never change the detected target or the 320 × 180 lens.
 const motion=[]
 let preview,coarse=false
 async function prepareMotion(){
   const response=await fetch('./motion.json')
   if(!response.ok)return
   const table=await response.json()
   rig.traverse(m=>{
     const row=table[m.name],geo=m.geometry
     if(!row||!geo?.index||geo.index.count!==row.sourceCount)return
     if(!Array.isArray(row.index)||!row.index.length||row.index.length%3!==0||
       row.index.some(i=>!Number.isInteger(i)||i<0||i>=geo.attributes.position.count))return
     motion.push([geo,geo.index,new T.BufferAttribute(Uint32Array.from(row.index),1)])
   })
 }
 function detail(low){
   if(low===coarse||!motion.length)return
   for(const [geo,original,light]of motion)geo.setIndex(low?light:original)
   coarse=low;mark()
 }
 function tick(now,compact){
   if(!on||!rig.visible)return
   if(compact)preview??=prepareMotion().catch(()=>{})
   detail(compact&&!!(sliding||drag||sweep||stage===6&&sample))
   if(sliding){
      const t=clamp((now-sliding.time)/400,0,1)
      moving.position.y=origin()+sliding.from*(1-t)**3
      if(t===1){sliding=null;seated()}
      dirty()
   }
   if(stage!==6||!find||now-last<40||!sample&&!sweep)return
   const dt=clamp((now-last)*.001,.01,.11);last=now
   if(sweep){
      phase+=dt
      place(-186+25*Math.sin(phase*.85),145+28*(1-Math.cos(phase*1.2)),117*Math.sin(phase*1.18))
   }
   capture(dt)
 }
 // Keep the original lesson names in test logs in both languages.
 const lessons=[
   {name:'Seat the Pi stack',titleJa:'Pi と基板を載せる',plate:'host',step:3,
     copy:tr('Lower the Pi 4B and driver onto the base. Align the four mounts. On the real kit, fit each board and its spacers in the order shown in the guide.',
       'Pi 4B とドライバー基板を台座に下ろし、4か所の取り付け位置を合わせます。実機ではガイドの順に基板とスペーサーを取り付けてください。')},
   {name:'Fit the pan assembly',titleJa:'旋回台を取り付ける',plate:'axes',step:4,
     copy:tr('Fit the lower supports and rotating base over the boards. Keep the driver connectors accessible and leave room for the cables.',
       '基板の上に支柱と旋回台を載せます。ドライバーの端子をふさがず、ケーブルを通す隙間を残してください。')},
   {name:'Mount the camera',titleJa:'カメラを取り付ける',plate:'axes',step:5,
     copy:tr('Lower the camera bracket onto the tilt axis. Face the lens toward the open side and keep the light above it.',
       'カメラの金具をチルト軸に下ろします。レンズを開口部に向け、ライトがレンズの上に来るようにします。')},
   {name:'Route the ribbon',titleJa:'配線とサーボのIDを確認',plate:'host',step:6,
     copy:tr('With power off, connect CSI to the Pi. Leave slack at both axes. Verify the servo IDs. The cable paths here are illustrative.',
       '電源を切ってから、Pi の CSI 端子にフレキケーブルを接続します。両軸に余裕を持たせ、サーボのIDを確認してください。画面の配線は一例です。')},
   {name:'Prepare the target',titleJa:'青いキューブを置く',plate:'marker',step:2,
     copy:tr('Print one 40 mm blue cube and the tower in PLA. The plans use 0.2 mm layers and three walls. Place the cube in the square recess.',
       '一辺 40 mm の青いキューブと台を PLA で造形します。積層ピッチは 0.2 mm、外壁は3周です。台の四角いくぼみにキューブを置きます。')},
   {name:'Start the tracker',titleJa:'追尾の準備をする',plate:'detect',step:8,
     copy:tr('Load the browser detector to process the virtual camera feed. The head starts locked so you can confirm which object it sees.',
       'ブラウザーで検出機能を読み込みます。最初は仮想カメラが固定されているので、何を検出しているか確認できます。')},
   {name:'Follow the cube',titleJa:'キューブを追尾',plate:'sweep',step:9}
 ]
 function save(name,data){
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([data],{type:name.endsWith('.json')?'application/json':'application/octet-stream'}))
    a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),8000)
 }
 function download(name){field.oneFile(doc,name)}
 const external=(n,txt)=>'<a href="'+doc.steps[n].link[1]+'" target="_blank" rel="noopener">'+txt+' ↗</a>'
 function gate(ok,info){
   $('nextPT').disabled=!ok;say('ptNote',info)
 }
 function origin(){return stage===2?-134.18:stage===4?134.2:0}
 function seated(){
    moving.position.y=origin();fitted=true;sliding=null;dirty()
    $('seatPT').disabled=true;say('seatPT',stage===4?tr('Cube seated ✓','キューブを配置しました ✓'):tr('Seated ✓','取り付けました ✓'))
    gate(true,[
      tr('Four mounts aligned. Keep the stack unpowered.','4か所の位置が合いました。電源は切ったままにしてください。'),
      tr('Base seated. Check both sides before tightening.','旋回台を取り付けました。ねじを締める前に両側を確認してください。'),
      tr('Head seated. The lens faces the open side.','カメラを取り付けました。レンズは開口部を向いています。'),'',
      tr('The cube center is 134.2 mm above the mat.','キューブの中心はマットから 134.2 mm の高さです。')
    ][stage])
    say('ptTip',tr('SEATED   /   Orbit to inspect the fit','取り付け完了　/　視点を回して確認'))
 }
 function wire(){
   const wrong=ptPan===1||ptTilt===2,ok=latch&&ptPan===2&&ptTilt===1
   cables.visible=latch;dirty()
   select('ribbonPT',latch);say('ribbonPT',latch?tr('Ribbon & leads fitted ✓','ケーブル接続済み ✓'):tr('Connect ribbon & leads','ケーブルをつなぐ'))
   for(const [id,x] of [['panOne',ptPan===1],['panTwo',ptPan===2],['tiltOne',ptTilt===1],['tiltTwo',ptTilt===2]])select(id,x)
   gate(ok,wrong
     ?tr('Check the IDs. The pan servo turns the base on ID 2. Tilt raises the lens on ID 1.',
       'IDが違います。パン（左右）は ID 2、チルト（上下）は ID 1 を選びます。')
     :ok
       ?tr('IDs match. On hardware, follow the midpoint procedure and check cable slack before motion.',
         'IDが合いました。実機を動かす前に公式手順で中立位置を設定し、ケーブルのたるみを確認してください。')
       :tr('Use pan ID 2 and tilt ID 1. For two factory-ID servos, isolate pan first. See the vendor procedure.',
         ptPan===2&&ptTilt===1?'IDが合いました。「ケーブルをつなぐ」を押してください。':
           'パンは ID 2、チルトは ID 1。実機で初期IDが同じ場合は、公式手順に従い、まずパンだけを接続します。'))
   if(ok)record('ID map checked')
 }
 function stageAt(i,demo=false){
   stage=i;view='ptWide';$('ptAngles').hidden=i!==6;footShadow.visible=shade.visible=i>=4;release();sliding=null;moving=null;gap=0;fitted=false
   const build=i!==6
   $('ptBuild').hidden=!build;$('ptRun').hidden=build
   $('buildPT').classList.toggle('current',build);$('livePT').classList.toggle('current',!build)
   $('buildPT').setAttribute('aria-pressed',build);$('livePT').setAttribute('aria-pressed',!build)
   $('ptContent').scrollTop=0
   bearing.visible=i>=1;head.visible=i>=2;cables.visible=i>=4;pedestal.visible=cube.visible=i>=4
   host.position.y=bearing.position.y=0;head.position.y=-134.18
   recenter();frame();dirty()
   if(!build){
      if(!find)find=Detector(w,h)
      optics();changeMode(demo);found=false;last=0
      say('ptTip',tr('DRAG CUBE   /   Orbit the bench   ·   Scroll to zoom','キューブをドラッグ　/　作業台を回転　・　スクロールで拡大縮小'))
      return
   }
   find=null;installed=false;steps=steps.slice(0,i);passed=false
   $('ptRail').innerHTML=lessons.map((_,j)=>'<i class="'+(j<i?'complete':j===i?'here':'')+'"></i>').join('')
   say('ptChapter',tr('STEP 0'+(i+1)+'  /  07','手順 '+(i+1)+' / 7'))
   say('ptTitle',tr(lessons[i].name,lessons[i].titleJa));say('ptCopy',lessons[i].copy)
   $('ptBack').disabled=i===0;say('nextPT',i===5?tr('Open feed →','映像を見る →'):tr('Next →','次へ →'))
   const box=$('ptAction');box.replaceChildren()
   if(i===3){
     latch=false;ptPan=ptTilt=0
     box.innerHTML='<button id="ribbonPT"></button>'+['pan','tilt'].map(v=>{
       const axis=tr(v.toUpperCase(),v==='pan'?'パン（左右）':'チルト（上下）')
       return '<div class="ptRow" role="group" aria-label="'+axis+'"><b>'+axis+'</b>'+
         '<button id="'+v+'One" aria-label="'+axis+' ID 1">ID 1</button>'+
         '<button id="'+v+'Two" aria-label="'+axis+' ID 2">ID 2</button></div>'
     }).join('')+external(5,tr('Waveshare ID procedure','Waveshare のID設定手順'))
     set('ribbonPT',()=>{latch=!latch;wire()})
     for(const v of [1,2]){const k=v===1?'One':'Two';set('pan'+k,()=>{ptPan=v;wire()});set('tilt'+k,()=>{ptTilt=v;wire()})}
     wire();say('ptTip',tr('POWER OFF   /   Match each motor to its ID','電源を切る　/　サーボごとにIDを確認'))
   }else if(i===5){
     box.innerHTML='<button class="hot" id="loadPT">'+tr('Load local tracker','検出機能を読み込む')+'</button><p>'+
       tr('On the real Pi, check the servo midpoints, follow the host setup and select Camera PT. Open the Pi’s local address on port 5000 on a trusted network.',
         '実機では両サーボの中立位置を確認し、ホスト設定で Camera PT を選びます。信頼できるネットワーク内でのみ Pi のローカルアドレスのポート 5000 に接続してください。')+
       '</p>'+external(7,tr('Host software & configuration','ホストのソフトウェアと設定'))
     set('loadPT',()=>{
        find=Detector(w,h);installed=true;record('detector loaded')
        $('loadPT').disabled=true;say('loadPT',tr('Tracker loaded ✓','読み込み完了 ✓'))
        gate(true,tr('320 × 180 sensor ready. The detector looks for a connected patch of blue in each frame.',
          '仮想カメラの準備ができました。320 × 180 画素の各フレームから青い領域を検出します。'))
     })
     gate(false,tr('This runs locally in your browser. It does not flash a board or access a webcam.',
       'ブラウザー内で動作します。基板への書き込みや端末のカメラへのアクセスは行いません。'))
     say('ptTip',tr('LOCAL SIMULATION   /   No hardware connected','シミュレーション　/　実機への接続なし'))
   }else{
     moving=[host,bearing,head,null,cube][i];gap=[53,55,68,0,83][i]
     moving.position.y+=gap
     const action=tr(['Seat the stack','Seat the base','Seat the head','','Place the cube'][i],
       ['基板を載せる','旋回台を取り付ける','カメラを取り付ける','','キューブを置く'][i])
     box.innerHTML=(i===4?'<button id="partsPT">'+tr('Print files · ZIP ↓','造形データ ZIP ↓')+'</button>':'')+
       '<button class="hot" id="seatPT">'+action+'</button>'+
       ([0,1,2].includes(i)?external(4,tr('Waveshare assembly photos','Waveshare の組み立て写真')):'')
     if(i===4)set('partsPT',()=>download('print.zip'))
     set('seatPT',()=>{if(!fitted)sliding={time:performance.now(),from:moving.position.y-(i===4?134.2:0)}})
     gate(false,tr('Drag the raised '+['stack','assembly','head','','cube'][i]+' down until it seats, or use the button above.',
       '浮いている'+['基板','旋回台','カメラ','','キューブ'][i]+'を下までドラッグするか、上のボタンを押します。'))
     say('ptTip',tr('DRAG DOWN   /   Align the two parts','下へドラッグ　/　部品の位置を合わせる'))
   }
 }
 function restart(){
    steps=[];events=[];frames=seen=0;startTime=performance.now();wasFound=undefined;stageAt(0)
 }
 function release(){
   if(!drag)return
   if(drag.part&&!fitted){moving.position.y=gap+origin();dirty()}
   drag=null;controls.enabled=true;canvas.style.cursor='grab'
 }
 function grab(e){
    if(!on||!rig.visible||drag||e.button!==0)return
    const part=stage!==6
    if(part&&(!moving||sliding||fitted))return
    const item=part?moving:cube,p=pixel(item)
    const ray=new T.Raycaster()
    ray.setFromCamera({x:e.clientX*2/innerWidth-1,y:1-e.clientY*2/innerHeight},cam)
    if(!ray.intersectObject(item,true).length&&Math.hypot(p[0]-e.clientX,p[1]-e.clientY)>24)return
    e.preventDefault();e.stopImmediatePropagation();controls.enabled=false
    canvas.setPointerCapture(e.pointerId);canvas.style.cursor='grabbing'
    const center=mid(item),normal=cam.getWorldDirection(V()),plane=new T.Plane().setFromNormalAndCoplanarPoint(normal,center)
    drag={x:e.clientX,y:e.clientY,id:e.pointerId,part,plane,start:ray.ray.intersectPlane(plane,V()),pos:cube.position.clone()}
    if(!part)stopSweep()
 }
 function move(e){
    if(!drag||e.pointerId!==drag.id)return
    e.stopImmediatePropagation()
    if(drag.part){
      if(fitted)return
      const t=clamp((e.clientY-drag.y)/Math.min(innerHeight*.172,130),0,1)
      moving.position.y=gap*(1-t)+origin()
      if(t>=.95)seated()
      dirty()
    }else{
      const ray=new T.Raycaster()
      ray.setFromCamera({x:e.clientX*2/innerWidth-1,y:1-e.clientY*2/innerHeight},cam)
      const q=ray.ray.intersectPlane(drag.plane,V())
      if(!q||!drag.start)return
      const v=q.sub(drag.start).multiplyScalar(1000).add(drag.pos)
      place(v.x,v.y,v.z)
    }
 }
 function drop(e){if(drag?.id===e.pointerId){e.stopImmediatePropagation();release()}}
 for(const [name,fn]of Object.entries({pointerdown:grab,pointermove:move,pointerup:drop,pointercancel:drop,lostpointercapture:drop}))canvas.addEventListener(name,fn,true)
 set('nextPT',()=>{
   if($('nextPT').disabled||stage>=6)return
   steps.push(lessons[stage].name);record('completed '+(stage+1))
   report('assembly','tracking-camera',stage+1)
   stageAt(stage+1)
 })
 set('ptBack',()=>{if(stage)stageAt(stage-1)})
 set('buildPT',()=>{if(stage===6)restart()})
 set('livePT',()=>{if(stage!==6)stageAt(6,true)})
 set('ptHome',frame)
 for(const key of ['ptWide','ptTopdown','ptMacro'])set(key,()=>{view=key;frame()})
 set('planPT',()=>{
   $('ptDiagram').src=doc.diagrams[lessons[stage].plate]
   if(ja)$('ptDiagram').alt=lessons[stage].titleJa+'（組立図）'
   $('drawingPT').showModal()
 })
 set('closePT',()=>$('drawingPT').close())
 set('ptGuide',()=>field.launch(['tracking-camera',lessons[stage].step]))
 set('followPT',()=>changeMode(true));set('holdPT',()=>changeMode(false));set('dock',recenter)
 set('sweepPT',()=>{
   if(sweep){
     stopSweep();paused=true;say('sweepPT',tr('▶ Resume','▶ 再開'))
   }else{
     if(!paused)recenter()
     paused=false;sweep=true;say('sweepPT',tr('Ⅱ Pause','Ⅱ 一時停止'));select('sweepPT',true);record('sweep')
   }
 })
 $('across').oninput=e=>{stopSweep();place(cube.position.x,cube.position.y,+e.target.value)}
 $('raisePT').oninput=e=>{stopSweep();place(cube.position.x,+e.target.value,cube.position.z)}
 $('ptSpeed').oninput=$('ptFov').oninput=optics
 const testLog=()=>({project:'tracking-camera',guide:'https://www.hackshop.dev/guides/tracking-camera',physicalTest:false,
    source:'Simulated camera, rendered pixels',dimensions:[w,h],frames,seen,steps,events,fov,speed,follow,passed})
 set('reportPT',()=>save('tracking-camera-session.json',JSON.stringify(testLog(),null,2)))
 set('ptPack',()=>field.pack(doc,testLog()))
 async function open(assemble=false){
    if(on){frame();return}
    enter();on=true
    document.body.classList.add('work','onPT');$('tracker').classList.add('on')
    for(const o of props)if(['kindle','board','robot'].includes(o.kind)||Math.abs(o.root.position.x)<.435&&Math.abs(o.root.position.z)<.285&&o.root.position.y<.36){
      hidden.set(o.root,o.root.visible);o.root.visible=false
    }
    pending??=makeRig();await pending
    if(!on)return
    $('ptPanel').hidden=$('ptTip').hidden=false;rig.visible=true
    $('ptAngles').hidden=stage!==6
    if(assemble)restart()
    else if(!startTime){startTime=performance.now();stageAt(6,true)}
    else{frame();sample=true;dirty()}
    report('open','tracking-camera')
 }
 function close(){
    if(!on)return
    detail(false)
    release();if(sliding)seated();on=false;rig.visible=false;sliding=null;stopSweep()
    $('ptPanel').hidden=$('ptTip').hidden=$('ptAngles').hidden=true
    $('tracker').classList.remove('on');document.body.classList.remove('onPT','work')
    for(const [p,visible]of hidden)p.visible=visible
    hidden.clear();cam.clearViewOffset();leave();dirty()
 }
 set('tracker',()=>open().catch(e=>{close();parent.postMessage('studio-error',location.origin);console.error(e)}))
 return {open,close,active:()=>on,tick,frame}
}
