import * as T from 'three'
import field from './profiles.json'
import {put,block,wire} from './royal'
const {sin,cos,PI}=Math
const V=T.Vector3
type M=T.MeshStandardMaterial
// Recessed wooden cartouche, with laterally carved shoulders following C5.
export function grovePanel(body:T.Group,D:number,bark:M,copper:M,all:T.Material[]){
 const {nx,ny}=field
 const Z=atob(field.profile)
 const wood=bark.clone()
 wood.vertexColors=true;wood.roughness=.81;wood.normalScale.setScalar(.47);wood.name='C5 · carved heartwood'
 all.push(wood)
 const g=new T.PlaneGeometry(.78,.306,nx-1,ny-1)
 const P=g.attributes.position,U=g.attributes.uv,rgb:number[]=[]
 for(let k=0;k<P.count;k++){
   const x=P.getX(k),y=P.getY(k)
   const d=Z.charCodeAt(k)/255
   P.setZ(k,d*.0093+.0014)
   const f=.17+Math.pow(d,1.55)*.94
   rgb.push(f,f*1.13,f*1.15)
   U.setXY(k,2*x,y*3)
 }
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.computeVertexNormals()
 put(body,g,wood,0,.23,D+.002,'C5 · central wood carving')
 block(body,bark,0,.23,D-.002,.788,.311,.011,.004)
 for(const s of [-1,1]){
   for(const x of [.394,.282]){
     block(body,bark,x*s,.228,D+.011,.009,.31,.021,.004)
     block(body,copper,x*s,.228,D+.021,.002,.288,.0016,.0005)
   }
   for(const [x,y,r,dy] of [[.068,.247,.055,1],[.213,.25,.052,-1],[.156,.149,.071,1],[.215,.336,.041,1],[.06,.339,.041,-1],[.337,.247,.033,1],[.337,.32,.034,-1],[.337,.155,.038,-1]]){
     const pts=Array.from({length:69},(_,j)=>{
       const u=j/68,a=dy*(9.43*u+(y>.3?.28:1.77)),w=r*(.98-.849*u)
       return [s*(x+w*cos(a)+.12*r*sin(3*a)),y+w*sin(a)*1.06,D+.014+.0017*cos(a)]
     })
     wire(body,bark,pts,.0097,89)
     wire(body,copper,pts.map(([x,y,z])=>[x,y,z+.0086]),.0015,83)
   }
   wire(body,bark,[[s*.035,.27,D+.012],[s*.062,.294,D+.016],[s*.127,.303,D+.016],[s*.156,.34,D+.012],[s*.202,.363,D+.011]],.0092,51)
   wire(body,bark,[[0,.192,D+.013],[s*.051,.21,D+.016],[s*.107,.196,D+.014],[s*.139,.24,D+.012],[s*.183,.302,D+.013]],.0119,60)
 }
 const spiral=Array.from({length:72},(_,j)=>{
   const q=j/71,a=q*11.68,r=.062*(1-.82*q)
   return [r*sin(a),.143+r*cos(a)*1.18,D+.015]
 })
 wire(body,bark,spiral,.0089,85)
 wire(body,copper,spiral.map(([x,y,z])=>[x,y,z+.008]),.0013,85)
}
// Radial clumps anchored to the actual outward-facing vertices of each root.
// One indexed mesh per moving part. The blade has a dark folded foot and an olive tip.
export class Moss {
 private P:number[]=[]
 private C:number[]=[]
 private I:number[]=[]
 private seed=7031
 private rand(){return (this.seed=Math.imul(1664525,this.seed)+1013904223>>>0)/4294967296}
 grow(point:T.Vector3,normal:T.Vector3,axis:T.Vector3,r:number){
   const span=normal.clone().cross(axis).normalize()
   const pale=.56+.78*this.rand()
   const count=Math.floor(56+this.rand()*36)
   const R=Math.min(.016,r*.51)
   for(let i=0;i<count;i++){
    const a=this.rand()*2*PI,d=this.rand()**.69
    const h=R*(.23+.52*this.rand())*(1.19-.46*d),w=R*(.047+this.rand()*.076)
    const foot=point.clone().addScaledVector(normal,-R*(.063+d*d*.163)).addScaledVector(axis,R*cos(a)*d*1.55).addScaledVector(span,R*sin(a)*d)
    const lean=span.clone().multiplyScalar(.58*sin(a)).addScaledVector(axis,.68*cos(a))
    const mid=foot.clone().addScaledVector(normal,h*.61).addScaledVector(lean,h*.3)
    const tip=foot.clone().addScaledVector(normal,h).addScaledVector(lean,h)
    tip.y+=.25*h
    const side=span.clone().multiplyScalar(w*cos(a)).addScaledVector(axis,-w*sin(a))
    const k=this.P.length/3
    const hue=pale*(.66+.48*this.rand())
    const vertex=(v:T.Vector3,l:number)=>{
      this.P.push(v.x,v.y,v.z)
      // Thin tips catch more yellow light than the shaded bases.
        const sun=.82+.32*l,variation=.92+.08*cos(a*3)
        this.C.push(.154*hue*l*sun*variation,.193*hue*l*sun,.026*hue*l*variation)
    }
    vertex(foot.clone().sub(side),.075);vertex(foot.clone().add(side),.11)
    vertex(mid.clone().addScaledVector(side,-.78),.46);vertex(mid.clone().addScaledVector(side,.78),.71)
    vertex(tip,1.27)
    this.I.push(k,k+1,k+2,k+1,k+3,k+2,k+2,k+3,k+4)
   }
 }
 seedOn(g:T.BufferGeometry,n:number,K:number,r:number,roof:boolean){
   if(r<.015)return
   const P=g.attributes.position,N=g.attributes.normal
   for(let i=0;i<(roof?9:17);i++){
     const j=Math.floor(n*(.04+.66*this.rand()))
     const base=j*(K+1)
     const p=new V().fromBufferAttribute(P,base)
     const out=roof?new V(0,(p.y-.492)/.236,p.z/.312):new V(Math.abs(p.x)>.468?Math.sign(p.x):0,.43,Math.sign(p.z))
     out.normalize()
     const u=Math.floor(this.rand()*K)
     for(let k=0;k<K;k++){
       const index=base+(u+k)%K
       const normal=new V().fromBufferAttribute(N,index)
       if(normal.dot(out)<.48)continue
       const point=new V().fromBufferAttribute(P,index)
       if(point.y<-.019||(!roof&&point.y>.401)||(!roof&&Math.abs(point.z)<.308&&Math.abs(point.x)<.481))break
       const axis=new V().fromBufferAttribute(P,index+K+1).sub(point).normalize()
       // Knit a low, uneven carpet directly over the surface grid. The
       // perimeter falls just under the bark to avoid hovering islands.
       const along=this.rand()>.42?3:2,wide=2,ci=(u+k)%K
       const stride=wide*2+1
       const shade=.58+this.rand()*.43
       for(let t=-along;t<=along;t++)for(let c=-wide;c<=wide;c++){
         const neighbor=Math.max(0,Math.min(n,j+t))*(K+1)+(K+ci+c)%K
         const v=new V().fromBufferAttribute(P,neighbor)
         const vf=new V().fromBufferAttribute(N,neighbor).normalize()
         const height=1-(t/along)**2-(c/wide)**2
         const hue=shade*(.36+.78*this.rand())*Math.max(.21,height+.16)
         const mm=Math.max(-1.45,3.12*height+this.rand()*1.31-1.51)
         v.addScaledVector(vf,.001*mm)
         const l=this.P.length/3
         this.P.push(v.x,v.y,v.z);this.C.push(.085*hue,.097*hue,.011*hue)
         if(t>-along&&c>-wide)this.I.push(l-stride-1,l-stride,l,l,l-1,l-stride-1)
       }
       this.grow(point,normal,axis,r*(1-.59*j/n))
       for(const t of [-1,1]){
         const neighbor=Math.max(0,Math.min(n-1,j+t))*(K+1)+ci
         const v=new V().fromBufferAttribute(P,neighbor)
         const vf=new V().fromBufferAttribute(N,neighbor).normalize()
         if(v.distanceToSquared(point)<.00042&&vf.dot(normal)>.38)this.grow(v,vf,axis,r*(.57-.24*j/n))
       }
       break
     }
   }
 }
 finish(parent:T.Group,mat:M){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(this.P,3))
   g.setIndex(this.I);g.computeVertexNormals()
   // Positions, seams, topology and blade count are unchanged. Signed
   // normals and linear colours need at most one part in 32767/65535.
   const normal=g.getAttribute('normal')
   const normals=new Int16Array(normal.array.length)
   const colors=new Uint16Array(this.C.length)
   for(let i=0;i<normals.length;i++){
     normals[i]=Math.round(normal.array[i]*32767)
     colors[i]=Math.round(Math.min(1,this.C[i])*65535)
   }
   g.setAttribute('normal',new T.BufferAttribute(normals,3,true))
   g.setAttribute('color',new T.BufferAttribute(colors,3,true))
   put(parent,g,mat,0,0,0,'Moss · rooted leaf clusters')
 }
}
