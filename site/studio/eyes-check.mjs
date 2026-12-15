import assert from 'node:assert/strict'
import fs from 'node:fs'
assert.ok(fs.existsSync(new URL('./vision.mjs',import.meta.url)),'Need a pixel detector and optical servo controller')
const {Detector,servo}=await import('./vision.mjs')
const w=320,h=180,b=new Uint8Array(w*h*4),find=Detector(w,h)
function rect(x,y,n,c){for(let j=y;j<y+n;j++)for(let i=x;i<x+n;i++)b.set([...c,255],(i+j*w)*4)}
assert.equal(find(b),null)
rect(70,50,36,[20,155,146]);rect(16,24,5,[20,56,247]);assert.equal(find(b),null)
rect(176,90,25,[19,77,223]);let t=find(b)
assert.equal(t.n,625);assert.equal(t.x,188);assert.equal(t.y,102)
const a=servo(t,0,0,.05,w,h,64,45)
assert.ok(a.yaw<0&&a.pitch>0&&a.yaw>=-2.25&&a.pitch<=2.25)
assert.deepEqual(servo(null,8,-6,.5,w,h,64,45),{yaw:8,pitch:-6})
for(let j=0;j<80;j++){const x=servo({x:300,y:160},-55,30,.09,w,h,65,100);assert.equal(x.pitch,30);assert.equal(x.yaw,-55)}
console.log('PASS rejects noise, finds blue centroid, respects servo limits, holds on loss')
