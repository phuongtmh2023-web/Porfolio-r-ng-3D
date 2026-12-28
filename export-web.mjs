// Bundle only the approved public release and its static assets for offline use.
import {build} from 'esbuild'
import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
const root=fileURLToPath(new URL('./dist/client/',import.meta.url))
const read=(p,fmt='utf8')=>readFileSync(resolve(root,p),fmt)
const dest=resolve(process.argv[2]||'dist/Tran-Minh-Phuong-V26.9.html')
const media={},books=[]
const catalogue=JSON.parse(readFileSync(new URL('./src/portfolio/albums.json',import.meta.url),'utf8'))
const assets={}
for(const file of readdirSync(resolve(root,'images'))){
  if(/^slot-\d\.png$/.test(file))continue
  assets[file]='data:image/'+file.split('.').pop()+';base64,'+read('images/'+file,'base64')
}
for(const album of Object.values(catalogue)) for(const image of album)for(const name of [image.thumb,image.full]){
  if(!/^albums\/[a-z0-9-]+\/[0-9-]+(?:thumb)?\.webp$/.test(name))throw new Error('Review path')
  assets[name]='data:image/webp;base64,'+read(name,'base64')
}
const dist=readdirSync(resolve(root,'assets'))
const file=prefix=>'assets/'+dist.find(f=>f.startsWith(prefix)&&f.endsWith('.js'))
const worker=read(file('hero.worker-'),'base64')
const paper=read(file('paper.worker-'),'base64')
const code=(await build({entryPoints:[resolve(root,file('index-'))],bundle:true,minify:true,format:'esm',write:false,target:'es2022'})).outputFiles[0].text
const bank=Object.fromEntries(readdirSync(resolve(root,'audio')).filter(f=>f.endsWith('.mp3')&&!['gull.mp3','bird.mp3'].includes(f)).map(f=>[f.slice(0,-4),read('audio/'+f,'base64')]))
const setup='window.treasureAudio='+JSON.stringify(bank)+';window.treasureSnapshot='+JSON.stringify({books,assets,media}).replaceAll('<','\\u003c')+
 ';window.treasureSnapshot.worker=URL.createObjectURL(new Blob([Uint8Array.from(atob("'+worker+'"),x=>x.charCodeAt(0))],{type:"text/javascript"}));'+
 ';window.treasureSnapshot.paperWorker=URL.createObjectURL(new Blob([Uint8Array.from(atob("'+paper+'"),x=>x.charCodeAt(0))],{type:"text/javascript"}));'
const style=read('assets/'+dist.find(f=>f.endsWith('.css')))
const html=read('index.html')
 .replace(/<link[^>]*>/g,s=>s.includes('icon')?s:'')
 .replace(/<script[^>]+><\/script>/g,'')
 .replace(/\/fonts\/([^"]+)\.woff2/g,(_,name)=>'data:font/woff2;base64,'+read('fonts/'+name+'.woff2','base64'))
 .replace('</head>',()=>'<style>'+style+'</style></head>')
 .replace('</body>',()=>'<script>'+setup+'</script><script type="module">'+code.replace(/<\/script/gi,'<\\/script')+'</script></body>')
writeFileSync(dest,html)
console.log('Public portfolio',Object.keys(catalogue).length,Object.values(catalogue).flat().length,html.length)
