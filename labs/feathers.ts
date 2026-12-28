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

// Head markings, rump, mantle and light feather tips in body UV space.
export function birdCoat(kind:Bird){
 const w=512,h=192,rgba=new Uint8Array(w*h*4)
 const eagle=kind==='eagle',gull=kind==='gull'
 for(let x=0;x<w;x++)for(let y=0;y<h;y++){
   const u=x/w,v=Math.abs(y/h-.5)
   const vane=9*Math.sin(490*u+Math.cos(v*152)*3)+7*Math.cos(x*113+y*57)
   const breast=T.MathUtils.smoothstep(v,.19,.36)
   const crown=26*Math.exp(-((u-.322)**2)*100)
   let r=eagle?78+crown+36*breast:gull?186+45*breast:34+168*breast
   let g=eagle?49+crown*.82+27*breast:gull?192+40*breast:113+48*breast
   let b=eagle?29+15*breast:gull?201+31*breast:110-57*breast
   if(u<.186){r=191;g=129;b=40;if(Math.abs(v-.25)<.015||u<.032){r=46;g=36;b=26}}
   const eye=((u-.224)/.016)**2+((v-.198)/.046)**2
   if(eye<1.8){r=23;g=16;b=10}
   if(eye<1){r=198;g=128;b=31}
   if(eye<.42){r=8;g=6;b=4}
   const k=4*(x+y*w)
   rgba.set([r+vane,g+vane,b+vane*.56,255],k)
 }
 const map=new T.DataTexture(rgba,w,h)
 map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=true
 map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.needsUpdate=true
 return map
}
