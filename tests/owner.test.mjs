import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {serve} from '../serve.mjs'

test('Owner can edit, publish and log out without exposing drafts or mixing VI/EN',async()=>{
 const tmp=mkdtempSync(join(tmpdir(),'owner-test-'))
 const server=await serve(0,tmp)
 const origin='http://127.0.0.1:'+server.address().port
 let cookie=''
 const call=(route,payload,anonymous=false)=>fetch(origin+'/api/'+route,{
   headers:{origin,'X-Manuscript':'1','Content-Type':'application/json',cookie:anonymous?'':cookie},
   ...(payload?{method:'POST',body:JSON.stringify(payload)}:{})
 })
 const shelf=async()=>await (await call('shelf',null,true)).json()
 try{
   assert.equal((await call('book/0?lang=vi')).status,401)
   const login=await call('login',{key:readFileSync(join(tmp,'Owner.txt'),'utf8')})
   assert.equal(login.status,200)
   cookie=login.headers.get('set-cookie').split(';')[0]
   assert.equal((await login.json()).owner,true)
   for(const lang of ['vi','en']){
     const route='book/0?lang='+lang
     const document={title:lang,subtitle:'test',pages:[{id:'a',title:'Edit',blocks:[{id:'b',t:'p',text:'Test '+lang}]}]}
     const data={document,action:'draft',head:0}
     const r=await call(route,data)
     assert.equal(r.status,200)
     const {head,kind}=await r.json()
     assert.equal(kind,'draft')
     assert.equal((await shelf()).localized[lang].length,0)
     assert.equal((await call(route,data)).status,409)
     const published=await call(route,{document,action:'publish',head})
     assert.equal((await published.json()).history.length,2)
   }
   const view=await shelf()
   assert.equal(view.identity.owner,false)
   for(const lang of ['vi','en'])assert.equal(view.localized[lang][0].pages[0].blocks[0].text,'Test '+lang)
   assert.equal((await call('logout',{})).status,200)
   assert.equal((await call('book/0?lang=vi')).status,401)
 }finally{
   server.closeAllConnections()
   await new Promise(resolve=>server.close(resolve))
   rmSync(tmp,{recursive:true,force:true})
 }
})
