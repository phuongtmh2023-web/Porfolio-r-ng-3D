import * as T from 'three'
const {sin,cos,PI,exp}=Math
const smooth=T.MathUtils.smoothstep

// The inspection timeline must be seekable in either direction. Build a
// spine from local tangent angles, not by accumulating frame deltas.
// Every segment keeps its arc length even when the tail changes direction.
export function swimCycle(){
 const shoulder=new T.Vector3(),fluke=new T.Vector3()
 const delta=new T.Vector3()
 function whale(path:T.Vector3[],t:number){
   const n=path.length-1,step=7.65/n
   shoulder.copy(path[28]);fluke.copy(path[n-2])
   const rise=smooth(t,8,11)*(1-smooth(t,11,15))
   const sink=smooth(t,21.5,24.4)*(1-smooth(t,26,32))
   const phase=1.76*t+.27*sin(.59*t)
   const strength=.5+.42*smooth(t,19.2,22.8)+.34*rise
   // The rostrum submerges before the back arches. A travelling dorsoventral
   // wave grows through the narrow peduncle. The shoulders remain quiet.
   const start=path[0]
   start.set(13-(t-6)*.95,.067*sin(.65*t)+1.38*rise-1.89*smooth(t,22,27),-8+.26*cos(.22*t))
   for(let i=1;i<=n;i++){
     const u=(i-.5)/n
     const effort=u*u*(.28+.72*smooth(u,.42,.91))
     const tail=.73*effort*strength*sin(phase-3.16*u)
     const arch=sink*(.64*cos(PI*u*.83)+.176)
     const pitch=tail+arch-.31*rise+.031*sin(.94*t-3*u)
     const lateral=.037*sin(.41*t-1.86*u)
     delta.set(cos(pitch)*cos(lateral),sin(pitch),cos(pitch)*sin(lateral))
     path[i].copy(path[i-1]).addScaledVector(delta,step)
   }
   shoulder.subVectors(path[28],shoulder)
   fluke.subVectors(path[n-2],fluke)
 }
 function serpent(path:T.Vector3[],t:number){
   const n=path.length-1,step=7.85/n
   const rest=1-smooth(t,8,12),dive=smooth(t,40,44)*(1-smooth(t,48.5,56))
   const attention=smooth(t,30.75,32.95)*(1-smooth(t,34.45,36.6))
   const power=.76+.25*sin(.49*t)+.12*cos(.78*t)-rest*.29
   const phase=1.48*t+.41*sin(.71*t)-.69*attention
   const bearing=.28*sin(.38*t)+.103*cos(.69*t)
   path[0].set(.11*sin(.59*t),.42*attention-.7*dive,.12*cos(.69*t))
   for(let i=1;i<=n;i++){
     const u=(i-.5)/n
     const follow=phase-11.85*u
     const lift=-.69*attention*exp(-10*u)+.31*dive*exp(-5*u)
     const steer=bearing+.48*attention*exp(-7*u)+.055*sin(.9*t-6*u)
     const yaw=steer+(.35+.71*smooth(u,.0,.39))*power*sin(follow)+.14*sin(2*follow+.3)
     const pitch=lift+.062*cos(follow+.3)+.079*rest*sin(17*u)
     delta.set(cos(pitch)*cos(yaw),sin(pitch),cos(pitch)*sin(yaw))
     path[i].copy(path[i-1]).addScaledVector(delta,step)
   }
 }
 return {whale,serpent,shoulder,fluke}
}
