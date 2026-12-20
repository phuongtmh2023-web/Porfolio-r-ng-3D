import {useEffect,useState,useRef,useCallback} from 'react'
import {ARCHIVES} from './content/archives'
import {useLanguage,language} from './portfolio/locale'
import {address,slugs,type Lang} from './portfolio/content'
import {Quick} from './portfolio/Quick'
import {Gallery,type Shot} from './portfolio/Gallery'
import App from './App'
import './portfolio/exhibit.css'

type Route={mode:'home'|'book'|'quick',world:number,page:string}
export type Controls = {lang:Lang,route:Route,go:(world:number,page?:string)=>void,open:(world:number,page?:string)=>void,home:()=>void,photo:(eventId:string,index:number)=>void,position:(id:string)=>void}
const parse=():Route=>{
 const parts=location.hash.slice(1).split('/')
 const book=parts[0]==='book'
 if(book)parts.shift()
 const idx=slugs.findIndex((s,i)=>s===parts[0]||ARCHIVES[i].id===parts[0])
 const page=idx>=0&&ARCHIVES[idx].pages.some(p=>p.id===parts[1])?parts[1]:''
 return {world:Math.max(0,idx),mode:idx<0?'home':book?'book':'quick',page}
}
export function Portfolio({can}:{can:boolean}){
 const [route,setRoute]=useState(parse),lang=useLanguage()
 const [shot,show]=useState<Shot|null>(null)
 const trigger=useRef<HTMLElement|null>(null)
 const activeShot=useRef(false)
 const back=useCallback(()=>{activeShot.current=false;show(null);setRoute(parse())},[])
 useEffect(()=>{
   window.addEventListener('popstate',back)
   const esc=(e:KeyboardEvent)=>{
    if(!e.defaultPrevented&&e.key==='Escape'&&route.mode==='quick'&&!activeShot.current)home()
   }
   window.addEventListener('keydown',esc)
   return ()=>{window.removeEventListener('popstate',back);window.removeEventListener('keydown',esc)}
 },[back,route])
 const navigate=useCallback((hash:string)=>{
  if(!location.hash)trigger.current=document.activeElement as HTMLElement
  if(hash!==location.hash)history.pushState(null,'',hash)
  setRoute(parse())
 },[])
 const go=useCallback((world:number,page='')=>navigate(address(world,page)),[navigate])
 const open=useCallback((world:number,page='')=>navigate('#book/'+address(world,page).slice(1)),[navigate])
 const home=useCallback(()=>{
  history.replaceState(null,'',location.pathname+location.search)
  setRoute(parse())
  requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}))
 },[])
 const position=useCallback((id:string)=>{
   if(route.mode!=='book'||!location.hash.startsWith('#book/'))return
   history.replaceState(null,'','#book/'+address(route.world,id).slice(1))
 },[route.mode,route.world])
 const photo=useCallback((eventId:string,index:number)=>{
   activeShot.current=true;history.pushState({album:true},'',location.href);show({eventId,index})
 },[])
 const dismiss=()=>{activeShot.current=false;show(null);if(history.state?.album)history.back()}
 // A direct link to the quick reader should never build an invisible WebGL scene.
 const [started,start]=useState(route.mode!=='quick')
 useEffect(()=>{if(route.mode!=='quick')start(true)},[route.mode])
 const quick=route.mode==='quick'||!can
 return <>
  {can&&(started||!quick)&&<App {...{lang,route,go,open,home,photo,position}}/>}
  {quick&&<Quick lang={lang} world={route.world} page={route.page} go={go} photo={photo} close={home} language={language}
     open3d={can?()=>open(route.world,route.page):undefined} archives={ARCHIVES}/>}
  {shot&&<Gallery lang={lang} shot={shot} onExit={dismiss}/>}
 </>
}