import type { Camera, Object3D } from 'three'
import {beds,details,kit,library,cues} from './acoustics'

type Point=[number,number,number]
type Anchor='lock'|'hinge'|'left'|'right'|'gap'|'book'|'body'
type Group='ocean'|'weather'|'wildlife'|'ship'|'chest'|'mechanical'|'manuscript'|'mystical'|'ui'
type Voice={source:AudioBufferSourceNode,amp:GainNode,filter?:BiquadFilterNode,panner?:PannerNode,
 target?:Point|Anchor,group:Group,world:number,rank:number,ending:boolean,id:string,level:number,inside:boolean}
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
const rand=(a:number,b:number)=>a+Math.random()*(b-a)
const key='lt.audio.v24'
const defaults={volume:.85,effects:1,ambience:.84,ambient:true,headphones:false,muted:false}
function prefs(){
 const result={...defaults}
 try{
  const s=JSON.parse(localStorage.getItem(key)||'{}')
  for(const k of ['volume','effects','ambience'] as const)if(Number.isFinite(s[k]))result[k]=clamp(s[k])
  for(const k of ['ambient','headphones','muted'] as const)if(typeof s[k]==='boolean')result[k]=s[k]
 }catch{/* storage is optional */}
 return result
}
const outdoor=new Set<Group>(['weather','ship','wildlife','ocean'])
const refs=[.98,.87,.72,1.25,.8]
function track(p:AudioParam,v:number,t:number,tau=.045){
 p.setTargetAtTime(v,t,tau)
}
function point(n:PannerNode|AudioListener,p:Point,t:number){
 track(n.positionX,p[0],t,.025);track(n.positionY,p[1],t,.025);track(n.positionZ,p[2],t,.025)
}
class AudioEngine {
 ctx:AudioContext|null=null
 settings=prefs()
 muted=this.settings.muted
 silent=false
 world=2
 private scene=-1
 private master!:GainNode
 private environment!:GainNode
 private interaction!:GainNode
 private focus!:GainNode
 private reflection!:GainNode
 private taps:DelayNode[]=[]
 private buses={} as Record<Group,GainNode>
 private cache=new Map<string,AudioBuffer>()
 private pending=new Map<string,Promise<AudioBuffer|undefined>>()
 private voices=new Set<Voice>()
 private mem=0
 private peak=0
 private peakMem=0
 private failures=new Set<string>()
 private generation=0
 private cooldown=new Map<string,number>()
 private ambientTick=0
 private next:number[]=[]
 private last=-1
 private idlePose?:()=>void
 private wind=0
 private lid=0
 private fog=0
 private listener:Point=[0,1,3]
 private poseAt=-1
 private anchors:Record<Anchor,Point>={lock:[0,.45,.42],hinge:[0,.6,-.38],left:[-.7,.42,0],right:[.7,.42,0],gap:[0,.48,.3],body:[0,.34,0],book:[0,.55,0]}
 private small=navigator.hardwareConcurrency<=4||matchMedia('(pointer:coarse)').matches
 private cap=this.small?15:25
 private budget=(this.small?44:85)*1048576
 private desired=new Set<string>()
 private deferred=new Set<string>()
 private blockedUntil=0
 private approachGain=1
 private duck=1
 private faded=false
 private persist(){try{localStorage.setItem(key,JSON.stringify(this.settings))}catch{/* private browsing */}}
 private gain(to:AudioNode,value=1){
  const g=this.ctx!.createGain();g.gain.value=value;g.connect(to);return g
 }
 private check=()=>{if(!this.ctx||this.muted||document.hidden)return
  window.dispatchEvent(new CustomEvent('lt-audio',{detail:this.ctx.state!=='running'}))}
 private wake=()=>{
  const c=this.ctx
  if(c&&!this.muted&&!document.hidden&&c.state==='suspended')void c.resume().then(this.check,this.check)
 }
 private visibility=()=>{
  const c=this.ctx;if(!c)return
  if(document.hidden){
   this.faded=true;track(this.master.gain,0,c.currentTime,.015)
   for(const v of this.voices)if(!v.source.loop||!outdoor.has(v.group))this.stop(v,.025)
   window.setTimeout(()=>{if(document.hidden)void c.suspend().catch(()=>{})},100)
  }else{
   this.faded=false;this.next=[];this.wake();this.setVolume(this.settings.volume)
  }
 }
 init(sound:boolean){
  if(!sound)return
  if(this.ctx){this.setMuted(false);return}
  let c:AudioContext
  try{c=new AudioContext({latencyHint:'interactive'})}catch{window.dispatchEvent(new CustomEvent('lt-audio',{detail:true}));return}
  this.ctx=c;this.muted=false
  const safety=c.createDynamicsCompressor()
  safety.threshold.value=-11;safety.knee.value=9;safety.ratio.value=7
  safety.attack.value=.003;safety.release.value=.19;safety.connect(c.destination)
  this.master=this.gain(safety,0)
  this.environment=this.gain(this.master,this.settings.ambient?this.settings.ambience:0)
  this.focus=this.gain(this.environment)
  this.interaction=this.gain(this.master,this.settings.effects)
  this.reflection=c.createGain()
  // Delayed copies of real interactions only. No generated IR or feedback.
  for(let i=0;i<(this.small?2:4);i++){
   const d=c.createDelay(.45),l=c.createBiquadFilter(),p=c.createStereoPanner()
   l.frequency.value=5000-i*780;p.pan.value=[-.5,.64,.35,-.72][i]
   this.reflection.connect(d).connect(l).connect(p).connect(this.gain(this.interaction,[.116,.081,.048,.028][i]))
   this.taps.push(d)
  }
  for(const k of ['ocean','weather','ship','wildlife','chest','mechanical','mystical','manuscript','ui'] as const)
   this.buses[k]=this.gain(outdoor.has(k)?this.focus:this.interaction)
  for(const k of ['mechanical','chest','mystical','manuscript'] as const)this.buses[k].connect(this.gain(this.reflection,k==='manuscript'?.34:1))
  c.onstatechange=this.check
  document.addEventListener('visibilitychange',this.visibility)
  window.addEventListener('pointerdown',this.wake,{passive:true})
  window.addEventListener('keydown',this.wake)
  this.setMuted(false);this.idlePose?.();this.idlePose=undefined;this.check()
 }
 setVolume(v:number){
  this.settings.volume=clamp(v);this.persist()
  if(this.ctx)track(this.master.gain,this.muted||this.faded?0:this.settings.volume,this.ctx.currentTime,.03)
 }
 setMuted(m:boolean){
  this.muted=this.settings.muted=m;this.setVolume(this.settings.volume)
  if(m){this.preload=-1;this.desired.clear();this.stopAmbience();this.cancelSequence();this.release()}else this.wake()
 }
 setMix(which:'effects'|'ambience',n:number){
  this.settings[which]=clamp(n);this.persist()
  if(this.ctx)track((which==='effects'?this.interaction:this.environment).gain,which==='ambience'&&!this.settings.ambient?0:clamp(n),this.ctx.currentTime)
 }
 setAmbience(on:boolean){
  this.settings.ambient=on;this.setMix('ambience',this.settings.ambience)
  if(on)this.startAmbience(this.world)
  else {this.stopAmbience();this.prepareScene(this.world)}
 }
 headphones(on:boolean){
  this.settings.headphones=on;this.persist()
  for(const v of this.voices)if(v.panner)v.panner.panningModel=on?'HRTF':'equalpower'
 }
 metrics(){
  return {scene:this.scene,world:this.world,decodedMB:+(this.mem/1048576).toFixed(2),peakMB:+(this.peakMem/1048576).toFixed(2),
   voices:this.voices.size,peak:this.peak,cap:this.cap,pending:this.pending.size,loaded:[...this.cache.keys()],failed:[...this.failures],
   beds:[...this.voices].filter(v=>outdoor.has(v.group)).map(v=>[v.world,v.id]),state:this.ctx?.state,rate:this.ctx?.sampleRate}
 }
 private release(){
  for(const [id,b] of this.cache){
   if(this.desired.has(id)||[...this.voices].some(v=>v.source.buffer===b))continue
   this.cache.delete(id);this.mem-=b.numberOfChannels*b.length*4
  }
 }
 private async load(id:string){
  if(this.cache.has(id))return this.cache.get(id)
  if(this.pending.has(id))return this.pending.get(id)
  const request=async()=>{
   try{
    const local=(window as Window & {treasureAudio?:Record<string,string>}).treasureAudio?.[id]
    let bytes:ArrayBuffer
    if(local)bytes=Uint8Array.from(atob(local),x=>x.charCodeAt(0)).buffer
    else{
     // Image and audio requests share the connection on a cold navigation.
     // Bound the full response, including its body, and retry a transient
     // interruption once only when the recording is still in this scene.
     for(let attempt=0;;attempt++){
      let response:Response|undefined
      const controller=new AbortController()
      const timeout=window.setTimeout(()=>controller.abort(),120000)
      try{
       response=await fetch('/audio/'+id+'.mp3',{signal:controller.signal})
       if(!response.ok)throw Error('Audio '+response.status)
       bytes=await response.arrayBuffer()
       break
      }catch(error){
       if(attempt||!this.desired.has(id)||this.muted||
          (response&&!response.ok&&response.status<500))throw error
      }finally{clearTimeout(timeout)}
     }
    }
    const b=await this.ctx!.decodeAudioData(bytes)
    if(!this.desired.has(id))return
    const cost=b.length*b.numberOfChannels*4
    if(this.mem+cost>this.budget)this.release()
    if(this.mem+cost>this.budget){this.deferred.add(id);this.blockedUntil=this.ctx!.currentTime+.55;return}
    this.deferred.delete(id);this.mem+=cost;this.peakMem=Math.max(this.mem,this.peakMem);this.cache.set(id,b);this.failures.delete(id);return b
   }catch{this.failures.add(id)}
  }
  const job=request();this.pending.set(id,job)
  try{return await job}finally{this.pending.delete(id)}
 }
 private preload=-1
 prepareScene(i:number){
  if(!this.ctx||this.muted)return
  if(this.preload===i&&this.desired.size&&this.settings.ambient===this.desired.has(beds[i][0][0]))return
  this.preload=i
  const list=library(i,this.settings.ambient)
  this.deferred.clear();this.desired=new Set(list);this.release()
  const worker=async()=>{while(this.preload===i&&list.length&&!this.muted){const id=list.shift()!;await this.load(id)}}
  for(let j=0;j<(this.small?2:4);j++)void worker()
 }
 private stop(v?:Voice,fade=.045){
  if(!v||v.ending)return
  const t=this.ctx!.currentTime;v.ending=true
  if(v.amp.gain.cancelAndHoldAtTime)v.amp.gain.cancelAndHoldAtTime(t)
  else v.amp.gain.cancelScheduledValues(t)
  track(v.amp.gain,0,t,Math.max(.003,fade/4))
  try{v.source.stop(t+fade)}catch{/* already ended */}
 }
 private place(v:Voice){
  if(!v.panner||!this.ctx||!v.target)return
  const t=this.ctx.currentTime
  const p=typeof v.target==='string'?this.anchors[v.target]:v.target
  point(v.panner,p,t)
  const d=Math.hypot(p[0]-this.listener[0],p[1]-this.listener[1],p[2]-this.listener[2])
  const closed=v.inside?1-this.lid:0
  const high=(v.target==='hinge'&&v.source.loop?[3900,5300,6250,2250,4100][v.world]:19000)/(1+.052*d)*(1-closed*[.54,.66,.76,.44,.58][v.world])
  track(v.filter!.frequency,Math.min(high,this.ctx.sampleRate*.46),t)
 }
 pose(camera:Camera,ch:{root:Object3D,lidPivot:Object3D,gapEmitter:Object3D}|null,book:Object3D,angle:number,smoke:number){
  const c=this.ctx;if(!ch)return
  if(!c||this.muted){this.idlePose=()=>this.pose(camera,ch,book,angle,smoke);return}
  if(c.currentTime-this.poseAt<.025)return
  const t=this.poseAt=c.currentTime,l=c.listener,e=camera.matrixWorld.elements
  this.listener=[e[12],e[13],e[14]];point(l,this.listener,t)
  track(l.forwardX,-e[8],t);track(l.forwardY,-e[9],t);track(l.forwardZ,-e[10],t)
  track(l.upX,e[4],t);track(l.upY,e[5],t);track(l.upZ,e[6],t)
  const at=(o:Object3D,x=0,y=0,z=0):Point=>{
   const m=o.matrixWorld.elements
   return [m[12]+x*m[0]+y*m[4]+z*m[8],m[13]+x*m[1]+y*m[5]+z*m[9],m[14]+x*m[2]+y*m[6]+z*m[10]]
  }
  this.anchors={book:at(book),gap:at(ch.gapEmitter),hinge:at(ch.lidPivot),body:at(ch.root,0,.3),
   lock:at(ch.root,0,ch.lidPivot.position.y,ch.gapEmitter.position.z),left:at(ch.root,-.65,.3),right:at(ch.root,.65,.3)}
  this.lid=clamp(Math.abs(angle)/1.35);this.fog=clamp(smoke)
  for(const v of this.voices)if(!v.ending){
   this.place(v)
   if(v.group==='mystical')track(v.amp.gain,v.level*(.18+.82*this.fog)*(.54+.46*this.lid),t,.085)
  }
 }

 private play(id:string,group:Group,level:number,target?:Point|Anchor,options:{loop?:boolean,rate?:number,offset?:number,dur?:number,inside?:boolean,fade?:number}={}):Voice|undefined{
  const c=this.ctx,bed=outdoor.has(group)
  if(!c||this.muted||this.faded||(!bed&&this.silent)||c.state!=='running')return
  const b=this.cache.get(id)
  if(!b){if(this.desired.has(id)&&!this.failures.has(id))void this.load(id);return}
  const rank=bed?(options.loop?3:0):group==='ui'?0:group==='mystical'?1:group==='mechanical'||group==='manuscript'?5:4
  if(this.voices.size>=this.cap-2){
   const cheap=[...this.voices].filter(v=>!v.ending&&!v.source.loop&&v.rank<=rank).sort((a,b)=>a.rank-b.rank)[0]
   if(!cheap&&this.voices.size>=this.cap)return
   this.stop(cheap,.012)
   if(this.voices.size>=this.cap)return
  }
  const t=c.currentTime,source=c.createBufferSource(),amp=this.gain(this.buses[group],0)
  const v:Voice={source,amp,group,target,id,level,rank,world:this.world,ending:false,inside:!!options.inside}
  source.buffer=b;source.loop=!!options.loop
  const rate=options.rate??rand(.965,1.034)
  source.playbackRate.value=rate
  if(target){
   const p=v.panner=c.createPanner(),f=v.filter=c.createBiquadFilter()
   f.type='lowpass';f.frequency.value=15000
   p.panningModel=this.settings.headphones?'HRTF':'equalpower'
   p.distanceModel='inverse';p.refDistance=bed?(group==='ship'?2.4:5):1.65
   p.maxDistance=bed?50:9;p.rolloffFactor=bed?.72:.45
   const a=typeof target==='string'?this.anchors[target]:target
   p.positionX.value=a[0];p.positionY.value=a[1];p.positionZ.value=a[2]
   source.connect(f).connect(p).connect(amp);this.place(v)
  }else source.connect(amp)
  const start=Math.min(options.offset??0,b.duration*.91)
  const length=Math.min(options.dur??100,(b.duration-start)/rate)
  const vol=level*(v.inside?.58+.42*this.lid:1)
  amp.gain.setValueAtTime(0,t)
  amp.gain.linearRampToValueAtTime(vol,t+Math.min(options.fade??.004,length*.24))
  if(!source.loop){
   amp.gain.setValueAtTime(vol,t+length-Math.min(.064,length*.24))
   amp.gain.linearRampToValueAtTime(0,t+length)
   source.start(t,start);source.stop(t+length+.001)
  }else source.start(t,start)
  this.voices.add(v);this.peak=Math.max(this.peak,this.voices.size)
  source.onended=()=>{
   this.voices.delete(v);source.disconnect();amp.disconnect();v.filter?.disconnect();v.panner?.disconnect()
   source.onended=null
   if(!this.desired.has(id))this.release()
  }
  return v
 }
 approach(on:boolean){this.approachGain=on?.8:1;this.duckAmbience(this.duck,.38)}
 duckAmbience(n:number,secs:number){
  this.duck=n
  if(this.ctx)track(this.focus.gain,this.duck*this.approachGain,this.ctx.currentTime,secs/3)
 }
 environmentCue(cue:keyof typeof cues,x:number,z:number,speed:number){
   if(!this.ctx||!this.settings.ambient||this.muted||document.hidden||this.scene!==this.world)return
   if(!this.once('event-'+cue,cue==='hull'?2.9:cue==='impact'?.48:.95))return
   const id=cues[cue]
   const group=cue==='wing'?'wildlife':cue==='vent'||cue==='steam'?'weather':'ocean'
   const gain=(cue==='impact'?.55:cue==='vent'?.50:cue==='hull'?.145:.26)*clamp(speed)
   this.play(id,group,gain,[x*.65,cue==='wing'||cue==='vent'?3:.22,-z*.64],{
     rate:.94+clamp(speed)*.10,dur:cue==='vent'?2.64:cue==='wing'?.31:cue==='impact'?1.18:.84,fade:.042
   })
   if(cue==='impact'&&speed>.69&&this.once('sea-steam',1.6))this.play(cues.steam,'weather',.19,[x*.65,.74,-z*.64],{dur:1.36,fade:.12})
 }
 weather(i:number,gust:number){if(this.scene===i)this.wind=gust}
 private ambienceFrame=()=>{
  const c=this.ctx
  if(!c||this.scene<0||this.faded||this.muted||c.state!=='running')return
  const i=this.scene,t=c.currentTime
  if(this.deferred.size&&t>=this.blockedUntil&&this.mem<this.budget*.82){
   this.blockedUntil=t+1
   for(const id of this.deferred)if(this.desired.has(id))void this.load(id)
   this.deferred.clear()
  }
  track(this.buses.weather.gain,1+this.wind*.53,t,.28)
  for(const [id,group,gain,x,z] of beds[i]){
   if(![...this.voices].some(v=>!v.ending&&v.source.loop&&v.id===id&&v.world===i)){
    const b=this.cache.get(id)
    if(b)this.play(id,group,gain,x===null?undefined:[x,1,z],{loop:true,fade:1.35,offset:rand(0,b.duration),rate:1})
    else if(!this.deferred.has(id)&&!this.pending.has(id)&&!this.failures.has(id)&&this.desired.has(id)&&this.mem<this.budget*.91)void this.load(id)
   }
  }
  details[i].forEach(([id,group,gain,x,z,min,max],j)=>{
   if(!this.next[j])this.next[j]=t+rand(1.8+j*1.3,min+2)
   if(t<this.next[j]||t-this.last<1.25)return
   const b=this.cache.get(id);if(!b)return
   const weather=group==='weather'||group==='ship'
   this.next[j]=t+rand(min,max)*(weather?1-this.wind*.45:1)
   const dur=Math.min(b.duration,rand(1.5,3.9))
   this.play(id,group,gain*rand(.78,1.05)*(weather?1+this.wind*.52:1),[x+rand(-.65,.65),j%2?2:.65,z],{offset:rand(0,Math.max(0,b.duration-dur)),dur,fade:.09})
   this.last=t
  })
 }
 startAmbience(i:number){
  this.world=i
  const c=this.ctx;if(!c||this.muted)return
  this.prepareScene(i)
  const t=c.currentTime
  this.taps.forEach((n,j)=>track(n.delayTime,[.034,.058,.078,.049,.091][i]*[1,1.61,2.38,3.17][j],t,.11))
  track(this.reflection.gain,[.41,.62,.93,.76,.48][i],t,.12)
  if(!this.settings.ambient||this.scene===i)return
  this.stopAmbience();this.scene=i;this.wind=0;this.next=[];this.last=t
  this.ambientTick=window.setInterval(this.ambienceFrame,210)
  this.ambienceFrame()
 }
 stopAmbience(){
  clearInterval(this.ambientTick);this.scene=-1
  for(const v of this.voices)if(outdoor.has(v.group))this.stop(v,1.44)
 }
 cancelSequence(){
  this.generation++
  for(const v of this.voices)if(!outdoor.has(v.group))this.stop(v)
 }
 beginSequence(){this.cancelSequence();this.silent=false}
 panFor(x:number){return Math.max(-1,Math.min(1,x))}
 private once(key:string,seconds:number){
  const t=this.ctx?.currentTime??0
  if((this.cooldown.get(key)??-1)>t)return false
  this.cooldown.set(key,t+seconds);return true
 }
 private get k(){return kit[this.world]}
 private variant= new Map<string,number>()
 private pick(ids:string[]){
  const k=ids.join('|'),last=this.variant.get(k)??-1
  const i=(last+1+Math.floor(Math.random()*Math.max(1,ids.length-1)))%ids.length
  this.variant.set(k,i);return ids[i]
 }
 private hit(id:string,gain:number,target:Anchor='body',dur?:number,offset=0){
  const group=target==='book'?'manuscript':target==='body'?'chest':'mechanical'
  return this.play(id,group,gain*rand(.92,1.03)*(['tie','fibre','rope'].includes(id)?.65:1),target,{dur,offset,rate:rand(.962,1.03)*this.k.rate})
 }
 uiTick(){if(this.once('ui',.16))this.play('linen','ui',.105,undefined,{dur:.16})}
 brush(v:number,_pan:number){if(this.once('ui',.16))this.play('linen','ui',.08+.055*clamp(v),undefined,{dur:.23})}
 chestKnock(_pan:number){this.hit(this.k.body,.69,'body',.36)}
 anticipation(_w:number,_dur:number){this.hit(this.k.strain,.235,'body',.86)}
 woodCreak(n:number,_p:number,d:number){this.hit(this.k.strain,.27*n,'body',d,rand(.02,.18))}
 rattleBurst(n:number,_p:number,_w:number){this.hit(this.k.rattle,.38*n,'left',.32)}
 mechanismTurn(d:number,_w:number,_p:number){this.hit(this.k.turn,.68,'lock',d+.07)}
 winding(_p:number){this.hit(this.k.turn,.48,'lock',.32,.18)}
 mechanicalClack(_w:number,_p:number){this.hit(this.k.unlock,.91,'lock',.51)}
 hinge(_w:number,_pan:number,closing=false){
  let v:Voice|undefined,aux:Voice|undefined,done=false
  const gen=this.generation,k=this.k
  const stop=()=>{this.stop(v,.06);this.stop(aux,.064);v=aux=undefined}
  return {update:(speed:number)=>{
   if(done||gen!==this.generation)return
   const n=clamp(Math.abs(speed)/2.9)
   if(n<.017){stop();return}
   if(!v){
    v=this.play(closing?k.down:k.up,'mechanical',.16,'hinge',{loop:true,fade:.048,rate:k.rate})
    if(v)aux=this.hit(k.strain,.34,'body',.48)
   }
   if(v){
    const t=this.ctx!.currentTime
    track(v.amp.gain,(.075+.33*Math.sqrt(n))*refs[this.world]*(k.up==='lift'?1.42:k.up==='old'?1.13:.71),t,.05)
    track(v.source.playbackRate,k.rate*(.8+.27*n),t,.07)
   }
  },stop:()=>{done=true;stop()}}
 }
 airRelease(_p:number){this.play(this.k.air,'mystical',.44,'gap',{inside:true,dur:.77,fade:.038})}
 smokeBurst(_w:number){
  this.play(this.k.vapour,'mystical',.33,'gap',{inside:true,dur:1.95,fade:.13})
  this.play(this.k.breath,'mystical',.22,'gap',{inside:true,dur:1.13,fade:.08})
 }
 lidImpact(v:number,_w:number,_p:number){
  if(this.once('lid',.13))this.hit(this.k.stop,.31+.41*v,'hinge',.47)
 }
 chestClose(v:number,_w:number,_p:number){
  this.hit(this.k.slam,.62+.34*v,'body')
  this.hit(this.k.stop,.31,'hinge',.33)
 }
 lockEngage(_w:number){this.hit(this.k.catch,.89,'lock');this.hit(this.k.rattle,.14,'right',.4)}
 private side=false
 handleImpact(v:number,_p:number,_w:number){
  if(this.once('handle',.19))this.hit(this.k.rattle,.095+v*.14,(this.side=!this.side)?'right':'left',.22,rand(0,.04))
 }
 reveal(){this.play(this.k.cover,'manuscript',.4,'book',{dur:.74,inside:true})}
 fasten(step:'touch'|'latch'|'draw'|'drop'|'seat',reverse=false){
  const k=this.k
  if(step==='touch')this.hit(k.bind,.21,'book',.18)
  if(step==='latch')this.hit(k.clasp,.47,'book',.34)
  if(step==='draw')this.hit(reverse?k.tension:k.bind,.4,'book',.68)
  if(step==='drop'||step==='seat')this.hit(reverse?k.clasp:k.tension,.29,'book',.32,.045)
 }
 drawLaces(){this.hit(this.k.tension,.49,'book',.66);this.hit(this.k.bind,.17,'book',.41,.09)}
 tightenKnot(){this.hit(this.k.bind,.38,'book',.36,.14);this.hit(this.k.clasp,.39,'book',.29,.04)}
 archiveReturn(){this.hit(this.k.cover,.31,'book',.71,.04)}
 bookClosed(){this.hit(this.k.shut,.76,'book');this.hit(this.k.paper[0],.14,'book',.26)}
 parchmentMovement(n:number,_p:number){this.hit(this.k.cover,.64*n,'book',.33)}
 coverOpen(){this.hit(this.k.cover,.51,'book',.62)}
 leatherMovement(){this.hit(this.k.cover,.42,'book',.56,.15)}
 flexCover(v:number,fwd:boolean){this.hit(this.k.flex,.22+.27*v,'book',.49,fwd?.03:.09)}
 sealTouch(){this.hit('buff',.19,'book',.14)}
 page(_pan:number){
  const gen=this.generation,k=this.k
  const paper=this.pick(k.paper)
  let rubbing:Voice|undefined,flipped=false,done=false
  this.hit(k.rub,.24,'book',.123)
  const stop=()=>{this.stop(rubbing,.042);rubbing=undefined}
  return {friction:(v:number)=>{
   if(done||gen!==this.generation||flipped){stop();return}
   // Pointer deltas arrive less frequently than animation frames. Retain phase
   // between events but silence the rubbing immediately when movement pauses.
   if(v<.01){
    if(rubbing)track(rubbing.amp.gain,0,this.ctx!.currentTime,.014)
    return
   }
   if(!rubbing)rubbing=this.play(k.rub,'manuscript',.05,'book',{loop:true,fade:.025})
   if(rubbing){
    const t=this.ctx!.currentTime
    track(rubbing.amp.gain,.045+.19*v,t,.03)
    track(rubbing.source.playbackRate,.77+.28*v,t,.048)
   }
  },flip:(speed:number)=>{
   if(done||gen!==this.generation||flipped)return
   flipped=true;stop();this.hit(paper,.32+.29*speed,'book',.43-.11*speed)
  },settle:(n:number)=>{
   if(done||gen!==this.generation)return
   done=true;stop();this.hit(k.landing,.18+.23*n,'book',.21)
  },cancel:()=>{
   if(done)return
   done=true;stop();if(gen===this.generation)this.hit(k.rub,.19,'book',.19,.08)
  }}
 }
}
export const audio=new AudioEngine()
