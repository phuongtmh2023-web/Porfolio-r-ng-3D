import * as T from 'three'
import type {Mats} from './chest'
import {pfbm} from './materials'

const {sin,cos,PI}=Math
// A cut stone is clear between the crown and the foil at the bottom of its
// setting. The foil is a separate dished mesh, visible through the glass.
export function jewel(p:T.Group,M:Mats,kind:'ruby'|'beryl'|'sapphire',y:number,z:number){
 const green=kind==='beryl',ruby=kind==='ruby'
 const [rx,ry,rz]=green?[.077,.124,.045]:ruby?[.0242,.0307,.016]:[.044,.044,.044]
 const tone=green?0x057350:ruby?0x780317:0x0b2164
 const back=new T.MeshStandardMaterial({roughness:.292,metalness:.52,vertexColors:true,side:T.DoubleSide})
 const crown=new T.MeshPhysicalMaterial({
   color:green?0xaaffdf:ruby?0xff958e:0x829fff,metalness:0,roughness:green?.039:.068,
   ior:green?1.58:1.76,transmission:.994,thickness:rz*.98,attenuationDistance:rz*(green?1.54:1.13),
   attenuationColor:tone,specularIntensity:green?.93:.76
 })
 back.name=kind+' · underfoil';crown.name=kind+' · transparent crown'
 const vein=new T.MeshStandardMaterial({color:green?0x469474:ruby?0x781b24:0x6982d5,metalness:.36,roughness:.24})
 vein.name=kind+' · needles'
 M.all.push(back,crown,vein)
 const taper=(v:number)=>green?1-.52*Math.abs(v)**1.46:1
 function portion(geo:T.BufferGeometry,mat:T.MeshStandardMaterial){
   const mesh=new T.Mesh(geo,mat)
   mesh.name=mat.name;mesh.position.set(0,y,z);mesh.castShadow=mat===back;mesh.receiveShadow=mat!==crown
   p.add(mesh)
 }
 if(green){
   const verts:number[]=[],idx:number[]=[],K=12
   // Twelve main facets. Star facets meet a flat, polished table.
   const rings=[[.001,-.54,0],[.74,-.29,.5],[.998,-.06,0],[1,0,0],[.86,.5,.5],[.64,.79,0],[.43,.95,.5],[.001,.95,0]]
   for(const [k,[r,h,delta]] of rings.entries())for(let j=0;j<K;j++){
     const a=2*PI*(j+delta)/K,v=r*cos(a)
     verts.push(rx*r*sin(a)*taper(v),ry*v,h*rz)
     if(k){
       const i=k*K+j,n=k*K+(j+1)%K
       if(delta)idx.push(i-K,i,n-K,n-K,i,n)
       else idx.push(i-K,i,n,n-K,i-K,n)
     }
   }
   for(let j=2;j<K;j++){const last=K*(rings.length-1);idx.push(0,j-1,j,last,last+j,last+j-1)}
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setIndex(idx)
   const cut=geo.toNonIndexed();cut.computeVertexNormals();portion(cut,crown)
 }else{
   const g=new T.SphereGeometry(1,84,64),P=g.attributes.position
   for(let j=0;j<P.count;j++){
     const w=P.getZ(j)
     P.setXYZ(j,P.getX(j)*rx,P.getY(j)*ry,w*rz*(ruby&&w<0?.46:1))
   }
   g.computeVertexNormals();portion(g,crown)
 }
 const support=new T.SphereGeometry(1,112,72),pts=support.attributes.position,col:number[]=[]
 for(let i=0;i<pts.count;i++){
   const a=pts.getX(i),b=pts.getY(i),d=pts.getZ(i),r=Math.hypot(a,b)
   const f=pfbm(a+2,b+2,7,9,41,4),h=pfbm(a+2,b+2,36,41,230,3)
   const cloud=pfbm(2+.7*a+b,2+.6*b-a,11,19,748,4)
   const path=green?Math.min(1,.21*Math.abs(cos(Math.atan2(b,a)*6+1.44*r))+cloud**2*1.4+.18*Math.exp(-((cloud-.54)**2)*1500)):0
   const light=Math.exp(-(((a-.22)/.65)**2+((b+.56)/.33)**2))
   const u=(.1+f**3*.82+h**6*.94+path**3*.68+1.44*light)*(.84+.3*h)
   // A radial cut under the beryl breaks up reflections below the polished table.
   const facet=green?1+.20*Math.cos(12*Math.atan2(b,a)+.24)*r+.11*Math.sin(24*Math.atan2(b,a)-r):1
   const color=green?[.019*u*facet,.74*u*facet,.49*u*facet]:ruby?[.64*u,.009*u,.041*u]:[.023*u,.073*u,.58*u]
   col.push(...color)
   const depth=green?-.089-.16*d: ruby?-.029-.13*d:-.3+.33*d
   pts.setXYZ(i,rx*a*taper(b)*.97,ry*b*.97,(depth+.035*(h-.5)+.033*path)*rz)
 }
 support.setAttribute('color',new T.Float32BufferAttribute(col,3));support.computeVertexNormals()
 portion(support,back)
 // Very fine mineral inclusions suspended at several depths.
 let seed=3737
 const noise=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const l:number[]=[],cells:number[]=[]
 for(let i=0;i<(ruby?29:78);i++){
   const t=noise()*PI*2,r=.15+.59*noise(),a=sin(t)*r,b=cos(t)*r
   const w=rz*(.12+.38*noise()),x=a*rx*taper(b),yy=b*ry
   const s=rx*(.0018+noise()*.0054),h=s*(3+noise()*18)
   const j=l.length/3
   l.push(x-s,yy,w,x+s,yy,w,x,yy+s,w+s,x+h*.68,yy+h,w-h*.32)
   cells.push(j,j+1,j+2,j,j+2,j+3,j+1,j,j+3,j+2,j+1,j+3)
 }
 const inclusions=new T.BufferGeometry()
 inclusions.setAttribute('position',new T.Float32BufferAttribute(l,3));inclusions.setIndex(cells);inclusions.computeVertexNormals();portion(inclusions,vein)
}
