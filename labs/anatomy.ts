import * as T from 'three'
import {Skin} from '../src/engine3d/wildlife'
const {sin,cos,exp,PI,abs,pow}=Math
const bell=(u:number)=>exp(-u*u)
const mesh=(g:T.Group,i:number)=>g.children[i] as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>

// Replace the plumage strip with tension lines radiating from the wrist.
// The dark leading edge is the thick part of the same closed section.
function membrane(){
 const w=768,h=256,bytes=new Uint8Array(w*h*4)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const u=i/w,v=j/h,k=4*(i+w*j)
   const d=abs(1-2*v)
   const arc=(u-.43)*(.66+.34*d)+.004*sin(27*u+7*d)
   const fibres=pow(.5+.5*cos(arc*537),5)+.82*pow(.5+.5*cos(arc*98+.15*sin(d*35)),12)
   const grain=sin(87*i+29*j)*sin(11*i+97*j)
   const density=.55+.49*bell((d-.61)/.44)-.13*fibres+.06*grain-.08*cos(arc*101)
   bytes.set([104*density+24*d,56*density+15*d,51*density+9*d,255],k)
 }
 const map=new T.DataTexture(bytes,w,h)
 map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter;map.needsUpdate=true
 return new T.MeshStandardMaterial({map,roughness:.72,side:T.DoubleSide})
}

export function flightRig(group:T.Group){
 const head=mesh(group,0),source=head.geometry.attributes.position
 const body=new Skin(96,32)
 // Carry the original axial curve through the beak and the back of the
 // skull. Extend the sagittal ridge backwards, keeping its base broad.
 for(let i=0;i<=96;i++){
   const u=i/96,k=Math.floor(i/2)*13,offset=i%2*13
   const mid=(n:number)=>(source.getY(n)+source.getY(n+6))*.5
   const x=-1.35+2.16*u+.36*Math.min(1,u/.23)*(1-u)
   const y=(mid(k)+mid(k+offset))*.5
   const jaw=.005+.036*Math.min(1,u/.21)
   const skull=bell((u-.243)/.044)
   const trunk=bell((u-.592)/.177)
   const width=jaw+.051*skull+.113*trunk-.04*Math.pow(u,5)
   const height=jaw+.06*skull+.102*trunk-.04*Math.pow(u,5)
   for(let j=0;j<=32;j++){
     const a=2*PI*j/32,top=Math.max(0,-cos(a))
     const crest=bell((u-.288)/.041)*pow(top,5)
     body.xyz.setXYZ(i*33+j,x+.394*crest,y-height*cos(a)+.174*crest,sin(a)*width)
   }
 }
 body.commit();head.geometry=body.geo
 const mat=membrane()
 const wings=[1,2].map(i=>{
   const wing=mesh(group,i)
   const guide=wing.geometry.attributes.position
   const surface=new Skin(58,32)
   wing.geometry=surface.geo;wing.material=mat
   return {surface,guide}
 })
 return ()=>{
   for(const {surface,guide} of wings){
     for(let i=0;i<=58;i++){
       const u=i/58
       const arm=(.069*bell(u/.21)+.032*(1-u)+.023*bell((u-.42)/.057))*(1-u)
       for(let j=0;j<=32;j++){
         const a=j*PI/16,v=(1+cos(a))*.5,b=9*v
         const l=Math.min(8,Math.floor(b)),k=i*10+l,f=b-l
         const x=guide.getX(k)*(1-f)+guide.getX(k+1)*f
         const y=guide.getY(k)*(1-f)+guide.getY(k+1)*f
         const z=guide.getZ(k)*(1-f)+guide.getZ(k+1)*f
         const h=arm*bell(v/.125)*sin(a)*3+.007*sin(a)*(1-u)
         surface.xyz.setXYZ(i*33+j,x-arm*.42*bell(v/.08),y+h,z)
       }
     }
     surface.commit()
   }
 }
}

export function humpbackRig(group:T.Group){
 const trunk=mesh(group,0),source=trunk.geometry.attributes.position
 const skin=new Skin(188,48)
 trunk.geometry=skin.geo
 // Reconstruct between the original rings so the dorsal tubercles,
 // blowhole, jaw crease and ventral pleats turn with the same spine.
 const relief=new Float32Array(skin.xyz.count)
 for(let i=0;i<=188;i++)for(let j=0;j<=48;j++){
   const u=i/188,v=Math.abs(j/48-.5)
   const head=1-T.MathUtils.smoothstep(u,.175,.25)
   const throat=T.MathUtils.smoothstep(v,.26,.34)*(1-T.MathUtils.smoothstep(u,.21,.46))
   const pleats=Math.cos(2*PI*(v*19+.16*Math.sin(u*8)))
   const pleat=.021*pleats*throat
   const jaw=-.036*head*bell((v-.255-.023*sin(u*14))/.014)
   const blow=bell((u-.171)/.014)*bell((v-.021)/.019)
   const bumps=.038*head*pow(Math.max(0,cos(u*208+6*v)),5)*pow(Math.max(0,cos(45*v)),6)
   relief[i*49+j]=(pleat+jaw-.053*blow+bumps)*T.MathUtils.smoothstep(u,0,.03)
 }
 function contour(){
   for(let i=0;i<=188;i++)for(let j=0;j<=48;j++){
     const k=Math.floor(i/2)*25+Math.floor(j/2),l=k+i%2*25,b=j%2
     const d=relief[i*49+j],a=PI*j/24
     skin.xyz.setXYZ(i*49+j,
       .25*(source.getX(k)+source.getX(l)+source.getX(k+b)+source.getX(l+b)),
       .25*(source.getY(k)+source.getY(l)+source.getY(k+b)+source.getY(l+b))-d*cos(a),
       .25*(source.getZ(k)+source.getZ(l)+source.getZ(k+b)+source.getZ(l+b))+d*sin(a))
   }
   skin.commit()
 }
 const fins=[1,2,3,4].map((id)=>{
   const m=mesh(group,id),guide=m.geometry.attributes.position
   const surface=new Skin(66,24)
   m.geometry=surface.geo
   return {surface,guide,tail:id>2,sign:id%2?1:-1}
 })
 return ()=>{
   contour()
   // Interpolate the animated fin centreline, then loft a swept airfoil
   // with a fleshy shoulder, leading tubercles and a scalloped fluke.
   for(const {guide,surface,tail,sign} of fins){
     for(let i=0;i<=66;i++){
       const u=i/66,k=Math.min(21,Math.floor(i/3))*13,t=i/3-k/13
       const x=.5*((guide.getX(k)+guide.getX(k+6))*(1-t)+(guide.getX(k+13)+guide.getX(k+19))*t)
       const y=guide.getY(k)*(1-t)+guide.getY(k+13)*t
       const z=guide.getZ(k)*(1-t)+guide.getZ(k+13)*t
       const chord=tail?.67*(1-u**2.16)*(.48+.52*sin(PI*u)):.398*(1-u**2.1)*(.89+.11*sin(PI*u))
       const thick=tail?.15+.18*bell(u/.21):.17+.33*bell(u/.193)
       for(let j=0;j<=24;j++){
         const a=j*PI/12,c=cos(a)
         const edge=tail?.057*pow(Math.max(0,c),8)*sin(63*u):
           -.125*pow(Math.max(0,-c),6)*pow(.5+.5*sin(61*u),3)
         const sweep=tail?.28*u**3:.16*u*u
         surface.xyz.setXYZ(i*25+j,x+chord*(c+edge)+sweep,
            y+chord*(thick*sin(a)+.06*(1-c*c)),z+sign*(tail?0:.31*u))
       }
     }
     surface.commit()
   }
 }
}
