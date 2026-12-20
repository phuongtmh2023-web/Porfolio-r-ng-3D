// Local-only adapter. The production Worker gets identity from Sites, storage from D1/R2.
import {DatabaseSync} from 'node:sqlite'
import {createServer} from 'node:http'
import {readFileSync,existsSync,mkdirSync,writeFileSync,statSync} from 'node:fs'
import {createHash,randomBytes} from 'node:crypto'
import {join,resolve,extname,sep} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {api} from './dist/server/index.js'
const dir=fileURLToPath(new URL('.',import.meta.url))
const root=resolve(dir,'dist/client')
// Runtime data stays local to this checkout and outside the static web root.
export const storage=resolve(dir,'.local')
export function provision(folder=storage){
 mkdirSync(folder,{recursive:true})
 const dest=join(folder,'Owner.txt')
 if(!existsSync(dest))writeFileSync(dest,randomBytes(32).toString('base64url'),{mode:0o600,flag:'wx'})
 return createHash('sha256').update(readFileSync(dest,'utf8').trim()).digest('hex')
}
export async function serve(port=4321,folder=storage,hash=provision(folder)){
 const media=join(folder,'images')
 mkdirSync(media,{recursive:true})
 const sql=new DatabaseSync(join(folder,'archive.sqlite'))
 sql.exec("PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000")
 sql.exec(readFileSync(join(dir,'drizzle/0000_archives.sql'),'utf8'))
 sql.exec(readFileSync(join(dir,'drizzle/0001_owner.sql'),'utf8'))
 const DB={prepare(query){
   const stmt=sql.prepare(query)
   let args=[]
   return {bind(...values){args=values;return this},all(){return {results:stmt.all(...args)}},first:()=>stmt.get(...args),run:()=>({meta:stmt.run(...args)})}
 },batch(items){sql.exec('BEGIN');try{const out=items.map(x=>x.run());sql.exec('COMMIT');return out}catch(e){sql.exec('ROLLBACK');throw e}}}
 const pinPath=resolve(storage,'owner.verifier')
 const pin=hash&&typeof hash==='object'?hash.verifier:folder===storage&&existsSync(pinPath)?readFileSync(pinPath,'utf8').trim():undefined
 const env={DB,OWNER_PIN_HASH:pin,OWNER_HASH:typeof hash==='string'?hash:undefined,BUCKET:{put(id,bytes){writeFileSync(join(media,id),new Uint8Array(bytes))},get(id){return existsSync(join(media,id))?{body:readFileSync(join(media,id))}:null}}}
 const types={'.bin':'application/octet-stream','.mp3':'audio/mpeg','.json':'application/json','.css':'text/css','.html':'text/html; charset=utf-8','.js':'text/javascript','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2','.txt':'text/plain'}
 const server=createServer(async(req,res)=>{
   try{
    const host='127.0.0.1:'+server.address().port
    if(req.headers.host!==host){res.writeHead(400);return res.end()}
    const url=new URL(req.url,'http://'+host)
    if(url.pathname.startsWith('/api/')){
     const r=await api(new Request(url,{method:req.method,headers:req.headers,body:req.method==='POST'?req:undefined,duplex:'half'}),env,true)
     res.writeHead(r.status,Object.fromEntries(r.headers));return res.end(Buffer.from(await r.arrayBuffer()))
    }
    const f=resolve(root,url.pathname==='/'?'index.html':'.'+decodeURIComponent(url.pathname))
    if(!f.startsWith(root+sep)||!types[extname(f)]||!existsSync(f)||!statSync(f).isFile()){res.writeHead(404);return res.end()}
    res.writeHead(200,{'content-type':types[extname(f)],'x-content-type-options':'nosniff','cache-control':url.pathname.startsWith('/audio/')?'public,max-age=600':url.pathname.startsWith('/assets/')?'public,max-age=31536000,immutable':'no-cache'})
    res.end(readFileSync(f))
   }catch{res.writeHead(500);res.end()}
 })
 server.on('close',()=>sql.close())
 await new Promise((r,j)=>{server.once('error',j);server.listen(port,'127.0.0.1',r)})
 return server
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const server=await serve(Number(process.env.PORT||4321))
 console.log('http://127.0.0.1:'+server.address().port)
}
