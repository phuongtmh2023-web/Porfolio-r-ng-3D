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
function skin(){
 const w=2048,h=384
 const albedo=new Uint8Array(w*h*4),relief=new Uint8Array(w*h*4),rough=new Uint8Array(w*h*4)
 for(let i=0;i<w;i++){
   const u=lengthAt(i/w)
   const n=Math.floor((u-.057)*32)
   const center=(n+.46+hash(n)*.16)/32+.057
   const dx=(u-center)/(.009+.004*hash(n+7))
   for(let j=0;j<h;j++){
     const v=j/h,k=4*(i+j*w),a=abs(v-.5),noise=hash(i+j*w)
     const row=v*48,theta=tau*(u*226+.5*Math.floor(row)+.29*cos(tau*row))
     const sheen=.94+.045*cos(theta)+.04*sin(tau*row)+.06*noise+.07*sin(u*168+sin(v*28))
     const belly=smooth((a-.276)/.089)
     let r=86+129*belly,g=88+106*belly,b=44+86*belly
     const blotch=dx*dx+((v-.48-.12*(hash(n+6)-.5)+.012*sin(740*u))/.12)**2
     if(u>.057&&blotch<.88+.12*sin(v*67)+noise*.065){r=23;g=25;b=16}
     const ring=((u-center+.001*sin(v*64))/.011)**2+((a-.242)/.051)**2
     if(u>.056&&ring<1){r=31;g=28;b=17;if(ring<.43){r=178;g=134;b=63}}
     let bump=.16,polish=.43+.28*noise
     if(u<.06){
       const line=abs(a-lip(u))
       if(a>.164&&a<.242&&u>.016+.006*cos(18*a)){r=57;g=42;b=23}
       if(a>.206&&a<.244&&u>.02+.005*cos(17*a)){r=187;g=102;b=43}
       if(line<.006&&u<.045){r=34;g=21;b=13}
       const d=((u-.021)/.0038)**2+((a-.15)/.032)**2
       if(d<1.35){
         r=37;g=28;b=10
         if(d<.89){r=180+47*noise;g=118+54*noise;b=32}
         if(d<.33){r=7;g=8;b=5}
         bump=.015;polish=.19
       }
       if(((u-.0057)/.0016)**2+((a-.092)/.016)**2<1){r=12;g=12;b=8}
     }
     albedo.set([r*sheen,g*sheen,b*sheen,255],k)
     relief.set([128+125*bump*sin(theta),128+89*bump*sin(tau*row)*cos(theta),248,255],k)
     rough.set([255,255*polish,255,255],k)
   }
 }
 const tex=(pixels:Uint8Array)=>{
   const map=new T.DataTexture(pixels,w,h)
   map.wrapT=T.RepeatWrapping;map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter
   map.magFilter=T.LinearFilter;map.anisotropy=4;map.needsUpdate=true;return map
 }
 const map=tex(albedo);map.colorSpace=T.SRGBColorSpace
 return new T.MeshStandardMaterial({map,normalMap:tex(relief),roughnessMap:tex(rough),roughness:.88})
}
const sections=[
 [0,.002,.001],[.001,.052,.029],[.004,.096,.052],[.011,.129,.073],
 [.022,.154,.085],[.031,.169,.093],[.042,.155,.09],[.055,.118,.081],
 [.08,.126,.11],[.19,.176,.15],[.34,.201,.172],[.54,.185,.162],
 [.73,.151,.133],[.9,.078,.069],[.98,.022,.023],[1,.001,.001]
]
export class Anaconda {
 private loft=new Skin(248,64)
 readonly mesh=new T.Mesh(this.loft.geo,skin())
 private curve=new T.CatmullRomCurve3()
 private point=new T.Vector3()
 private guide=new T.Vector3()
 private direction=new T.Vector3()
 private delta=new T.Vector3()
 private tangent=new T.Vector3()
 private side=new T.Vector3()
 private up=new T.Vector3()
 private local=new Float32Array(this.loft.xyz.count*2)
 constructor(){
   this.mesh.name='Eunectes'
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
       const socket=gaussian((u-.021)/.0045)*gaussian((a-.15)/.038)
       const nose=gaussian((u-.0057)/.002)*gaussian((a-.092)/.02)
       const crease=gaussian((a-lip(u))/.01)*(1-smooth((u-.035)/.012))
       const brow=gaussian((u-.022)/.008)*gaussian((a-.128)/.058)
       const dorsal=cos(tau*a),jaw=1-smooth(u/.06)
       this.local[k]=sin(tau*v)*(width+.014*socket-.012*crease)
       this.local[k+1]=dorsal*height*(1-.24*jaw*abs(dorsal))+.019*socket+.021*brow-.012*nose
     }
   }
 }
 pose(points:T.Vector3[]){
   // Reconstruct a length-constrained spine. Limit curvature so the inner
   // radius of a bend stays larger than the body radius, even on a U-turn.
   const path=this.curve.points
   if(path.length!==points.length)this.curve.points.length=0
   while(path.length<points.length)path.push(new T.Vector3())
   const ds=7.85/(points.length-1)
   path[0].copy(points[0])
   this.direction.subVectors(points[6],points[0]).normalize()
   for(let i=1;i<points.length;i++){
     const guide=this.guide.set(0,0,0)
     for(let j=-5;j<=5;j++)guide.add(points[min(points.length-1,max(0,i+j))])
     guide.multiplyScalar(1/11)
     const d=this.delta.subVectors(guide,path[i-1]).normalize()
     const angle=this.direction.angleTo(d)
     this.direction.lerp(d,min(.82,.118/max(.001,angle))).normalize()
     path[i].copy(path[i-1]).addScaledVector(this.direction,ds)
   }
   const {rows,cols,xyz}=this.loft
   const {point,tangent,side,up}=this
   for(let i=0;i<=rows;i++){
     const u=lengthAt(i/rows)
     this.curve.getPoint(u,point)
     this.curve.getTangent(u,tangent)
     side.set(-tangent.z,0,tangent.x).normalize()
     up.crossVectors(side,tangent)
     for(let j=0;j<=cols;j++){
       const k=i*(cols+1)+j,x=this.local[2*k],y=this.local[2*k+1]
       xyz.setXYZ(k,point.x+side.x*x+up.x*y,point.y+up.y*y,point.z+side.z*x+up.z*y)
     }
   }
   this.loft.commit()
 }
}
