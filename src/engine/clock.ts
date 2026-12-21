// One browser frame for the deck, scenery, camera, reader and instrumentation.
// One-shot callbacks, like requestAnimationFrame, can cancel each other.
type Tick=(ms:number)=>void
let pending=new Map<number,Tick>(),running=new Map<number,Tick>()
let id=0,handle=0
function tick(now:number){
 handle=0
 const next=running;running=pending;pending=next
 try{
   for(const run of running.values()){
     try{run(now)}catch(e){queueMicrotask(()=>{throw e})}
   }
 }finally{running.clear()}
}
export function frame(run:Tick){
 if(!handle)handle=requestAnimationFrame(tick)
 pending.set(++id,run);return id
}
export function cancel(id:number){pending.delete(id);running.delete(id)}
