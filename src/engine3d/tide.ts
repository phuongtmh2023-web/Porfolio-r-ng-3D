import {audio} from '../engine/audio'
import {spume} from './spume'
import {Wildlife} from './wildlife'
import * as T from 'three'
import {ocean,horizon,drafts,waveCount,maxImpacts,weather,rail,windSign} from '../engine/ocean'
import {waterTexture,windowMatte} from '../engine/shore'
import {coastline} from '../engine/seaMotion'

// The stencil stays in plate space. The wave field and its material
// coordinates live in metres, independently of the screen-space silhouette.
function textures(plate:HTMLImageElement,i:number){
 const matte=document.createElement('canvas')
 matte.width=1280;matte.height=720
 const g=matte.getContext('2d')!
 g.fillStyle="#000";g.fillRect(0,0,1280,720)
 g.fillStyle='#0f0';g.fill(coastline(plate,i).mask)
 g.drawImage(windowMatte(plate,i),0,0)
 const surface=new T.CanvasTexture(waterTexture(plate,i))
 const coverage=new T.CanvasTexture(matte)
 coverage.generateMipmaps=false;coverage.minFilter=T.LinearFilter
 return {surface,coverage}
}
export const screenMask=`
uniform sampler2D coverage;
uniform vec4 crop;
vec2 plateUV(){
 vec2 xy=gl_FragCoord.xy*crop.zw;
 return vec2((crop.x+xy.x*crop.y)/1280.,xy.y);
}
`

export const oceanVS=`
uniform vec4 waves[${waveCount}];
uniform vec4 rings[${maxImpacts}];
uniform vec2 extent;
uniform vec4 spine[7];
uniform float girth;
varying float contactShade;
varying vec3 field;
varying vec3 detail;
varying vec2 at;
void main(){
 // One grid with more samples close to the hull. Horizontal displacement
 // is evaluated in metres before projection, not by scrolling image bands.
 float z=4.05/(1.-.977*uv.y)-6.;
 #ifndef OPEN_SEA
   // With the original lens the deepest openings look down into water
   // closer than the former 4.05 m grid limit, especially on the right
   // of Moonlight and Emerald. Extend the SAME mesh towards the eye.
   // Leave all samples beyond the nearest strip at their original depth.
   z-=2.28*(1.-smoothstep(0.,.095,uv.y));
 #endif
 float x=mix(extent.x,extent.y,uv.x)*(6.+z)/500.;
 vec2 p=vec2(x,z),horiz=vec2(0.),slope=vec2(0.);
 float sd=z+.22+.029*x*x;
 float wall=exp(-1.62*max(0.,sd));
 vec2 sampleAt=p+wall*vec2(.19*tanh(x),.26);
 float h=0.,chop=0.,trail=0.;
 for(int j=0;j<${waveCount};j++){
   vec4 w=waves[j];
   float a=dot(w.xy,sampleAt)+w.w;
   float f=sin(a),v=cos(a);
   h+=w.z*f;
   slope+=w.xy*w.z*v;
   horiz+=normalize(w.xy)*w.z*v*.44;
   chop+=w.z*length(w.xy)*f;
   trail+=w.z*length(w.xy)*sin(a+.86);
 }
 // Differentiate the same raised crest used for displacement.
 float runup=max(0.,h)*.57;
 slope*=1.+wall*step(0.,h)*.57;
 slope-=1.62*wall*runup*vec2(.058*x,1.);
 h+=wall*runup;
 float energy=0.;
 for(int j=0;j<${maxImpacts};j++){
   vec4 r=rings[j];
   if(r.w==0.)continue;
   vec2 dp=p-r.xy;
   float d=length(dp),q=3.95*r.z-d;
   if(q>0.&&q<7.){
     float a=r.w*exp(-q*.77-r.z*.45)/(1.+.35*d);
     h+=a*sin(5.*q);
     slope-=a*(5.*cos(5.*q)-.77*sin(5.*q))*dp/max(.01,d);
     energy+=abs(a);
   }
 }
 // A moving pressure ridge with a darker submerged core. Line segments
 // connect samples from the deformed back, so no separate wake mesh.
 contactShade=0.;
 if(girth>0.&&z<19.){
   float ridge=0.;
   for(int j=0;j<6;j++){
     vec4 a=spine[j],b=spine[j+1];
     vec2 ab=b.xy-a.xy;
     float u=clamp(dot(p-a.xy,ab)/max(.0001,dot(ab,ab)),0.,1.);
     vec4 body=mix(a,b,u);
     vec2 delta=p-body.xy;
     float r=length(delta)/max(.04,body.w);
     contactShade=max(contactShade,body.z*(1.-smoothstep(.3,1.85,r)));
     ridge=max(ridge,body.z*(1.-smoothstep(0.,.73,abs(r-1.06))));
   }
   h+=girth*(.075*contactShade+.091*ridge);
   energy+=girth*.127*ridge;
 }
 vec2 move=horiz*(1.-wall);
 move.x+=wall*h*tanh(x);
 at=p;
 field=vec3(slope,h);
 detail=vec3(chop,trail,energy+wall*max(0.,h-.065));
 gl_Position=projectionMatrix*modelViewMatrix*vec4(x+move.x,h,-z-move.y,1.);
}
`
export const oceanFS=screenMask+`
uniform sampler2D surface;
uniform sampler2D spume;
#ifdef OPEN_SEA
uniform sampler2D coast;
uniform float seam;
#endif
uniform vec3 deepColor;
uniform vec3 lightColor;
uniform vec3 sun;
uniform float drift;
uniform float time;
uniform float moon;
uniform float eye;
#ifndef OPEN_SEA
uniform vec2 optics;
#endif
varying float contactShade;
varying vec3 field;
varying vec3 detail;
varying vec2 at;
void main(){
 vec2 uv=plateUV();
 float inside=texture2D(coverage,uv).r;
 if(inside<.02)discard;
 float depth=clamp((at.y+1.)*.07,0.,1.);
 vec2 u=at*vec2(6.7,9.5)-vec2(.88*drift,-2.7*time);
 float a=sin(u.x+u.y+.44*sin(u.y*1.57));
 float b=cos(2.31*u.y-.88*u.x-1.31*time);
   // Suppress subpixel normal oscillations in the distance.
   vec2 span=fwidth(u);
   float resolved=1.-smoothstep(.8,3.,span.x+2.31*span.y);
   a*=resolved;b*=resolved;
 float grain=a*.61+b*.39;
 vec2 slope=field.xy+vec2(a,b)*(.029-.019*depth);
 vec3 normal=normalize(vec3(-slope.x,1.,slope.y));
 #ifdef OPEN_SEA
   vec3 view=normalize(cameraPosition-vec3(at.x,field.z,-at.y));
 #else
   vec3 view=normalize(vec3(-at.x,eye-field.z,at.y+6.));
 #endif
 float fresnel=.025+.975*pow(1.-clamp(dot(normal,view),0.,1.),5.);
 float rough=.32+.08*grain+.16*abs(field.z);
 float lightPath=exp(-pow(abs(uv.x-sun.x)*sun.y,2.));
 float glint=pow(max(0.,dot(normal,normalize(view+normalize(vec3(sun.x-.5,.16,-1.))))),11./rough);
 vec2 offset=vec2(6.*slope.x+field.z*4.,30.*field.z+4.*slope.y+grain*.49);
 #ifdef OPEN_SEA
   // Two scales sampled from the same open-water swatch in metres.
   vec2 st=at*vec2(.49,.83)+slope*.58+vec2(-.036*drift,.09*time);
   vec2 twist=mat2(.786,.618,-.618,.786)*st*.581;
   vec3 base=texture2D(surface,st).rgb*.51+texture2D(surface,twist+vec2(.53,.09*time)).rgb*.49;
   base=mix(base,deepColor,.48*smoothstep(12.,52.,at.y));
   base*=.82+.14*grain+.07*sin(st.y*5.+sin(st.x));
   // A single projected shoreline reflection. Slope controls the lookup,
   // with mip-filtered capillary detail instead of a second scene pass.
   vec2 current=at*vec2(.31,.52)+vec2(-.06*drift,.113*time);
   float ripple=texture2D(spume,current).r-.5;
   vec3 bounce=reflect(-view,normal);
   vec2 ray=vec2(.5+.69*bounce.x,abs(bounce.y)*.86);
   ray.x+=.026*sin(1.61*at.x+.71*at.y-.4*time);
   ray+=vec2(.28,.65)*ripple;
   vec3 coastLight=sqrt(max(vec3(0.),texture2D(coast,clamp(ray,.005,.995)).rgb));
   base=mix(base,coastLight,clamp(.12+fresnel*.53+.23*ripple,.07,.68));
   base+=vec3(.42,.68,.71)*ripple*(.44+.2*depth);
   base+=lightColor*lightPath*(.043+.11*fresnel);
 #else
   // Reproject undisturbed world coordinates through the reference
   // lens. Screen UV would carry the sea texture with the rolling posts.
   float scale=500./max(1.,at.y+6.);
   vec2 home=vec2(640.+at.x*scale,720.-optics.x-optics.y*scale);
   vec2 advect=vec2(3.1* sin(.41*time+.23*at.y),1.6*cos(.64*time+.47*at.x));
   vec2 lookup=(home+(offset+advect)*(1.-depth*.64))/vec2(1280.,720.);
   vec3 base=texture2D(surface,lookup).rgb;
 #endif
 vec3 col=mix(base,deepColor,.048+.071*depth);
 col*=1.-.39*contactShade;
 col*=1.+.30*(slope.y+.34*slope.x)+.036*grain;
 col+=lightColor*(.026*fresnel+.22*lightPath*glint*sun.z)*(.8+.2*a);
 float foam=smoothstep(.165,.26,detail.x+.036*grain)*smoothstep(.06,.14,length(slope)+.04);
 foam+=.32*smoothstep(.185,.25,detail.y+.048*grain);
 foam+=smoothstep(.025,.20,detail.z)*(.70+.23*grain);
   // Break up the crest as it drains. The contact term comes from
   // displaced water, never a line at a constant height on the rail.
   vec2 flow=at*vec2(.76,.97)+.21*slope-vec2(.062*drift,-.083*time);
   float density=texture2D(spume,flow).r;
   density+=.5*texture2D(spume,flow*2.8+vec2(.029*time,0.)).r;
   float coverageFoam=smoothstep(.73,.91,density+.052*min(1.,foam));
   foam=min(foam,1.1)*(.12+.88*coverageFoam);
 #ifdef OPEN_SEA
   col+=vec3(.21,.31,.37)*fresnel*(.19+.11*grain);
 #endif
 col=mix(col,vec3(.85,.89,.86),min(.64,foam*.82)*(1.-.34*depth));
 float agitation=detail.z+.08*max(.0,detail.x-.1);
 col+=moon*vec3(.02,.27,.36)*smoothstep(.02,.12,agitation)*smoothstep(-.4,.71,grain);
 #ifdef OPEN_SEA
   // Allow a narrow glimpse through the pressure ridge only. Away from
   // contact, the same mesh fully occludes the submerged body.
   float wakeEdge=smoothstep(.06,.48,contactShade)*(1.-smoothstep(.58,1.,contactShade));
   col+=vec3(.43,.59,.60)*wakeEdge*smoothstep(.71,.94,density)*.61;
   float shore=smoothstep(seam-.047,seam-.002,1.-uv.y);
   gl_FragColor=vec4(col,(1.-.22*contactShade)*shore);
 #else
   gl_FragColor=vec4(col,inside);
 #endif
}`

// A pool of water droplets in independent ballistic flight. The camera
// projects them at their actual depth and the deck matte occludes them.
export class Spray{
 private points:T.Points
 private position=new Float32Array(384*3)
 private state=new Float32Array(384*7)
 private cursor=0
 private count=0
 private last=new Float64Array(7)
 private rng=41421
 private random(){return ((this.rng=Math.imul(1664525,this.rng)+1013904223)>>>0)/4294967296}
 constructor(scene:T.Scene,uniforms:Record<string,T.IUniform>){
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.BufferAttribute(this.position,3).setUsage(T.DynamicDrawUsage))
   const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
     vertexShader:`uniform float density;
       void main(){
         vec4 v=modelViewMatrix*vec4(position,1.);
         gl_Position=projectionMatrix*v;
         gl_PointSize=clamp(density*11./max(1.,-v.z),.9,3.4);
       }`,
     fragmentShader:screenMask+`
       void main(){
         vec2 a=texture2D(coverage,plateUV()).rg;
         if(a.g<.6)discard;
         float f=1.-smoothstep(.04,.25,dot(gl_PointCoord-.5,gl_PointCoord-.5));
         gl_FragColor=vec4(.79,.86,.87,.69*f);
       }`})
   this.points=new T.Points(geo,mat);this.points.frustumCulled=false;this.points.renderOrder=6
   scene.add(this.points)
 }
 clear(){this.cursor=0;this.state.fill(0);this.last.fill(0);this.count=0;this.points.visible=false}
 emit(x:number,z:number,power:number,n:number,dx=0,plumeY?:number){
   const y=plumeY??ocean.height(x,z),wind=windSign[ocean.world],spread=plumeY===undefined?power:power*.135
   for(let j=0;j<n;j++){
     const k=7*(this.cursor++%384),angle=this.random()*6.283
     this.count=Math.min(384,this.count+1)
     this.state[k]=x;this.state[k+1]=y;this.state[k+2]=z
     this.state[k+3]=dx+.17*wind+Math.cos(angle)*spread*this.random()
     this.state[k+4]=(.57+this.random())*power
     const normal=Math.sin(angle)*spread*.78
     this.state[k+5]=z-rail(x)<.05?Math.abs(normal):normal
     this.state[k+6]=ocean.seconds
   }
 }
 update(low:boolean){
   const s=ocean.strikes
   for(let j=0;j<7;j++){
     const k=j*4
     if(s[k+3]&&s[k+2]!==this.last[j]){
       this.last[j]=s[k+2]
       if(ocean.time-s[k+2]<.12){
         this.emit(s[k],s[k+1],1.12+s[k+3]*3,low?6:14,.27*Math.sign(s[k]))
         audio.environmentCue('hull',s[k],s[k+1],s[k+3]*5)
       }
     }
   }
   const a=this.state,v=this.position
   let n=0
   for(let k=0;k<this.count*7;k+=7){
     const t=ocean.seconds-a[k+6]
     if(t>1.6||a[k+4]===0)continue
     const x=a[k]+a[k+3]*t,z=a[k+2]+a[k+5]*t
     const y=a[k+1]+a[k+4]*t-4.905*t*t
     // No spray behind the hull or below a crest. Falling drops retire
     // at their actual re-entry height, including during a high swell.
     if(z<rail(x)-.012||y<-.52)continue
     if(t>.035&&a[k+4]<9.81*t&&y<=ocean.height(x,z)){
       a[k+4]=0;continue
     }
     v[n++]=x;v[n++]=y;v[n++]=-z
   }
   const geo=this.points.geometry,attr=geo.attributes.position as T.BufferAttribute
   this.points.visible=!!n
   if(n){attr.clearUpdateRanges();attr.addUpdateRange(0,n);attr.needsUpdate=true;geo.setDrawRange(0,n/3)}
 }
}
// First actual open sea in each source, in plate pixels. Above it are
// coast, rigging or sky, including the small skylights on Golden Kingdom.
const shoreline=[399,455,445,407,398]
// Forge has the highest swell and a shallow inlet at the far left. Reserve
// 12 plate pixels above it in the ocean lens and its inverse material lookup.
// The photographic foreground, field of view and hull motion stay unchanged.
const lens=horizon.map((y,i)=>i===3?y-12:y)
const sun=[[.64,6,.83],[.31,5,.37],[.68,7,.92],[.71,11,1.19],[.29,8,.99]]
const tint=[0x254355,0x306757,0x2b524f,0x291e24,0x091c39]
const gleam=[0xffc782,0xe0efe1,0xffda8a,0xff7032,0xb3defa]
function rgb(hex:number){return new T.Color(hex).convertLinearToSRGB()}

// The main renderer can leave a multi-million triangle chest asleep.
// One shared transparent environmental pass serves all five territories.
export class Tide{
 private r=new T.WebGLRenderer({alpha:true,powerPreference:'high-performance',antialias:false})
 private scene=new T.Scene()
 private camera=new T.PerspectiveCamera(Math.atan(360/500)*360/Math.PI,1280/720,.1,220)
 private cache=new Map<number,ReturnType<typeof textures>>()
 private u={
   spume:{value:spume()},optics:{value:new T.Vector2()},
   girth:{value:0},spine:{value:new Float32Array(7*4)},
   coverage:{value:null as T.Texture|null},surface:{value:null as T.Texture|null},
   crop:{value:new T.Vector4()},extent:{value:new T.Vector2()},eye:{value:2},
   waves:{value:ocean.waves},rings:{value:ocean.ripples},time:{value:0},drift:{value:0},
   sun:{value:new T.Vector3()},deepColor:{value:new T.Color()},lightColor:{value:new T.Color()},
   density:{value:1},moon:{value:0}
 }
 private water=new T.Mesh(new T.PlaneGeometry(1,1,160,100),new T.ShaderMaterial({
   uniforms:this.u,vertexShader:oceanVS,fragmentShader:oceanFS,transparent:true,depthWrite:false
 }))
 private spray=new Spray(this.scene,this.u)
 private wildlife=new Wildlife(this.scene,this.u)
 private key=new T.DirectionalLight(0xffedd9,2.15)
 private fill=new T.HemisphereLight(0xe8f5ff,0x5c7881,1.46)
 private world=-1
 private meter=this.r.getContext().getExtension('EXT_disjoint_timer_query_webgl2')
 private queries:WebGLQuery[]=[]
 private slow=0
 private spare=0
 private frame=0
 private previous=0
 low=false
 private lastDraw=-1000
 constructor(){
   this.key.position.set(-3,5,3)
   this.water.frustumCulled=false;this.water.renderOrder=1
   this.scene.add(this.water,this.key,this.fill)
   this.r.setClearColor(0,0)
   this.r.domElement.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
   this.r.domElement.setAttribute('aria-hidden','true')
   this.r.domElement.addEventListener('webglcontextlost',()=>{this.queries=[]})
   this.r.domElement.addEventListener('webglcontextrestored',()=>{
     this.meter=this.r.getContext().getExtension('EXT_disjoint_timer_query_webgl2')
   })
 }
 attach(host:HTMLElement,plate:HTMLImageElement,i:number){
   if(this.world!==i){
     this.world=i;this.spray.clear();this.lastDraw=-1000
     const t=this.cache.get(i)??textures(plate,i)
     this.cache.delete(i);this.cache.set(i,t)
     if(this.cache.size>2){
       const [key,old]=this.cache.entries().next().value!
       old.surface.dispose();old.coverage.dispose();this.cache.delete(key)
     }
     this.u.optics.value.set(lens[i],drafts[i])
     this.u.surface.value=t.surface;this.u.coverage.value=t.coverage
     this.u.deepColor.value.copy(rgb(tint[i]));this.u.lightColor.value.copy(rgb(gleam[i]))
     this.u.sun.value.fromArray(sun[i]);this.u.moon.value=+(i===4)
     this.key.color.setHex(gleam[i]);this.key.intensity=i===4?1.45:2.3
     this.key.position.x=(sun[i][0]-.5)*15

   }
   if(this.r.domElement.parentNode!==host)host.appendChild(this.r.domElement)
 }
 private sample(now:number){
   const gl=this.r.getContext() as WebGL2RenderingContext,e=this.meter
   let gpu=0
   if(e&&this.queries.length){
     const invalid=gl.getParameter(e.GPU_DISJOINT_EXT)
     while(this.queries.length&&(invalid||gl.getQueryParameter(this.queries[0],gl.QUERY_RESULT_AVAILABLE))){
       const q=this.queries.shift()!
       if(!invalid)gpu=gl.getQueryParameter(q,gl.QUERY_RESULT)*1e-6
       gl.deleteQuery(q)
     }
   }
   const dt=now-this.previous;this.previous=now
   if(dt>0&&dt<2000){
     this.slow=dt>25||gpu>8?this.slow+1:Math.max(0,this.slow-1)
     this.spare=dt<19&&gpu<5?this.spare+1:0
     if(this.slow>10)this.low=true
     if(this.spare>=100){this.low=false;this.slow=0}
   }
 }
 render(now:number,start:number,span:number,pixels:number,still:boolean){
   const i=this.world,b=ocean.hull,r=this.r,u=this.u
   this.sample(now)
   const crop=this.u.crop.value
   if(!still&&this.low&&now>=this.lastDraw&&now-this.lastDraw<32&&crop.x===start&&crop.y===span&&
      crop.z===1/Math.ceil(span*pixels/1280))return
   this.lastDraw=now
   const k=pixels/1280,w=Math.ceil(span*k),h=Math.round(720*k)
   if(r.domElement.width!==w||r.domElement.height!==h)r.setSize(w,h,false)
   // Undo the residual deck transform at the horizon. Nearer water also
   // sees parallax from the eye moving above the reference projection.
   const camera=this.camera,heave=still?0:-b.rise*.035
   const pitch=still?0:-8.6*b.rise-2.1*b.pitch
   camera.position.set(still?0:.041*b.surge,drafts[i]+heave,6)
   camera.rotation.z=still?0:-.011*b.bank
   // Leave room for the far row (176 m), its trough and the low
   // corner on a bank. Smoothly constrain only the lens shift when
   // that row would uncover the coast. No scaling or clamping of waves.
   const farEdge=(camera.position.y+.41)*500/176+640*Math.abs(Math.sin(camera.rotation.z))
   const limit=shoreline[i]-horizon[i]-farEdge-1
   const shift=still?0:pitch-Math.log1p(Math.exp(pitch-limit))
   camera.setViewOffset(1280,720,start,360-lens[i]-shift,span,720)
   u.crop.value.set(start,span,1/w,1/h);u.extent.value.set(start-755,start+span-525)
   u.eye.value=camera.position.y;u.density.value=k
   u.drift.value=weather(i,ocean.seconds).drift;u.time.value=ocean.seconds
   this.wildlife.update(i,start,start+span,this.low,still,this.spray,true)
   if(!still)this.spray.update(this.low)
   const gl=r.getContext() as WebGL2RenderingContext,e=this.meter
   const q=e&&++this.frame%8===0&&this.queries.length<3?gl.createQuery():null
   if(q)gl.beginQuery(e.TIME_ELAPSED_EXT,q)
   r.render(this.scene,camera)
   if(q){gl.endQuery(e.TIME_ELAPSED_EXT);this.queries.push(q)}
   if(r.domElement.dataset.realm!==String(i))r.domElement.dataset.realm=String(i)
   const mode=this.low?'adaptive':'native'
   if(r.domElement.dataset.tide!==mode)r.domElement.dataset.tide=mode
 }
 dispose(){
   const gl=this.r.getContext() as WebGL2RenderingContext
   for(const q of this.queries)gl.deleteQuery(q)
   this.u.spume.value.dispose()
   this.wildlife.dispose()
   this.cache.forEach(t=>{t.surface.dispose();t.coverage.dispose()})
   this.scene.traverse(o=>{if(o instanceof T.Mesh||o instanceof T.Points){o.geometry.dispose();o.material.dispose()}})
   this.r.dispose();this.r.domElement.remove()
 }
}
let current:Tide|undefined
export function seaPass(){return current??=new Tide()}
export function releaseSea(){current?.dispose();current=undefined}
