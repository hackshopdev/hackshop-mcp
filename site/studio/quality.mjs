// Measure actual rendering stalls instead of guessing from a browser or GPU
// identifier. Skip hidden pages and idle frames. Do not switch back and forth
// when the lighter scene fixes the frame rate.
export function monitorCamera(){
  let last,slow=0
  return (now,rendering)=>{
    if(slow>=2)return true
    slow=rendering && last!==undefined && now-last>115?slow+1:0
    last=rendering?now:undefined
    return slow>=2
  }
}

export function cameraPixelRatio(w,h,ratio,compact){
  return compact?Math.min(1,ratio,Math.sqrt(245760/Math.max(1,w*h))):Math.min(1.75,ratio)
}

// The walnut worktop and shelves share a single mesh. In the pared down
// workshop, clip the wood above the bench so the shelves never float in air.
export function worktopClip(T){
  return new T.Plane(new T.Vector3(0,-1,0),.008)
}

// Only room props are passed here. Keep the assembly, target and cutting mat.
// Restore the original layers when the user goes back to the room.
export function foregroundOnly(room){
  const props=room.filter(m=>!['Self-healing mat','Chalk marks','Waxed walnut'].includes(m.material.name))
  const layers=props.map(m=>m.layers.mask)
  return enabled=>props.forEach((m,i)=>{m.layers.mask=enabled?0:layers[i]})
}
