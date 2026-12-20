import {cleaned} from './png.js'
import {seed} from '../src/content/archives.ts'
import albums from '../src/portfolio/albums.json'
const staticGalleries=new Set(Object.keys(albums))
const shelfLink=/^#(?:about|experience|events|projects|contact)(?:\/[a-zA-Z0-9_-]{1,85})?$/
// The private local adapter only bootstraps migrations 0000 and 0001.
// Hosted deployments apply 0002 through the normal migrations folder.
const initialized=new WeakSet()
async function localSchema(db){
 if(initialized.has(db))return
 await db.prepare("CREATE TABLE IF NOT EXISTS localized_versions (id INTEGER PRIMARY KEY AUTOINCREMENT, realm INTEGER NOT NULL CHECK (realm BETWEEN 10 AND 14 OR realm BETWEEN 20 AND 24), kind TEXT NOT NULL CHECK (kind IN ('draft','publish')), doc TEXT NOT NULL, at INTEGER NOT NULL)").run()
 await db.prepare("CREATE INDEX IF NOT EXISTS by_language_archive ON localized_versions(realm,kind,id)").run()
 initialized.add(db)
}
const headers={'cache-control':'private, no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'}
const reply=(obj,status=200,extra={})=>Response.json(obj,{status,headers:{...headers,...extra}})
const check=(ok,code=422)=>{if(!ok)throw new Response(null,{status:code,headers})}
const digest=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))),x=>x.toString(16).padStart(2,'0')).join('')
// The verifier lives in the hosting secret store, never in a client bundle.
async function verifyPin(value,verifier){
 if(typeof value!=='string'||!/^\d{6}$/.test(value)||!/^[0-9a-f]{32}:[0-9a-f]{64}$/.test(verifier))return false
 const [salt,expected]=verifier.split(':')
 const encoder=new TextEncoder()
 const secret=await crypto.subtle.importKey('raw',encoder.encode(value),'PBKDF2',false,['deriveBits'])
 const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:encoder.encode(salt),iterations:100000},secret,256)
 const bytes=new Uint8Array(bits)
 let difference=0
 for(let i=0;i<bytes.length;i++)difference|=bytes[i]^Number.parseInt(expected.slice(i*2,i*2+2),16)
 return difference===0
}
const safeID=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,85}$/.test(id)&&!['toc','cover','blank','endpaper','colophon'].includes(id)
function text(x,max=2800){
 check(typeof x==='string'&&x.length<=max&&!x.includes('\u0000'))
 return x.normalize('NFC')
}
function clean(doc,n,localized){
 const ids=new Set()
 const id=v=>{check(safeID(v)&&!ids.has(v));ids.add(v);return v}
 const block=b=>{
  const t=b.t,meta={t,id:id(b.id)}
  if(['note','p','quote','h'].includes(t))return {...meta,text:text(b.text)}
  if(t==='sep')return meta
  if(t==='image'){check(safeID(b.media));return {...meta,media:b.media,text:text(b.text,340)}}
  if(t==='link'){
    const href=text(b.href||'',1024).trim()
    const contactPhone=localized&&n===4&&/^tel:\+[1-9]\d{7,14}$/.test(href)
    if(href&&!contactPhone&&!(localized&&shelfLink.test(href)))check(/^(https?:\/\/|mailto:)/i.test(href)&&['https:','http:','mailto:'].includes(new URL(href).protocol))
    return {...meta,href,label:text(b.label,110),value:text(b.value,420)}
  }
  if(t==='ul'){check(Array.isArray(b.items)&&b.items.length<=64);return {...meta,items:b.items.map(x=>text(x,700))}}
  check(t==='kv'&&Array.isArray(b.rows)&&b.rows.length<=50)
  return {...meta,rows:b.rows.map(r=>{check(Array.isArray(r)&&r.length===2);return [text(r[0],140),text(r[1],1200)]})}
 }
 check(Array.isArray(doc.pages)&&doc.pages.length>0&&doc.pages.length<=96&&doc.title.trim())
 const pages=doc.pages.map(p=>{
  check(p.title.trim()&&Array.isArray(p.blocks)&&p.blocks.length<=60)
  return {id:id(p.id),project:p.project===true,title:text(p.title,110),chapter:text(p.chapter||'',90),blocks:p.blocks.map(block)}
 })
 return {...seed[n],title:text(doc.title,70),subtitle:text(doc.subtitle,100),pages}
}
function pictures(a){return [...new Set(a.pages.flatMap(p=>p.blocks.filter(b=>b.t==='image').map(b=>b.media)))]}
async function read(request,max){
 check(Number(request.headers.get('content-length')||0)<=max,413)
 const stream=request.body?.getReader()
 check(stream)
 let count=0,pieces=[]
 while(true){
   const {done,value}=await stream.read()
   if(done)break
   count+=value.length;check(count<=max,413);pieces.push(value)
 }
 return new Blob(pieces).arrayBuffer()
}
const parse=async(r,max=170000)=>{
 check(r.headers.get('content-type')==='application/json')
 try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await read(r,max)))}catch(e){if(e instanceof Response)throw e;check(false)}
}
export async function api(req,env,local=false){
 const url=new URL(req.url),route=url.pathname.slice(5)
 const q=(sql,...values)=>values.length?env.DB.prepare(sql).bind(...values):env.DB.prepare(sql)
 const all=async(sql,...args)=>(await q(sql,...args).all()).results
 const now=Date.now(),post=req.method==='POST'
 const subject=local?'local-owner':req.headers.get('oai-authenticated-user-id')
 const token=req.headers.get('cookie')?.match(/(?:^|;\s*)lt_auth=([a-f0-9-]{72})(?:;|$)/)?.[1]
 const session=token?await digest(token):''
 const cookie=(v,age)=>({'Set-Cookie':'lt_auth='+v+'; Path=/; SameSite=Strict; HttpOnly; Max-Age='+age+(local?'':'; Secure')})
 try{
   check(post||req.method==='GET',405)
   if(post)check(req.headers.get('origin')===url.origin&&req.headers.get('x-manuscript')==='1',403)
   const owner=!!(subject&&session&&await q('SELECT 1 AS ok FROM credentials JOIN proprietor USING(subject) WHERE digest=? AND expires>? AND subject=? AND proprietor.id=1',session,now,subject).first())
   const proprietor=subject&&(route==='shelf'||route==='login')?await q('SELECT subject FROM proprietor WHERE id=1').first():null
   const pin=!!env.OWNER_PIN_HASH
   const identity={owner,pin,hosted:!local,signed:!!subject,configured:pin||!!env.OWNER_HASH||!!proprietor,activation:!!subject&&(pin||local||!proprietor)}
   const published=async()=>{
    if(local)await localSchema(env.DB)
    const docs=await all("SELECT doc FROM versions WHERE id IN (SELECT MAX(id) FROM versions WHERE kind='publish' GROUP BY realm)")
    const books=seed.slice(),localized={vi:[],en:[]}
    for(const row of docs){const a=JSON.parse(row.doc);books[a.worldIdx]=a}
    // Compact overrides only. The localized defaults and personal contact
    // details are supplied by the client, never imported as worker seeds.
    let translations
    try{
     translations=await all("SELECT realm,doc FROM localized_versions WHERE id IN (SELECT MAX(id) FROM localized_versions WHERE kind='publish' GROUP BY realm) ORDER BY realm")
    }catch(e){
     // Only allow the read-only seed during an initial migration handoff.
     if(!String(e).includes('no such table: localized_versions'))throw e
     translations=[]
    }
    for(const row of translations)localized[row.realm<20?'vi':'en'].push(JSON.parse(row.doc))
    return {books,localized}
   }
   if(route==='shelf'&&!post)return reply({identity,...await published()})
   if(route==='login'&&post){
    check(subject,403)
    const payload=await parse(req,512)
    const actor=await digest(subject)
    // Only a trusted provider subject can attempt activation online.
    const wait=600000
    await q('DELETE FROM login_attempts WHERE started<=?',now-wait).run()
    const reserved=await q('INSERT INTO login_attempts(actor,started,attempts) VALUES (?,?,1) ON CONFLICT(actor) DO UPDATE SET attempts=attempts+1 WHERE attempts<5',actor,now).run()
    check(reserved.meta.changes===1,429)
    if(pin){
      check(!proprietor||proprietor.subject===subject,403)
      check(await verifyPin(payload?.key,env.OWNER_PIN_HASH),403)
      if(!proprietor)await q('INSERT OR IGNORE INTO proprietor(id,subject,created) VALUES(1,?,?)',subject,now).run()
    }else if(local||!proprietor){
      const key=payload?.key
      check(typeof key==='string'&&env.OWNER_HASH&&await digest(key.trim())===env.OWNER_HASH,403)
      await q('INSERT OR IGNORE INTO proprietor(id,subject,created) VALUES(1,?,?)',subject,now).run()
    }else{
      check(payload?.provider===true,403)
    }
    check(await q('SELECT id FROM proprietor WHERE id=1 AND subject=?',subject).first(),403)
    await q('DELETE FROM login_attempts WHERE actor=?',actor).run()
    const raw=crypto.randomUUID()+crypto.randomUUID()
    await env.DB.batch([q('DELETE FROM credentials WHERE expires<=?',now),q('INSERT INTO credentials VALUES(?,?,?)',await digest(raw),subject,now+3600000*8)])
    return reply({...identity,owner:true,activation:pin||local},200,cookie(raw,28800))
   }
   if(route==='logout'&&post){
    if(owner)await q('DELETE FROM credentials WHERE digest=?',session).run()
    return reply({owner:false},200,cookie('',0))
   }
   if(route.startsWith('media/')&&!post){
    const id=route.slice(6);check(safeID(id),404)
    if(!owner){
     const {books,localized}=await published()
     check(!staticGalleries.has(id)&&[...books,...localized.vi,...localized.en].some(a=>pictures(a).includes(id)),404)
    }
    const raw=await env.BUCKET.get(id);check(raw,404)
    return new Response(raw.body,{headers:{...headers,'content-type':'image/png','Content-Security-Policy':"default-src 'none'"}})
   }
   check(owner,401)
   if(route==='media'&&post){
    check(req.headers.get('content-type')==='image/png')
    const payload=await read(req,1550000)
    let data
    try{data=await cleaned(payload)}catch{check(false)}
    const used=(await q('SELECT COALESCE(SUM(bytes),0) AS total FROM images').first()).total
    check(used+data.byteLength<=128*1024*1024,413)
    const id=crypto.randomUUID()
    await env.BUCKET.put(id,data)
    await q('INSERT INTO images VALUES (?,?,?)',id,data.byteLength,now).run()
    return reply({media:id})
   }
   if(route==='export'&&!post){
    const {books,localized}=await published()
    const versions=await all('SELECT id,realm,kind,doc,at FROM versions ORDER BY id')
    const localizedVersions=await all('SELECT id,realm,kind,doc,at FROM localized_versions ORDER BY id')
    const unpack=v=>({...v,doc:JSON.parse(v.doc)})
    return reply({published:books,localized,versions:versions.map(unpack),localizedVersions:localizedVersions.map(unpack),images:await all('SELECT id,bytes,at FROM images')},200,{'content-disposition':'attachment; filename=manuscripts.json'})
   }
   const m=route.match(/^book\/([0-4])(?:\/(seed|\d+))?$/)
   check(m,404)
   const n=+m[1],revision=m[2]
   const langs=url.searchParams.getAll('lang')
   check(langs.length===0||(langs.length===1&&['vi','en'].includes(langs[0])),400)
   const lang=langs[0]
   if(lang&&local)await localSchema(env.DB)
   // Neither SQL identifier comes from the request. Realm and revision are
   // always bound together. The five world IDs in documents remain 0–4.
   const table=lang?'localized_versions':'versions'
   const realm=n+(lang==='vi'?10:lang==='en'?20:0)
   const fallback=lang?null:seed[n]
   if(revision&&!post){
    if(revision==='seed')return reply({document:fallback})
    const row=await q('SELECT doc FROM '+table+' WHERE id=? AND realm=?',+revision,realm).first()
    check(row,404);return reply({document:JSON.parse(row.doc)})
   }
   if(post){
    check(!revision)
    const {document,action,head}=await parse(req)
    check(['draft','publish'].includes(action)&&Number.isSafeInteger(head))
    let a
    try{a=clean(document,n,!!lang)}catch{check(false)}
    const refs=pictures(a);check(refs.length<=60)
    const uploads=refs.filter(key=>!lang||!staticGalleries.has(key))
    if(uploads.length)check((await all('SELECT id FROM images WHERE id IN ('+uploads.map(()=>'?').join(',')+')',...uploads)).length===uploads.length)
    const result=await q('INSERT INTO '+table+'(realm,kind,doc,at) SELECT ?,?,?,? WHERE ?=(SELECT COALESCE(MAX(id),0) FROM '+table+' WHERE realm=?)',realm,action,JSON.stringify(a),now,head,realm).run()
    check(result.meta.changes===1,409)
    await q("DELETE FROM "+table+" WHERE realm=? AND id NOT IN (SELECT id FROM "+table+" WHERE realm=? ORDER BY id DESC LIMIT 30) AND id<>COALESCE((SELECT MAX(id) FROM "+table+" WHERE realm=? AND kind='publish'),0)",realm,realm,realm).run()
   }
   const history=await all('SELECT id,at,kind FROM '+table+' WHERE realm=? ORDER BY id DESC',realm)
   const row=await q('SELECT doc FROM '+table+' WHERE realm=? ORDER BY id DESC LIMIT 1',realm).first()
   return reply({history,head:history[0]?.id||0,kind:history[0]?.kind||'seed',document:row?JSON.parse(row.doc):fallback})
 }catch(err){if(err instanceof Response)return err;return reply({error:'Storage unavailable'},503)}
}
export default {fetch(req,env){return new URL(req.url).pathname.startsWith('/api/')?api(req,env):env.ASSETS.fetch(req)}}
