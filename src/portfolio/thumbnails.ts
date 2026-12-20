// Shared by the 3D page compositor and quick reader. No album network
// request on the landing page, language change or standalone file.
declare const __ALBUM_PACK__: {fileName:string, ranges:Record<string,[number,number]>, size:number, digest:string}
type Sources=Record<string,string>
let ready:Sources|undefined
let pending:Promise<Sources>|undefined

async function acquire():Promise<Sources> {
  const {fileName,ranges,size,digest}=__ALBUM_PACK__
  for(let attempt=0;attempt<2;attempt++){
    try{
      const res=await fetch(fileName+(attempt?'?retry=1':''),{
        cache:attempt?'reload':'default',signal:AbortSignal.timeout(10000)
      })
      if(!res.ok)throw Error('Gallery '+res.status)
      const buffer=await res.arrayBuffer()
      if(buffer.byteLength!==size)throw Error('Truncated gallery')
      if(crypto.subtle){
        const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',buffer))
        if(Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('')!==digest)throw Error('Invalid gallery')
      }
      // URLs belong to this document and are reused across both readers and languages.
      const pack=new Blob([buffer])
      const sources:Sources={}
      for(const [path,[start,end]] of Object.entries(ranges))
        sources[path]=URL.createObjectURL(pack.slice(start,end,'image/webp'))
      return ready=sources
    }catch(error){
      if(attempt)throw error
      await new Promise(resolve=>setTimeout(resolve,300))
    }
  }
  throw Error('Unavailable gallery')
}
export function thumbnail(path:string){return window.treasureSnapshot?.assets[path]??ready?.[path]}
export async function resolveThumb(path:string){
  const src=thumbnail(path)
  if(src)return src
  if(typeof __ALBUM_PACK__==='undefined')return path
  pending??=acquire().finally(()=>{pending=undefined})
  try{return (await pending)[path]??path}
  catch{return path} // Independent originals remain usable during a cache outage.
}
export function retryURL(src:string,attempt:number){
  return attempt&&!window.treasureSnapshot?src+'?retry='+attempt:src
}
