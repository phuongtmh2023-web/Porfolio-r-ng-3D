import * as T from 'three'
import {encounter,Flyer,Marine,prepared,type Kind} from '../src/engine3d/wildlife'
import {audio} from '../src/engine/audio'
import {ocean} from '../src/engine/ocean'
import type {Spray} from '../src/engine3d/tide'
import {prepareAnaconda} from './anaconda'
import {humpbackRig,flightRig} from './anatomy'
import {breath} from './breath'
import {plumage} from './plumage'

const birds:Kind[]=['gull','tropic','eagle','pterosaur']
const arrival=[12,22,7,9,15.3]
const peak=[6,34.1,4.7,6,15.3]
type Uniforms=Record<string,T.IUniform>
export async function passage(world:number,scene:T.Scene,uniforms:Uniforms,spray:Spray,status?:HTMLOutputElement|null){
 const deck=status===undefined,offshore=deck?3.2:0
 const snake=world===1,whale=world===4
 const skins:Kind[]=whale?['whale','fin']:snake?['snake','tropic']:[birds[world]]
 while(!skins.every(prepared))await new Promise<void>(r=>setTimeout(r,15))
 const swimmer=snake||whale?new Marine(snake,uniforms,offshore):null
 const serpent=snake?await prepareAnaconda():null
 const bird=whale?null:new Flyer(birds[world],uniforms)
 const asset=serpent?.mesh??swimmer?.group
 const mist=whale?breath(scene):null
 const focus=new T.Vector3()
 let state=""
 if(asset)scene.add(asset)
 if(bird)scene.add(bird.group)
 for(const root of [bird?.group,asset]){
   if(!root||root===serpent?.mesh)continue
   root.traverse(o=>{
     if(!(o instanceof T.Mesh))return
     const old=o.material
     o.material=new T.MeshStandardMaterial({map:old.map,normalMap:old.normalMap,
       roughness:root===asset ? 0.4:0.79,side:T.DoubleSide})
     old.dispose()
   })
 }
 const flex=world===3?flightRig(bird!.group):bird?plumage(bird.group,world===2?'eagle':world===1?'tropic':'gull'):null
 const fins=whale?humpbackRig(swimmer!.group):null
 const spine=uniforms.spine.value as Float32Array
 const sample=new T.Vector3()
 const previous=new T.Vector3()
 const water=(x:number,z:number)=>ocean.height(x,z)
 let offset=0,last=-1,blow=-1,wake=-1
 function seek(){
   offset=peak[world]-ocean.seconds
   last=blow=wake=-1
   spray.clear()
 }
 function update(still=false){
   const age=deck?ocean.elapsed+arrival[world]:ocean.seconds+offset
   if(bird){
     bird.update(world,age,spray,-1e4,1e4,deck,still)
     const g=bird.group
     if(!deck){
       g.position.y*=.38
       if(world===0||world===1)g.position.x*=.63
     }
     flex?.(age)
     focus.copy(g.position)
   }
   uniforms.girth.value=0
   if(!swimmer||!asset){
     if(status)status.value=['Hải âu','','Đại bàng','Pteranodon'][world]
     return
   }
   const event=encounter(world,age)
   if(status)status.value=(snake?'Anaconda':'Cá voi')+' · '+event.t.toFixed(1)+' s'
   asset.visible=event.visible
   if(!event.visible){mist?.(event.t);last=-1;return}
   const points=swimmer.pose(event.t,event.travel)
   mist?.(event.t,points[16])
   if(serpent)serpent.pose(points,water,offshore)
   else{swimmer.bendDry();fins!()}
   const head=points[0]
   focus.copy(points[snake?7:22])
   // Use the deformed skin, not the guiding path, for the wake. The
   // snake has a nonlinear longitudinal UV layout around its head.
   const pos=serpent?.mesh.geometry.attributes.position
   const radius=snake?.194:.72
   for(let i=0;i<7;i++){
     const k=4*i,f=i/6
     if(pos){
       const row=Math.round(248*(f<.06?f/.24:.25+(f-.06)*.75/.94))*65
       sample.set((pos.getX(row)+pos.getX(row+32))*.5,(pos.getY(row)+pos.getY(row+32))*.5,
         (pos.getZ(row)+pos.getZ(row+32))*.5)
     }else sample.copy(points[Math.round(f*(points.length-1))])
     const r=radius*(i===6?.21:i===5?.52:i===0?.66:1)
     const gap=Math.abs(sample.y-ocean.height(sample.x,-sample.z))
     spine[k]=sample.x;spine[k+1]=-sample.z
     spine[k+2]=1-T.MathUtils.smoothstep(gap,.35*r,1.48*r)
     spine[k+3]=r
     if(spine[k+2]>0)uniforms.girth.value=radius
   }
   if(deck&&!still&&event.state!==state){
     state=event.state
     if(['BLOW','SURFACE','DIVE','ENTER_WATER'].includes(state))
       audio.environmentCue(state==='BLOW'?'spout':'swim',head.x,-head.z,snake?.58:1)
   }
   if(!still&&last>=0&&age>last&&age-wake>.28){
     const speed=Math.min(3,head.distanceTo(previous)/(age-last))
     for(const k of [0,8,16]){
       if(spine[k+2]<.18)continue
       const power=spine[k+2]*Math.min(1,speed*.92)
       if(power<.07)continue
       ocean.hit(spine[k],spine[k+1],(snake?.052:.145)*power)
       if(k===0||event.state==='DIVE'||event.state==='ENTER_WATER')
         spray.emit(spine[k],spine[k+1],(snake?.84:1.56)*power,snake?5:14)
     }
     wake=age
   }
   if(!still&&whale&&event.state==='BLOW'&&age-blow>.065){
     const p=points[16]
     spray.emit(p.x,-p.z,5.75-(event.t-15)*1.65,19,-.28,p.y+.62)
     blow=age
   }
   previous.copy(head);last=age
 }
 return {seek,focus,update}
}
