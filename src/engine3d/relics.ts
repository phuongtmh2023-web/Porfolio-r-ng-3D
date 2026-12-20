import {createSurface} from '../engine3d/surface'
import {stars,moonlock,instrument} from './celestial'
import {Moss,grovePanel} from './grove'
import {jewel} from './jewels'
import * as T from "three"
import {ringSolid,type Chest3D,type Mats} from "./chest"
import {batch,block,oval,rod,wire,put,hinges} from "./royal"
import {rose,crescent} from "./stamps"
import {makeCloth,makeMetal,makeWood,applyPBR,pfbm,pbrFromCanvas,type PBR,type RGB} from "./materials"
import {makeParchment} from "../engine/paper"
const {PI,sin,cos,sqrt}=Math
type Mat=T.MeshStandardMaterial
const sides=[-1,1]
function mineral(seed:number,mode:number){
 const c=createSurface(),S=512
 c.width=c.height=S
 const ctx=c.getContext('2d')!,im=ctx.createImageData(S,S)
 for(let i=0;i<S*S;i++){
  const x=i%S/S,y=Math.floor(i/S)/S
  const q=pfbm(x,y,9,11,seed,5),f=pfbm(x,y,61,57,seed+2,3),h=pfbm(x,y,141,153,seed+4,2)
  const v=.22+.64*q+.41*f+.31*h+.22*sin(443*h)
  const pat=Math.max(0,Math.min(1,(q+.45*f+.22*h-.798)*4))
  const base=mode===0?[39,34,33]:mode===1?[82-41*pat,60+37*pat,46+38*pat]:mode===2?[119,54,30]:[74,72,36]
  im.data.set([...base.map(a=>a*v),255],i*4)
 }
 ctx.putImageData(im,0,0)
 return pbrFromCanvas(c,{relief:mode===0?3.8:2,rough:mode===1?.49:.8,roughVar:.26,seed})
}
export function relicMaterials(i:number):Mats{
 const pbrs:PBR[]=[],all:Mat[]=[]
 function surface(name:string,tex:PBR,metal:number,normal:number,col=0xffffff){
  const m=new T.MeshStandardMaterial({color:col,metalness:metal,roughness:1});m.name=name
  for(const a of [tex.map,tex.roughnessMap,tex.normalMap])a.wrapS=a.wrapT=T.RepeatWrapping
  applyPBR(m,tex,normal);pbrs.push(tex);all.push(m);return m
 }
 const colors:RGB[][]=[[[19,15,14],[73,60,52]],[[12,8,6],[61,45,29]],[],[],[[3,7,16],[14,29,51]]]
 const [dark,light]=colors[i],forge=i===3
 const outer=surface(['Salt washed oak','Rain forest burl','','Vesicular basalt','Midnight dyed oak'][i],
  forge?mineral(74,0):makeWood({size:768,dark,light,seed:32+i,weather:i===4?.055:i===0?.91:.54,grainFreq:141,worn:.27,dust:.065}),0,forge?1.67:i===0?1.04:.82)
 const band=surface(['Pitted bronze','Copper carbonate','','Forged iron','Old silver'][i],
   i===1?mineral(87,1):makeMetal(i===3?'iron':'silver',45+i,512,undefined,true),i===1?.57:.79,.84,[0xa88d6d,0xcab99f,0xffffff,0xcebdab,0xb8aca2][i])
 const trim=surface('Polished ridges',makeMetal(i===4?'silver':forge?'steel':'bronze',42,384,undefined,i!==1),.8,.51,forge?0x8a796a:i===1?0xa69a71:i===4?0xeddcca:0xd4c2ae)
 const brass=surface('Inlaid gold',makeMetal('brass',19,384,undefined,i!==1),.83,.55, i===0?0xc8a579:0xe4caa4)
 const iron=surface('Recessed iron',makeMetal('iron',82,256,undefined,i!==1),.68,.81)
 const cloth=surface(['Sail canvas','Olive twill','','Fire brick','Indigo velvet'][i],forge?mineral(3,2):makeCloth(i===0?[77,66,55]:i===1?[63,61,35]:[14,25,50],76,512),0,.5)
 const leather=surface('Protective wrap',i===1?mineral(65,3):makeCloth(i===3?[88,33,19]:[107,63,33],22,256),0,.68)
 const parchment=makeParchment(512,768,[203,174,130],forge,i+33),ctx=parchment.getContext('2d')!
 ctx.strokeStyle='#4e3018aa';ctx.lineWidth=2
 for(let j=0;j<15;j++){
  ctx.beginPath()
  for(let k=0;k<160;k++){
   const x=k/160,y=.5+.27*sin(x*6+j*.34)+.42*(pfbm(x,.03*j,24,14,62,3)-.5)
   ctx.lineTo(x*512,y*768)
  }ctx.stroke()
 }
 const parch=surface('Sepia field notes',pbrFromCanvas(parchment,{relief:.57,rough:.83}),0,.54)
 return {outer,inner:cloth,end:outer,edge:outer,cloth,parch,band,iron,brass,leather,trim,coin:brass,all,pbrs}
}
function hoop(p:T.Group,m:Mat,x:number,y:number,z:number,r:number,b:number,axis='z'){
 const g=new T.TorusGeometry(r,b,9,64)
 if(axis==='y')g.rotateX(PI/2)
 return put(p,g,m,x,y,z)
}
// Warped cellular fault field. The crust slopes into open joints above a separate hot bed.
function rock(p:T.Group,M:Mats,ember:Mat,w:number,h:number,seed:number,at:(u:number,v:number,d:number)=>number[]){
 const n=Math.ceil(w*295),m=Math.ceil(h*295)
 const pos:number[]=[],uv:number[]=[],ix:number[]=[],cs:number[]=[]
 const hash=(a:number,b:number)=>{const s=sin(a*1723+b*321+seed)*4283;return s-Math.floor(s)}
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
  const u=i/n,v=j/m,a=pfbm(1+u,v+1,14,12,seed,4),b=pfbm(u,v,25,9,seed+11,4)
  const x=(u*w-v*h*.64)*4.6+.5*a,y=v*h*4.15+.54*b
  let near=10,next=10
  for(let r=-1;r<2;r++)for(let s=-1;s<2;s++){
   const X=Math.floor(x)+r,Y=Math.floor(y)+s
   const d=Math.hypot(x-X-.8*hash(X,Y),y-Y-.8*hash(X-17,Y+2))
   if(d<near){next=near;near=d}else if(d<next)next=d
  }
  const shear=u*w-.59*v*h+.056*(a-.5)+.019*(b-.5)
  const fault=Math.abs(sin(PI*(shear*3.05+.114*seed)))*.59
  const secondary=Math.abs(sin(PI*((u*w+.89*v*h+.059*(a-b))*2.37+.14*seed)))
  const gap=Math.min(next-near,fault,secondary*.81+.042*b)
  const edge=Math.min(1,Math.max(0,(gap-.004)*(9.1+5.6*a)))
  const depth=-.015+.029*edge+.014*(a+b-1)+.005*hash(i,j)+.0047*sin(14*a+3*b)*edge
  const c=.39+.95*a+.68*b+.33*hash(i,j)
  pos.push(...at(u,v,depth));uv.push(u*2,v*1.5)
  cs.push(c+(8+29*b)*(1-edge)**2.7,c*(.49+.51*edge)+1.6*(1-edge)**4,c*(.36+.64*edge))
  if(i&&j){const k=j*(n+1)+i;ix.push(k-n-2,k-n-1,k,k,k-1,k-n-2)}
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setAttribute('color',new T.Float32BufferAttribute(cs,3));g.setIndex(ix);g.computeVertexNormals()
 const shell=M.outer.clone();shell.vertexColors=true;shell.side=T.DoubleSide;M.all.push(shell)
 put(p,g,shell,0,0,0,'Fractured basalt '+seed)
 const lava=new T.PlaneGeometry(w,h,128,72),P=lava.attributes.position,colors:number[]=[]
 for(let k=0;k<P.count;k++){
  const u=k%129/128,v=1-Math.floor(k/129)/72
  const [x,y,z]=at(u,v,-.004);P.setXYZ(k,x,y,z)
  const f=Math.max(0,pfbm(u,v,27,12,875+seed,5)*2.1-.5)
  colors.push(.12+f*f*3.16,.001+.45*f**4,.0006+.036*f**5)
 }

 lava.setAttribute('color',new T.Float32BufferAttribute(colors,3));lava.computeVertexNormals()
 put(p,lava,ember,0,0,0,'Molten bed '+seed)
}
// Tapered, ridged cambium swept along a root centreline with a parallel-transport frame.
const mossSites=new WeakMap<T.Group,Moss>()
const vaults=new WeakMap<T.Group,{A:number,B:number,D:number}>()
function root(p:T.Group,mat:Mat,points:number[][],r:number,seed:number){
 const envelope=vaults.get(p)
 const c=new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a)))
 const n=Math.min(points.length*8,169),K=r>.011?23:12,f=c.computeFrenetFrames(n,false),pos:number[]=[],uv:number[]=[],ix:number[]=[]
 for(let j=0;j<=n;j++){
  const t=j/n,center=c.getPointAt(t)
  for(let i=0;i<=K;i++){
   const a=i*2*PI/K,phase=seed*2.72+6*t+sin(18*t+seed)
   const twist=1+.12*sin(4*a+phase)+.11*cos(7*a-.72*phase)+.094*sin(10*a+phase+sin(t*19))
   const node=1+.24*sin(18*t+seed)+.08*sin(51*t+.7*seed)+.054*sin(93*t+seed)
   const b=r*Math.min(1,.06+t*22)*(.009+.94*(1-t)**.59)*twist*node
   const q=center.clone().addScaledVector(f.normals[j],b*cos(a)).addScaledVector(f.binormals[j],b*sin(a))
   if(envelope){
    // Bound the inlay to the outside 11 mm of the elliptical stave.
    const {A,B,D}=envelope
    const ratio=Math.abs(q.x)>.474?1:Math.hypot((q.y-A)/(B-.011),q.z/(D-.011))
    if(ratio<1&&ratio>0){q.y=A+(q.y-A)/ratio;q.z/=ratio}
    if(Math.abs(q.x)<.465){
      const outer=Math.hypot((q.y-A)/(B+.042),q.z/(D+.043))
      if(outer>1){q.y=A+(q.y-A)/outer;q.z/=outer}
    }
   }
   if(!envelope)q.y=Math.max(-.037,q.y)
   else q.y=Math.max(envelope.A-.043,q.y)
   pos.push(...q.toArray());uv.push(t*1.56+seed*.234,i/K+.037*sin(t*15+seed)+.08*t)
   if(j&&i){const k=j*(K+1)+i;ix.push(k-K-2,k-K-1,k,k,k-1,k-K-2)}
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));for(let k=2;k<K;k++){
  const end=n*(K+1)
  ix.push(0,k,k-1,end,end+k-1,end+k)
 }
 g.setIndex(ix);g.computeVertexNormals()
 mossSites.get(p)?.seedOn(g,n,K,r,!!envelope)
 put(p,g,mat)
}
export function buildRelic(ch:Chest3D){
 const M=ch.mats,{outer,band,trim,iron,brass,cloth,leather,parch}=M
 const i=ch.worldIdx,sea=i===0,garden=i===1,forge=i===3,sky=i===4
 const D=[.271,.312,0,.291,.247][i],H=[.397,.431,0,.423,.354][i],B=[.232,.236,0,.183,.204][i],A=H+.061
 const W=.49,span=D-.028,Z=D+.016
 const lid=new T.Group(),body=ch.body,tray=ch.contents
 ch.lidPivot.position.set(0,H,-D-.031);lid.position.copy(ch.lidPivot.position).negate()
 ch.lidPivot.add(lid);lid.name=['Oak coffer','Grown canopy','','Basalt arch','Observatory dome'][i]
 const material=(name:string,opts:T.MeshPhysicalMaterialParameters)=>{
  const m=new T.MeshPhysicalMaterial(opts);M.all.push(m);m.name=name;return m
 }
 const black=material('Lock bore',{color:0x0e0907,roughness:.83})
 const ember=material('Subsurface magma',{vertexColors:true,emissive:0xae1201,emissiveIntensity:.23,roughness:.73,side:T.DoubleSide})
 const frame=forge?.027:.014
 let state=31633+i
 const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
 const pin=(p:T.Group,x:number,y:number,z:number,side=false,r=.009)=>{
  oval(p,trim,x,y,z,side?r*.69:r,r,side?r:r*.69,12)
 }
 block(body,outer,0,-.018,0,.979,.044,D*2,.004)
 block(tray,cloth,0,.105,0,.929,.205,2*span,.012)
 for(const s of sides){
  // Solid walls are kept behind the rock field on the forge.
  const n=forge?1:5
  for(let j=0;j<n;j++){
   const h=(H-.003)/n,y=h*(j+.5),inset=forge?.015:0
   block(body,outer,0,y,s*(D-.014-inset),.963,h-.001,.028,.002)
   block(body,outer,s*(W-.014-inset),y,0,.028,h-.001,(D-inset)*2,.002)
  }
  if(forge){
   rock(body,M,ember,.959,H,18+s,(u,v,d)=>[(u-.5)*.959,H*v,s*(D+d)])
   rock(body,M,ember,D*2,H,34+s,(u,v,d)=>[s*(W+d),H*v,(u-.5)*2*D])
  }
  const batten=(p:T.Group,y:number,h:number)=>{
   block(p,band,0,y,s*(D+frame*.43),1,h,frame+.005,.0035)
   block(p,band,s*(W+frame*.43),y,0,frame+.005,h,D*2,.0035)
   for(let k=-5;k<=5;k++)pin(p,k*.085,y,s*(D+frame+.001))
   for(let k=-2;k<=2;k++)pin(p,s*(W+frame+.001),y,k*D*.32,true)
   for(const u of sides)if(!forge){
    block(p,trim,0,y+u*(h/2-.003),s*(D+frame+.001),.994,.003,.003,.001)
    block(p,trim,s*(W+frame+.001),y+u*(h/2-.003),0,.003,.003,D*2,.001)
   }
  }
  batten(body,-.007,.064);batten(lid,H+.032,.059)
  for(const t of sides){
   const x=.458*t,z=(D-.032)*s
   block(body,band,x,H*.5,s*(D+frame*.55),.074,H-.004,frame+.006,.005)
   block(body,band,t*(W+frame*.55),H*.5,z,frame+.006,H-.004,.075,.005)
   for(const [y,h] of [[.016,.111],[H-.041,.077],[H+.034,.057]]){
    const pp=y>H?lid:body
    block(pp,band,x,y,z,.101,h,.104,.008)
    pin(pp,x,y,s*(D+.021),false,.013);pin(pp,t*.51,y,z,true,.012)
   }
   for(let k=1;k<=4;k++){
    pin(body,x,k*(H-.074)/4+.019,s*(D+frame+.003))
    pin(body,t*(W+frame+.003),k*(H-.074)/4+.019,z,true)
   }
  }
  if(forge){
   for(let j=0;j<5;j++){
    const yy=.217+j*.039
    for(let k=0;k<10;k++){
      const shift=j%2?.026:0
      block(tray,cloth,(k-4.5)*.089+shift*(k===0||k===9?.5:1),yy+rand()*.001,s*(D-.052+rand()*.004),.086+shift*(k===0?1:k===9?-1:0),.035+rand()*.001,.018,.003).rotation.z=(rand()-.5)*.02
    }
    for(let k=0;k<5;k++)block(tray,cloth,s*.437,yy,(k-2)*.095,.018,.037,.093,.0025)
   }
  }else{
   block(tray,cloth,0,(H+.2)/2,s*(span-.005),.93,H-.2,.013,.006)
   block(tray,cloth,s*.456,(H+.2)/2,0,.014,H-.2,2*span,.007)
   wire(tray,cloth,[[-.45,H-.018,s*(span-.013)],[0,H-.018,s*(span-.014)],[.45,H-.018,s*(span-.013)]],.005)
  }
  for(const [y,p] of [[H-.008,body],[H+.008,lid]] as const){
   block(p,band,0,y,s*(D-.014),.979,.014,forge?.069:.045)
   block(p,band,s*.472,y,0,forge?.065:.044,.014,D*2-.05)
  }
  block(lid,cloth,0,H+.033,s*(span-.004),.917,.06,.014)
  block(lid,cloth,s*.461,H+.033,0,.024,.06,span*2)
  block(lid,outer,0,H+.032,s*(D-.011),.951,.056,.023)
  block(lid,band,s*.48,H+.032,0,.035,.056,D*2)
  for(const inside of [false,true]){
   const d=D-(inside?.032:0),r=B-(inside?.029:0)
   const shape=new T.Shape();shape.moveTo(-d,0)
   for(let k=1;k<=64;k++)shape.lineTo(-d*cos(k*PI/64),r*sin(k*PI/64))
   shape.closePath()
   const g=new T.ExtrudeGeometry(shape,{depth:inside?.01:.033,bevelEnabled:false})
   g.rotateY(PI*s/2)
   put(lid,g,inside?cloth:outer,(inside?.448:.458)*s,A,0)
  }
  if(forge)rock(lid,M,ember,D*2,B,58+s,(u,v,d)=>[s*(W+d),A+v*B*sqrt(1-(2*u-1)**2),(2*u-1)*D])
  if(sea||sky){
   const handle=s<0?ch.leftHandle:ch.rightHandle
   handle.position.set(s*(W+.044),H*.685,0)
   const alloy=sky?trim:iron
   for(const t of sides){
    block(body,band,s*(W+.012),H*.685,t*.09,.027,.069,.043,.008)
    for(const h of [-.022,.022])pin(body,s*(W+.025),H*.685+h,t*.09,true,.005)
    hoop(body,alloy,s*(W+.037),H*.685,.09*t,.017,.006)
   }
   wire(handle,alloy,[[0,0,-.115],[0,0,-.071],[s*.016,-.071,-.097],[s*.028,-.091,-.066],[s*.028,-.091,.066],[s*.016,-.071,.097],[0,0,.071],[0,0,.115]],.0095,52)
   rod(handle,alloy,s*.028,-.091,0,.013,.102,'z')
  }
 }
 const arc=(m:Mat,x:number,w:number,d:number,r:number,th:number,t0=0,t1=PI)=>{
  const g=ringSolid({cz:0,aO:d,aI:d-th,bO:r,bI:r-th,t0,t1,x0:x-w/2,x1:x+w/2,n:Math.max(7,Math.ceil(64*(t1-t0)/PI))})
  put(lid,g,m,0,A)
 }
 const inset=forge?.014:0
 for(let j=0;j<9;j++)arc(outer,0,.925,D-inset,B-inset,.022,PI*j/9+.001,PI*(j+1)/9-.001)
 if(forge){
  rock(lid,M,ember,.948,.785,91,(u,v,d)=>[(u-.5)*.948,A+(B+d)*sin(v*PI),-(D+d)*cos(v*PI)])
  for(let k=0;k<9;k++)for(let j=0;j<9;j++)arc(cloth,(k-4)*.099,.097,D-.036,B-.036,.013,PI*j/9+.004,PI*(j+1)/9-.004)
 }else arc(garden?outer:cloth,0,.906,D-.022,B-.022,.011)
 const rails=garden?[-.453,.453]:forge?[-.456,0,.456]:[-.461,-.21,.21,.461]
 for(const x of rails){
  const w=Math.abs(x)>.4?.081:.053
  arc(band,x,w,D+frame,B+frame,frame+.006)
  for(const t of sides)arc(trim,x+t*(w/2-.003),.003,D+frame+.002,B+frame+.002,.004)
  for(let k=1;k<11;k++){
   const a=k*PI/11
   oval(lid,trim,x,A+(B+frame)*sin(a),-(D+frame)*cos(a),.009,.009,.009)
  }
 }
 hinges(body,lid,H,-D-.031,iron,trim,band)
 const lockX=sea?.098:0,lockZ=D+frame+.021
 ch.lockPivot.add(ch.boltPart);ch.boltPart.name="Sliding bolt"
 block(ch.boltPart,trim,lockX-.01,H-.018,Z,.055,.01,.011)
 const reach=forge?.133:garden?.065:.068
 rod(ch.boltPart,band,lockX+reach-.022,H-.018,D+frame+.011,.006,.064,'x')
 oval(ch.boltPart,trim,lockX+reach+.011,H-.018,D+frame+.011,.01,.011,.009)
 block(body,band,lockX+reach-.006,H-.018,D+frame+.004,.016,.03,.017)
 for(const t of sides)block(lid,band,lockX,H,t*.008+Z,.013,.065,.004)
 block(lid,band,lockX,H-.032,Z,.013,.006,.018)

 if(sea||sky){
  const x=lockX,y=H-.062,z=lockZ
  if(sea){
   for(const a of sides){
    for(const b of sides){
     oval(body,band,x+a*.064,y+b*.047,z+.005,.026,.026,.014,32)
     hoop(body,iron,x+a*.064,y+b*.047,z+.016,.014,.0017)
     oval(body,trim,x+a*.064,y+b*.047,z+.021,.0096,.0096,.0086)
    }
    block(lid,iron,x+a*.024,H+.009,z+.018,.002,.089,.006)
    for(let k=0;k<4;k++)oval(body,iron,x+a*.048,y+.022-.015*k,z+.016,.0023,.0023,.001)
   }
   block(lid,band,x,H+.057,z+.029,.084,.022,.012,.003)
   for(const s of sides)pin(lid,x+s*.034,H+.056,z+.036,false,.0067)
  }
  const plate=new T.Shape()
  plate.moveTo(0,-.106)
  plate.bezierCurveTo(-.018,-.078,-.088,-.079,-.074,-.042)
  plate.bezierCurveTo(-.059,-.02,-.071,.016,-.078,.03)
  plate.bezierCurveTo(-.093,.062,-.064,.074,-.03,.074)
  plate.lineTo(.03,.074)
  plate.bezierCurveTo(.064,.074,.093,.062,.078,.03)
  plate.bezierCurveTo(.071,.016,.059,-.02,.074,-.042)
  plate.bezierCurveTo(.088,-.079,.018,-.078,0,-.106)
  const hole=new T.Path();hole.absarc(0,-.017,.014,-1.12,PI+1.12,false)
  hole.lineTo(-.007,-.06);hole.lineTo(.007,-.06);hole.closePath();plate.holes.push(hole)
  put(body,new T.ExtrudeGeometry(plate,{depth:.013,bevelSegments:3,bevelSize:.003,bevelThickness:.003}),band,x,y,z)
  block(body,black,x,y-.027,z-.004,.065,.09,.011)
  block(body,band,x,y+.017,z-.022,.115,.093,.027,.01)
  if(sky)for(const s of sides)for(const t of sides)pin(body,x+.058*s,y+.047*t,z+.016)
  block(lid,band,x,H+.041,z-.008,.104,.052,.022,.008)
  block(lid,band,x,H+.018,z+.016,.049,.108,.021,.006)
  rod(lid,trim,x,H+.045,z+.025,.012,.088,'x')
  for(const s of sides)pin(lid,x,H+.034*s,z+.029)
  if(sky)moonlock(body,lid,H,z,band,trim,iron)
 }
 if(sea){
  rod(body,band,-.244,.216,D+.008,.135,.021,'z',80)
  rod(body,iron,-.244,.216,D+.019,.121,.004,'z',80)
  rose(body,brass,-.244,.216,D+.022,.127)
  for(let j=0;j<64;j++){
   const a=PI*j/32,r=j%8?.106:.092
   const ray=(q:number)=>[-.244+q*cos(a),.216+q*sin(a),D+.0232]
   if(j%8===0){
     wire(body,brass,[ray(.082),ray(.109),ray(.128)],.00173,8)
     const [x,y,z]=ray(.111)
     oval(body,trim,x,y,z,.0058,.0058,.0046)
   }else wire(body,brass,[r,.111].map(ray),.00062,3)
  }
  for(const r of [.068,.075,.112,.117,.124])hoop(body,brass,-.244,.216,D+.022,r,.00123)
  for(let j=0;j<8;j++){
   const a=PI*j/4
   const q=(u:number,h:number)=>[-.244+u*cos(a)+h*sin(a),.216+h*cos(a)-u*sin(a),D+.0235]
   wire(body,trim,[q(-.012,.011),q(0,j%2?.091:.115),q(.012,.011)],.001,4)
  }
  hoop(body,band,-.244,.216,D+.026,.133,.004)
  hoop(body,trim,-.244,.216,D+.028,.020,.004)
 }
 if(sky){
  crescent(body,brass,-.045,.173,D+.002,.1)
  stars(body,D,brass)
  for(const s of sides){
   block(body,band,.213*s,H/2,D+.005,.035,H-.014,.014)
   for(let j=0;j<6;j++)pin(body,.213*s,.05+j*.052,D+.012,false,.005)
   block(body,band,0,.004,s*(D+.022),.082,.079,.022,.016)
   oval(body,trim,0,.004,s*(D+.037),.022,.025,.008)
  }
  for(let j=0;j<270;j++){
   const x=rand()*.92-.46,front=j%2?-1:1,t=rand(),r=j%7?.00185:.0034
   if(j<130){if(front<0||Math.abs(x)>.236)oval(body,brass,x,.032+t*(H-.06),front*(D+.0013),r,r,r*.5,8)}
   else oval(lid,brass,x,A+(B+.0019)*sin(t*PI),front*(D+.002)*cos(t*PI),r,r,r,8)
  }
  for(let j=0;j<22;j++){
   const onLid=j<12,p=onLid?lid:body,side=j%2?-1:1
   if(!onLid&&side>0)continue
   const pts:number[][]=[]
   const x0=((j>>1)%3-1)*.285+.034*cos(j),y0=onLid?.25+((j>>1)%2)*1.45:(j%4<2?.042:.16)
   for(let k=0;k<6;k++){
    const x=x0+(k-2.5)*.046,v=y0+(onLid?.75:.123)*(.47+.32*sin(2.26*k+4.3*j)+.18*cos(5*k+j))
    const y=onLid?A+(B+.002)*sin(v):v,z=onLid?(D+.002)*cos(v)*side:(D+.001)*side
    const r=.00165+.00212*rand()
    oval(p,brass,x,y,z,r,r,r,8);pts.push([x,y,z])
   }
   for(let k=1;k<6;k++){
    const a=pts[k-1],b=pts[k]
    const mid=a.map((v,l)=>(v+b[l])*.5)
    if(onLid){const f=Math.hypot((mid[1]-A)/B,mid[2]/D);mid[1]=A+(mid[1]-A)/f;mid[2]/=f}
    wire(p,brass,[a,mid,b],.00056,6)
   }
  }
  const top=A+B,cy=top+.159
  for(const [h,r] of [[.005,.068],[.013,.057],[.023,.036],[.032,.021],[.043,.012]])
   rod(lid,band,0,top+h,0,r,.016,'y',48)
  rod(lid,trim,0,cy,0,.005,.237)
  for(let j=0;j<12;j++){
   const a=j*PI/6
   wire(lid,trim,[[.059*cos(a),top+.011,.059*sin(a)],[.036*cos(a),top+.029,.036*sin(a)],[.016*cos(a),top+.041,.016*sin(a)]],.0033)
  }
  for(const [h,r] of [[.012,.064],[.02,.052],[.037,.022]])hoop(lid,brass,0,top+h,0,r,.0023,'y')
  for(let j=0;j<7;j++){
   const pts=Array.from({length:7},(_,k)=>{const a=.47+j*.36+.22*sin(k*2+j)
    return [(k-3)*.065+.103*sin(j),A+(B-.034)*sin(a),(D-.034)*cos(a)]})
   for(const [x,y,z] of pts)oval(lid,brass,x,y,z,.0024,.0023,.0024,8)
   wire(lid,brass,pts,.0007,40)
  }
  jewel(lid,M,'sapphire',cy,0)
  instrument(lid,cy,band,brass,trim)
  for(const s of sides)oval(lid,trim,0,cy+s*.113,0,.009,.009,.009)
 }
 if(forge){
  const cy=H-.058,z=D+.052
  block(body,band,0,cy-.052,D+.023,.087,.264,.05,.014)
  for(const [k,r] of [.149,.126,.105,.077].entries()){
   rod(body,k%2?band:iron,0,cy,z+.009*k,r,.016,'z',k===0?12:48)
   hoop(body,trim,0,cy,z+.009*k+.008,r-.006,.003)
  }
  block(lid,band,0,H+.083,D+.035,.076,.155,.029,.009)
  rod(lid,trim,0,H+.128,D+.05,.019,.093,'x')
  for(let j=0;j<12;j++){
   const a=j*PI/6
   pin(body,.114*sin(a),cy+.114*cos(a),z+.022,false,.01)
  }
  for(let j=0;j<16;j++){
    const a=j*PI/8,x=.087*sin(a),v=cy+.087*cos(a)
    const rim=block(body,trim,x,v,z+.027,.032,.015,.013,.002)
    rim.rotation.z=-a
    if(j%2===0)oval(body,band,x,v,z+.034,.0045,.0045,.002,10)
  }
  for(const s of sides){
    block(body,band,s*.137,cy,z+.014,.061,.044,.032,.004)
    for(const t of sides)pin(body,s*.145+t*.011,cy,z+.032,false,.0075)
    block(body,trim,s*.022,cy-.117,z+.017,.006,.077,.015)
    block(lid,trim,s*.026,H+.068,z-.001,.006,.107,.012)
  }
  block(body,band,0,cy-.13,z+.021,.051,.093,.022,.004)
  pin(body,0,cy-.134,z+.032,false,.008)
  for(const r of [.063,.069])hoop(body,trim,0,cy,z+.035,r,.0027)
  // C3. Forged segments sit on alternating courses. A real mortise exposes
  // only a narrow incandescent wall in front of the dark end of the bore.
  const plate=(shape:T.Shape,mat:Mat,offset:number,depth:number,bevel:number)=>{
    const g=new T.ExtrudeGeometry(shape,{depth,bevelSegments:3,bevelThickness:bevel,bevelSize:bevel,curveSegments:22})
    const uv=g.attributes.uv
    for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getX(j)*.0083+.13,uv.getY(j)*.0083+.52)
    g.scale(.001,.001,.001);put(body,g,mat,0,cy,z+offset*.001)
  }
  function bore(r:number,w:number,bottom:number){
    const path=new T.Path()
    path.absarc(0,7,r,-1.066,PI+1.066,false)
    path.lineTo(-w,-bottom);path.lineTo(w,-bottom);path.closePath()
    return path
  }
  const collar=new T.Shape()
  collar.absarc(0,5,39,-.73,PI+.73,false)
  collar.lineTo(-26,-41);collar.lineTo(-30,-51);collar.quadraticCurveTo(0,-44,30,-51)
  collar.lineTo(26,-41);collar.closePath()
  collar.holes.push(bore(20,12.9,37))
  plate(collar,trim,36.6,10,1.72)
  const core=material('Keyway ember',{color:0x9e1b02,emissive:0xff3904,emissiveIntensity:1.13,roughness:.57})
  const inner=new T.Shape();inner.absarc(0,7,24,-1,PI+1,false)
  inner.lineTo(-17,-41);inner.lineTo(17,-41);inner.closePath()
  inner.holes.push(bore(17.2,10.6,34))
  plate(inner,core,35.8,3.6,.45)
  rod(body,black,0,cy-.003,z+.0356,.041,.0008,'z',64)
  // Raised armour plates on four diagonal quadrants of the twelve-sided frame.
  for(let j=0;j<4;j++){
    const segment=new T.Shape()
    const points=[[121,.2],[144,.23],[151,.48],[148,PI/4],[151,1.09],[144,1.34],[121,1.37]]
    for(const [l,[r,theta]] of points.entries()){
      const a=j*PI/2+theta
      if(!l)segment.moveTo(r*cos(a),r*sin(a))
      else segment.lineTo(r*cos(a),r*sin(a))
    }
    segment.absarc(0,0,121,1.37+j*PI/2,.2+j*PI/2,true);segment.closePath()
    plate(segment,band,8.9,10,1.68)
    for(const b of [.39,.78,1.18]){
      const a=b+j*PI/2
      pin(body,.134*cos(a),cy+.134*sin(a),z+.0205,false,.0053)
    }
    for(const t of [-1,1]){
      const a=PI*j/2+t*.55
      oval(body,trim,.053*cos(a),cy+.053*sin(a),z+.036,.003,.003,.0025)
    }
  }
  for(const s of sides)for(const t of sides){
   for(const [x,y,v,a,len] of [[.464,A+.095,.24,.76,.133],[.433,A+.158,.114,.28,.151],[.244,A+.18,.076,.3,.091],[.325,A+.152,.187,.72,.056],[.456,.012,.302,2.04,.074],[.333,.002,.299,2.04,.053],[.23,.002,.302,2.04,.052]]){
    const p=y>A?lid:body
    const spike=new T.ConeGeometry(.03,len,4,4)
    spike.rotateY(PI/4)
    spike.translate(0,len*.44,0)
    const tangent=y>A&&Math.abs(x)>.4?.37:.245
    spike.rotateX(a*t);spike.rotateZ(-tangent*s)
    put(p,spike,trim,x*s,y,t*v)
    oval(p,band,x*s,y,v*t,.035,.034,.035,12)
    const socket=hoop(p,band,x*s,y,v*t,.031,.005,'y');socket.rotation.set(PI/2+a*t,0,-.39*s)
   }
  }
 }
 if(garden){
  vaults.set(lid,{A,B,D})
  // End grain splits and moss on the exposed woody ridges.
  const bark=material('Fissured bark',{color:0xf3dfca,roughness:1})
  const moss=material('Moss · olive and peat',{vertexColors:true,side:T.DoubleSide,roughness:.96})
  mossSites.set(lid,new Moss());mossSites.set(body,new Moss())
  const c=createSurface();c.width=768;c.height=512
  const ctx=c.getContext('2d')!,im=ctx.createImageData(c.width,c.height)
  for(let i=0;i<768*512;i++){
   const x=i%768/768,y=Math.floor(i/768)/512
   const warp=pfbm(x,y,8,4,177,4),v=y+.068*warp+.014*sin(2*PI*(4*x+3*y))
   const fibre=pfbm(x,v,14,59,54,5),grain=pfbm(x,v,74,187,89,3),streak=pfbm(x,v,5,24,35,4)
   // Fine checks travel with the fibres. The same grooves feed the PBR normal and roughness maps.
   const vein=.5+.5*cos(2*PI*(129*v+4*warp+1.6*streak))
   const fissure=vein**12*Math.min(1,Math.max(0,4*(fibre-.31)))
   const tone=20+76*fibre**1.2+53*(grain-.5)+53*(streak-.5)-24*Math.exp(-((streak-.43)**2)*640)-19*fissure
   const patch=Math.max(0,warp+.38*grain-.81)*2.7
   im.data.set([tone+12*patch,tone*.76+30*patch,tone*.54+5*patch,255],4*i)
  }
  ctx.putImageData(im,0,0)
  const rough=pbrFromCanvas(c,{relief:4.1,rough:.87,roughVar:.18})
  M.pbrs.push(rough)
  for(const a of [rough.map,rough.normalMap,rough.roughnessMap])a.wrapS=a.wrapT=T.RepeatWrapping
  applyPBR(bark,rough,1.38)
  const fan=(p:T.Group,pts:number[][],s:number,seed:number)=>{
   const anchor=2+seed%4
   const [x,y,z]=pts[anchor], [dx,dy,dz]=pts[anchor+1]
   for(let j=0;j<3;j++){
    const path=Array.from({length:8},(_,k)=>{
     const a=k/7,wiggle=.009*sin(k*2.1+j)
     return [x+(dx-x)*a*1.65+a*wiggle,y+(dy-y)*a*2+(.044-j*.036)*a+wiggle*a,z+(dz-z)*a+s*.012*sin(a*3.12)]
    })
    root(p,j===1?leather:bark,path,.005+rand()*.004,seed+j)
   }
  }
  for(const s of sides){
   for(let j=0;j<11;j++){
    const curve=Array.from({length:11},(_,k)=>{
     const t=k/10,a=.135+(j+.28)*.264+.187*sin(t*9+j*5.3)+.22*(t-.5)*s+.043*sin(21*t+j)
     const d=.014+.012*sin(t*17+j*4)-.031*Math.pow(Math.abs(t-.5)*2,8)
     return [s*(.406-.81*t),A+(B+d)*sin(a),-(D+d)*cos(a)]
    })
    root(lid,bark,curve,.028+rand()*.023,j+s*7)
    const twig=curve.slice(1,7).map(([x,y,z],k)=>{
     const a=Math.atan2(y-A,z)+.077*sin(k*1.46+j)
     return [x,A+(B+.011)*sin(a),(D+.011)*cos(a)]
    })
    root(lid,bark,twig,.0089,j)
    for(let l=0;l<3;l++){
     const strand=curve.map(([x,y,z],k)=>{
      const r=.018*(1-k/12)*Math.min(1,k/2),q=.34*sin(k*1.5+l)-l*.44
      return [x,y+r*((y-A)/B+q*z/D),z+r*(z/D-q*(y-A)/B)]
     })
     root(lid,l===2?leather:bark,strand,.0053+.0026*l,j+l)
    }
    root(lid,outer,curve.map(([x,y,z])=>[x,y+.012,z+.007]),.004,j)
   }
   for(const t of sides){
    const z=t*(D+.024)
    for(let k=0;k<7;k++){
     const points=Array.from({length:12},(_,j)=>{
      const a=j/11,phase=k*3+a*11
      return [s*(.46-.651*a+.079*sin(a*PI*1.39)+.024*sin(phase)),.414*(1-a)**3+.018+.023*cos(phase)+.016*sin(k*2+a*7),z+t*(.015*cos(phase*.7)-.027*(1-a)**12)]
     })
     root(body,bark,points,.046-k*.0036,k+s*2)
     fan(body,points,t,k)
     root(body,outer,points.map(([x,y,z],a)=>[x+.012*sin(a*3+k),y+.008*cos(a+k),z+t*(.032-k*.0023)*(1-a/13)]),.0075,k)
     root(body,leather,points.map(([x,y,z])=>[x+.011,y+.013,z+.009*t]),.0068,k)
     const split=points[4]
     root(body,outer,[split,[split[0]*.88,.101,z],[split[0]*.69,.147+.015*k,z*.946],[split[0]*.5,.166+.012*k,z*.936]],.011,k)
    }
    root(body,outer,[[s*.46,.404,z],[s*.512,.206,t*.276],[s*.51,.041,t*.17],[s*.51,.014,-t*.162],[s*.46,.062,-t*.301]],.037,2)
   }
   for(let j=0;j<6;j++){
    const side=Array.from({length:12},(_,k)=>{
      const a=k/11
      return [s*(.495+.012*sin(14*a+j)),.406-.364*sin(a*PI)**.47+.039*j*sin(PI*a)+.024*sin(19*a+j),.29-.58*a]
    })
    root(body,bark,side,.026+j*.0021,j)
    root(body,leather,side.map(([x,y,z])=>[x+s*.018,y+.01,z]),.0059,j)
    const vine=Array.from({length:15},(_,k)=>{
      const a=PI*k/14
      return [s*(.495+.007*sin(14*a+j)),A+.006+(.038+j*.032)*sin(a),(.118+.029*j)*cos(a)]
    })
    root(lid,bark,vine,.018,j)
   }
  }
  grovePanel(body,D,bark,band,M.all)
  for(const group of [lid,body])mossSites.get(group)!.finish(group,moss)
  const y=H+.046,z=D+.041
  const outline=new T.Shape();outline.moveTo(0,.165)
  outline.bezierCurveTo(-.16,.061,-.142,-.06,0,-.16);outline.bezierCurveTo(.142,-.06,.16,.061,0,.165)
  put(lid,new T.ExtrudeGeometry(outline,{depth:.025,bevelSegments:4,bevelSize:.009,bevelThickness:.007}),band,0,y,z-.014)
  jewel(lid,M,'beryl',y,z+.022)
  for(let j=0;j<48;j++){
   const a=2*PI*j/48
   oval(lid,band,.103*sin(a)*(1-.31*Math.abs(cos(a))),y+.148*cos(a),z+.016,.006,.008,.006,10)
  }
  for(const s of sides){
   const rail=[[0,y+.14,z+.022],[s*.055,y+.096,z+.021],[s*.083,y+.037,z+.022],[s*.085,y-.027,z+.022],[s*.061,y-.082,z+.022],[0,y-.142,z+.023]]
   wire(lid,band,rail,.008,46)
   wire(lid,trim,rail.map(([x,h,d])=>[x,h,d+.006]),.0019,46)
   for(const t of sides){
    wire(lid,band,[[s*.069,y+t*.094,z+.018],[s*.09,y+t*.07,z+.022],[s*.097,y+t*.053,z+.02],[s*.111,y+t*.042,z+.012],[s*.108,y+t*.059,z+.012]],.0047)
    wire(lid,band,[[s*.073,y+t*.064,z+.022],[s*.069,y+t*.057,z+.033],[s*.063,y+t*.05,z+.039]],.0051)
   }
   for(const t of sides)oval(lid,band,s*.073,y+.057*t,z+.026,.01,.013,.009,14)
  }
  block(body,band,0,H-.056,D+.009,.064,.096,.022)
 }

 const scale=sky?1.31:garden?1.53:1.425,x=sky?0:-.174
 const seat=H-.124
 block(tray,cloth,0,(seat+.204)/2,0,.877,seat-.204,2*span-.049,.012)
 ch.bookSlot.position.set(x,seat,0);ch.bookSlot.scale.setScalar(scale)
 if(sky){
  // Padded indigo cradle
  for(const s of sides){
   block(tray,cloth,s*.307,seat+.014,0,.243,.039,.417,.009)
   wire(tray,brass,[[s*.2,seat+.035,-.19],[s*.2,seat+.035,0],[s*.2,seat+.035,.19]],.0025)
  }
 }else{
  const x=sea?.137:.223
  for(let j=0;j<6;j++){
   const leaf=block(tray,parch,x+.002*j,seat+.003+j*.004,0,sea?.217:.256,.004,sea?.373:.395,.001)
   leaf.rotation.y=(rand()-.5)*.056
  }
  if(sea){
   rod(tray,parch,.332,seat+.053,0,.052,.393,'z',44)
   for(const s of sides){
    for(let k=1;k<8;k++)hoop(tray,parch,.332,seat+.053,.197*s,k*.006,.002)
    rod(tray,leather,.332,seat+.053,s*.101,.053,.017,'z',44)
   }
  }else{
   block(tray,forge?iron:cloth,.036,seat+.043,0,.024,.091,.457,.008)
   if(garden){
    for(let j=0;j<8;j++)root(tray,leather,[[.212,seat+.025,.154],[.225,seat+.03,0],[.181+.012*j,seat+.029,-.114]],.004,j)
   }else{
    for(const s of sides)block(tray,band,.216,seat+.011,s*.201,.329,.051,.026,.004)
   }
  }
 }
 for(const [p,n] of [[lid,'Vault'],[body,'Shell'],[tray,'Lining'],[ch.leftHandle,'Port handle'],[ch.rightHandle,'Starboard handle']] as const)batch(p,n)
}
