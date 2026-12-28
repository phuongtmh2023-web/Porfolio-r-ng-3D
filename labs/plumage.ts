import * as T from 'three'
import {Skin} from '../src/engine3d/wildlife'
const {PI,sin,cos,abs,pow}=Math

// UV runs along each rachis. Pale bands break up at the vane margins.
function flightFeather(){
 const n=256,data=new Uint8Array(n*n*4)
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){
   const u=i/n,v=abs(j-n/2)*2/n
   const barb=sin(488*u-59*v)
   const bar=pow(.5+.5*cos(24*u+.73*sin(v*4)),3)
   const tip=1-T.MathUtils.smoothstep(u,.68,.96)
   const dust=sin(513*i+23*j)*cos(229*j)
   const edge=pow(v,6)
   const value=35+tip*(32+61*bar+34*edge)+5*barb+13*dust+39*Math.exp(-v*48)
   data.set([value,value*.81,value*.65,255],4*(i+j*n))
 }
 const map=new T.DataTexture(data,n,n)
 map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter;map.needsUpdate=true
 return new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.88})
}

export function plumage(group:T.Group){
 const body=(group.children[0] as T.Mesh).geometry
 const p=body.attributes.position
 for(let i=0;i<p.count;i++){
   const u=body.attributes.uv.getX(i)
   if(u>.32)continue
   // Short, recurved upper mandible and a fuller crown.
   const beak=1-T.MathUtils.smoothstep(u,.02,.21)
   p.setX(i,p.getX(i)+.125*beak)
   p.setY(i,p.getY(i)-.073*Math.exp(-((u/.045)**2)))
   p.setZ(i,p.getZ(i)*(1+.33*beak))
 }
 body.computeVertexNormals()
 const feathers=flightFeather()
 const wings=[1,2].map(id=>{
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
       ray.x=.51-.15*outer-.25*outer*outer
       ray.z+=sign*(.048+.43*outer)
       ray.y+=.048*outer*sin(f*.91+root.y*4)
       for(let i=0;i<=rows;i++){
         const t=i/rows,w=(.086-.029*outer)*pow(sin(PI*t),.48)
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
 return ()=>{for(const bend of wings)bend()}
}
