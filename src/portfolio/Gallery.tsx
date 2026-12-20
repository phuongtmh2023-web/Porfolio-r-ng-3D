import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {events,type Lang} from './content'
import {retryURL} from './thumbnails'
import {language} from './locale'
import {ARCHIVES} from '../content/archives'
export type Shot={eventId:string,index:number}
const url=(src:string)=>window.treasureSnapshot?.assets[src]??src
export function Gallery({shot,lang,onExit}:{shot:Shot,lang:Lang,onExit:()=>void}){
 const ref=useRef<HTMLDialogElement>(null)
 const album=events.find(e=>e.eventId===shot.eventId)!
 const [index,change]=useState(shot.index)
 const [attempt,retry]=useState(0)
 const [status,set]=useState('loading')
 const {gallery}=album
 const image=gallery[index],n=gallery.length,vi=lang==='vi',label=image.caption[lang]
 const step=(d:number)=>{retry(0);set('loading');change(i=>(i+n+d)%n)}
 const title=ARCHIVES.find(a=>a.id===album.archiveId)?.pages.find(p=>p.id===album.eventId)?.title||album.content[lang].title
 useLayoutEffect(()=>{
   const el=ref.current!,trigger=document.activeElement as HTMLElement|null
   el.showModal();el.querySelector('button')?.focus({preventScroll:true})
   return ()=>{el.close();if(trigger?.isConnected)trigger.focus({preventScroll:true})}
 },[])
 useEffect(()=>{
   if(status==='retrying'){
     const id=setTimeout(()=>{retry(a=>a+1);set('loading')},attempt?850:300)
     return ()=>clearTimeout(id)
   }
   if(status!=='loaded'||window.treasureSnapshot||matchMedia('(pointer:coarse)').matches)return
   const pre=new Image();pre.fetchPriority='low';pre.src=gallery[(index+1)%n].full
 },[status,attempt,index,gallery,n])
 return <dialog className="album-dialog" ref={ref} aria-labelledby="photo-title"
   onCancel={e=>{e.preventDefault();onExit()}}
   onKeyDown={e=>{
    e.stopPropagation()
    if(e.key==='Escape'){e.preventDefault();onExit()}
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();step(e.key==='ArrowLeft'?-1:1)}
    if(e.key==='Tab'){
      const b=Array.from(ref.current!.querySelectorAll('button'))
      const x=b.indexOf(document.activeElement as HTMLButtonElement)
      if((x===0&&e.shiftKey)||(x===b.length-1&&!e.shiftKey)){e.preventDefault();b[e.shiftKey?b.length-1:0].focus()}
    }
   }}>
   <header><h2 id="photo-title">{title}</h2><button onClick={language} data-testid="gallery-lang">{vi?'VI / EN':'EN / VI'}</button><button onClick={onExit} aria-label={vi?'Đóng ảnh':'Close image'}>✕</button></header>
   <div className="album-frame">
    {(status==='loading'||status==='retrying')&&<span role="status">{vi?'Đang tải ảnh…':'Loading image…'}</span>}
    {status==='error'?<button onClick={()=>{retry(x=>x+1);set('loading')}}>{vi?'Thử tải lại':'Try again'}</button>:
      <img key={image.imageId+attempt} src={retryURL(url(image.full),attempt)} alt={label} onError={()=>set(attempt<2&&!window.treasureSnapshot?'retrying':'error')} onLoad={()=>set('loaded')} style={{visibility:status==='loaded'?'visible':'hidden'}}/>}
   </div>
   <footer><button onClick={()=>step(-1)}>{vi?'Trước':'Previous'}</button><p aria-live="polite">{label}<small>{index+1} / {n}</small></p><button onClick={()=>step(1)}>{vi?'Sau':'Next'}</button></footer>
 </dialog>
}