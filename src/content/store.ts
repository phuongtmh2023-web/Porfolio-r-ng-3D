import {type Archive} from './archives'
import {hydrate} from '../portfolio/locale'
import {useSyncExternalStore} from 'react'
declare global{
 interface Window{
   treasureSnapshot?:{worker:string,paperWorker:string,assets:Record<string,string>,books:Archive[],media:Record<string,string>}
 }
}
export async function request(path:string,body?:object|Blob){
 const opts:RequestInit={cache:'no-store'}
 if(body){opts.method='POST';opts.headers={'Content-Type':body instanceof Blob?'image/png':'application/json','X-Manuscript':'1'}
 opts.body=body instanceof Blob?body:JSON.stringify(body)}
 const res=await fetch('/api/'+path,opts)
 if(res.status===401&&identity.owner)setIdentity({...identity,owner:false})
 if(!res.ok)throw new Error(({401:'Hãy đăng nhập lại.',403:'Không có quyền hoặc mã không hợp lệ.',409:'Bản này đã thay đổi. Hãy mở lại bản thảo.',413:'Dung lượng quá lớn.',422:'Kiểm tra lại dữ liệu, hình ảnh và liên kết.',429:'Vui lòng thử lại sau.'} as Record<number,string>)[res.status]||'Không thể kết nối kho bản thảo.')
 return res.json()
}
type Identity={pin?:boolean,hosted:boolean,activation?:boolean,signed:boolean,owner:boolean,configured:boolean}
let identity:Identity={hosted:false,signed:false,owner:false,configured:false}
const subs=new Set<()=>void>()
export function setIdentity(v:Identity){identity=v;subs.forEach(cb=>cb())}
export function useIdentity(){return useSyncExternalStore(fn=>{subs.add(fn);return ()=>{subs.delete(fn)}},()=>identity)}
export async function loadPublic(){
 const snapshot=window.treasureSnapshot
 if(location.protocol==='file:'&&!snapshot)return
 const data=snapshot||await request("shelf")
 if(!snapshot)setIdentity(data.identity)
 await hydrate(data.localized)
}
export function access(){window.dispatchEvent(new Event('archivist'))}
export async function imageUpload(file:File){
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>10*1024*1024)throw Error('Chọn ảnh PNG, JPEG hoặc WebP dưới 10 MB.')
 const img=await createImageBitmap(file)
 try{
  const c=document.createElement('canvas')
  for(const w of [1280,960,768,512,384]){
   const s=Math.min(1,w/Math.max(img.width,img.height))
   c.width=Math.max(1,Math.round(img.width*s));c.height=Math.max(1,Math.round(img.height*s))
   c.getContext('2d')!.drawImage(img,0,0,c.width,c.height)
   const blob=await new Promise<Blob|null>(r=>c.toBlob(r,'image/png'))
   if(blob&&blob.size<=1550000)return (await request('media',blob)).media as string
  }
  throw Error('Không thể tối ưu ảnh này.')
 }finally{img.close()}
}
