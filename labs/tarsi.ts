import * as T from 'three'
import {Skin} from '../src/engine3d/wildlife'

// Each shank starts within the thigh. The toes share the distal pad and
// fold back towards the tail. All sections are sampled once in local space.
export function hindlimbs(group:T.Group,ptera:boolean){
 const n=16,m=8,stride=(n+1)*(m+1),digits=ptera?3:4
 const skin=new Skin(2*(digits+1)*(n+1)-1,m,false)
 const indices:number[]=[],uv=skin.geo.attributes.uv
 const colors=new Uint8Array(128*16*4)
 for(let j=0;j<16;j++)for(let i=0;i<128;i++){
   const horn=1-T.MathUtils.smoothstep(i,98,109)
   const ridges=.88+.084*Math.cos(i*2.73)+.076*Math.sin(i*7+j*17)
   const gold=(ptera?.32:1)*T.MathUtils.smoothstep(i,42,55)*horn
   colors.set([(42+151*gold)*ridges,(28+97*gold)*ridges,(19+16*gold)*ridges,255],4*(j*128+i))
 }
 const map=new T.DataTexture(colors,128,16)
 map.colorSpace=T.SRGBColorSpace;map.magFilter=T.LinearFilter;map.needsUpdate=true
 const axis=new T.Vector3(),up=new T.Vector3(),side=new T.Vector3(),point=new T.Vector3()
 let offset=0
 function section(keys:number[][],radius:(u:number)=>number,toe:boolean){
   const path=new T.CatmullRomCurve3(keys.map(a=>new T.Vector3(...a)))
   for(let i=0;i<=n;i++){
     const u=i/n,r=radius(u)
     path.getPoint(u,point);path.getTangent(u,axis)
     up.set(-axis.y,axis.x,0).normalize();side.crossVectors(axis,up)
     for(let j=0;j<=m;j++){
       const k=offset+i*(m+1)+j,a=j*Math.PI*2/m
       const q=r*Math.sin(a),v=r*Math.cos(a)
       skin.xyz.setXYZ(k,point.x+up.x*q+side.x*v,point.y+up.y*q+side.y*v,point.z+up.z*q+side.z*v)
       uv.setXY(k,toe?.51+.49*u:.55*u,j/m)
       if(i<n&&j<m)indices.push(k,k+9,k+1,k+1,k+9,k+10)
     }
   }
   offset+=stride
 }
 for(const s of [-1,1]){
   const x=ptera?.565:.242,z=s*(ptera?.175:.078),y=ptera?-.085:-.146
   section([[.028,-.028,s*.056],[.127,-.079,z*.97],[x-.037,y+.006,z],[x+.009,y,z]],
     u=>(ptera?.039:.063)*(1-.8*u)+.011*Math.exp(-(((u-.79)/.095)**2)),false)
   for(let j=0;j<digits;j++){
     const delta=s*(j-1)*.021
     const length=(j===3?-.061:j===1?.105:.085)*(ptera?1.25:1)
     const bend=ptera?.012:.043
     section([[x-.015,y,z],[x+.39*length,y-.003,z+delta*.6],
       [x+length,y-bend*.33,z+delta],[x+length*.89,y-bend,z+delta],[x+.57*length,y-bend*1.1,z+delta]],
       u=>(ptera?.008:.011)*(1-u**2)+.0004,true)
   }
 }
 skin.geo.setIndex(indices)
 const rest=(skin.xyz.array as Float32Array).slice()
 const mesh=new T.Mesh(skin.geo,new T.MeshStandardMaterial({map,roughness:.73,side:T.DoubleSide}))
 mesh.name=ptera?'Trailing feet':'Tucked talons';mesh.frustumCulled=false
 group.add(mesh)
 return (t:number,bank:number)=>{
   for(let i=0;i<skin.xyz.count;i++){
     const x=rest[3*i],y=rest[3*i+1],z=rest[3*i+2]
     const free=T.MathUtils.smoothstep(x,.08,ptera?.57:.24)
     skin.xyz.setY(i,y+free*(.011*Math.sin(t*2.28-2*x+z)+.023*bank*Math.sign(z)))
   }
   skin.commit()
 }
}
