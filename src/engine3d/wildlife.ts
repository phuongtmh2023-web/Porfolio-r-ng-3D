import * as T from 'three'
import {ocean,smooth,horizon as horizons,drafts,projectDepth,projectX,windSign} from '../engine/ocean'
import {audio} from '../engine/audio'

// Local coordinates in metres. Paths and water contact are sampled independently
// of the active canvas resolution. UVs never change when an animal bends.
const {sin,cos,PI,exp,min,max,abs,sqrt}=Math
const V=T.Vector3,TAU=2*PI
type Uniforms=Record<string,T.IUniform>
type Spray={emit:(x:number,z:number,power:number,n:number,dx?:number,plumeY?:number)=>void}
type Mark=[number,number,number]
export type Kind='snake'|'whale'|'fin'|'pterosaur'|'eagle'|'gull'|'tropic'
const smoothstep=(a:number,b:number,x:number)=>smooth((x-a)/(b-a))
function envelope(t:number,a:number,b:number,c:number,d:number){return smoothstep(a,b,t)*(1-smoothstep(c,d,t))}
function profile(keys:Mark[],u:number,out:T.Vector2){
 let k=1
 while(k<keys.length-1&&u>keys[k][0])k++
 const a=keys[k-1],b=keys[k],s=smoothstep(a[0],b[0],u)
 return out.set(a[1]+s*(b[1]-a[1]),a[2]+s*(b[2]-a[2]))
}
function rnd(x:number){const v=sin(x*218.513+2)*10531.43;return v-Math.floor(v)}
// Coats are continuous in the circumferential direction, including at the UV seam.
function* paint(kind:Kind){
 const long=kind==='snake',whale=kind==='whale'||kind==='fin'
 const w=long?1024:kind==='whale'?768:whale?512:128,h=kind==='whale'?320:long||whale?256:64
 const color=new Uint8Array(w*h*4),normal=new Uint8Array(w*h*4)
 const freckle=Array.from({length:29},(_,j)=>[.06+(j+rnd(j)*.58)*.031,.41+.18*rnd(j+41),.009+.009*rnd(j*5),.076+.048*rnd(j+3)])
 for(let j=0;j<h;j++){
  if(j%4===0)yield
  for(let i=0;i<w;i++){
   const u=i/w,v=j/h,side=cos(TAU*v),up=-side,noise=rnd(i+j*w)
   let r=0,g=0,b=0,nx=0,ny=0,rough=.64
   if(long){
     const stripe=sin(u*440+sin(v*34)*2)
     const belly=smoothstep(.03,.74,-up)
     const base=.87+.13*noise+.07*stripe+.09*sin(u*117+3*side)
     r=base*(89+112*belly);g=base*(98+80*belly);b=base*(46+61*belly)
     const index=Math.floor((u-.06)/.031)
     for(let k=max(0,index-1);k<min(freckle.length,index+2);k++){
       const f=freckle[k],d=((u-f[0])/f[2])**2+((v-f[1])/f[3])**2
       if(d<.96+.09*noise){r*=.19;g*=.21;b*=.31}
     }
     const eyeV=abs(v-.5),spot=(u*45+.08*sin(v*35))%1
     if(u>.05&&((spot-.5)**2+((eyeV-.26)*11)**2)<.131){
       r*=.26;g*=.24;b*=.27
       if((spot-.5)**2+((eyeV-.26)*11)**2<.043){r=179;g=125;b=62}
     }
     if(u<.054&&eyeV>.18&&eyeV<.27){r=47;g=35;b=20}
     if(u<.04&&abs(eyeV-.287)<.012){r=32;g=23;b=14}
     const eye=((u-.018)/.0048)**2+((eyeV-.153)/.037)**2
     if(eye<1){r=181;g=142;b=43}
     if(eye<.45||((u-.006)/.0026)**2+((eyeV-.093)/.019)**2<1){r=11;g=10;b=8}
     const grid=v*36
     nx=.39*sin(u*TAU*146+PI*Math.floor(grid)+.83*cos(TAU*grid))
     ny=.29*sin(grid*TAU)
     rough=.42+.15*noise
   }else if(whale){
     const lateral=abs(v-.5),crease=lateral-.255-.023*sin(u*14)
     const mottling=.85+.09*noise+.057*sin(97*u+sin(89*v)*2.3)+.072*cos(33*u+sin(v*62))
     const belly=smoothstep(.265,.374,lateral+.009*sin(39*u))
     const fold=TAU*(lateral*71+.51*sin(u*12)+.12*sin(12*v))
     const throat=belly*(1-smoothstep(.27,.47,u))
     const light=belly*(1-.33*throat*max(0,cos(fold))**4)
     const barnacle=sin(u*84+v*42)+.38*sin(u*237-v*108)
     const lichen=noise>.734&&u<.201&&barnacle>1.04?81:0
     const scar=exp(-(((u-.43-.32*(v-.23))/.002)**2))*exp(-(((v-.23)/.083)**2))
     r=31*mottling+159*light+lichen+39*scar;g=49*mottling+151*light+lichen+37*scar;b=63*mottling+145*light+lichen+33*scar
     nx=(noise-.5)*.105;ny=sin(fold)*throat*.53+(rnd(i*7+j)-.5)*.12
     if(kind==='whale'){
       const lip=(1-smoothstep(.177,.211,u))*exp(-((crease/.007)**2))
       const eye=((u-.19)/.009)**2+((lateral-.234)/.016)**2
       const vent=((u-.171)/.013)**2+((lateral-.021)/.014)**2
       const trim=1-.83*lip-.74*exp(-vent)
       r*=trim;g*=trim;b*=trim
       if(eye<1.15){r=9+31*eye;g=11+22*eye;b=12+16*eye}
       if(eye<.42){r=3;g=5;b=6}
       if(abs(u-.187)<.0015&&abs(lateral-.229)<.003){r=121;g=141;b=149}
     }else{
       // A ragged pale leading edge and uneven pigmentation on the underside.
       const pale=smoothstep(-.22,.33,-sin(TAU*v)+.38*cos(TAU*v*2)+.14*sin(53*u)+.24*noise)
       r=29*mottling+164*pale;g=46*mottling+162*pale;b=61*mottling+149*pale
       ny=(noise-.5)*.16
     }
     rough=.29+.12*noise
   }else{
     const plumage=.67+.19*noise+.11*sin(u*115+v*8)
     const eagle=kind==='eagle',gull=kind==='gull',tropic=kind==='tropic'
     const k=eagle?73:gull?185:tropic?54:87
     r=(tropic?41:k)*plumage;g=(eagle?48:tropic?132:k*.85)*plumage;b=(eagle?25:tropic?119:k*.78)*plumage
     if(u<.21){r=179;g=112;b=42}
     if(abs(v-.5)>.17&&u>.19&&u<.245){r=14;g=12;b=11}
     nx=.12*(noise-.5);ny=.12*plumage
   }
   const a=4*(j*w+i)
   color[a]=min(255,r);color[a+1]=min(255,g);color[a+2]=min(255,b);color[a+3]=255
   normal[a]=127+112*nx;normal[a+1]=127+112*ny;normal[a+2]=245;normal[a+3]=255*rough
 }
 }
 return {color,normal,w,h}
}
// At most seven immutable pixel pairs (~4.3 MiB). Slice their first generation
// into small jobs. A late animal can wait for its skin without blocking input.
type Paint=Extract<ReturnType<ReturnType<typeof paint>['next']>,{done:true}>['value']
const coats=new Map<Kind,Paint>()
const brushes=new Map<Kind,ReturnType<typeof paint>>()
export function prepared(kind:Kind){
 if(coats.has(kind))return true
 if(!brushes.has(kind)){
   const brush=paint(kind)
   brushes.set(kind,brush)
   const batch=()=>{
     const start=performance.now()
     do{
       const next=brush.next()
       if(next.done){coats.set(kind,next.value);brushes.delete(kind);return}
     }while(performance.now()-start<1.6)
     setTimeout(batch,8)
   }
   setTimeout(batch,1)
 }
 return false
}
function coat(kind:Kind){
 const {color,normal,w,h}=coats.get(kind)!
 const map=new T.DataTexture(color,w,h),bump=new T.DataTexture(normal,w,h)
 map.colorSpace=T.SRGBColorSpace
 for(const t of [map,bump]){
   t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true
 }
 return {map,bump}
}

// Parametric loft with a continuous, shared ring at every joint. Reuse
// positions, normals, UVs and index buffers for the model's entire lifetime.
export class Skin{
 readonly geo=new T.BufferGeometry()
 readonly xyz:T.BufferAttribute
 readonly depth:T.BufferAttribute
 constructor(readonly rows:number,readonly cols:number,readonly closed=true){
   const stride=cols+1,n=(rows+1)*stride
   this.xyz=new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage)
   this.depth=new T.BufferAttribute(new Float32Array(n),1).setUsage(T.DynamicDrawUsage)
   const uv=new Float32Array(n*2),index=[]
   for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
     const k=i*stride+j
     uv[k*2]=i/rows;uv[k*2+1]=j/cols
     if(i<rows&&j<cols)index.push(k,k+stride,k+1,k+1,k+stride,k+stride+1)
   }
   this.geo.setAttribute('position',this.xyz);this.geo.setAttribute('submerged',this.depth)
   this.geo.setAttribute('uv',new T.BufferAttribute(uv,2));this.geo.setIndex(index)
 }
 commit(){
   this.xyz.needsUpdate=true;this.depth.needsUpdate=true
   this.geo.computeVertexNormals()
   const a=this.geo.attributes.normal
   if(this.closed)for(let i=0;i<=this.rows;i++){
     const k=i*(this.cols+1),j=k+this.cols
     const x=a.getX(k)+a.getX(j),y=a.getY(k)+a.getY(j),z=a.getZ(k)+a.getZ(j)
     const d=Math.hypot(x,y,z)||1
     a.setXYZ(k,x/d,y/d,z/d);a.setXYZ(j,x/d,y/d,z/d)
   }
 }
}
function shaded(kind:Kind,uniforms:Uniforms,wing=false){
 const aquatic=kind==='snake'||kind==='whale'||kind==='fin'
 const {map,bump}=coat(kind)
 if(wing){
   // A wing uses the full span as U. Keep its UVs off the beak and eye.
   for(const t of [map,bump]){t.offset.x=.28;t.repeat.x=.71}
 }
 const mat=new T.MeshStandardMaterial({map,normalMap:bump,metalness:0,roughness:aquatic?.55:.79,side:T.DoubleSide})
 mat.forceSinglePass=true
 mat.onBeforeCompile=sh=>{
   sh.uniforms.coverage=uniforms.coverage;sh.uniforms.crop=uniforms.crop
   sh.vertexShader='attribute float submerged;varying float below;varying vec2 skinUV;\n'+sh.vertexShader
    .replace('#include <begin_vertex>','#include <begin_vertex>\nbelow=submerged;skinUV=uv;')
   sh.fragmentShader='uniform sampler2D coverage;uniform vec4 crop;varying float below;varying vec2 skinUV;\n'+sh.fragmentShader
    .replace('#include <clipping_planes_fragment>',`
      #include <clipping_planes_fragment>
      vec2 p=gl_FragCoord.xy*crop.zw;
      vec2 m=texture2D(coverage,vec2((crop.x+crop.y*p.x)/1280.,p.y)).rg;
      if(m.g<.55)discard;
      ${aquatic?'if(below>.38)discard;':''}
    `)
    .replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      ${aquatic?'roughnessFactor=texture2D(normalMap,skinUV).a*mix(1.,.61,smoothstep(-.4,0.,below));':''}
    `)
    .replace('#include <color_fragment>',`
      #include <color_fragment>
      ${wing?`float vane=.71+.29*sin(skinUV.x*112.+skinUV.y*3.);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.023,.014,.009),.48)*vane;`:''}
    `)
    .replace('#include <opaque_fragment>',`
      ${aquatic?'float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.); outgoingLight+=vec3(.18,.29,.38)*(.03+.19*rim)*smoothstep(-.34,.0,below); outgoingLight=mix(outgoingLight,vec3(.014,.064,.07),.88*smoothstep(-.015,.26,below));':''}
      #include <opaque_fragment>
    `)
 }
 mat.customProgramCacheKey=()=>('living-skin-'+Number(aquatic)+'-'+Number(wing))
 return mat
}
const serpent:Mark[]=[[0,.015,.017],[.006,.137,.085],[.019,.175,.109],[.032,.181,.115],[.054,.12,.092],[.11,.153,.131],[.29,.191,.163],[.54,.19,.17],[.72,.143,.121],[.9,.083,.068],[1,.003,.003]]
const humpback:Mark[]=[[0,.02,.03],[.025,.33,.235],[.093,.58,.445],[.235,.77,.666],[.355,.784,.704],[.57,.60,.535],[.69,.38,.408],[.88,.153,.216],[.96,.101,.137],[1,.074,.046]]
const flyer:Mark[]=[[0,.005,.003],[.157,.034,.036],[.227,.074,.091],[.29,.068,.064],[.373,.045,.041],[.56,.136,.112],[.72,.108,.077],[.9,.046,.027],[1,.006,.004]]
class Body{
 readonly skin:Skin
 readonly mesh:T.Mesh
 readonly path:T.Vector3[]
 private side=new V()
 private normal=new V()
 private tangent=new V()
 private wh=new T.Vector2()
 private profile:Mark[]
 constructor(readonly kind:Kind,uniforms:Uniforms,rows:number,cols:number,custom=false){
   this.skin=new Skin(rows,cols)
   this.mesh=new T.Mesh(this.skin.geo,custom?new T.MeshStandardMaterial():shaded(kind,uniforms))
   this.mesh.frustumCulled=false
   this.path=Array.from({length:rows+1},()=>new V())
   this.profile=kind==='snake'?serpent:kind==='whale'?humpback:flyer
 }
 bend(water:boolean){
   const {skin:s,path,side,normal,tangent,wh}=this
   for(let i=0;i<path.length;i++){
     const p=path[i],u=i/s.rows
     tangent.subVectors(path[min(i+1,s.rows)],path[max(0,i-1)]).normalize()
     side.set(-tangent.z,0,tangent.x).normalize()
     normal.crossVectors(side,tangent).normalize()
     profile(this.profile,u,wh)
     const level=water?ocean.height(p.x,-p.z):0
     for(let j=0;j<=s.cols;j++){
       const a=TAU*j/s.cols,k=i*(s.cols+1)+j
       let h=-cos(a)*wh.y
       const w=sin(a)*wh.x
       if(this.kind==='whale'){
         if(u<.21&&h>0)h+=.038*max(0,cos(u*206))**4*max(0,cos(a*8))**6
         h+=.22*envelope(u,.61,.662,.67,.71)*max(0,-cos(a))**38
       }
       if(this.kind==='snake'&&u<.034&&h>0)h+=.022*exp(-((u-.018)**2)*64000)*exp(-((abs(sin(a))-.81)**2)*45)
       if(this.kind==='pterosaur')h+=.185*envelope(u,.19,.322,.329,.34)*max(0,-cos(a))**6
       const x=p.x+side.x*w+normal.x*h,z=p.z+side.z*w+normal.z*h
       const y=p.y+normal.y*h
       const depth=water?(this.kind==='whale'?ocean.height(x,-z):level)-y:-1
       const refract=water&&depth>0?min(depth,.36)*.24:0
       s.xyz.setXYZ(k,x,y+refract,z)
       s.depth.setX(k,depth)
     }
   }
   s.commit()
 }
}
const snakeStates=['REST_IN_JUNGLE','DESCEND_TERRAIN','ENTER_WATER','SWIM_NEAR_ISLAND','APPROACH_SHIP','PASS_ALONGSIDE','DIVE','SWIM_AWAY','RETURN_TO_HABITAT']
const whaleStates=['SWIM_DEEP','ASCEND','SURFACE','BLOW','SWIM_ALONGSIDE','DIVE','DEPART']
function stage(t:number,stops:number[]){
 let k=0
 while(k<stops.length-2&&t>=stops[k+1])k++
 return k
}
const snakeStops=[0,6,12,15,23,31,41,46,54,66]
const whaleStops=[0,8,13,15,16.6,24,31,42]
const snakeTrack=[
 [17,2.08,-15],[13,1.55,-15],[10,1.06,-14.4],[8.3,.53,-13.45],[7.04,-.012,-12.1],[5.4,-.09,-10.9],
 [1.6,-.084,-9.5],[-1.9,-.09,-8.25],[-1.75,-.081,-5.6],[.85,-.09,-3.94],[3.26,-.109,-3.11],
 [3.25,-.11,-2.16],[.76,-.117,-1.49],[-2.75,-.16,-1.34],[-4.3,-.9,-2.6],[-4,-1.24,-6.4],
 [1.9,-1.11,-9],[6.4,-.17,-11.5],[8.1,.51,-12.8],[10.9,1.12,-14.5],[16,2.13,-15],[24,2.13,-16]
]
const course=new T.CatmullRomCurve3(snakeTrack.map(p=>new V(...p)))
course.arcLengthDivisions=900
const curveLength=course.getLength()
// Distance along the riverbank and channel. The tail traverses each bend
// after the head, including the river entry and the return over land.
const marks=[.1,.113,.175,.204,.312,.396,.485,.555,.728,.91]
export function encounter(i:number,elapsed:number){
 const snake=i===1
 const period=snake?148:134,t=elapsed%period
 const stops=snake?snakeStops:whaleStops
 const k=stage(t,stops)
 const f=(t-stops[k])/(stops[k+1]-stops[k])
 return {t,k,state:(snake?snakeStates:whaleStates)[k],visible:t>=stops[1]&&t<stops.at(-1)!,
   travel:snake?marks[k]+(marks[k+1]-marks[k])*min(1,f):0}
}
export class Marine{
 private body:Body
 private fins:Skin[]=[]
 group=new T.Group()
 private lastWake=-1
 private lastSpray=-1
 private lastState=''
 private tangent=new V()
 private raw=new V()
 private guide=new V()
 constructor(private snake:boolean,private uniforms:Uniforms,private offshore=0,custom=false){
   this.body=new Body(snake?'snake':'whale',uniforms,snake?156:94,24,custom)
   this.group.add(this.body.mesh)
   if(!snake){
     const mat=custom?new T.MeshStandardMaterial():shaded('fin',uniforms)
     for(let i=0;i<4;i++){
       const fin=new Skin(22,12)
       const mesh=new T.Mesh(fin.geo,mat)
       mesh.frustumCulled=false
       this.group.add(mesh);this.fins.push(fin)
     }
   }
 }
 private swimSnake(t:number,progress:number){
   const points=this.body.path,L=7.85
   const attention=envelope(t,31,33,34,35.8)
   const delta=L/(points.length-1)
   const speed=.87+.22*sin(t*.37)
   let d=progress*curveLength
   for(let i=0;i<points.length;i++){
     const u=i/(points.length-1),p=points[i]
     const a=max(0,min(1,d/curveLength))
     course.getPointAt(a,this.raw);course.getTangentAt(a,this.tangent)
     const z=-this.raw.z
     const wet=1-smoothstep(11.2,12.95,z)
     const offset=(.15+wet*.18)*(.8+.2*sin(t*.56))*sin(2.04*d-1.41*t+.7*sin(t*.59))
     p.set(this.raw.x+this.tangent.z*offset,this.raw.y,this.raw.z-this.tangent.x*offset-this.offshore)
     p.y+=wet*(.052+ocean.height(p.x,-p.z)*.94+.061*sin(d*2.43-t*speed)+(.128+attention*.24)*exp(-u*23))
     if(i){
       // Constraint projection prevents the travelling wave stretching the skin.
       this.guide.subVectors(p,points[i-1]).normalize()
       p.copy(points[i-1]).addScaledVector(this.guide,delta)
     }
     d-=delta*.904
   }
 }
 private swimWhale(t:number){
   const points=this.body.path
   const x=13-(t-6)*.95-Math.min(6.35,this.offshore*1.98)
   for(let i=0;i<points.length;i++){
     const u=i/(points.length-1),p=points[i],a=t-4.8*u
     const z=8.1+this.offshore-2.3*envelope(a,10,17,23,32)+.8*cos(.26*a)
     const X=x+u*7.65
     const water=ocean.height(X,z)
     const emerge=envelope(a,7,13,22,28)
     const arch=envelope(a,22,24,24.5,27)
     const kick=(.14+.86*u)*u*u*sin(1.76*t-3*u)
     const level=-2.48+2.33*emerge+arch*(1.1*u-.1)+.061*sin(.95*a)+.51*kick
     p.set(X,level+water*emerge*.63,-z)
   }
   for(let j=0;j<4;j++){
     const f=this.fins[j],tail=j>1,sign=j%2?-1:1
     const root=points[tail?points.length-3:28],w=tail?1.69:2.04
     for(let i=0;i<=f.rows;i++){
       const v=i/f.rows,span=w*v
       const width=tail?.69*(1-v**2.3)*(.43+.57*sin(v*PI)):.44*(1-v**1.56)*(.75+.25*sin(PI*v))
       const x=root.x+(tail?.64*v**1.6:1.53*v)-.04
       const z=root.z+sign*(span+(tail?0:.53))
       const y=root.y+(tail?.19*v*sin(2*t)+v*v*.17:-.21-.33*v+.21*sin(.81*t-1.8*v)*v)
       for(let n=0;n<=f.cols;n++){
         const k=i*(f.cols+1)+n,a=TAU*n/f.cols
         const Y=y+.15*width*sin(a)
         const X=x+width*cos(a)
         f.xyz.setXYZ(k,X,Y,z);f.depth.setX(k,ocean.height(X,-z)-Y)
       }
     }
     f.commit()
   }
 }
 pose(t:number,travel:number){
   if(this.snake)this.swimSnake(t,travel)
   else this.swimWhale(t)
   return this.body.path
 }
 bendDry(){this.body.bend(false)}
 update(spray:Spray,lo:number,hi:number){
   const {snake,body}=this
   this.uniforms.girth.value=0
   const encounterAt=encounter(snake?1:4,ocean.elapsed)
   const {t,state,travel}=encounterAt
   this.group.visible=encounterAt.visible
   if(!this.group.visible){this.lastState='';return}
   this.pose(t,travel)
   let seen=false
   for(let j=0;j<body.path.length;j+=6){
     const p=body.path[j],x=640+p.x*500/(6-p.z)
     if(x>lo-36&&x<hi+36){seen=true;break}
   }
   if(!seen){this.group.visible=false;return}
   body.bend(true)
   const girth=snake?.22:.8,spine=this.uniforms.spine.value as Float32Array
   for(let j=0;j<7;j++){
     const p=body.path[Math.round(j*(body.path.length-1)/6)],k=j*4
     const wet=1-smoothstep(girth*.51,girth*1.64,abs(p.y-ocean.height(p.x,-p.z)))
     spine[k]=p.x;spine[k+1]=-p.z;spine[k+2]=wet
     spine[k+3]=girth*(j===6?.32:j===5?.67:1)
     if(wet>0)this.uniforms.girth.value=girth
   }
   const nose=body.path[0],blowhole=body.path[16]
   const depth=-nose.z,level=ocean.height(nose.x,depth)
   if(ocean.time-this.lastWake>.32){
     const p=body.path[snake?32:44]
     if(abs(level-nose.y)<(snake?.22:.55)&&depth<11.5){
       ocean.hit(nose.x,depth,snake?.045:.13)
       if(t<16)spray.emit(nose.x,depth,snake?.78:1.42,snake?5:11)
     }
     if(abs(p.y-ocean.height(p.x,-p.z))<(snake?.22:.71)&&-p.z<11.5)ocean.hit(p.x,-p.z,snake?.04:.096)
     this.lastWake=ocean.time
   }
   if(state!==this.lastState){
     if(state==='BLOW'||state==='ENTER_WATER'||state==='SURFACE'||state==='DIVE')
       audio.environmentCue(state==='BLOW'?'spout':'swim',nose.x,depth,snake?.58:1)
     this.lastState=state
   }
   if(!snake&&state==='BLOW'&&ocean.time-this.lastSpray>.07){
     this.lastSpray=ocean.time
     spray.emit(blowhole.x,-blowhole.z,4.25+1.82*max(0,1-(t-15)),14,-.35,blowhole.y+.57)
   }
   const tail=body.path.at(-1)!
   if(!snake&&state==='DIVE'&&tail.y>ocean.height(tail.x,-tail.z)&&ocean.time-this.lastSpray>.12){
     this.lastSpray=ocean.time;spray.emit(tail.x,-tail.z,.95,9);ocean.hit(tail.x,-tail.z,.09)
   }
 }
}

// Paired articulated wings. The leading edge bends at shoulder, elbow and
// wrist. The trailing membrane carries a smaller, delayed pressure wave.
export class Flyer{
 readonly group=new T.Group()
 private body:Body
 private wings:Skin[]=[]
 private lastDive=-1
 private lastFlap=-1
 constructor(private kind:Kind,uniforms:Uniforms,custom=false){
   const ptera=kind==='pterosaur'
   this.body=new Body(kind,uniforms,48,12,custom)
   const {path}=this.body
   for(let j=0;j<path.length;j++){
     const t=j/(path.length-1),h=ptera?.21:.08
     path[j].set(-.99+t*(ptera?1.8:1.31),h*(1-smoothstep(.18,.52,t))+.052*sin(6*t),0)
   }
   this.body.bend(false);this.group.add(this.body.mesh)
   const mat=custom?new T.MeshStandardMaterial():shaded(kind,uniforms,true)
   for(let j=0;j<2;j++){
     const f=new Skin(58,9,false)
     const wing=new T.Mesh(f.geo,mat);wing.frustumCulled=false
     this.group.add(wing);this.wings.push(f)
   }
 }
 update(i:number,t:number,spray:Spray,lo:number,hi:number,deck=false,quiet=false,articulated=false){
   const ptera=this.kind==='pterosaur',eagle=this.kind==='eagle',gull=this.kind==='gull'
   const duration=ptera?37:eagle?48:28
   const q=t%duration/duration,phase=TAU*q
   const bank=sin(phase+.68),dir=windSign[i]
   const pressure=ptera?envelope(ocean.volcanicAge,-4,-.5,7,15):0
   const perch=!deck&&eagle&&Math.floor(t/duration)%2===0?envelope(q,.16,.248,.32,.39):0
   const fold=perch>0?envelope(q,.245,.268,.31,.334):0
   let px=ptera?845+254*cos(phase)+pressure*430:eagle?690+341*cos(phase):(-80+1440*q)*dir+(dir<0?1280:0)
   let py=ptera?100+42*sin(phase*2)-52*pressure:eagle?126+44*cos(phase*2):108+54*sin(phase)+18*sin(t*.83)
   let z=ptera?23+5*cos(phase+.8):eagle?22+6*sin(phase):32+8*cos(phase)
   if(perch>0){
     // Fixed stone pinnacle on the approved Golden plate. Only the
     // visitor moves. Fold each wrist behind the back once weight settles.
     px+=(691-px)*perch;py+=(211-py)*perch
     z+=(32-z)*perch
   }
   const plunge=gull&&Math.floor(t/duration)%3===1?envelope(q,.43,.563,.57,.69):0
   if(plunge>0){
     px+=plunge*(715-px);py+=plunge*(412-py)
     z+=(projectDepth(i,412)-z)*plunge
   }
   const g=this.group
   g.visible=px>lo-120&&px<hi+120
   if(!g.visible)return
   const depth=6+z
   // Keep the approach, bill strike and detached droplets in the same frame.
   // The open deck has a lower horizon than the former photographic rail.
   // Pass right through the frame before wrapping the flight path. On
   // the deck the old quarter-width pass teleported between visible edges.
   const cross=deck&&!eagle&&!ptera
   const x=projectX(px,z)*(deck?(cross?.81:.37):1)
   const flightY=drafts[i]+(horizons[i]-py)*depth/500
   const y=deck?2.5+depth*(124-py)/870:flightY
   const surface=plunge>0?ocean.height(x,z)+.08:0
   g.position.set(x,y+(surface-y)*plunge,-z)
   if(!quiet&&plunge>.997&&t-this.lastDive>2){
     this.lastDive=t
     ocean.hit(x,z,.064);spray.emit(x,z,1.68,14)
     audio.environmentCue('swim',x,z,.38)
   }
   const scale=ptera?1.39:eagle?1.12:gull?.61:.46
   g.scale.setScalar(scale*(1-.34*perch))
   const course=ptera||eagle?Math.atan2(.64*cos(phase),-sin(phase)):dir>0?0:PI
   g.rotation.set(.54*bank*(1-perch),(PI-course-.48)*(1-perch)+perch*(.6+.32*sin(t*1.8)),.17*cos(phase*2)*(1-perch)+(plunge>0?(.79-1.43*smoothstep(.534,.607,q))*plunge:0),'YXZ')
   const beat=.5+.5*sin(phase*4.0+1.3)
   const effort=(1-fold)*max(pressure,smoothstep(eagle?.77:.58,1,beat),perch*(1-perch)*3.9)
   const flight=t*(ptera?4.7:eagle?5.8:10.7)
   if(!quiet&&effort>.89&&t-this.lastFlap>5.6){
     audio.environmentCue('wing',x,z,ptera?.87:.58);this.lastFlap=t
   }
   // The articulated rig owns its vertices. Avoid a second, unused
   // CPU skinning pass and normal rebuild for both wings.
   if(articulated)return
   for(let j=0;j<2;j++){
     const f=this.wings[j],s=j?1:-1
     for(let k=0;k<=f.rows;k++){
       const u=k/f.rows,outer=smoothstep(.47,.93,u)
       const length=ptera?2.37:1.77
       const theta=.15+.08*bank*s+.6*effort*sin(flight-u*1.1)-.21*outer
       const span=.045+length*u*cos(theta)
       const y=length*u*sin(theta)+.09*sin(PI*u)
       const front=(ptera?-.13:-.36)+.21*u-.27*envelope(u,.19,.46,.53,.84)+.25*u*u
       const chord=(ptera?.76:.65)*(1-u**(ptera?1.18:2.9))*(1-.12*sin(PI*u*3))
       const feathers=ptera?0:outer*(.08+.19*abs(sin(39*u+1.72))**5)
       for(let l=0;l<=f.cols;l++){
         const v=l/f.cols,index=k*(f.cols+1)+l
         const camber=.084*sin(PI*v)*(1-u)+.012*v*sin(7.2*t-u*13)*outer
         const membrane=effort*.062*v*v*sin(flight-1.2*u)+.012*(1-u)*sin(17*u)*v
         const x=front+v*(chord+feathers),height=y+camber-membrane
         f.xyz.setXYZ(index,x*(1-fold)+fold*(-.38+.91*u+.36*v),height*(1-fold)+fold*(.12-.19*v-.063*u),
           s*((span+.054*v*sin(PI*u))*(1-fold)+fold*(.1+.053*sin(u*PI))))
       }
     }
     f.commit()
   }
 }
}

class Ejecta{
 readonly object:T.InstancedMesh
 private dummy=new T.Object3D()
 private color=new T.Color()
 private landed=new Int32Array(14).fill(-1)
 private epoch=-1
 private steam=new Float32Array(14*4)
 private mist:T.Points
 private positions=new Float32Array(14*6*3)
 constructor(){
   const rock=new T.IcosahedronGeometry(1,1),a=rock.attributes.position
   for(let j=0;j<a.count;j++){
     const x=a.getX(j),y=a.getY(j),z=a.getZ(j),k=.78+.16*sin(6*x+11*y-4*z)
     a.setXYZ(j,x*k,y*k*.87,z*k*1.17)
   }
   rock.computeVertexNormals()
   const crust=new T.MeshStandardMaterial({roughness:.94,flatShading:true})
   crust.onBeforeCompile=s=>{
     s.vertexShader='varying vec3 basalt;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbasalt=position;')
     s.fragmentShader='varying vec3 basalt;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`
       float crack=abs(sin(dot(basalt,vec3(8.,6.,11.))+sin(14.*basalt.y)));
       totalEmissiveRadiance+=vec3(2.7,.48,.035)*vColor.r*(1.-smoothstep(.08,.32,crack));
     `)
   }
   this.object=new T.InstancedMesh(rock,crust,14)
   this.object.frustumCulled=false;this.object.count=0
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.BufferAttribute(this.positions,3).setUsage(T.DynamicDrawUsage))
   this.mist=new T.Points(geo,new T.ShaderMaterial({transparent:true,depthWrite:false,
     vertexShader:`void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=200./max(1.,-p.z);}`,
     fragmentShader:`void main(){vec2 p=gl_PointCoord-.5;gl_FragColor=vec4(.98,.88,.76,.18*max(0.,1.-4.*dot(p,p)));}`}))
   this.mist.renderOrder=5;this.mist.frustumCulled=false
 }
 get cloud(){return this.mist}
 update(spray:Spray,low:boolean){
   const {eruptionId:id,volcanicAge:t}=ocean,mesh=this.object,d=this.dummy
   if(id!==this.epoch){this.landed.fill(-1);this.steam.fill(0);this.epoch=id}
   if(t<0||t>9){mesh.visible=this.mist.visible=false;return}
   let count=0,mist=0
   for(let j=0;j<(low?8:14);j++){
     const seed=j+id*31
     const age=t-2.25*rnd(seed+35)
     if(age<0)continue
     const z0=12.4,x0=projectX(477,z0),y0=drafts[3]+(horizons[3]-174)*(6+z0)/500
     const vy=3.9+4.9*rnd(seed+57)
     const duration=(vy+sqrt(vy*vy+19.62*y0))/9.81
     const endZ=j%4===0?3.6+1.22*rnd(seed+95):5.8+7*rnd(seed+26)
     const endX=j%4===0?projectX(648+135*rnd(seed+76),endZ):projectX(265+755*rnd(seed+98),endZ)
     const x=x0+(endX-x0)*age/duration,z=z0+(endZ-z0)*age/duration
     const y=y0+vy*age-4.905*age*age
     if(this.landed[j]!==id&&y>ocean.height(x,z)){
       d.position.set(x,y,-z);d.rotation.set(2*age+j,age*(.9+3*rnd(seed)),3*age)
       d.scale.setScalar(.045+.107*rnd(seed+61));d.updateMatrix()
       mesh.setMatrixAt(count,d.matrix)
       const hot=max(0,1-age*.287)
       mesh.setColorAt(count++,this.color.setRGB(.044+hot,.026+.26*hot*hot,.014+.021*hot))
     }else if(this.landed[j]!==id){
       this.landed[j]=id
       if(age-duration<.25){
         const strength=.128+.092*rnd(seed+13)
         ocean.hit(x,z,strength);spray.emit(x,z,2.6+3*strength,low?16:33,(endX-x0)*.18)
         audio.environmentCue('impact',x,z,strength*4.4)
         this.steam.set([x,z,t,strength],j*4)
       }
     }
     const k=j*4,elapsed=t-this.steam[k+2]
     if(this.steam[k+3]&&elapsed<1.9){
       for(let n=0;n<6;n++){
         const f=elapsed-n*.13
         if(f<0||f>1.13)continue
         this.positions[mist++]=this.steam[k]+f*.63+.18*sin(n)
         this.positions[mist++]=.07+f*(.89+.32*cos(j+n))
         this.positions[mist++]=-this.steam[k+1]-.21*cos(3*n)
       }
     }
   }
   mesh.visible=!!count;mesh.count=count;mesh.instanceMatrix.needsUpdate=true
   if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
   this.mist.visible=!!mist;this.mist.geometry.setDrawRange(0,mist/3)
   this.mist.geometry.attributes.position.needsUpdate=true
 }

}
// One small school in the two sheltered bays. A continuous fusiform loft
// narrows at the caudal peduncle, then flares into a forked vertical fin.
class Shoal{
 readonly mesh:T.InstancedMesh
 private pose=new T.Object3D()
 private last=-1
 private time={value:0}
 constructor(uniforms:Uniforms){
   const skin=new Skin(22,10),c=[]
   for(let j=0;j<=skin.rows;j++){
     const u=j/skin.rows
     const trunk=.053*sqrt(max(0,sin(PI*min(1,u/.92))))*(1.34-.83*u)
     const fin=smoothstep(.79,.99,u)
     for(let k=0;k<=skin.cols;k++){
       const a=k*TAU/skin.cols,v=sin(a),d=cos(a),m=j*(skin.cols+1)+k
       const y=(trunk+.055*fin)*v
       skin.xyz.setXYZ(m,.39*(.5-u)+fin*.036*d*d,y,d*(trunk*.51+.003*fin))
       const s=.37-.24*v+.27*exp(-v*v*50)
       c.push(.34*s,.68*s,.7*s)
     }
   }
   skin.commit()
   skin.geo.setAttribute('color',new T.Float32BufferAttribute(c,3))
   const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.37,side:T.DoubleSide,transparent:true,opacity:.65,depthWrite:false})
   mat.forceSinglePass=true
   mat.onBeforeCompile=sh=>{
     sh.uniforms.swimTime=this.time
     sh.uniforms.crop=uniforms.crop;sh.uniforms.coverage=uniforms.coverage
     sh.vertexShader='uniform float swimTime;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
       #include <begin_vertex>
       float u=uv.x;
       transformed.z+=.043*u*u*sin(11.*swimTime-5.2*u+float(gl_InstanceID)*1.11);
     `)
     sh.fragmentShader='uniform vec4 crop;uniform sampler2D coverage;\n'+sh.fragmentShader.replace('#include <clipping_planes_fragment>',`
       #include <clipping_planes_fragment>
       vec2 p=gl_FragCoord.xy*crop.zw;
       if(texture2D(coverage,vec2((crop.x+crop.y*p.x)/1280.,p.y)).r<.86) discard;
     `)
   }
   this.mesh=new T.InstancedMesh(skin.geo,mat,9)
   this.mesh.frustumCulled=false;this.mesh.renderOrder=2
 }
 update(t:number,i:number,lo:number,hi:number,low:boolean){
   const age=i===1?(t+4)%67:(t+26)%51
   const pulse=envelope(age,4,6,13,16)
   const px=387+(age-4)*45
   this.mesh.visible=pulse>0&&!low&&px>lo-100&&px<hi+100
   if(!this.mesh.visible)return
   this.time.value=t
   if(t-this.last<1/30&&t>=this.last)return
   this.last=t
   const mat=this.mesh.material as T.MeshStandardMaterial
   mat.opacity=pulse*.53
   const d=this.pose
   for(let j=0;j<9;j++){
     const z=(i===1?5.6:9.52)+1.3*sin(.62*t+j*.74)+.36*cos(t*.61)
     const x=projectX(px-j*7+16*cos(j*3.4)+3*sin(.7*t+j),z)
     d.position.set(x,ocean.height(x,z)-.118-.037*cos(j+t),-z)
     d.rotation.set(.27*cos(t*2.1+j),.16*sin(.52*t+j*.53),.04*cos(t+j))
     d.scale.setScalar(.65+.4*rnd(72+j))
     d.updateMatrix();this.mesh.setMatrixAt(j,d.matrix)
   }
   this.mesh.instanceMatrix.needsUpdate=true
 }
 dispose(){this.mesh.geometry.dispose();(this.mesh.material as T.Material).dispose();this.mesh.dispose()}
}
const skyKinds:Kind[]=['gull','tropic','eagle','pterosaur']
export class Wildlife{
 // Five small fixed slots. Keep compiled materials and buffers across
 // reversals, but only attach the active realm to the scene graph.
 private banks=new Map<number,{group:T.Group,marine?:Marine,flyer?:Flyer,ejecta?:Ejecta}>()
 private shoal?:Shoal
 private marine?:Marine
 private flyer?:Flyer
 private ejecta?:Ejecta
 private previous=-1
 private world=-1
 private objects=new T.Group()
 private last=-1
 private emitted=-1
 constructor(private scene:T.Scene,private uniforms:Uniforms){}
 private select(i:number){
   if(this.world>=0){
     this.scene.remove(this.objects)
     this.banks.set(this.world,{group:this.objects,marine:this.marine,flyer:this.flyer,ejecta:this.ejecta})
   }
   const bank=this.banks.get(i)
   this.banks.delete(i)
   this.objects=bank?.group??new T.Group()
   this.marine=bank?.marine;this.flyer=bank?.flyer;this.ejecta=bank?.ejecta
   this.scene.add(this.objects)
   this.world=i;this.previous=-1;this.last=-1;this.uniforms.girth.value=0
 }
 update(i:number,lo:number,hi:number,low:boolean,still:boolean,spray:Spray,ambientOnly=false){
   if(this.world!==i)this.select(i)
   if(this.shoal)this.shoal.mesh.visible=false
   this.objects.visible=!still
   if(still){this.uniforms.girth.value=0;this.last=-1;this.previous=-1;return}
   const t=ocean.elapsed
   if(!ambientOnly&&(i===2||i===1)&&!low){
     if(!this.shoal){this.shoal=new Shoal(this.uniforms);this.scene.add(this.shoal.mesh)}
     this.shoal.update(t,i,lo,hi,low)
   }
   if(i===3){
     if(ocean.volcanicAge>=-3&&!this.ejecta){
       this.ejecta=new Ejecta()
       this.objects.add(this.ejecta.object,this.ejecta.cloud)
     }
     if(ocean.eruption==='ERUPTION'&&this.emitted!==ocean.eruptionId){
       this.emitted=ocean.eruptionId
       audio.environmentCue('vent',-5.9,12.4,1)
     }
     this.ejecta?.update(spray,low)
   }
   if(ambientOnly)return
   if(t-this.previous>=(low?1/30:1/60)-.0001||this.previous<0){
     this.previous=t
     if(i<4&&prepared(skyKinds[i])&&t>1.3&&!this.flyer){
       this.flyer=new Flyer(skyKinds[i],this.uniforms);this.objects.add(this.flyer.group)
     }
     this.flyer?.update(i,t,spray,lo,hi)
   }
   if((i===1?prepared('snake'):i===4&&prepared('whale')&&prepared('fin'))&&t>3.5){
     if(!this.marine){this.marine=new Marine(i===1,this.uniforms);this.objects.add(this.marine.group)}
     if(this.last<0||t-this.last>=(low?1/30:1/60)-.0001){this.last=t;this.marine.update(spray,lo,hi)}
   }
 }
 dispose(){
   if(this.shoal){this.scene.remove(this.shoal.mesh);this.shoal.dispose()}
   this.scene.remove(this.objects)
   const materials=new Set<T.MeshStandardMaterial>()
   const free=(o:T.Object3D)=>{
     if(o instanceof T.Mesh||o instanceof T.Points){o.geometry.dispose();materials.add(o.material)}
     if(o instanceof T.InstancedMesh)o.dispose()
   }
   this.objects.traverse(free)
   for(const cached of this.banks.values())cached.group.traverse(free)
   for(const m of materials){m.map?.dispose();m.normalMap?.dispose();m.dispose()}
   this.objects.clear();this.banks.clear()
 }
}
