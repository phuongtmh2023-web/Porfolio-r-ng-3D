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
   uv.setXY(k,i/rows,j/cols)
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
