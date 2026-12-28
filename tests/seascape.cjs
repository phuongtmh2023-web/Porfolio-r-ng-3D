const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs')
const {pathToFileURL}=require('node:url')
const url=pathToFileURL('dist/labs/sea-lab.html').href
const out=process.env.QA_OUT||'dist/seascape'
fs.mkdirSync(out,{recursive:true})
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
 const errors=[]
 try{
 for(const c of process.argv[2]||'14320'){
   const p=await b.newPage({offline:true,viewport:{width:920,height:520},reducedMotion:'reduce'})
   p.setDefaultTimeout(90000)
   p.on('pageerror',e=>{console.log('page',e.message.slice(0,190));errors.push('page')})
   p.on('console',s=>{if(s.type()==='error'){console.log(s.text().slice(0,380));errors.push('console')}})
   p.on('requestfailed',r=>errors.push(r.url().slice(0,70)))
   const shot=async view=>{
     await p.waitForSelector('body[data-view="'+view+'"]')
     await p.screenshot({path:out+'/'+c+'-'+view+'.jpg',quality:91})
   }
   const click=id=>p.evaluate(id=>document.getElementById(id).click(),id)
   await p.goto(url+'?realm='+c)
   await shot('deck')
   await click('watch')
   await shot('watch')
   const first=await p.locator('output').textContent()
   if(c==='1'||c==='4'){
     await click('pause')
     await p.waitForFunction(first=>document.querySelector('output').value!==first,first)
     await click('pause')
   }
   if(c==='1'||c==='4'||c==='3'){
     if(c==='3'){await click('pause');await p.waitForTimeout(400);await click('pause')}
     await p.screenshot({path:out+'/'+c+'-motion.jpg',quality:91})
   }
   if(c==='1'){
     await click('side');await click('hit')
     await shot('side')
     await click('side')
     await p.setViewportSize({width:390,height:844})
     await p.waitForFunction(()=>document.querySelector('canvas').height===844)
     await p.screenshot({path:out+'/portrait.jpg',quality:91})
   }
   const gl=await p.evaluate(()=>document.querySelector('canvas').getContext('webgl2').getError())
   console.log(c,first,gl,errors.length)
   assert.equal(gl,0);assert.deepEqual(errors,[])
   await p.close()
 }
 }finally{await b.close()}
})()
