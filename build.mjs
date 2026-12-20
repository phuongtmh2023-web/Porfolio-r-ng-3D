import {build} from 'vite'
import {build as bundle} from 'esbuild'
import {cp,mkdir} from 'node:fs/promises'
await build({configLoader:'runner'})
await mkdir('dist/server',{recursive:true})
await bundle({entryPoints:['worker/index.js'],outfile:'dist/server/index.js',format:'esm',platform:'browser',bundle:true,target:'es2022',minify:true})
await cp('.openai/hosting.json','dist/.openai/hosting.json')
await cp('drizzle','dist/.openai/drizzle',{recursive:true})
