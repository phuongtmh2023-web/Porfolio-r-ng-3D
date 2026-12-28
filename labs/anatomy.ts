import {paintInSlices} from './surface-detail'
import {hide} from './whale-skin'
import {SurfaceDetail,fleck} from './surface-detail'
import {flightMotion} from './flight-motion'
import * as T from 'three'
import {flightBody} from './flight-body'
import {Skin} from '../src/engine3d/wildlife'
const {sin,cos,exp,PI,abs,pow}=Math
const bell=(u:number)=>exp(-u*u)
const mesh=(g:T.Group,i:number)=>g.children[i] as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>

// The forearm is the thick leading edge of the closed membrane. The
// wing finger extends beyond the wrist while the ankle anchors the root.
function membrane(studio=false){
 const w=512,h=192,surface=new SurfaceDetail(w,h)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const u=i/w,v=.5+.5*cos(2*PI*j/h),d=abs(1-2*j/h)
   const arc=(u-.43)*(.86+.14*v)+.016*sin(20*u+4*v)+.071*v*v
   const fibers=pow(.5+.5*cos(arc*667+sin(v*34)),4)
   const vessels=pow(.5+.5*cos(arc*103+sin(arc*221+v*13)+.33*cos(30*v)),18)
   const grain=fleck(33*u,11*v)+.34*fleck(71*u,97*v)
   const bone=bell((v-.036)/.054),edge=bell((v-.98)/.074)
   const hue=(studio?.45+.23*fleck(6*u,3*v):.51)+.49*bell((d-.55)/.42)-.21*vessels+.28*grain-.21*edge-.06*fibers
   const branching=studio?pow(Math.max(0,cos(177*arc+22*v+4*grain)),18)*.21:0
   surface.write(4*(i+w*j),118*hue-36*bone,57*hue-14*bone-39*branching,44*hue-6*bone-35*branching,
     .136*grain+.086*fibers+.084*vessels+.12*bone+.12*branching,.71+.17*grain-.14*bone+.045*fibers)
 }
 return new T.MeshStandardMaterial({...surface.finish(.74),side:T.DoubleSide})
}

export async function flightRig(group:T.Group,studio=false){
 const watch=await flightBody(group,'pterosaur'),flight=flightMotion('pterosaur',studio)
 const mat=membrane(studio)
 const wings=[1,2].map(i=>{
   const wing=mesh(group,i),surface=new Skin(58,32)
   wing.geometry=surface.geo;wing.material=mat
   return {surface,sign:i===1?-1:1}
 })
 return (t=0)=>{
   watch(t)
   for(const {surface,sign} of wings){
     const {dy,dz,twist,stroke,phase,up}=flight(t,group.rotation.x,sign)
     for(let i=0;i<=58;i++){
       const u=i/58
       const wrist=bell((u-.415)/.095),outer=T.MathUtils.smoothstep(u,.42,1)
       const arm=(.067*bell(u/.194)+.033*(1-u)+.027*wrist)*(1-.9*u)
       const front=-.191+.29*bell((u-.205)/.138)-.198*wrist+.63*outer+.16*stroke*outer*up
       const rear=(studio?.45+.067*sin(PI*u):.49)+.205*u-.099*sin(PI*u*2)-.143*bell((u-.186)/.126)
       const chord=Math.max(.012,(rear-front)*(1-u**4))
       for(let j=0;j<=32;j++){
         const a=j*PI/16,v=(1+cos(a))*.5
         const finger=bell((v-.062)/.047)
         const tendon=bell((v-.204)/.064)*bell((u-.26)/.23)
         const h=(arm*bell(v/.155)*2.39+.007+.029*finger+.022*tendon)*sin(a)*(1-u**3)
         const pocket=studio?.036*stroke*cos(phase-.5-3*u):0
         const sag=sin(PI*v)*sin(PI*u)*(.062+.023*sin(phase-5*u)+pocket)
         const edge=.011*v*v*sin(phase*2-9*u)*sin(PI*u)
         const ankle=.094*(1-T.MathUtils.smoothstep(u,0,.154))*v
         surface.xyz.setXYZ(i*33+j,front+v*chord-arm*.42*bell(v/.08),
            dy[i]+h-sag-.7*twist[i]*v*chord+edge-ankle,sign*(dz[i]+1.22*ankle))
       }
     }
     surface.commit()
   }
 }
}

export async function humpbackRig(group:T.Group,anchors?:{fluke:T.Vector3,shoulder:T.Vector3}){
 const trunk=mesh(group,0),source=trunk.geometry.attributes.position
 const skin=new Skin(188,48)
 trunk.geometry=skin.geo
 await paintInSlices(hide(trunk.material,'back',!!anchors))
 const flipper=mesh(group,1).material,fluke=mesh(group,3).material
 await paintInSlices(hide(flipper,'flipper',!!anchors))
 await paintInSlices(hide(fluke,'fluke',!!anchors))
 // Reconstruct between the original rings so the dorsal tubercles,
 // blowhole, jaw crease and ventral pleats turn with the same spine.
 const relief=new Float32Array(skin.xyz.count),vent=new Float32Array(skin.xyz.count)
 for(let i=0;i<=188;i++)for(let j=0;j<=48;j++){
   const u=i/188,v=Math.abs(j/48-.5)
   const head=1-T.MathUtils.smoothstep(u,.175,.25)
   const throat=T.MathUtils.smoothstep(v,.26,.34)*(1-T.MathUtils.smoothstep(u,.21,.46))
   const pleats=Math.cos(2*PI*(v*15+.36*Math.sin(u*8)))
   const pleat=.021*pleats*throat
   const seam=v-.255-.023*sin(u*14)
   const jaw=head*(-.052*bell(seam/.013)+.021*bell((seam-.021)/.015))
   const orbit=bell((u-.191)/.019)*bell((v-.232)/.034)
   const blow=bell((u-.171)/.014)*bell((v-.021)/.019)
   const bumps=.054*head*pow(Math.max(0,cos(u*156+11*v)),4)*pow(Math.max(0,cos(44*v)),6)
   vent[i*49+j]=blow
   relief[i*49+j]=(pleat+jaw-.02*blow+bumps-.031*orbit)*T.MathUtils.smoothstep(u,0,.03)
 }
 function contour(clock:number){
   const open=T.MathUtils.smoothstep(clock,14.85,15.15)*(1-T.MathUtils.smoothstep(clock,16.1,16.65))
   for(let i=0;i<=188;i++)for(let j=0;j<=48;j++){
     const k=Math.floor(i/2)*25+Math.floor(j/2),l=k+i%2*25,b=j%2
     const d=relief[i*49+j]-.056*open*vent[i*49+j],a=PI*j/24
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
   m.geometry=surface.geo;m.material=id>2?fluke:flipper
   return {surface,guide,tail:id>2,sign:id%2?1:-1}
 })
 return (clock=0)=>{
   contour(clock)
   // Interpolate the animated fin centreline, then loft a swept airfoil
   // with a fleshy shoulder, leading tubercles and a scalloped fluke.
   for(const {guide,surface,tail,sign} of fins){
     const anchor=tail?anchors?.fluke:anchors?.shoulder
     for(let i=0;i<=66;i++){
       const u=i/66,k=Math.min(21,Math.floor(i/3))*13,t=i/3-k/13
       const x=.5*((guide.getX(k)+guide.getX(k+6))*(1-t)+(guide.getX(k+13)+guide.getX(k+19))*t)
       const y=guide.getY(k)*(1-t)+guide.getY(k+13)*t
       const z=guide.getZ(k)*(1-t)+guide.getZ(k+13)*t
       const chord=tail?.69*(1-u**2.45)*(.48+.52*sin(PI*u)):.416*(1-u**2.26)*(.92+.08*sin(PI*u))
       const wave=tail?sin(1.76*clock-3-1.28*u):sin(1.07*clock+.39*sign-1.47*u)
       const flex=(tail?.141:.167)*wave*u*u
       const pitch=tail?.31*cos(1.76*clock-3-.72*u):.19*wave*u
       const roll=anchors&&!tail?.34*sign*sin(.65*clock+.5)*u:0
       const flexion=anchors&&tail?.13*sin(1.76*clock-2.42-.68*u)*u:0
       const thick=tail?.15+.18*bell(u/.21):.17+.33*bell(u/.193)
       for(let j=0;j<=24;j++){
         const a=j*PI/12,c=cos(a)
         const edge=tail?.057*pow(Math.max(0,c),8)*sin(63*u):
           -.125*pow(Math.max(0,-c),6)*pow(.5+.5*sin(61*u),3)
         const sweep=tail?.32*u**3-.117*bell(u/.114):.18*u*u
         surface.xyz.setXYZ(i*25+j,x+chord*(c+edge)+sweep+(anchor?.x??0),
            y+(anchor?.y??0)+flex+roll+flexion+chord*(thick*sin(a)+.06*(1-c*c)+pitch*c)+.048*u*u*sin(PI*u)*c,z+(anchor?.z??0)+sign*(tail?.12*u:.48*u-.16*(1-u)**3))
       }
     }
     surface.commit()
   }
 }
}
