import {makeTracker} from './tracker.js'
import {ja,tr,localizeLabels,propName} from './locale.mjs'
import {cameraPixelRatio,monitorCamera,foregroundOnly,worktopClip} from './quality.mjs'
import {makeField} from './field.js'
import {zipSync,unzipSync} from 'three/addons/libs/fflate.module.js'
import shotsByName from './cameras.json'
import {makeBench} from './workbench.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import R from '@dimforge/rapier3d-compat'
const $=id=>document.getElementById(id), V=T.Vector3, clamp=T.MathUtils.clamp
// Only explicit milestones. No model input, checklist contents or exported files.
function report(action,guide,step){
 if(parent!==window)parent.postMessage({type:'studio-action',action,guide,step},location.origin)
}
const xyz=([x,y,z])=>new V(x,z,-y).multiplyScalar(.001)
// A link such as /studio#assemble can replace just the hash in an already loaded frame.
// Start that route from a fresh scene, including when the browser goes back or forward.
window.addEventListener('hashchange',()=>location.reload())
async function start(){
if(ja){
 document.documentElement.lang='ja'
 document.title='Hackshop Studio · 3D工作室'
 localizeLabels()
 for(const a of document.querySelectorAll('a[target="_top"][href="/"]'))a.href='/ja'
}
const scene=new T.Scene(), cam=new T.PerspectiveCamera(36,1,.0025,22)
const gl=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true})
let compact=false,drew=false
const monitor=monitorCamera()
gl.toneMapping=T.ACESFilmicToneMapping
gl.shadowMap.autoUpdate=false;gl.shadowMap.enabled=true;gl.shadowMap.type=T.PCFShadowMap
const canvas=gl.domElement
document.body.prepend(canvas)
const controls=new OrbitControls(cam,canvas)
controls.minDistance=.036;controls.maxDistance=5.4;controls.maxPolarAngle=Math.PI*.61;controls.enableDamping=true;controls.dampingFactor=.18
controls.zoomToCursor=true;controls.screenSpacePanning=true
scene.background=new T.Color(0x0c1e20)
const pmrem=new T.PMREMGenerator(gl),env=new RoomEnvironment()
scene.environment=pmrem.fromScene(env,.03).texture
pmrem.dispose();env.dispose()
let work,field,tracker,dirty=3
const mark=()=>{dirty=compact?1:3}
controls.addEventListener('change',mark)
document.addEventListener('click',mark);document.addEventListener('input',mark)
const [{scene:room},docs]=await Promise.all([
  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/studio-assets/room.glb'),
  fetch(tr('./projects.json','./projects.ja.json')).then(r=>{if(!r.ok)throw Error('Could not load projects');return r.json()}),
  R.init()
])
const stills=Object.fromEntries(Object.keys(shotsByName).map(name=>[name,'/studio-assets/gallery/'+name+'.jpg']))

scene.add(room)
const props=[],parts=[],pick=[],byMesh=new Map(),furniture=[]
room.traverse(m=>{
 if(m.userData.kind)parts.push(m)
 if(!m.isMesh)return
 furniture.push(m)
 const a=m.material
 if(a.name==='Waxed walnut')a.clippingPlanes=[worktopClip(T)]
 if(a.name.toLowerCase().includes('magnifying')){a.transmission=0;a.transparent=true;a.opacity=.14;a.depthWrite=false}
 if(a.map)a.map.anisotropy=8
 m.castShadow=!['Concrete','Kiln brick','Daylight','Wash','Glowing skylight','Translucent glass'].includes(a.name)&&!a.transparent
 m.receiveShadow=true
})
const focusBench=foregroundOnly(furniture)
const key=new T.DirectionalLight(),fill=new T.HemisphereLight(0xc9e6ff,0xf7cf9f,.6)
scene.add(key,key.target,fill)
key.castShadow=true;key.shadow.mapSize.set(2048,2048)
Object.assign(key.shadow.camera,{left:-1.87,right:1.87,top:1.8,bottom:-1.8,near:.06,far:5})
key.shadow.camera.updateProjectionMatrix();key.shadow.bias=-.00012;key.shadow.normalBias=.00065;key.shadow.radius=2.4
key.target.position.set(0,.38,0)
const warm=new T.PointLight(0xffb574,.29,1.81);warm.position.set(-.17,1.01,-.16);scene.add(warm)
const task=new T.SpotLight(0xecffff,1,1.1,.6,.56,2);task.position.set(.505,.402,.012);task.target.position.set(.26,0,.17)
scene.add(task,task.target)
function light(){gl.shadowMap.needsUpdate=true;mark()
 let a=+$('angle').value*.01745
 key.position.set(2.05*Math.sin(a),1.98,2.07*Math.cos(a))
 key.color.set(0xc3e0ff).lerp(new T.Color(0xffb771),+$('temp').value/100)
 key.intensity=+$('key').value*.017;fill.intensity=+$('fill').value*.0048
 scene.environmentIntensity=+$('fill').value*.0038;task.intensity=+$('lamp').value*.0032
 gl.toneMappingExposure=+$('exp').value*.01
}
light()
document.querySelectorAll('#panel input[type=range]').forEach(el=>el.oninput=light)
$('restore').onclick=()=>{document.querySelectorAll('#panel input[type=range]').forEach(el=>el.value=el.defaultValue);light()}
$('light').onclick=()=>{$('panel').hidden=!$('panel').hidden;$('light').classList.toggle('on',!$('panel').hidden)}
const world=new R.World({x:0,y:-9.81,z:0})
world.timestep=1/90;world.numSolverIterations=8;world.maxCcdSubsteps=3
function fixed(pos,dims){
 const [x,y,z]=xyz(pos).toArray(),[sx,sy,sz]=dims.map(x=>x/2000)
 world.createCollider(R.ColliderDesc.cuboid(sx,sz,sy).setTranslation(x,y,z).setFriction(.72))
}
fixed([0,-15,-28],[2080,930,56]);fixed([0,-42,2],[750,440,4])
fixed([0,-2250,-934],[6230,6080,46]);fixed([0,566,634],[6000,136,3100]);fixed([0,-5100,480],[6000,180,3550])
fixed([0,-2200,2230],[6000,6000,130])
for(const x of [-1,1]){
 fixed([x*2950,-2260,555],[167,5800,3440])
 fixed([x*682,-33,-494],[542,698,769])
 fixed([x*1220,300,309],[322,378,2210])
 fixed([x*2260,110,-475],[1270,767,872])
 for(const z of (x<0?[801,1183]:[367,801,1183]))fixed([x*2260,360,z],[1100,332,38])
 for(let i=0;i<4;i++)fixed([x*2260,-4820,i*417],[1240,282,39])
}
fixed([0,419,135],[2000,166,32]);fixed([0,366,1047],[2018,333,34])
fixed([740,189,58],[190,155,113]);fixed([548,140,54],[120,197,108])
fixed([505,14,430],[180,122,80]);fixed([877,222,195],[60,65,390]);fixed([0,464,650],[366,30,204])
room.updateMatrixWorld(true)
for(const m of parts){
 const b=new T.Box3().setFromObject(m,true),pos=b.getCenter(new V()),s=b.getSize(new V())
 const root=new T.Group();root.position.copy(pos);scene.add(root);root.attach(m)
 const kind=m.userData.kind,mass=m.userData.kg
 const rb=world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(pos.x,pos.y,pos.z).setCcdEnabled(true).setAngularDamping(.5).setLinearDamping(.1))
 const half=s.clone().multiplyScalar(.496).max(new V(.002,.002,.002))
 const desc=kind==='spool'?R.ColliderDesc.cylinder(half.y,half.x):kind==='reel'?R.ColliderDesc.cylinder(half.z,half.x).setRotation({x:.70710678,y:0,z:0,w:.70710678}):R.ColliderDesc.cuboid(half.x,half.y,half.z)
 world.createCollider(desc.setMass(mass).setFriction(.74).setRestitution(.16),rb)
 const obj={root,rb,kind,pos,mass,s,name:m.name.replaceAll('_',' ')}
 props.push(obj)
 root.traverse(child=>{if(child.isMesh){pick.push(child);byMesh.set(child,obj)}})
}
let gallery=false,playing=false, held=null, flight=null, active='Room', tick=0, last=0
const shots=ja?
 {Room:'全体',Director:'正面',Bench:'作業台',Top:'真上',Robot:'ローバー',Macro:'接写',Iron:'はんだ',Tools:'工具',Printer:'プリンター',Pickup:'Kindle',Loft:'俯瞰',Reverse:'背面'}:
 {Room:'Room',Director:'Front',Bench:'Bench',Top:'Overhead',Robot:'Rover',Macro:'Macro',Iron:'Solder',Tools:'Tools',Printer:'Printer',Pickup:'Kindle',Loft:'Loft',Reverse:'Reverse'}
function go(n,now=false){
 const [eye,at,w]=shotsByName[n]
 mark();active=n;
 if(gallery){
    $('plate').src=stills[n];$('plate').classList.remove('zoom')
    $('plate').alt=tr('Workshop render / ','工作室のCG画像 / ')+shots[n]
 }
 let to=xyz(at),p=xyz(eye)
 let fov=2*Math.atan((w/2000)/Math.max(cam.aspect,1.15)/to.distanceTo(p))*180/Math.PI
 if(cam.aspect<1.15)fov=Math.min(92,fov*1.36)
 Object.keys(shots).forEach(k=>$(k).classList.toggle('on',k===n))
 flight={from:cam.position.clone(),to:p,old:controls.target.clone(),at:to,start:performance.now(),a:cam.fov,b:fov}
 if(now){cam.position.copy(p);controls.target.copy(to);cam.fov=fov;cam.updateProjectionMatrix();flight=null;controls.update()}
}
for(const [n,name] of Object.entries(shots)){const el=document.createElement('button');el.id=n;el.textContent=name;el.onclick=()=>go(n);$('shots').appendChild(el)}
controls.addEventListener('start',()=>{flight=null})
function resize(){
 gl.setPixelRatio(cameraPixelRatio(innerWidth,innerHeight,devicePixelRatio,compact))
 mark();cam.aspect=innerWidth/innerHeight;gl.setSize(innerWidth,innerHeight);if(tracker?.active())tracker.frame();else if(field?.active())field.frame();else if(work?.active())work.camera();else go(active,true)
}
window.addEventListener('resize',resize);resize()
const ray=new T.Raycaster(),plane=new T.Plane(),pt=new V(),pointer=new T.Vector2(),up=new V(0,1,0)
const dyn=R.RigidBodyType.Dynamic,fixedBody=R.RigidBodyType.Fixed,zero={x:0,y:0,z:0},id={x:0,y:0,z:0,w:1}
const projects=props.filter(o=>['robot','kindle','board'].includes(o.kind))
const blocks=props.filter(o=>o.kind==='block')
const msg=()=>playing?
  tr('Drag a prop to lift · Wheel while holding to raise or lower · Flick to throw · R resets','道具をドラッグ · ホイールで高さ調整 · フリックで投げる · Rでリセット'):
  tr('Drag to orbit · Right-drag to pan · Scroll to zoom · Double-click a prop to focus','ドラッグで回転 · 右ドラッグで移動 · スクロールで拡大 · ダブルクリックで注目')
const unpin=()=>{
 for(const o of props){
    if(!o.rb.isFixed()||!['block','prop','spool','robot','kindle','board','stool','book','reel','bin'].includes(o.kind))continue
    if(o.name==='Vise')continue
    o.rb.setBodyType(dyn,true);o.rb.sleep()
 }
}
function reset(){gl.shadowMap.needsUpdate=true;mark()
 release(true)
 for(const {root,rb,pos} of props){
    rb.setLinvel(zero,true);rb.setAngvel(zero,true);rb.setBodyType(fixedBody,true)
    rb.setTranslation(pos,true);rb.setRotation(id,true)
    root.position.copy(pos);root.quaternion.identity()
 }
 if(playing)unpin()
 $('help').textContent=msg()
}
function mode(v,still=false){
 tracker?.close();field?.close();work?.close()
 gallery=still;$('renders').classList.toggle('on',gallery);$('plate').hidden=!gallery
 for(const id of ['reset','light'])$(id).hidden=gallery
 if(gallery){$('panel').hidden=true;$('light').classList.remove('on');go(active,true)}
 release(true);playing=v
 if(v)unpin()
 $('phys').classList.toggle('on',v);$('studio').classList.toggle('on',!v&&!gallery)
 $('drop').hidden=!v;$('caption').hidden=true;canvas.style.cursor='grab';$('help').textContent=msg()
 if(gallery)$('help').textContent=tr('Blender render  ·  Click to magnify  ·  Arrow keys switch views','BlenderのCG画像 · クリックで拡大 · 矢印キーで視点変更')
 if(v&&['Room','Reverse'].includes(active))go('Bench')
}
$('studio').onclick=()=>mode(false);$('phys').onclick=()=>mode(true)
$('renders').onclick=()=>mode(false,true)
$('plate').onclick=e=>{const pic=$('plate');pic.style.transformOrigin=(100*e.clientX/innerWidth)+'% '+(100*e.clientY/innerHeight)+'%';pic.classList.toggle('zoom')}
$('plate').onpointermove=e=>{if($('plate').classList.contains('zoom'))$('plate').style.transformOrigin=(100*e.clientX/innerWidth)+'% '+(100*e.clientY/innerHeight)+'%'}
$('reset').onclick=reset
$('clear').onchange=()=>{
 gl.shadowMap.needsUpdate=true;mark();for(const o of projects){o.root.visible=!$('clear').checked;o.rb.setEnabled(o.root.visible)}
}
$('drop').onclick=()=>{
 release(true)
 if(active!=='Bench'&&active!=='Top')go('Bench')
 blocks.forEach(({rb},i)=>{
  rb.setBodyType(dyn,true);rb.setTranslation({x:.139,y:.075+i*.122,z:.031},true)
  rb.setRotation(id,true);rb.setLinvel(zero,true);rb.setAngvel(zero,true)
 })
}
function hit(e){
 pointer.set(2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight)
 ray.setFromCamera(pointer,cam)
 return ray.intersectObjects(pick,false).find(h=>byMesh.get(h.object).root.visible)
}
function caption(e,o){
 $('caption').hidden=!o
 canvas.style.cursor=held?'grabbing':o?'pointer':'grab'
 if(!o)return
 $('caption').textContent=propName(o.name)+'  ·  '+(o.mass>=1?o.mass+' kg':Math.round(o.mass*1000)+' g')
 $('caption').style.left=Math.max(0,Math.min(innerWidth-170,e.clientX+14))+'px'
 $('caption').style.top=Math.max(16,e.clientY-42)+'px'
}
canvas.addEventListener('dblclick',e=>{
 if(playing||work?.active()||field?.active()||tracker?.active())return
 const h=hit(e)
 if(!h)return
 const o=byMesh.get(h.object)
 const from=cam.position.clone(),to=controls.target.clone()
 const end=o.root.position.clone()
 const eye=end.clone().add(from.clone().sub(to).normalize().multiplyScalar(Math.max(.121,1.96*o.s.length())))
 flight={from,to:eye,old:to,at:end,start:performance.now(),a:cam.fov,b:33}
})
function pickUp(e){
 if(!playing||held||e.button!==0)return
 const h=hit(e)
 if(!h)return
 e.stopImmediatePropagation();flight=null;controls.enabled=false
 const o=byMesh.get(h.object)
 const top=cam.position.y-controls.target.y>cam.position.distanceTo(controls.target)*.46
 const hpos=h.point.clone()
 plane.setFromNormalAndCoplanarPoint(top?up:cam.getWorldDirection(new V()),hpos)
 const lift=top?.102:.054
 const offset=o.root.position.clone().sub(hpos)
 if(!top&&o.kind==='hook')offset.z+=.142
 held={o,point:hpos.clone(),goal:o.root.position.clone(),lift,offset,v:new V(),id:e.pointerId,t:performance.now(),top}
 held.goal.y+=lift
 o.rb.setBodyType(dyn,true);o.rb.setGravityScale(0,true);o.rb.setAngvel(zero,true);o.rb.setLinvel(zero,true)
 canvas.setPointerCapture(e.pointerId);caption(e,o)
 $('help').textContent=ja?propName(o.name)+'を移動中 · ホイールで高さ調整 · そっと離して置く':'Holding '+o.name+'   ·   Wheel adjusts height   ·   Release gently to place'
}
function drag(e){
 if(!playing)return
 if(!held){if(!e.buttons)caption(e,byMesh.get(hit(e)?.object));return}
 if(held.id!==e.pointerId)return
 e.stopImmediatePropagation()
 pointer.set(2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight)
 ray.setFromCamera(pointer,cam)
 if(!ray.ray.intersectPlane(plane,pt))return
 const t=performance.now()
 held.v.lerp(pt.clone().sub(held.point).divideScalar(Math.max(.008,(t-held.t)*.001)),.55)
 held.point.copy(pt);held.t=t;caption(e,held.o)
}
function release(quiet=false){
 if(!held)return
 const {o,v,t,id}=held
 o.rb.setGravityScale(1,true)
 const elapsed=performance.now()-t
 const vel=v.clone().multiplyScalar(clamp(1-elapsed/140,0,1))
 if(quiet||vel.length()<.22)vel.set(0,0,0)
 vel.clampLength(0,4.3/Math.pow(Math.max(.6,o.mass),.27))
 o.rb.setLinvel(vel,true)
 if(vel.length()>.65)o.rb.setAngvel({x:-vel.z*1.7,y:vel.x*1.43,z:-vel.x*1.7},true)
 if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id)
 held=null;controls.enabled=true;$('help').textContent=msg();$('caption').hidden=true;canvas.style.cursor='grab'
}
canvas.addEventListener('pointerdown',pickUp,true)
canvas.addEventListener('pointermove',drag,true)
canvas.addEventListener('pointerleave',()=>{$('caption').hidden=true})
canvas.addEventListener('pointerup',e=>{if(held&&e.pointerId===held.id){e.stopImmediatePropagation();release()}},true)
for(const k of ['pointercancel','lostpointercapture'])canvas.addEventListener(k,()=>release(true))
canvas.addEventListener('wheel',e=>{if(!held)return;e.preventDefault();e.stopImmediatePropagation();held.lift=clamp(held.lift-e.deltaY*.00065,-2,2)}, {capture:true,passive:false})
window.addEventListener('blur',()=>release(true))
function step(){
 if(held){
    const {o,goal,offset,lift,point}=held
    goal.copy(point).add(offset);goal.y+=lift
    goal.clamp(new V(-2.76,-.86,-.46),new V(2.76,1.99,4.94))
    const vel=goal.clone().sub(o.rb.translation()).multiplyScalar(26).clampLength(0,3.6)
    o.rb.setLinvel(vel,true);o.rb.setAngvel(zero,true)
 }
 world.step()
}
const hide=()=>document.body.classList.toggle('hide')
$('hide').onclick=hide;$('clean').onclick=hide
$('save').onclick=()=>{
 if(gallery){const a=document.createElement('a');a.download='Hackshop-'+active+'.jpg';a.href=stills[active];a.click();return}
 gl.render(scene,cam)
 canvas.toBlob(b=>{const a=document.createElement('a');a.download='Hackshop-'+active+'.png';a.href=URL.createObjectURL(b);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)})
}
window.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||e.target.tagName==='INPUT')return
 if(document.querySelector('dialog[open]'))return
 const k=e.key.toLowerCase()
 if(k==='h')hide()
 if(k==='r'&&!gallery&&!work.active()&&!field.active()&&!tracker.active())reset()
 if(gallery&&['arrowleft','arrowright'].includes(k)){
    const a=Object.keys(shots),n=a[(a.indexOf(active)+(k==='arrowleft'?-1:1)+a.length)%a.length]
    go(n,true);$(n).scrollIntoView({inline:'nearest',block:'nearest'})
 }
 if(k==='p')mode(!playing)
 if(k==='escape'){$('plate').classList.remove('zoom');release(true);document.body.classList.remove('hide');$('panel').hidden=true;$('light').classList.remove('on')}
 if(!tracker.active()&&!field.active()&&!work.active()&&+k>=1&&+k<=9)go(Object.keys(shots)[+k-1])
})
function animate(now){
 const inGuide=tracker.active()||field.active()
 const overBudget=monitor(now,drew&&inGuide&&!document.hidden)
 if(compact!==(overBudget&&inGuide)){
    compact=overBudget&&inGuide
    focusBench(compact)
    gl.localClippingEnabled=compact
    gl.shadowMap.enabled=!compact;gl.shadowMap.needsUpdate=true
    gl.setPixelRatio(cameraPixelRatio(innerWidth,innerHeight,devicePixelRatio,compact))
    mark()
 }
 tracker.tick(now,compact)
 work.tick(now)
 let dt=Math.min(.088,(now-last)/1000);last=now
 if(flight){
    const {from,to,old,at,start,a,b}=flight
    let f=clamp((now-start)/900,0,1);f=f*f*(3-2*f)
    cam.position.lerpVectors(from,to,f);controls.target.lerpVectors(old,at,f)
    cam.fov=T.MathUtils.lerp(a,b,f);cam.updateProjectionMatrix()
    if(f>=1)flight=null
 }
 if(!held)controls.update()
 if(playing&&(held||props.some(o=>o.rb.isEnabled()&&o.rb.isDynamic()&&!o.rb.isSleeping()))){
    dirty=3;gl.shadowMap.needsUpdate=true
    tick+=dt
    while(tick>=world.timestep){step();tick-=world.timestep}
    for(const {rb,root} of props){
        if(!rb.isDynamic())continue
        root.position.copy(rb.translation());root.quaternion.copy(rb.rotation())
    }
 }
 drew=dirty>0||!!flight
 if(drew){dirty--;gl.render(scene,cam)}requestAnimationFrame(animate)
}
work=await makeBench({report,
 T,loader:new GLTFLoader(),scene,cam,gl,controls,
 focus:()=>{flight=null},refresh:()=>{mark();gl.shadowMap.needsUpdate=true},
 end:()=>{
    mode(false);flight=null;
    $('panel').hidden=true;$('light').classList.remove('on')
    for(const o of projects)o.root.visible=false
    Object.assign(key.shadow.camera,{left:-.49,right:.49,top:.49,bottom:-.49})
    key.shadow.camera.updateProjectionMatrix()
 },
 restore:()=>{
    for(const o of projects)o.root.visible=!$('clear').checked
    Object.assign(key.shadow.camera,{left:-1.87,right:1.87,top:1.8,bottom:-1.8})
    key.shadow.camera.updateProjectionMatrix();gl.shadowMap.needsUpdate=true;go(active,true)
 }
})
function enter() {
  mode(false);flight=null;$('panel').hidden=true;$('light').classList.remove('on');$('studio').classList.remove('on')
}
const shared={T,scene,cam,controls,props,report,dirty(){gl.shadowMap.needsUpdate=true;mark()}}
field=makeField({...shared,docs,zipSync,unzipSync,loader:new GLTFLoader(),start:enter,finish:()=>go(active,true)})
tracker=makeTracker({...shared,gl,field,mark,enter,leave:()=>go(active,true)})
mode(false)
const [slug,guideStep]=location.hash.slice(1).split('/')
if(docs.some(doc=>doc.slug===slug))await field.launch([slug,guideStep])
else if(!['build','tools','gallery','room'].includes(slug))await tracker.open(slug==='assemble')
if(location.hash==='#build')$('build').click()
if(location.hash==='#tools')$('lab').click()
if(location.hash==='#gallery')$('renders').click()
$('busy').hidden=true
// WebKit suspends animation callbacks in background windows. Render once in
// the startup task so a real render error reaches the normal error handler.
// animate schedules all subsequent frames and still obeys browser throttling.
animate(performance.now())
parent.postMessage('studio-ready',location.origin)
}
start().catch(e=>{
  $('busy').textContent=tr('Unable to start Studio. Check WebGL 2 and reload.','3D工作室を開けません。WebGL 2の設定を確認して再読み込みしてください。')
  parent.postMessage('studio-error',location.origin)
  console.error(e)
})
