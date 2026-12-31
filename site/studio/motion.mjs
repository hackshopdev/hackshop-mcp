import {MeshoptSimplifier} from 'three/addons/libs/meshopt_simplifier.module.js'

// The compressed guide contains millimetres. Reuse its vertices and keep the
// target geometry and every assembly part. Only change the triangles drawn
// while the motors, mouse or assembly are moving on an overloaded browser.
export async function motionIndices(meshes){
  await MeshoptSimplifier.ready
  const result={}
  for(const [name,,group,,,points,faces] of meshes){
    if(group==='target'||group==='tower'||faces.length<160)continue
    const xyz=Float32Array.from(points.flat())
    const triangles=Uint32Array.from(faces.flat())
    const [indices]=MeshoptSimplifier.simplify(triangles,xyz,3,
      Math.max(48,Math.floor(faces.length*.045))*3,.35,['ErrorAbsolute','Permissive'])
    if(indices.length>=3&&indices.length<triangles.length)
      result[name]={sourceCount:triangles.length,index:Array.from(indices)}
  }
  return result
}
