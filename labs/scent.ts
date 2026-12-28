import * as T from 'three'
import {Skin} from '../src/engine3d/wildlife'

// A tongue flick consists of a slow protraction, two rapid sampling arcs
// and a withdrawal. The jaws remain shut. Both tips emerge from one shaft.
export function scent(parent:T.Mesh){
 const rows=22,cols=8
 const strand=new Skin((rows+1)*2-1,cols,false),index:number[]=[]
 for(let side=0;side<2;side++)for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
   const n=(side*(rows+1)+i)*(cols+1)+j
   strand.geo.attributes.uv.setXY(n,i/rows,j/cols)
   if(i<rows&&j<cols)index.push(n,n+1,n+9,n+1,n+10,n+9)
 }
 strand.geo.setIndex(index)
 const map=new T.DataTexture(new Uint8Array([76,26,29,255,81,23,29,255,68,19,31,255,33,16,21,255]),4,1)
 map.colorSpace=T.SRGBColorSpace;map.magFilter=T.LinearFilter;map.needsUpdate=true
 const mesh=new T.Mesh(strand.geo,new T.MeshStandardMaterial({map,roughness:.42,side:T.DoubleSide}))
 mesh.frustumCulled=false;mesh.name='Forked tongue'
 parent.add(mesh)
 const smooth=T.MathUtils.smoothstep
 return (nose:T.Vector3,axis:T.Vector3,side:T.Vector3,up:T.Vector3,t:number)=>{
   const age=(t+13.48)%14.86
   const a=age<2?age:age-8.53
   const extend=smooth(a,.25,.487)*(1-smooth(a,.74,.965))
   const sample=Math.sin((a-.42)*32)
   for(let f=0;f<2;f++)for(let i=0;i<=rows;i++){
     const u=i/rows,split=smooth(u,.53,.99),scale=.019+.981*extend
     const along=.057-scale*(.309+.023*sample)*u
     const raise=-.006-.022*extend*u+.029*sample*extend*u*u
     const r=.007*scale*(1-.94*u**3)
     for(let j=0;j<=cols;j++){
       const theta=Math.PI*j/4
       const lateral=(f?1:-1)*scale*(.0029+.032*split)+Math.sin(theta)*r*.65
       const height=raise+Math.cos(theta)*r*.62
       strand.xyz.setXYZ((f*(rows+1)+i)*(cols+1)+j,
         nose.x+axis.x*along+side.x*lateral+up.x*height,
         nose.y+axis.y*along+up.y*height,
         nose.z+axis.z*along+side.z*lateral+up.z*height)
     }
   }
   strand.commit()
 }
}
