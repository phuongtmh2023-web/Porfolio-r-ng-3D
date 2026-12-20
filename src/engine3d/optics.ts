import type {Stage3D} from './stage'
import {BK} from './book'
const clamp=(v:number,r:number)=>Math.max(-r,Math.min(r,v))
export class Optics{
 currentZoom=1;targetZoom=1
 x=0;y=0;tx=0;ty=0
 private abort=new AbortController()
 private hand?:{id:number,x:number,y:number,tx:number,ty:number}
 private get st(){return this.stage}
 private get canvas(){return this.stage.book.canvas!}
 private get book(){return this.stage.book}
 active=false
 onTap?:(side:'left'|'right',u:number,y:number)=>void
 constructor(private stage:Stage3D){
  const c=this.canvas,opts={signal:this.abort.signal}
  c.addEventListener('wheel',e=>{
    if(!this.active||e.ctrlKey||!this.hit(e))return
    e.preventDefault();e.stopPropagation()
    const dy=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?600:1)
    this.zoom(this.targetZoom*Math.exp(-clamp(dy,180)*.00146),e.clientX,e.clientY)
  },{...opts,passive:false})
  c.addEventListener('pointerdown',e=>{
    if(!this.active||e.button||this.book.busy||!this.hit(e)||this.book.pointerDown(e))return
    this.hand={id:e.pointerId,x:e.clientX,y:e.clientY,tx:this.tx,ty:this.ty}
    c.setPointerCapture(e.pointerId)
  },opts)
  c.addEventListener('pointermove',e=>{
   const h=this.hand
   if(!this.active)return
   if(h&&h.id===e.pointerId){
    this.tx=h.tx+e.clientX-h.x;this.ty=h.ty+e.clientY-h.y;this.limit()
    c.style.cursor='grabbing'
   }else this.book.pointerMove(e)
  },opts)
  const end=(e:PointerEvent)=>{
    const h=this.hand
    if(!h){this.book.pointerUp(e);return}
    if(h.id!==e.pointerId)return
    this.hand=undefined;c.style.cursor='default'
    if(c.hasPointerCapture(e.pointerId))c.releasePointerCapture(e.pointerId)
    const pt=this.hit(e)
    if(pt&&Math.hypot(h.x-e.clientX,h.y-e.clientY)<6&&e.type==='pointerup'&&!this.book.busy)
     this.onTap?.(pt.x<0?'left':'right',pt.x<0?1+pt.x/BK.Wp:pt.x/BK.Wp,1400*(.5-pt.y/BK.Hp))
  }
  c.addEventListener('pointerup',end,opts);c.addEventListener('pointercancel',end,opts)
  c.addEventListener('pointerleave',()=>this.book.pointerLeave(),opts)
 }
 private hit(e:MouseEvent){
  const v=this.book.rayTo(e as PointerEvent)
  return v&&Math.abs(v.y)<BK.Hp*.53&&Math.abs(v.x)<BK.Wp*1.07&&(!this.book.single||v.x>=-.012)?v:null
 }
 zoom(z:number,x=innerWidth/2,y=innerHeight/2){
  if(!this.active)return
  const target=Math.max(1,Math.min(z,3)),r=target/this.targetZoom
  this.tx=r*this.tx+(1-r)*(x-innerWidth/2)
  this.ty=r*this.ty+(1-r)*(y-innerHeight/2)
  this.targetZoom=target;this.limit()
 }
 private limit(){
  const z=this.targetZoom
  this.tx=clamp(this.tx,(z-1)*innerWidth*.48);this.ty=clamp(this.ty,(z-1)*innerHeight*.46)
 }
 reset(hard=false){
  this.zoom(1);this.tx=this.ty=0;this.targetZoom=1
  if(hard){this.x=this.y=0;this.currentZoom=1;this.st.camera.zoom=1;this.hand=undefined}
 }
 tick(dt:number){
  this.limit()
  const ease=(v:number,t:number)=>Math.abs(t-v)<.001?t:v+(t-v)*(1-Math.exp(-dt*16))
  const old=[this.x,this.y,this.currentZoom]
  this.x=ease(this.x,this.tx);this.y=ease(this.y,this.ty);this.currentZoom=ease(this.currentZoom,this.targetZoom)
  this.st.camera.zoom=this.currentZoom
  if(this.active)this.book.resolutionFor(this.targetZoom)
  return this.x!==old[0]||this.y!==old[1]||this.currentZoom!==old[2]
 }
 dispose(){this.abort.abort()}
}
