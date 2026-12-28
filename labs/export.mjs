// Local review files only. Neither lab is an entry in the production build.
import {build} from 'esbuild'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
const out=resolve(process.argv[2]||'dist/labs')
mkdirSync(out,{recursive:true})
for(const name of process.argv.slice(3).length?process.argv.slice(3):['sea','creature']){
 const page=readFileSync('labs/'+name+'.html','utf8')
 const css=readFileSync('labs/lab.css','utf8')
 const result=await build({entryPoints:['labs/'+name+'.ts'],outdir:out,write:false,bundle:true,format:'iife',minify:true,
   define:{'process.env.NODE_ENV':'"production"'}})
 let js=result.outputFiles.find(f=>f.path.endsWith('.js')).text
 if(name==='sea')for(let i=1;i<=5;i++){
   const url='/images/world-'+i+'.webp'
   js=js.replaceAll(url,()=> 'data:image/webp;base64,'+readFileSync('public'+url).toString('base64'))
 }
 const html=page.replace('<body>',()=>'<style>'+css+'</style><body>').replace(/<script type="module"[^>]+><\/script>/,()=>'<script>'+js.replaceAll('</script','<\\/script')+'</script>')
 writeFileSync(resolve(out,name+'-lab.html'),html)
}
