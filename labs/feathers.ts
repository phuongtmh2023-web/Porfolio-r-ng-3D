import * as T from 'three'
import {Skin} from '../src/engine3d/wildlife'

type Bird='eagle'|'gull'|'tropic'
// A continuous fan of overlapping rectrices, spreading at low speed.
// The two middle feathers extend into streamers on tropical birds.
export function tailFan(group:T.Group,kind:Bird,coat:T.Material){
 const rows=10,cols=6,n=12
 const fan=new Skin(n*(rows+1)-1,cols,false),indices=[]
 const uv=fan.geo.attributes.uv
 for(let f=0;f<n;f++)for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
   const k=(f*(rows+1)+i)*(cols+1)+j
   uv.setXY(k,i/rows,(5+f%7+.08+.84*j/cols)/12)
   if(j<cols&&i<rows)indices.push(k,k+7,k+1,k+1,k+7,k+8)
 }
 fan.geo.setIndex(indices)
 const mesh=new T.Mesh(fan.geo,coat)
 mesh.frustumCulled=false;mesh.name='Flight tail'
 group.add(mesh)
 return (phase:number,bank:number)=>{
   const spread=(kind==='eagle'?.59:.41)+.16*Math.abs(bank)+.046*Math.sin(phase*1.7)
   for(let f=0;f<n;f++){
     const s=f/5.5-1
     const a=s*spread
     const len=(kind==='eagle'?.67:kind==='tropic'&&Math.abs(s)<.11?.86:.5)*(1-.12*s*s)
     for(let i=0;i<=rows;i++){
       const u=i/rows,r=u*len
       const chord=.068*Math.pow(Math.sin(Math.PI*u),.43)
       for(let j=0;j<=cols;j++){
         const v=j/3-1
         fan.xyz.setXYZ((f*11+i)*7+j,
           .058+r*Math.cos(a)-chord*v*Math.sin(a),
           -.042+u*(.049*Math.sin(phase*2.7-.85*u)+s*bank*.08)-.016*v*v+.017*s*s,
           .032*s+r*Math.sin(a)+chord*v*Math.cos(a))
       }
     }
   }
   fan.commit()
 }
}

// Contour feathers grow directly from the deforming neck rings. Keep a
// single strip batch, with each root under the adjacent row and each tip
// free to lift. Reuse the head UVs to preserve the markings as it turns.
export function ruff(group:T.Group,body:Skin,coat:T.MeshStandardMaterial,kind:Bird,studio=false){
 const eagle=kind==='eagle'
 const rows=studio?(eagle?9:7):(eagle?6:4),around=studio?39:24,stride=15
 const quills=new Skin(rows*around*5-1,2,false)
 const indices:number[]=[],shade:number[]=[]
 const roots:number[]=[],arc:number[]=[],length:number[]=[],amp:number[]=[]
 const m=coat.clone()
 m.vertexColors=true;m.roughness=1
 const uv=quills.geo.attributes.uv,colors=body.geo.attributes.uv
 const batch=new T.Mesh(quills.geo,m)
 batch.name='Nape and scapulars';batch.frustumCulled=false
 for(let band=0;band<rows;band++)for(let f=0;f<around;f++){
   const id=around*band+f
   const variation=.5+.5*Math.sin(14.923*id)
   const j=(f+.5*(band%2))*32/around
   const a=studio?27+3*band+Math.round(variation*2):29+5*band+(f%3===0?1:0)
   const l=(studio?5:6)+Math.floor(variation*3)
   const b=(.005+.009*variation)*(eagle?1:.61)*(studio?.84:1)
   roots.push(a);arc.push(j);length.push(l);amp.push(b)
   for(let i=0;i<5;i++)for(let k=0;k<3;k++){
     const n=id*stride+i*3+k,t=i/4
     const q=Math.round(a+l*t)*33+Math.min(32,Math.max(0,Math.round(j+k-1)))
     uv.setXY(n,colors.getX(q),colors.getY(q))
     const rim=k===1?.064:0
     const tone=.655+.228*t+.135*variation+rim
     shade.push(tone,tone,tone)
     if(i<4&&k<2)indices.push(n,n+3,n+1,n+1,n+3,n+4)
   }
 }
 quills.geo.setIndex(indices)
 quills.geo.setAttribute('color',new T.Float32BufferAttribute(shade,3))
 group.add(batch)
 const xyz=body.xyz,normal=body.geo.attributes.normal
 return (time:number)=>{
   const normals=normal??body.geo.attributes.normal
   for(let f=0;f<roots.length;f++){
     const ripple=.0017*Math.sin(6*time+arc[f]*.81+roots[f]*.19)
     for(let i=0;i<5;i++){
       const t=i*.25
       const start=33*Math.round(roots[f]+t*length[f])
       const width=(studio?[.12,.52,.61,.41,.022]:[.23,.68,.88,.72,.018])[i]
       for(let k=0;k<3;k++){
         const ring=(arc[f]+(k-1)*width+32+(studio?.31*t*Math.sin(arc[f]):0))%32
         const j=start+Math.floor(ring),frac=ring-Math.floor(ring)
         const d=amp[f]*t+ripple*t*t+(k===1?.0026:0)-.0033
         const a=1-frac
         quills.xyz.setXYZ(f*stride+3*i+k,
           a*xyz.getX(j)+frac*xyz.getX(j+1)+d*normals.getX(j),
           a*xyz.getY(j)+frac*xyz.getY(j+1)+d*normals.getY(j),
           a*xyz.getZ(j)+frac*xyz.getZ(j+1)+d*normals.getZ(j))
       }
     }
   }
   quills.commit()
 }
}
