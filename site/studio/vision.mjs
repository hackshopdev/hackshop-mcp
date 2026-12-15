// Input is RGBA with the origin at the bottom left, as returned by WebGL.
export function Detector(w,h){
 const queue=new Int32Array(w*h),mask=new Uint8Array(w*h)
 return raw=>{
   for(let p=0,i=0;p<mask.length;p++,i+=4){
     const r=raw[i],g=raw[i+1],b=raw[i+2]
     mask[p]=b>88&&b>g*1.34&&b>r*1.52&&b-g>34?1:0
   }
   let best=null
   for(let k=0;k<mask.length;k++){
     if(!mask[k])continue
     let n=1,sx=0,sy=0,x0=w,x1=0,y0=h,y1=0;mask[k]=0;queue[0]=k
     function add(i){if(mask[i]){queue[n++]=i;mask[i]=0}}
     for(let j=0;j<n;j++){
       const i=queue[j],x=i%w,y=(i/w)|0
       sx+=x;sy+=y;x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y)
       if(x>0)add(i-1);if(x<w-1)add(i+1);add(i-w);add(i+w)
     }
     if(n>=(best?.n||70)&&x1-x0>=7&&y1-y0>=7)best={n,x:sx/n,y:sy/n,x0,y0,x1,y1}
   }
   return best
 }
}
export function servo(hit,yaw,pitch,dt,w,h,fov,speed){
 if(!hit)return {yaw,pitch}
 const focal=.5*w/Math.tan(fov*Math.PI/360),clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
 function adjust(e){
    const degrees=Math.atan(e/focal)*180/Math.PI
    return Math.abs(degrees)<.48?0:clamp(degrees*.68,-dt*speed,dt*speed)
 }
 return {yaw:clamp(yaw-adjust(hit.x-(w-1)/2),-55,55),pitch:clamp(pitch+adjust(hit.y-(h-1)/2),-30,30)}
}
