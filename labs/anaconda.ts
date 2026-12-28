import {scent} from './scent'
import * as T from 'three'
import {Skin} from '../src/engine3d/wildlife'
const {sin,cos,PI,exp,abs,min,max}=Math
const tau=PI*2
const sat=(x:number)=>min(1,max(0,x))
const smooth=(x:number)=>sat(x)**2*(3-2*sat(x))
const gaussian=(x:number)=>exp(-x*x)
const hash=(x:number)=>{const a=sin(x*193.27)*72319.37;return a-Math.floor(a)}
// Allocate one quarter of the UV strip to the first 47 cm. The socket,
// palpebral ridge, nostril and mandibular crease use the same coordinates.
const lengthAt=(s:number)=>s<.25?s*.24:.06+(s-.25)*(.94/.75)
const lip=(u:number)=>.272+.022*sin(61*u)-.014*smooth((u-.023)/.012)
function* skin(studio=false){
 const w=2048,h=384
 const albedo=new Uint8ClampedArray(w*h*4),relief=new Uint8ClampedArray(w*h*4),rough=new Uint8ClampedArray(w*h*4)
 for(let i=0;i<w;i++){
   if(i%8===0)yield
   const u=lengthAt(i/w)
   const n=Math.floor((u-.057)*32)
   const center=(n+.46+hash(n)*.16)/32+.057
   const dx=(u-center)/(.009+.004*hash(n+7))
   for(let j=0;j<h;j++){
     const v=j/h,k=4*(i+j*w),a=abs(v-.5),noise=hash(i+j*w)
     // Staggered scale plates. The snout has larger, flatter shields.
     const neck=smooth((u-.033)/.033)
     const row=v*44+.1*sin(260*u)+.15*sin(67*u+19*v)
     const dy=row-Math.floor(row)-.5
     const phase=172*u+8*max(0,u-.06)+.5*Math.floor(row)+.18*cos(38*v)
     const rx=phase-Math.floor(phase)-.5
     const seam=rx+.94*dy*dy
     const rim=smooth((seam-.26)/.19)
     const keel=gaussian(dy/.13)*smooth((.41-rx)/.32)
     const facet=hash(Math.floor(row)*701+Math.floor(phase))
     const verge=gaussian((seam-.23)/.082)
     const patina=sin(u*115+3*sin(26*v))*sin(v*57+sin(217*u))
     let sheen=.93+.087*patina+.036*noise+.155*facet+.064*keel+.085*verge-.29*rim*(.4+.6*neck)
     const belly=smooth((a-.267+.006*sin(480*u))/.097)
     let r=78+131*belly,g=83+103*belly,b=40+75*belly
     const blotch=dx*dx+((v-.5-.092*(hash(n+6)-.5)+.009*sin(740*u))/(.105+.032*hash(n+4)))**2
     const spots=smooth((u-.061)/.012)*smooth((1+.12*sin(v*67)+.09*patina-blotch)/.18)
     r-=spots*67;g-=spots*66;b-=spots*32
     const spotPhase=n+(v>.5?19:0)
     const focus=center+.004*(hash(spotPhase+3)-.5)
     const sx=(u-focus+.0016*sin(v*81+spotPhase)+.0006*patina)/(.005+.006*hash(spotPhase+5))
     const sy=(a-.242+.022*sin(spotPhase*3.8)+.005*patina)/(.031+.022*hash(spotPhase+91))
     const ring=sx*sx+sy*sy+.41*sx*sy*sin(spotPhase*3.1)
     if(u>.061&&ring<1.1){
       const ink=smooth((1.1-ring)*5)
       const sand=smooth((.21+.37*hash(spotPhase+12)-ring+.105*patina)*7)*(.71+.29*facet)
       r+=(26+119*sand-r)*ink;g+=(25+85*sand-g)*ink;b+=(15+38*sand-b)*ink
     }
     let bump=.13+.13*neck,polish=.5+.13*facet+.11*rim+.046*patina-.064*verge+.069*belly
     if(studio){
       const edge=gaussian((seam-.32)/.055)
       const stria=cos(rx*14+.8*dy)*gaussian(dy/.35)
       const plate=smooth((.35-dy*dy-rx)/.22)
       const wash=sin(39*u+2*cos(16*v))*sin(87*u+v*41)
       const amber=(.12+.11*facet+.086*wash)*plate*(1-belly)
       r*=.91+amber;g*=.95+.54*amber;b*=.85+.29*amber
       sheen*=.93+.061*stria-.18*edge+.094*keel+.058*wash
       const abrasion=hash(Math.floor(rx*8)+37*Math.floor(dy*4)+n*13)
       const wear=.11*(abrasion-.5)*plate*neck
       sheen*=1+wear
       polish+=.066*wash+.096*edge+.072*belly-.081*keel+.025*stria-wear
       bump+=.024*wear
       bump*=.92+.58*facet
     }
     if(u<.066){
       // Large cephalic shields taper into offset rows of smaller scales.
       // The lower jaw has independent transverse labial plates.
       const fade=1-smooth((u-.036)/.025)
       const labial=smooth((a-.198)/.047)*(1-smooth((a-.34)/.07))
       const cell=v*27+.21*cos(151*u)+.11*sin(v*49)
       const tier=Math.floor(cell),cy=cell-tier-.5
       const cx=118*u+.5*tier+.13*sin(260*u+5*tier)
       const shield=max(abs(cx-Math.floor(cx)-.5)+.26*abs(cy),abs(cy))
       const gap=smooth((shield-.461)/.07)
       const ridge=cos(2*PI*(u*252+.31*sin(14*v)))
       const lab=(max(0,ridge)**9)*labial
       sheen*=1+fade*(.105-.24*gap-.22*lab)
       polish+=fade*(.15*gap+.12*lab-.11)
       bump+=fade*(.38*gap+.14*lab)
       const line=abs(a-lip(u))
       const extent=smooth((u-.018)/.009)*smooth((.066-u)/.016)
       const temple=.153+.06*smooth((u-.019)/.021)-.016*smooth((u-.043)/.016)
       const band=extent*gaussian((a-temple)/.038)
       const rust=extent*gaussian((a-temple-.022-.003*patina)/(.008+.012*extent))
       r+=85*rust-54*band;g+=18*rust-62*band;b-=26*band
       const mouth=smooth((.05-u)/.013)*gaussian(line/.006)
       r*=1-.79*mouth;g*=1-.85*mouth;b*=1-.84*mouth
       const ex=(u-.021)/.00245,ey=(a-.15)/.023
       const d=ex*ex+ey*ey
       if(d<2.3){
         const shadow=smooth((2.3-d)/1.2)
         r+=(32-r)*shadow;g+=(26-g)*shadow;b+=(13-b)*shadow
         if(d<.89){
           const stria=sin(43*Math.atan2(ey,ex))*.11+.33*noise+.67
           r=153*stria;g=97*stria;b=38*stria
         }
         if(d<.39){r=7;g=8;b=5}
         if((ex+.26)**2+(ey+.34)**2<.025){r=243;g=222;b=165}
         bump=.006;polish=studio?.205:.094;sheen=1
       }
       const pit=((u-.0057)/.0014)**2+((a-.092)/.013)**2
       if(pit<1.35){r=12+pit*11;g=12+pit*10;b=9+pit*6}
     }
     // A broad transverse scute pattern replaces the dorsal relief
     // below the lateral line.
     const plate=sin(2*PI*(u*166+.48*cos(v*PI*2)))
     const lit=sheen*(1-.18*belly*Math.max(0,plate)**8)
     albedo.set([r*lit,g*lit,b*lit,255],k)
     const nx=bump*((1.5*rx-.83*rim+.47*verge)*(1-belly)+belly*plate)
     const ny=bump*dy*(1.78+rim+2.1*keel)*(1-belly)
     const nz=127/Math.sqrt(1+nx*nx+ny*ny)
     relief.set([128+nz*nx,128+nz*ny,128+nz,255],k)
     rough.set([255,255*polish,0,255],k)
   }
 }
 const tex=(pixels:Uint8ClampedArray)=>{
   const map=new T.DataTexture(new Uint8Array(pixels.buffer),w,h)
   map.wrapT=T.RepeatWrapping;map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter
   map.magFilter=T.LinearFilter;map.anisotropy=4;map.needsUpdate=true;return map
 }
 const map=tex(albedo);map.colorSpace=T.SRGBColorSpace
 return new T.MeshStandardMaterial({map,normalMap:tex(relief),roughnessMap:tex(rough),roughness:.96})
}
const sections=[
 [0,.002,.001],[.001,.052,.029],[.004,.096,.052],[.011,.129,.073],
 [.022,.154,.085],[.031,.169,.093],[.042,.155,.09],[.055,.118,.081],
 [.08,.126,.11],[.19,.187,.16],[.34,.219,.187],[.54,.204,.174],
 [.73,.151,.133],[.9,.078,.069],[.98,.022,.023],[1,.001,.001]
]
// Keep paint jobs short enough to interleave with chest and reader input.
export async function prepareAnaconda(distant=false){
 const job=skin(true)
 for(;;){
   const begin=performance.now()
   do{
     const item=job.next()
     if(item.done)return new Anaconda(item.value,distant)
   }while(performance.now()-begin<3)
   await new Promise<void>(resolve=>setTimeout(resolve,0))
 }
}
export class Anaconda {
 private flick:ReturnType<typeof scent>
 private loft:Skin
 readonly mesh:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
 private curve=new T.CatmullRomCurve3()
 private point=new T.Vector3()
 private guide=new T.Vector3()
 private direction=new T.Vector3()
 private delta=new T.Vector3()
 private tangent=new T.Vector3()
 private side=new T.Vector3()
 private up=new T.Vector3()
 private local:Float32Array
 // Fixed observation distances on the portfolio deck. The lab camera and
 // GLB retain the close-up topology and use the same UVs and cross sections.
 constructor(material:T.MeshStandardMaterial,distant=false){
   this.loft=distant?new Skin(156,24):new Skin(248,64)
   this.local=new Float32Array(this.loft.xyz.count*2)
   this.mesh=new T.Mesh(this.loft.geo,material)
   this.mesh.name='Eunectes'
   this.flick=scent(this.mesh)
   this.mesh.frustumCulled=false
   const {rows,cols}=this.loft
   let segment=0
   for(let i=0;i<=rows;i++){
     const u=lengthAt(i/rows)
     while(u>sections[segment+1][0])segment++
     const p=sections[segment],q=sections[segment+1],t=(u-p[0])/(q[0]-p[0])
     const width=p[1]+(q[1]-p[1])*t,height=p[2]+(q[2]-p[2])*t
     for(let j=0;j<=cols;j++){
       const k=2*(i*(cols+1)+j),v=j/cols,a=abs(v-.5)
       const eye=((u-.021)/.00325)**2+((a-.15)/.029)**2
       const socket=gaussian(Math.sqrt(eye))-.39*gaussian((eye-1.24)/.68)
       const pit=((u-.0057)/.0019)**2+((a-.092)/.019)**2
       const nose=gaussian(Math.sqrt(pit))-.36*gaussian((pit-1.48)/.73)
       const crease=gaussian((a-lip(u))/.01)*(1-smooth((u-.035)/.012))
       const brow=gaussian((u-.022)/.008)*gaussian((a-.128)/.058)
       const dorsal=cos(tau*a),jaw=1-smooth(u/.06)
       this.local[k]=sin(tau*v)*(width+.016*socket-.011*crease)
       this.local[k+1]=dorsal*height*(1-.24*jaw*abs(dorsal))+.016*socket+.013*brow-.014*nose
     }
   }
 }
 center(f:number,out:T.Vector3){
   const {rows,cols,xyz}=this.loft
   const k=Math.round(rows*(f<.06?f/.24:.25+(f-.06)*.75/.94))*(cols+1),j=k+cols/2
   return out.set((xyz.getX(k)+xyz.getX(j))*.5,(xyz.getY(k)+xyz.getY(j))*.5,(xyz.getZ(k)+xyz.getZ(j))*.5)
 }
 pose(points:T.Vector3[],water?:(x:number,z:number)=>number,offshore=0,time=0,studio=false){
   // Reconstruct a length-constrained spine. Limit curvature so the inner
   // radius of a bend stays larger than the body radius, even on a U-turn.
   const path=this.curve.points
   if(path.length!==points.length)this.curve.points.length=0
   while(path.length<points.length)path.push(new T.Vector3())
   const ds=7.85/(points.length-1)
   path[0].copy(points[0])
   const inspect=.037*sin(1.32*time)+.055*gaussian((time-33.1)/.96)
   path[0].y+=inspect
   this.direction.subVectors(points[6],points[0]).normalize()
   for(let i=1;i<points.length;i++){
     const guide=this.guide.set(0,0,0)
     for(let j=-5;j<=5;j++)guide.add(points[min(points.length-1,max(0,i+j))])
     guide.multiplyScalar(1/11)
     const station=i/(points.length-1)
     guide.y+=inspect*exp(-31*station)
     const pulse=sin(station*13.4-time*2.06+.27*sin(time*.81))
     const undulation=(studio?.046:water?.091:.36)*sin(PI*station)*pulse
     guide.x+=this.direction.z*undulation
     guide.z-=this.direction.x*undulation
     const d=this.delta.subVectors(guide,path[i-1]).normalize()
     const angle=this.direction.angleTo(d)
     this.direction.lerp(d,min(.82,.118/max(.001,angle))).normalize()
     path[i].copy(path[i-1]).addScaledVector(this.direction,ds)
   }
   // Keep the transported spine on the sampled swell. Preserve the
   // guide's dive and land poses. Only the head can lift clear of a crest.
   if(water){
     for(let i=0;i<path.length;i++){
       const u=i/(path.length-1),p=path[i],wet=1-smooth((-p.z-offshore-10.9)/1.6)
       const surface=water(p.x,-p.z)
       const lift=exp(-35*u)
       const constraint=wet*smooth((p.y-surface+.54)/.31)
       const draft=.118+.028*sin(u*21)-.09*lift
       const target=surface-draft+lift*min(.23,max(0,points[0].y-surface))
       p.y+=(target-p.y)*constraint*.86
     }
   }
   const {rows,cols,xyz}=this.loft
   const {point,tangent,side,up}=this
   const breath=sin(1.46*time)*.018+.005*sin(3.1*time)
   for(let i=0;i<=rows;i++){
     const u=lengthAt(i/rows)
     const inhale=1+breath*gaussian((u-.068)/.028)
     const bank=.078*sin(13.4*u-time*2.06)*smooth(u/.08)
     const lean=bank+(studio?.085*sin(1.57*time-6*u)*exp(-u*5):0)
     const roll=cos(lean),twist=sin(lean)
     this.curve.getPoint(u,point)
     this.curve.getTangent(u,tangent)
     side.set(-tangent.z,0,tangent.x).normalize()
     up.crossVectors(side,tangent)
     if(i===0)this.flick(point,tangent,side,up,time)
     for(let j=0;j<=cols;j++){
       const k=i*(cols+1)+j,a=this.local[2*k],b=this.local[2*k+1]*inhale
       const x=a*roll-b*twist,y=a*twist+b*roll
       xyz.setXYZ(k,point.x+side.x*x+up.x*y,point.y+up.y*y,point.z+side.z*x+up.z*y)
     }
   }
   this.loft.commit()
 }
}
