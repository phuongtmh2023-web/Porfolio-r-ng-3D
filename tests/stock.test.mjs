import test from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'

test('Equivalent warm/read stock requests share one job, and dimensions or burn still separate them',async()=>{
 const {outputFiles}=await build({entryPoints:['src/engine3d/stockCache.ts'],write:false,bundle:true,format:'esm',platform:'browser'})
 const {StockCache}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))
 const cache=new StockCache()
 const a={world:1,burn:false,width:512}
 cache.warm(a)
 const first=cache.jobs[0]
 await cache.get({world:1,width:512,burn:false},()=>false)
 assert.equal(cache.jobs.length,1)
 assert.equal(first,cache.jobs[0])
 cache.warm({...a,width:768})
 assert.equal(cache.jobs.length,2)
 cache.warm({...a,burn:true})
 assert.equal(cache.jobs.length,2)
 assert.ok(!cache.jobs.includes(first))
 cache.dispose()
 assert.equal(cache.jobs.length,0)
})
