import {frame as nextFrame,cancel as cancelFrame} from '../engine/clock'
import {useEffect,useState} from 'react'
import type {Director} from '../engine/director'
type Q='ultra'|'high'|'balanced'|'performance'|'mobile'
export function Debug({dir,profile,visible,adjust}:{dir:Director,profile:Q|'auto',visible:boolean,adjust:(q:Q)=>void}){
 const [stats,show]=useState('')
 useEffect(()=>{
   const tiers:Q[]=['mobile','performance','balanced','high','ultra']
   let trend=0,last=performance.now(),start=last,prev=dir.phase,frames:number[]=[],timer=0
   let planned:Q|undefined,cool=0
   const sample=(now:number)=>{
     timer=nextFrame(sample)
     const dt=now-last
     last=now
     if(document.hidden||previousChanged()){start=now;frames=[];return}
     if(dt>0)frames.push(dt)
     if(now-start<1250||frames.length<5)return
     const s=dir.stage,q=s.quality,r=s.renderer,a=frames.sort((a,b)=>a-b)
     const fps=1000*a.length/a.reduce((x,y)=>x+y,0),median=a[Math.floor(a.length*.5)],p95=a[Math.floor(a.length*.95)]
     const idx=tiers.indexOf(q)
     if(profile==='auto'&&dir.phase!=='idle'&&dir.phase!=='reading'&&now>cool){
       const pressured=(performance as any).memory?.usedJSHeapSize>(performance as any).memory?.jsHeapSizeLimit*.78
       const sign=median>34||p95>73||pressured?-1:median<18&&p95<23?1:0
       trend=sign===Math.sign(trend)?trend+sign:sign
       if(Math.abs(trend)>=3){planned=tiers[Math.max(0,Math.min(r.capabilities.maxTextureSize<4096?2:4,idx+sign))];trend=0}
     }
     if(planned&&dir.phase==='idle'&&!dir.book.busy&&now>cool){adjust(planned);cool=now+22000;planned=undefined}
     if(visible)show(['Chrome · '+dir.phase+' · '+profile+' / '+q,'CSS '+innerWidth+' × '+innerHeight+'  DPR '+devicePixelRatio,'WebGL '+r.domElement.width+' × '+r.domElement.height,'rAF '+fps.toFixed(1)+' FPS  >50 ms '+a.filter(x=>x>50).length,'P50 '+median.toFixed(1)+' ms  P95 '+p95.toFixed(1)+' ms','Draw '+r.info.render.calls+'  Tex '+r.info.memory.textures].join('\n'))
     frames=[];start=now
   }
   function previousChanged(){const p=prev;prev=dir.phase;return p!==prev}
   timer=nextFrame(sample);return ()=>cancelFrame(timer)
 },[dir,profile,visible,adjust])
 return visible?<output className="debug">{stats||'Đang đo…'}</output>:null
}
