// Validate the lightweight preview against the real guide asset.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
const {motionIndices}=await import('./motion.mjs')
const source=new URL('../public/robot-guides/tracking-camera/model.bin',import.meta.url)
const meshes=JSON.parse(gunzipSync(readFileSync(source)))
const indices=await motionIndices(meshes)
let before=0,after=0
for(const [name,,group,,,vertices,faces] of meshes){
  const item=indices[name]
  before+=faces.length
  if(group==='target'||group==='tower')assert.equal(item,undefined,'target and stand must retain original geometry')
  if(!item){after+=faces.length;continue}
  assert.equal(item.sourceCount,faces.length*3)
  assert.equal(item.index.length%3,0)
  assert.ok(item.index.length>=3)
  assert.ok(item.index.every(i=>Number.isInteger(i)&&i>=0&&i<vertices.length))
  after+=item.index.length/3
}
console.log('motion triangles',before,after)
assert.ok(after<before*0.30,'the motion preview must keep less than 30% of the full mesh')
