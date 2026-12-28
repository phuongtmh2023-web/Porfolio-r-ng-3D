import * as T from 'three'

// Tileable value noise. Precompute once so even the near-camera foam
// needs only two filtered lookups, with mipmaps at the horizon.
export function spume(){
 const size=256,pixels=new Uint8Array(size*size)
 const mix=(a:number,b:number,t:number)=>a+(b-a)*t*t*(3-2*t)
 for(const period of [8,16,32,64,128]){
   const lattice=new Float32Array(period*period)
   for(let y=0;y<period;y++)for(let x=0;x<period;x++){
     const v=Math.sin((x%period)*17.49+(y%period)*63.7+period)*54917.12
     lattice[y*period+x]=v-Math.floor(v)
   }
   const hash=(x:number,y:number)=>lattice[(y%period)*period+(x%period)]
   for(let j=0;j<size;j++)for(let i=0;i<size;i++){
     const x=i*period/size,y=j*period/size,u=Math.floor(x),v=Math.floor(y)
     const a=mix(hash(u,v),hash(u+1,v),x-u)
     const b=mix(hash(u,v+1),hash(u+1,v+1),x-u)
     pixels[i+j*size]+=Math.round(mix(a,b,y-v)*51)
   }
 }
 const tex=new T.DataTexture(pixels,size,size,T.RedFormat)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter
 tex.magFilter=T.LinearFilter;tex.needsUpdate=true
 return tex
}
