import * as T from 'three'
import {flightBody} from './flight-body'
import {tailFan} from './feathers'
import {Skin} from '../src/engine3d/wildlife'
const {PI,sin,cos,abs,pow}=Math

// UV runs along each rachis. Pale bands break up at the vane margins.
function flightFeather(kind:'eagle'|'tropic'|'gull'){
 const n=256,data=new Uint8Array(n*n*4)
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){
   const u=i/n,v=abs(j-n/2)*2/n
   const barb=sin(488*u-59*v)
   const bar=pow(.5+.5*cos(15*u+1.52*sin(v*2)),5)
   const tip=1-T.MathUtils.smoothstep(u,.68,.96)
   const dust=sin(513*i+23*j)*cos(229*j)
   const edge=pow(v,6)
   const value=35+tip*(31+38*bar+39*edge)+5*barb+13*dust+39*Math.exp(-v*48)
   const pale=55+tip*143+8*barb+6*dust
   data.set(kind==='gull'?[pale,pale+6,pale+14,255]:kind==='tropic'?
     [value*.57,value*1.12,value*1.05,255]:[value,value*.81,value*.65,255],4*(i+j*n))
 }
 const map=new T.DataTexture(data,n,n)
 map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter;map.needsUpdate=true
 return new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.88})
}

function coverts(kind:'eagle'|'gull'|'tropic'){
 const w=384,h=160,rgba=new Uint8ClampedArray(w*h*4)
 for(let i=0;i<w;i++)for(let j=0;j<h;j++){
   const u=i/w,v=j/h
   const f=v*6+.68*sin(6*u),layer=Math.floor(f)
   const shaft=u*(31-layer)+layer*.44
   const x=shaft-Math.floor(shaft)-.5
   const arc=f+.89*x*x
   const line=arc-Math.floor(arc)
   const lip=Math.exp(-(((line-.88)/.11)**2))
   const tone=.69+.31*line+.29*lip+.09*sin(i*19+j*7)+.12*cos(shaft*6.28)
   const pale=kind==='gull'?210-99*u**5:kind==='eagle'?99:65
   rgba.set([pale*tone,(kind==='tropic'?138:pale*(kind==='eagle'?.71:1.02))*tone,
     (kind==='tropic'?144:pale*(kind==='eagle'?.48:1.1))*tone,255],4*(i+j*w))
 }
 const map=new T.DataTexture(new Uint8Array(rgba.buffer),w,h)
 map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter;map.needsUpdate=true
 return map
}
export function plumage(group:T.Group,kind:'eagle'|'tropic'|'gull'='eagle'){
 const watch=flightBody(group,kind)
 const feathers=flightFeather(kind)
 const tail=tailFan(group,kind,feathers)
 const mantle=coverts(kind)
 const wings=[1,2].map(id=>{
   const material=(group.children[id] as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>).material
   material.map?.dispose();material.map=mantle
   const base=(group.children[id] as T.Mesh).geometry
   const guide=base.attributes.position,sign=id===1?-1:1
   const count=23,rows=14,cols=6
   const sheet=new Skin(count*(rows+1)-1,cols,false)
   const index=[]
   const uv=sheet.geo.attributes.uv
   for(let f=0;f<count;f++)for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
     const k=(f*(rows+1)+i)*(cols+1)+j
     uv.setXY(k,i/rows,j/cols)
     if(i<rows&&j<cols)index.push(k,k+cols+1,k+1,k+1,k+cols+1,k+cols+2)
   }
   sheet.geo.setIndex(index)
   const layer=new T.Mesh(sheet.geo,feathers)
   layer.frustumCulled=false;group.add(layer)
   const root=new T.Vector3(),tip=new T.Vector3(),ray=new T.Vector3()
   return ()=>{
     for(let f=0;f<count;f++){
       const u=f/(count-1),k=Math.round(2+54*u)*10
       const outer=T.MathUtils.smoothstep(u,.61,1)
       root.fromBufferAttribute(guide,k+3);tip.fromBufferAttribute(guide,k+9)
       ray.subVectors(tip,root)
       // The outer primaries separate like fingers. The greater coverts overlap
       // their bases, with a shorter trailing edge on the slow inside wing.
       const flex=kind==='eagle'?1:.47
       ray.x=.49-.095*outer-.44*outer*outer*flex+.028*sin(f*4.13)
       if(kind!=='eagle')ray.x*=.81
       ray.z+=sign*(.04+outer*(kind==='gull'?.29:.51)+.04*outer*cos(f*3.14))
       ray.y+=.048*outer*sin(f*.91+root.y*4)
       for(let i=0;i<=rows;i++){
         const t=i/rows,w=(.087-.027*outer)*pow(sin(PI*t),.4)
         for(let j=0;j<=cols;j++){
           const v=j/cols*2-1,h=.016*(1-v*v)-.012*v*v-.006*f/count
           sheet.xyz.setXYZ((f*(rows+1)+i)*(cols+1)+j,
             root.x+t*ray.x-v*w*outer,root.y+t*ray.y+h+.024*sin(PI*t),
             root.z+t*ray.z+sign*v*w*(1-.76*outer))
         }
       }
     }
     // The supporting wing ends under the row of long flight feathers.
     for(let i=0;i<=58;i++)for(let j=5;j<=9;j++){
       const k=10*i+j,a=10*i+4
       guide.setXYZ(k,guide.getX(a)+.36*(guide.getX(k)-guide.getX(a)),
         guide.getY(a)+.36*(guide.getY(k)-guide.getY(a)),guide.getZ(k))
     }
     base.computeVertexNormals();sheet.commit()
   }
 })
 return (t=0)=>{watch(t);for(const bend of wings)bend();tail(t,group.rotation.x)}
}
