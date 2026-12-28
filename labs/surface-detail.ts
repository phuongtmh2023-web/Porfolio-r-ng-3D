import * as T from 'three'

// Albedo, relief and roughness are sampled at the same UV. Central differences
// derive a tangent-space normal with no dependence on the inspection lights.
export class SurfaceDetail {
 readonly pixels:Uint8ClampedArray
 private height:Float32Array
 private orm:Uint8ClampedArray
 constructor(readonly w:number,readonly h:number){
   this.pixels=new Uint8ClampedArray(w*h*4)
   this.height=new Float32Array(w*h)
   this.orm=new Uint8ClampedArray(w*h*4)
 }
 write(k:number,r:number,g:number,b:number,height:number,roughness:number){
   const c=this.pixels,m=this.orm
   c[k]=r;c[k+1]=g;c[k+2]=b;c[k+3]=255
   this.height[k/4]=height
   m[k]=255;m[k+1]=roughness*255;m[k+2]=0;m[k+3]=255
 }
 finish(strength:number,wrap=true){
   const {w,h,height:z}=this
   const normals=new Uint8ClampedArray(w*h*4)
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
     const n=y*w+x,k=n*4
     const dx=(z[x?n-1:n]-z[x<w-1?n+1:n])*strength
     const dy=(z[y?n-w:wrap?n+(h-1)*w:n]-z[y<h-1?n+w:wrap?x:n])*strength
     const f=127/Math.sqrt(1+dx*dx+dy*dy)
     normals[k]=128+f*dx;normals[k+1]=128+f*dy;normals[k+2]=128+f;normals[k+3]=255
   }
   const texture=(a:Uint8ClampedArray)=>{
     const t=new T.DataTexture(new Uint8Array(a.buffer),w,h)
     if(wrap)t.wrapT=T.RepeatWrapping
     t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter
     t.magFilter=T.LinearFilter;t.anisotropy=4;t.needsUpdate=true
     return t
   }
   const map=texture(this.pixels)
   map.colorSpace=T.SRGBColorSpace
   return {map,normalMap:texture(normals),roughnessMap:texture(this.orm),roughness:1,metalness:0}
 }
}
export const grain=(x:number,y:number)=>{
 let n=Math.imul(x,374761393)+Math.imul(y,668265263)
 n=Math.imul(n^(n>>>13),1274126177)
 return ((n^(n>>>16))>>>0)/4294967296
}
export function fleck(x:number,y:number){
 const a=Math.floor(x),b=Math.floor(y)
 let u=x-a,v=y-b
 u*=u*(3-2*u);v*=v*(3-2*v)
 return (1-v)*((1-u)*grain(a,b)+u*grain(a+1,b))+v*((1-u)*grain(a,b+1)+u*grain(a+1,b+1))
}

// Tile boundaries are also scheduling points. No extra animation loop.
export async function paintInSlices<T>(brush:Generator<void,T,void>){
 let start=performance.now()
 for(;;){
   const res=brush.next()
   if(res.done)return res.value
   if(performance.now()-start>=3){
     await new Promise<void>(resume=>setTimeout(resume,0))
     start=performance.now()
   }
 }
}
