import * as T from 'three'
const {cos,sin}=Math
const smooth=T.MathUtils.smoothstep
type Kind='eagle'|'gull'|'tropic'|'pterosaur'

// Integrate an inextensible span. Each segment inherits the shoulder angle,
// with phase lag, a flexing wrist and asymmetric lift on a banked turn.
export function flightMotion(kind:Kind){
 const p=kind==='pterosaur',e=kind==='eagle',g=kind==='gull'
 const rate=p?4.2:e?5.55:g?8.95:12.6
 const length=p?2.37:e?1.77:g?1.86:1.58
 const dy=new Float32Array(59),dz=new Float32Array(59),twist=new Float32Array(59)
 return (time:number,bank:number,side:number)=>{
   const phase=rate*time+.18*sin(1.38*time)+.048*side
   const gust=.57*sin(.87*time+.7)+.43*sin(1.73*time-.5)
   const stroke=smooth(gust,p||e?-.42:-.71,.48)
   const up=.5+.5*cos(phase)
   dy[0]=.006;dz[0]=.038
   for(let i=0;i<59;i++){
     const u=i/58,elbow=smooth(u,.15,.37),wrist=smooth(u,.39,.66)
     const flap=sin(phase-.74*u-.54*wrist)
     const theta=.094+.065*side*bank+.11*elbow-.172*wrist+
       stroke*((p?.44:e?.55:.66)*flap-.23*wrist*up)+.075*sin(.88*time-2*u)
     if(i){
       const l=length/58
       dy[i]=dy[i-1]+sin(theta)*l
       dz[i]=dz[i-1]+cos(theta)*l
     }
     twist[i]=.064+.088*wrist+stroke*.205*cos(phase-1.5*u)
   }
   return {dy,dz,twist,stroke,up,phase}
 }
}
