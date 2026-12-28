import {stock,unpackStock,type StockRequest} from './stock'
type Job={key:string,promise:Promise<ImageData[]|null>,abort:()=>void}

// Only immutable textures enter this cache. Text, CMS edits and selected pages
// remain in the original live book. Two sets use at most ~19 MiB at high quality.
export class StockCache{
 private jobs:Job[]=[]
 private closed=false
 private queue(options:StockRequest){
   const key=JSON.stringify([options.world,options.width,options.burn])
   const current=this.jobs.find(j=>j.key===key)
   if(current){
     this.jobs=this.jobs.filter(j=>j!==current);this.jobs.push(current)
     return current
   }
   if(this.jobs.length>=2)this.jobs.shift()!.abort()
   let abort=()=>{}
   const promise=new Promise<ImageData[]|null>(resolve=>{
     if(this.closed||typeof OffscreenCanvas==='undefined'){resolve(null);return}
     let w:Worker|undefined
     const finish=(data:ImageData[]|null)=>{w?.terminate();w=undefined;resolve(data)}
     abort=()=>finish(null)
     try{
       w=window.treasureSnapshot?new Worker(window.treasureSnapshot.paperWorker):
          new Worker(new URL('./paper.worker.ts',import.meta.url),{type:'module'})
       w.onerror=e=>{e.preventDefault();abort()}
       w.onmessageerror=abort
       w.onmessage=e=>finish(e.data)
       w.postMessage(options)
     }catch{abort()}
   })
   const job={key,promise,abort}
   this.jobs.push(job)
   return job
 }
 warm(options:StockRequest){if(!this.closed)this.queue(options)}
 async get(options:StockRequest,current:()=>boolean){
   const images=await this.queue(options).promise
   if(this.closed||!current())return
   return images?unpackStock(images):stock(options)
 }
 dispose(){this.closed=true;for(const j of this.jobs)j.abort();this.jobs=[]}
}
