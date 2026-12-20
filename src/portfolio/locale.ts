import {install, type Archive} from '../content/archives'
import {books, type Lang} from './content'
import {illustrations} from '../engine/ink'
import {useSyncExternalStore} from 'react'
let lang:Lang='vi'
try {if(localStorage.getItem('portfolio.lang')==='en')lang='en'} catch {}
document.documentElement.lang=lang
let shelves={vi:books('vi'),en:books('en')}
const callbacks=new Set<()=>void>()
export const current=()=>lang
export const useLanguage=()=>useSyncExternalStore(fn=>{callbacks.add(fn);return ()=>{callbacks.delete(fn)}},current)
function activate(){
 document.documentElement.lang=lang
 shelves[lang].forEach((a,i)=>install(i,a))
 document.title='Trần Minh Phương · '+(lang==='vi'?'Điều phối sự kiện':'Event Coordinator')+' · The Lost Treasures'
}
export async function hydrate(layers?:{vi:Archive[],en:Archive[]}){
 for(const key of ['vi','en'] as const){
  for(const a of layers?.[key]||[])if(shelves[key][a.worldIdx]?.id===a.id)shelves[key][a.worldIdx]=a
 }
 activate()

}
let switching=false
export async function language(){
 if(switching)return
 switching=true
 const next=lang==='vi'?'en':'vi'
 try{
  // Rehydrate just the visible book if its localized CMS images differ.
  if(location.hash.startsWith('#book/')){
   const world=Number(document.querySelector('canvas[data-hero]')?.getAttribute('data-hero'))
   if(shelves[next][world])await illustrations(shelves[next][world])
  }
  lang=next;activate()
  try{localStorage.setItem('portfolio.lang',lang)}catch{}
  callbacks.forEach(cb=>cb())
 }finally{switching=false}
}
export function revise(i:number,book:Archive){
 shelves[lang][i]=structuredClone(book);install(i,shelves[lang][i])
}
