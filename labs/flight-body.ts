import {hindlimbs} from './tarsi'
import * as T from 'three'
import {Skin} from '../src/engine3d/wildlife'
type Species='gull'|'eagle'|'tropic'|'pterosaur'
const {sin,cos,exp,max,min,PI,abs}=Math
const bell=(x:number)=>exp(-x*x)
const smooth=T.MathUtils.smoothstep

// Sagittal stations: axial UV, beak-to-tail position, elevation, half-width
// and half-depth. The skull, neck and breast share one continuous skin.
const raptor=[
 [0,-.803,.012,.001,.003],[.026,-.797,.067,.018,.033],[.067,-.773,.096,.039,.053],
 [.126,-.727,.099,.056,.057],[.18,-.692,.112,.069,.066],[.218,-.646,.128,.108,.102],
 [.275,-.578,.129,.128,.116],[.36,-.478,.093,.129,.126],[.455,-.348,.049,.149,.136],
 [.555,-.214,.011,.185,.174],[.655,-.055,-.004,.199,.173],[.76,.101,-.023,.172,.139],
 [.9,.284,-.024,.089,.063],[1,.403,-.015,.003,.002]
]
const glider=[
 [0,-1.51,.294,.001,.002],[.06,-1.26,.298,.014,.012],[.13,-.964,.302,.035,.032],
 [.19,-.744,.304,.061,.056],[.226,-.651,.316,.088,.087],[.259,-.58,.314,.089,.092],
 [.299,-.521,.282,.068,.066],[.385,-.401,.162,.063,.064],[.475,-.283,.056,.084,.093],
 [.576,-.105,.013,.15,.153],[.687,.066,0,.173,.147],[.82,.261,-.022,.102,.089],
 [.933,.432,-.012,.048,.039],[1,.516,-.005,.002,.003]
]
function station(line:number[][],u:number){
 let k=0
 while(k<line.length-2&&line[k+1][0]<u)k++
 const a=line[max(k-1,0)],b=line[k],c=line[k+1],d=line[min(k+2,line.length-1)]
 const h=c[0]-b[0],t=(u-b[0])/h
 return [1,2,3,4].map(j=>{
   const l=h*(c[j]-a[j])/(c[0]-a[0]),r=h*(d[j]-b[j])/(d[0]-b[0])
   const v=b[j]+t*(l+t*(3*(c[j]-b[j])-2*l-r+t*(2*(b[j]-c[j])+l+r)))
   return j<3?v:max(.001,v)
 })
}

// Concentrate texels around the eyes without enlarging the full atlas.
// Breaks are on actual vertex rings so the inverse UV agrees at seams.
function remap(x:number,a:number,b:number,c:number,d:number,limit:number){
 return x<a?x*c/a:x<b?c+(x-a)*(d-c)/(b-a):d+(x-b)*(limit-d)/(limit-b)
}
function cranialMap(kind:Species){
 const w=768,h=320,bytes=new Uint8ClampedArray(w*h*4)
 const p=kind==='pterosaur',e=kind==='eagle',g=kind==='gull'
 for(let i=0;i<w;i++)for(let j=0;j<h;j++){
   const u=remap(i/w,.235,.63,.1875,.3125,1),v=remap(abs(j/h-.5),.096,.372,.125,.28125,.5),k=4*(i+w*j)
   const belly=smooth(v,.225,.339)
   const fine=sin(i*137+j*93)*cos(i*47-j*19)
   const rows=27*u+.6*sin(91*v+6*u)+.36*sin(43*v-15*u)
   const tuft=cos(6.28*rows)*.45+.55*cos(6.28*(rows*2+.08*fine))
   const quill=sin(814*v+cos(u*27+v*12)*5+2*sin(47*v+u*17)+u*38)
   const nape=bell((u-.352)/.121)*bell(v/.18)
   let r=p?58:e?71+65*nape+55*belly:g?212+25*belly:30+191*belly
   let b=p?36:e?27+19*nape+34*belly:g?225+16*belly:132-80*belly
   let green=p?39:e?45+47*nape+47*belly:g?219+20*belly:121+59*belly
   let tone=1+.064*fine+.075*tuft+.08*quill
   if(p){
     const crest=bell((u-.267)/.055)*bell(v/.1)
     r+=108*crest;green+=35*crest;b+=6*crest
   }
   if(u<(p?.208:.18)+.015*cos(v*24)){
     const line=abs(v-.252-.023*sin(u*24))
     const seam=bell(line/.015),nares=bell((u-.147)/.015)*bell((v-.174)/.035)
     r=p?96+u*270:204;green=p?62+u*134:145;b=p?43:39
     tone=(.9+.11*cos(v*11)+.04*fine)*(1-.86*seam)*(1-.89*nares)
     if(e)tone*=.22+.78*smooth(u,.052,.142)
   }
   const ex=(u-.238)/(p?.013:.018),ey=(v-.204)/.037
   const eye=ex*ex+ey*ey*(e?1.5:1.1)
   const brow=bell((ey+1.57-.28*ex)/.49)*bell(ex/2.17)
   tone*=1+.24*brow-.48*bell((ey+1.05-.31*ex)/.37)*bell(ex/1.74)
   if(eye<2.5){
     r=21;green=14;b=7;tone=1
     if(eye<1){
       const streak=(.84+sin(Math.atan2(ey,ex)*29)*.11+.12*fine+.13*ey)*(.62+.38*bell((eye-.57)/.25))
       r=223*streak;green=142*streak;b=44*streak
     }
     if(eye<.39){r=6;green=6;b=4}
     const glint=191*bell((ex+.25)/.149)*bell((ey+.41)/.115)
     const haze=35*bell((ey+.51)/.21)
     r+=glint+haze;green+=glint+haze;b+=glint+1.25*haze
   }
   bytes.set([r*tone,green*tone,b*tone,255],k)
 }
 const map=new T.DataTexture(new Uint8Array(bytes.buffer),w,h)
 map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter;map.needsUpdate=true
 return map
}
export function flightBody(group:T.Group,kind:Species){
 const body=group.children[0] as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
 const p=kind==='pterosaur',e=kind==='eagle',g=kind==='gull'
 const feet=p||e?hindlimbs(group,p):null
 const skin=new Skin(96,32)
 body.geometry.dispose();body.geometry=skin.geo;body.material.side=T.DoubleSide
 body.material.map?.dispose();body.material.map=cranialMap(kind)
 const rest=new Float32Array(skin.xyz.count*3)
 for(let i=0;i<=96;i++){
   const u=i/96
   let [x,y,w,h]=station(p?glider:raptor,u)
   if(!p&&!e){
     const bill=1-smooth(u,.146,.216)
     const length=g?.297:.239
     const q=u/.18
     x+=( -.692-length*(1-q)-x)*bill
     y+=(.101-.017*Math.exp(-q*13)+.009*sin(q*PI)-y)*bill
     const edge=.002+.042*Math.sqrt(min(1,q))
     w=w*.78*(1-bill)+edge*.86*bill
     h=h*.8*(1-bill)+edge*(g?.96:.75)*bill
   }
   for(let j=0;j<=32;j++){
     const a=2*PI*j/32,v=abs(j/32-.5)
     const crest=p?bell((u-.266)/.032)*max(0,-cos(a))**6:0
     const socket=bell((u-.238)/.024)*bell((v-.204)/.048)
     const ledge=bell((u-.23)/.05)*bell((v-.151)/.032)
     const seam=(1-smooth(u,.13,.196))*bell((v-.25)/.022)
     const z=max(.0008,w+.017*socket+(e?.026:.011)*ledge-.006*seam)
     const ruff=(!p?.01:0)*sin(51*a+u*48)*bell((u-.397)/.17)
     const k=i*33+j
     skin.geo.attributes.uv.setXY(k,remap(u,.1875,.3125,.235,.63,1),
       .5+Math.sign(j-16)*remap(v,.125,.28125,.096,.372,.5))
     rest.set([x+.488*crest,y-h*cos(a)+.237*crest+ruff,sin(a)*z],3*k)
   }
 }
 const pose=(t:number)=>{
   feet?.(t,group.rotation.x)
   const glance=.14*sin(.71*t+1.4)+.082*sin(t*1.61)
   const nod=.046*sin(1.34*t)+.022*cos(2.17*t)
   const breath=.014*sin(3.6*t+.71)
   for(let i=0;i<=96;i++){
     const u=i/96,k=1-smooth(u,.285,.552),yaw=glance*k
     const c=cos(yaw),s=sin(yaw),b=1+breath*bell((u-.617)/.122)
     for(let j=0;j<=32;j++){
       const n=i*33+j,x=rest[n*3]+.359,y=rest[n*3+1],z=rest[n*3+2]
       skin.xyz.setXYZ(n,c*x+s*z-.359,y*b-nod*k*x,z*c-x*s)
     }
   }
   skin.commit()
 }
 pose(0)
 return pose
}
