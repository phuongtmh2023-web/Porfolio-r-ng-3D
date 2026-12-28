import * as T from 'three'
const {cos,sin}=Math
const smooth=T.MathUtils.smoothstep
type Kind='eagle'|'gull'|'tropic'|'pterosaur'

// Integrate an inextensible span. Each segment inherits the shoulder angle,
// with phase lag, a flexing wrist and asymmetric lift on a banked turn.
// Unequal power strokes and recovery periods. The slow species use
// small groups of strokes separated by long glides.
export function airCycle(kind:Kind,t:number){
 const p=kind==='pterosaur',e=kind==='eagle',g=kind==='gull'
 const period=p?15.96:e?13.45:g?8.26:6.63
 const q=t%period
 const bout=(start:number,end:number)=>smooth(q,start,start+.47)*(1-smooth(q,end-.52,end))
 const stroke=p?bout(.47,3.8)+bout(8.24,10.71):
   e?bout(.42,3.22)+bout(6.14,8.53):
   g?bout(.26,2.64)+bout(4.1,7.75):bout(.05,2.65)+bout(3.16,6.54)
 const rate=p?4.66:e?6.9:g?11.85:15.4
 const a=t*rate+.31*sin(1.8*t)+.197*cos(3.56*t)
 const phase=a-.166*sin(a)
 return {phase,stroke}
}
export function flightMotion(kind:Kind,studio=false){
 const p=kind==='pterosaur',e=kind==='eagle',g=kind==='gull'
 const rate=p?4.2:e?5.55:g?8.95:12.6
 const length=p?2.37:e?1.77:g?1.86:1.58
 const dy=new Float32Array(59),dz=new Float32Array(59),twist=new Float32Array(59)
 return (time:number,bank:number,side:number)=>{
   const cycle=studio?airCycle(kind,time):null
   const phase=(cycle?.phase??(rate*time+.18*sin(1.38*time)))+.048*side
   const gust=.57*sin(.87*time+.7)+.43*sin(1.73*time-.5)
   const stroke=cycle?.stroke??smooth(gust,p||e?-.42:-.71,.48)
   const up=.5+.5*cos(phase)
   dy[0]=.006;dz[0]=.038
   for(let i=0;i<59;i++){
     const u=i/58,elbow=smooth(u,.15,.37),wrist=smooth(u,.39,.66)
     const flap=sin(phase-.74*u-.54*wrist)
     let theta=.094+.065*side*bank+.11*elbow-.172*wrist+
       stroke*((p?.44:e?.55:.66)*flap-.23*wrist*up)+.075*sin(.88*time-2*u)
     if(studio){
       const power=sin(phase-.66*u-.92*wrist)
       const flex=.36*wrist*up+.08*elbow
       theta=.093+.127*elbow-.168*wrist+.093*side*bank+.052*sin(.85*time-2*u)
         +stroke*((p?.57:e?.73:g?.84:.91)*power-flex+.105*side*bank)
     }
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
