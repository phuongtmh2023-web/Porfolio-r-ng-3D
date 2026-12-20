// Both the scenic canvas and the actual 3D rim light follow the same clock.
// Nothing here drives the physics or delays a transition.
type Moment='wake'|'lid'|'reveal'|'paper'|'return'
const at:Record<Moment,number>={wake:-20,lid:-20,reveal:-20,paper:-20,return:-20}
let active=-1
export function respond(i:number,what:Moment,still:boolean){
 if(what==='wake'||i!==active)resetResponse()
 if(still||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return
 active=i;at[what]=performance.now()*.001
 if(what==='paper'){
   const host=document.querySelector<HTMLElement>('[data-paper-air]')
   if(!host)return
   host.replaceChildren()
   // Fibres leave the fore-edge in two small groups. No sparkle on the text.
   for(let k=0;k<13;k++){
     const p=document.createElement('i'),s=k%2?1:-1
     p.style.cssText='position:absolute;left:'+(50+s*(12+Math.random()*8))+'%;top:'+(26+Math.random()*39)+'%;background:#efd4aa;width:'+(1+Math.random()*1.4)+'px;height:1px;opacity:0'
     host.appendChild(p)
     const a=p.animate([{opacity:0,transform:'translate(0,0)'},{opacity:.52,offset:.23},{opacity:0,transform:'translate('+s*(25+Math.random()*43)+'px,-'+(14+Math.random()*54)+'px) rotate(145deg)'}],
       {delay:150+Math.random()*490,duration:850+Math.random()*990,easing:'ease-out'})
     a.onfinish=()=>p.remove()
   }
 }
}
export function resetResponse(){
 active=-1
 for(const k of Object.keys(at) as Moment[])at[k]=-20
 document.querySelector('[data-paper-air]')?.replaceChildren()
}
function pulse(x:number,d:number){
 return x<=0||x>=d?0:Math.sin(Math.PI*x/d)**2
}
export function wake(i:number,t:number){
 return active===i?pulse(t-at.lid,2.18)+pulse(t-at.wake,.94)*.35+pulse(t-at.return,1.65)*.28:0
}
export function reflected(i:number,t:number){
 return active===i?pulse(t-at.reveal,2.4)+pulse(t-at.paper,1.13):0
}
export function weatherAccent(i:number,t:number){
 switch(i){
 case 0:return .018*Math.sin(6.1*t)+.013*Math.cos(9.2*t)
 case 1:return .031*Math.sin(.73*t)+.013*Math.cos(1.91*t)
 case 2:return .034*Math.sin(.56*t)
 case 3:return .035*Math.sin(3.4*t)+.019*Math.cos(7.23*t)
 default:return .065*Math.max(0,Math.sin(.585*t+.32))**13
 }
}
