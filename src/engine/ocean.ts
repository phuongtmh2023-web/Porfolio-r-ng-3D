// Metres across the beam (x), metres outboard (z), seconds. Positive z
// points away from the viewer. This is also the shader's coordinate system.
const {sin,cos,hypot,min,max,exp,abs,sqrt}=Math
export const horizon=[377,418,406,387,368]
export const drafts=[2.12,1.87,2.08,1.87,2.18]
export const windSign=[1,-1,1,1,-1]
const strength=[1,.78,.73,1.28,.7]
const clamp=(x:number)=>max(0,min(1,x))
export function smooth(x:number){const a=clamp(x);return a*a*(3-2*a)}
export const rail=(x:number)=>-.22-.029*x*x
export function projectDepth(i:number,y:number){return drafts[i]*500/(y-horizon[i])-6}
export function projectX(x:number,z:number){return (x-640)*(6+z)/500}
export function weather(i:number,t:number){
 const dir=windSign[i],mean=[.79,.66,.49,1.06,.34][i],omega=[.78,1.05,.67,1.27,.43][i]
 const f=omega*t+i*3.4
 const gust=.25*sin(f)+.16*sin(2.13*f+1)+.08*sin(4.74*f+3)
 const drift=mean*dir*(t-(.25*cos(f)+.16/2.13*cos(2.13*f+1)+.08/4.74*cos(4.74*f+3))/omega)
 return {dir,wind:mean*dir*(1+gust),gust,drift}
}
export const maxImpacts=10
export const waveCount=5
const sea=[[28,.142,.27,0],[15,.068,-.38,2.2],[6.8,.039,.53,.91],[3.2,.018,.16,4.1],[1.34,.008,.76,.6]]
const eruption=['DORMANT_ACTIVITY','PRESSURE_BUILDUP','ERUPTION','EJECTA_FALL','AFTERMATH'] as const
export type Eruption=typeof eruption[number]
export class Ocean{
 world=-1
 time=0
 private last=-1
 private carry=0
 // kx, kz, amplitude, phase. Phase includes gravity-wave dispersion.
 readonly waves=new Float32Array(waveCount*4)
 private speed=new Float64Array(waveCount)
 readonly ripples=new Float32Array(maxImpacts*4)
 private birth=new Float64Array(maxImpacts)
 private cursor=0
 readonly hull={rise:0,bank:0,pitch:0,surge:0}
 private force=new Float64Array(4)
 private prev=new Float64Array(4)
 private pose=new Float64Array(4)
 private velocity=new Float64Array(4)
 private slopes=new Float64Array(4)
 private touching=new Uint8Array(7)
 readonly strikes=new Float32Array(7*4)
 private clock=new Float64Array(5)
 eruption:Eruption=eruption[0]
 volcanicAge=-1
 eruptionId=0
 private start=0
 private cycle=0
 private tide=0
 get elapsed(){return this.clock[this.world]}
 private resetWorld(i:number){
   this.world=i
   this.ripples.fill(0);this.birth.fill(-100);this.cursor=0
   this.strikes.fill(0);this.touching.fill(0)
   for(let j=0;j<sea.length;j++){
     const [length,a,x]=sea[j],k=2*Math.PI/length
     this.waves.set([k*x*windSign[i],-k*sqrt(1-x*x),a*strength[i],0],j*4)
     this.speed[j]=sqrt(9.81*k)
   }
   this.updateField()
 }
 hit(x:number,z:number,amplitude:number){
   const j=this.cursor++%maxImpacts
   this.ripples.set([x,z,0,amplitude],4*j);this.birth[j]=this.time
 }
 private updateField(t=this.time){
   for(let j=0;j<waveCount;j++)this.waves[j*4+3]=sea[j][3]-this.speed[j]*t
   for(let j=0;j<maxImpacts;j++){
     const p=4*j,age=t-this.birth[j]
     this.ripples[p+2]=age
     if(age>6)this.ripples[p+3]=0
   }
 }
 // A finite-speed wavefront, with no response on the ship before arrival.
 height(x:number,z:number,contact=true){
   const near=contact?exp(-max(0,z-rail(x))*1.62):0
   let h=0
   const X=x+near*.19*Math.tanh(x),Z=z+near*.26
   for(let p=0;p<this.waves.length;p+=4)
     h+=this.waves[p+2]*sin(this.waves[p]*X+this.waves[p+1]*Z+this.waves[p+3])
   h+=near*max(0,h)*.57
   const r=this.ripples
   for(let p=0;p<r.length;p+=4){
     if(!r[p+3])continue
     const age=r[p+2],d=hypot(x-r[p],z-r[p+1]),q=3.95*age-d
     if(q>=0&&q<7)h+=r[p+3]*sin(5*q)*exp(-q*.77-age*.45)/(1+.35*d)
   }
   return h
 }
 private integrate(dt:number){
   this.time+=dt;this.clock[this.world]+=dt;this.updateField()
   const ports=this.slopes
   ports[0]=this.height(-2.35,0,false);ports[1]=this.height(2.35,0,false)
   ports[2]=this.height(0,1.64,false);ports[3]=this.height(0,-1.64,false)
   const force=this.force
   force[0]=(ports[0]+ports[1]+ports[2]+ports[3])*.25
   force[1]=(ports[0]-ports[1])/4.7
   force[2]=(ports[2]-ports[3])/3.28
   force[3]=.7*force[1]+.013*cos(this.waves[3])
   this.prev.set(this.pose)
   for(let j=0;j<4;j++){
     const k=j===1?10:13.7
     this.velocity[j]+=(k*(force[j]-this.pose[j])-5.76*this.velocity[j])*dt
     this.pose[j]+=this.velocity[j]*dt
   }
   // Contact lives in the sea frame. Capture the origin once, rather than
   // dragging the detached droplets with the roll of the camera.
   for(let j=0;j<7;j++){
     const x=(j-3)*1.65,z=rail(x)
     const level=this.height(x,z)-this.pose[0]+this.pose[1]*x
     if(level>.113&&!this.touching[j]){
       this.touching[j]=1
       this.strikes.set([x,z,this.time,level],4*j)
     }else if(level<.02)this.touching[j]=0
   }
 }
 advance(i:number,ms:number){
   if(this.world!==i)this.resetWorld(i)
   if(this.last===ms)return this
   const dt=this.last<0?0:min(.1,max(0,(ms-this.last)/1000))
   this.last=ms;this.carry+=dt
   const step=1/60
   while(this.carry>=step){this.integrate(step);this.carry-=step}
   // Sample the optical surface and contact probes at the display timestamp.
   if(this.carry>0)this.updateField(this.time+this.carry)
   const f=this.carry/step,b=this.hull
   b.rise=(this.prev[0]+f*(this.pose[0]-this.prev[0]))*6.6
   b.bank=(this.prev[1]+f*(this.pose[1]-this.prev[1]))*23
   b.pitch=(this.prev[2]+f*(this.pose[2]-this.prev[2]))*19
   b.surge=(this.prev[3]+f*(this.pose[3]-this.prev[3]))*35
   if(i===3){
     if(!this.cycle){this.start=12;this.cycle=71}
     const t=this.elapsed
     if(t>this.start+this.cycle){
       this.start+=this.cycle;this.eruptionId++
       this.cycle=68+abs(sin(this.eruptionId*34.8))*53
     }
     this.volcanicAge=t-this.start
     const a=this.volcanicAge
     this.eruption=eruption[a< -4||a>=14?0:a<0?1:a<3?2:a<7?3:4]
   }
   this.tide=this.time
   return this
 }
 get seconds(){return this.tide+this.carry}
}
export const ocean=new Ocean()
